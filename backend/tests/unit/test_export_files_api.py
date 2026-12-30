import os

from conftest import assert_error_response, assert_success_response


def _create_project_with_export(app, filename="deck.pptx"):
    from models import db, Project

    with app.app_context():
        project = Project(
            id="export-delete-project",
            creation_type="idea",
            idea_prompt="test",
            template_style="default",
            status="DRAFT",
        )
        db.session.add(project)
        db.session.commit()

        exports_dir = os.path.join(app.config["UPLOAD_FOLDER"], project.id, "exports")
        os.makedirs(exports_dir, exist_ok=True)
        export_path = os.path.join(exports_dir, filename)
        with open(export_path, "wb") as f:
            f.write(b"export file")

        return project.id, export_path


def test_delete_export_removes_file_from_disk(client, app):
    project_id, export_path = _create_project_with_export(app)

    response = client.delete(f"/api/projects/{project_id}/exports/deck.pptx")

    data = assert_success_response(response)
    assert data["data"]["filename"] == "deck.pptx"
    assert not os.path.exists(export_path)

    response = client.get(f"/api/projects/{project_id}/exports")
    data = assert_success_response(response)
    assert data["data"]["files"] == []


def test_delete_export_rejects_path_traversal(client, app):
    project_id, export_path = _create_project_with_export(app)

    response = client.delete(f"/api/projects/{project_id}/exports/..%2Fdeck.pptx")

    assert response.status_code in {400, 404}
    assert os.path.exists(export_path)


def test_delete_export_missing_file_returns_404(client, app):
    project_id, _ = _create_project_with_export(app)

    response = client.delete(f"/api/projects/{project_id}/exports/missing.pptx")

    assert_error_response(response, 404)


def test_export_root_rejects_project_id_escape(app):
    from controllers.export_controller import _resolve_exports_root

    with app.app_context():
        assert _resolve_exports_root("..") is None


def test_complete_export_rejects_missing_original_even_when_thumbnail_exists(client, app, sample_project):
    from pathlib import Path
    from PIL import Image
    from models import Page, db

    project_id = sample_project["project_id"]
    directory = Path(app.config["UPLOAD_FOLDER"]) / project_id / "pages"
    directory.mkdir(parents=True)
    Image.new("RGB", (16, 9)).save(directory / "present.png")
    for index, name in enumerate(("present.png", "missing.png")):
        db.session.add(Page(
            project_id=project_id, order_index=index, status="COMPLETED",
            generated_image_path=f"{project_id}/pages/{name}",
            cached_image_path=f"{project_id}/pages/present.png",
        ))
    db.session.commit()

    for fmt in ("pptx", "pdf"):
        url = f"/api/projects/{project_id}/export/{fmt}"
        assert_error_response(client.get(url, query_string={"require_complete": "1"}), 400)
        assert_success_response(client.get(url))
