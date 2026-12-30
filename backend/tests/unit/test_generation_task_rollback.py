from contextlib import contextmanager
from unittest.mock import Mock

import pytest
from sqlalchemy import event

from models import Page, Task, db
from services import task_manager


@pytest.mark.parametrize('worker', [
    'generate_descriptions_task',
    'generate_images_task',
    'generate_single_page_image_task',
    'edit_page_image_task',
])
def test_generation_failure_can_persist_status_after_failed_flush(worker, sample_project, app, monkeypatch):
    project_id = sample_project['project_id']
    single_page = worker in ('generate_single_page_image_task', 'edit_page_image_task')
    page = Page(project_id=project_id, order_index=0, generated_image_path='existing-slide.png')
    task = Task(
        project_id=project_id,
        task_type='GENERATE_IMAGES',
        status='PROCESSING' if worker == 'generate_single_page_image_task' else 'PENDING',
    )
    db.session.add_all([page, task])
    db.session.commit()
    task_id, page_id = task.id, page.id

    def fail_nonterminal_update(_mapper, _connection, target):
        if target.id == task_id and target.status != 'FAILED':
            raise RuntimeError('fixture task flush failed')

    @contextmanager
    def acquire_image_slot(_label, *, on_acquire):
        on_acquire()
        yield

    monkeypatch.setattr(task_manager.image_resource_limiter, 'slot', acquire_image_slot)
    ai_service = Mock()
    file_service = Mock()
    event.listen(Task, 'before_update', fail_nonterminal_update)
    try:
        if worker == 'generate_descriptions_task':
            task_manager.generate_descriptions_task(task_id, project_id, ai_service, None, [], app=app)
        elif worker == 'generate_images_task':
            task_manager.generate_images_task(task_id, project_id, ai_service, file_service, [], app=app)
        elif worker == 'generate_single_page_image_task':
            task_manager.generate_single_page_image_task(
                task_id, project_id, page_id, ai_service, file_service, [], app=app,
            )
        else:
            task_manager.edit_page_image_task(
                task_id, project_id, page_id, 'fixture instruction', ai_service, file_service, app=app,
            )
    finally:
        event.remove(Task, 'before_update', fail_nonterminal_update)

    db.session.expire_all()
    saved_task = db.session.get(Task, task_id)
    assert saved_task.status == 'FAILED'
    assert saved_task.error_message == 'fixture task flush failed'
    assert saved_task.completed_at is not None
    if single_page:
        assert db.session.get(Page, page_id).status == 'FAILED'
    assert not ai_service.method_calls


def test_image_submission_reserves_whole_selection_and_releases_on_failure(client, monkeypatch):
    from models import Project

    project = Project(creation_type='blank', template_style='简洁')
    first = Page(project=project, order_index=0, status='COMPLETED', generated_image_path='old.png')
    second = Page(project=project, order_index=1, status='QUEUED')
    db.session.add_all([project, first, second])
    db.session.commit()
    submit = Mock(side_effect=RuntimeError('test pool unavailable'))
    monkeypatch.setattr(task_manager.task_manager, 'submit_task', submit)
    monkeypatch.setattr('controllers.project_controller.get_ai_service', Mock())
    monkeypatch.setattr('controllers.page_controller.get_ai_service', Mock())
    url = f'/api/projects/{project.id}'
    batch = {'page_ids': [first.id, second.id], 'if_idle': True}
    assert client.post(f'{url}/generate/images', json=batch).status_code == 409
    assert first.status == 'COMPLETED'
    assert Task.query.count() == 0
    submit.assert_not_called()

    second.status = 'DESCRIPTION_GENERATED'
    db.session.commit()
    assert client.post(f'{url}/generate/images', json=batch).status_code == 500
    assert project.status == 'DRAFT'
    assert [first.status, second.status] == ['COMPLETED', 'DESCRIPTION_GENERATED']
    assert Task.query.one().status == 'FAILED'

    submit.side_effect = None
    edit = {'edit_instruction': '改成蓝色', 'if_idle': True}
    assert client.post(f'{url}/pages/{first.id}/edit/image', json=edit).status_code == 202
    assert client.post(f'{url}/generate/images', json=batch).status_code == 409
    assert second.status == 'DESCRIPTION_GENERATED'
    assert submit.call_count == 2
