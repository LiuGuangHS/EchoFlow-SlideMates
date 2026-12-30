"""Exercise the shipped stdio script against the real local API with fake model providers."""

import asyncio
import base64
import io
import json
import os
from pathlib import Path
import shutil
import sys
import threading
from unittest.mock import Mock

import fitz
import httpx
from PIL import Image
from pptx import Presentation
import pytest
from werkzeug.middleware.dispatcher import DispatcherMiddleware
from werkzeug.serving import make_server
from werkzeug.wrappers import Response


SCRIPT = Path(__file__).resolve().parents[3] / 'cli' / 'echoflow_ppt_mcp.py'
WORKER = Path(__file__).resolve().parents[1] / 'fixtures' / 'export_runtime_worker.py'
MCP_PYTHON = SCRIPT.parent / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')


async def exercise_tools(root, template_id):
    command = [str(MCP_PYTHON)] if MCP_PYTHON.is_file() else ['uv', 'run', '--no-project', '--script']
    proc = await asyncio.create_subprocess_exec(
        *command,
        str(SCRIPT),
        '--desktop-root',
        str(root),
        cwd=root,
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        env={
            **os.environ,
            'BANANA_CLI_ACCESS_CODE': 'test-access',
            'XDG_CONFIG_HOME': str(root),
            'APPDATA': str(root),
            'NO_PROXY': '127.0.0.1',
        },
    )

    async def request(method, params, *, notification=False):
        message = {'jsonrpc': '2.0', 'method': method, 'params': params}
        if not notification:
            message['id'] = 1
        proc.stdin.write((json.dumps(message) + '\n').encode())
        await proc.stdin.drain()
        if not notification:
            line = await asyncio.wait_for(proc.stdout.readline(), 45)
            return json.loads(line)['result']

    async def call(name, *, error=False, **args):
        result = await request('tools/call', {'name': 'ppt_' + name, 'arguments': args})
        assert bool(result.get('isError')) == error, result
        return result.get('structuredContent', result['content'])

    async def finish(job):
        for _ in range(200):
            result = await call('get_task', project_id=job['project_id'], task_id=job['task_id'])
            if result['status'] in ('COMPLETED', 'PARTIAL', 'FAILED'):
                return result
            await asyncio.sleep(0.1)
        pytest.fail(f"Task timed out: {job}")

    try:
        init = await request(
            'initialize',
            {
                'protocolVersion': '2025-11-25',
                'capabilities': {},
                'clientInfo': {'name': 'local-test', 'version': '1'},
            },
        )
        assert init['serverInfo']['name'] == 'echoflow-slidemates'
        await request('notifications/initialized', {}, notification=True)
        tools = (await request('tools/list', {}))['tools']
        assert len(tools) == 10
        assert template_id in [t['template_id'] for t in (await call('list_templates'))['templates']]
        project = await call('create_project', title='示例汇报', template_id=template_id)
        pid = project['project_id']
        assert (await call('list_projects', limit=1))['projects'][0]['title'] == '示例汇报'
        slides = [{'title': f'标题 {n}', 'points': ['要点']} for n in range(1, 4)]
        draft = await call('set_slides', project_id=pid, slides=slides)
        assert await call('set_slides', project_id=pid, slides=slides) == draft
        await call('set_slides', project_id=pid, slides=slides[:1], error=True)
        ids = draft['page_ids']
        for invalid in ([], ['unknown'], [ids[0], ids[0]]):
            await call('generate_slides', project_id=pid, page_ids=invalid, error=True)
        job = await call('generate_slides', project_id=pid, page_ids='all')
        failed = await finish(job)
        assert failed['status'] == 'PARTIAL'
        assert failed['progress']['failed_page_ids'] == ids[2:]
        partial = await call('get_project', project_id=pid)
        assert partial['status'] == 'PARTIAL' and partial['generated_page_count'] == 2
        assert not partial['all_pages_generated']
        subset = await call('export', project_id=pid, page_ids=ids[:2])
        assert subset['page_count'] == 2
        response = httpx.get(subset['download_url'], trust_env=False)
        response.raise_for_status()
        assert len(Presentation(io.BytesIO(response.content)).slides) == 2
        await call('export', project_id=pid, error=True)
        retry = await call('generate_slides', project_id=pid, page_ids=ids[2:])
        assert (await finish(retry))['status'] == 'COMPLETED'
        failed_edit = await call('edit_slide', project_id=pid, page_id=ids[0], instruction='封面改为蓝色')
        assert (await finish(failed_edit))['status'] == 'FAILED'
        await call('export', project_id=pid, error=True)
        edit = await call('edit_slide', project_id=pid, page_id=ids[0], instruction='封面改为蓝色')
        assert (await finish(edit))['status'] == 'COMPLETED'
        ready = await call('get_project', project_id=pid)
        assert ready['all_pages_generated'] and ready['has_template_image']
        assert [p['number'] for p in ready['pages']] == [1, 2, 3]
        preview = (await call('preview', project_id=pid, page_id=ids[0]))[0]
        assert preview['type'] == 'image'
        with Image.open(io.BytesIO(base64.b64decode(preview['data']))) as image:
            assert image.getpixel((10, 10))[2] > 200
        for fmt in ('pptx', 'pdf', 'editable-pptx'):
            result = await call('export', project_id=pid, format=fmt)
            if fmt == 'editable-pptx':
                result = await finish(result)
                assert result['status'] == 'COMPLETED', result
            response = httpx.get(result['download_url'], trust_env=False)
            response.raise_for_status()
            if fmt == 'pdf':
                with fitz.open(stream=response.content, filetype='pdf') as pdf:
                    assert len(pdf) == 3
                    assert pdf.metadata['author'] == 'EchoFlow SlideMates'
            else:
                deck = Presentation(io.BytesIO(response.content))
                assert len(deck.slides) == 3
                assert deck.core_properties.author == 'EchoFlow SlideMates'
                if fmt == 'editable-pptx':
                    assert all(any(s.has_text_frame and s.text for s in page.shapes) for page in deck.slides)
    finally:
        proc.stdin.close()
        try:
            await asyncio.wait_for(proc.wait(), 5)
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()


@pytest.mark.skipif(
    not MCP_PYTHON.is_file() and shutil.which('uv') is None,
    reason='Install uv or the standalone MCP environment',
)
def test_ppt_mcp_stdio(app, client, tmp_path, monkeypatch, sample_image_file):
    from desktop_bootstrap import publish_desktop_endpoint
    from export_runtime import process

    template = client.post(
        '/api/user-templates',
        data={
            'name': '模板',
            'template_image': (sample_image_file, 'template.png'),
        },
    ).get_json()['data']
    monkeypatch.setenv('ACCESS_CODE', 'test-access')
    monkeypatch.setitem(app.config, 'DESKTOP_INSTANCE_ID', None)
    monkeypatch.setitem(app.config, 'MAX_IMAGE_WORKERS', 1)
    ai = Mock()
    ai.extract_image_urls_from_markdown.return_value = []
    ai.generate_image_prompt.side_effect = lambda outline, page, text, index, **kw: (page['title'], index)
    ai.generate_image.side_effect = [
        Image.new('RGB', (480, 270), (1, 0, 0)),
        Image.new('RGB', (480, 270), (2, 0, 0)),
        TimeoutError(),  # Providers can raise exceptions with an empty message.
        Image.new('RGB', (480, 270), (3, 0, 0)),
    ]
    ai.edit_image.side_effect = [RuntimeError('fixture failure'), Image.new('RGB', (480, 270), (1, 0, 255))]
    monkeypatch.setattr('controllers.project_controller.get_ai_service', lambda: ai)
    monkeypatch.setattr('controllers.page_controller.get_ai_service', lambda: ai)

    # Reuse the real editable export pipeline with the repository's local OCR and image fixtures.
    local = DispatcherMiddleware(app, {'/fixture': Response('{}')})
    server = make_server('127.0.0.1', 0, local, threaded=True)
    real_supervise = process.supervise

    def fixture_worker(payload, **kwargs):
        payload['fixture_url'] = f'http://127.0.0.1:{server.server_port}/fixture'
        return real_supervise(payload, command=[sys.executable, str(WORKER)], **kwargs)

    monkeypatch.setattr(process, 'supervise', fixture_worker)
    (tmp_path / 'data').mkdir()
    publish_desktop_endpoint(app, tmp_path / 'data/database.db', server.server_port)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        asyncio.run(exercise_tools(tmp_path, template['template_id']))
        assert [c.args[0] for c in ai.generate_image.call_args_list] == [
            ('标题 1', 1),
            ('标题 2', 2),
            ('标题 3', 3),
            ('标题 3', 3),
        ]
    finally:
        server.shutdown()
        server.server_close()
        thread.join(5)
