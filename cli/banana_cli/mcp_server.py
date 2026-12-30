"""EchoFlow SlideMates tools for local MCP clients. All project state lives in the PPT API."""

import asyncio
import json
import re
from dataclasses import replace
from functools import wraps
from pathlib import Path
from typing import Annotated, Any, Literal
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from mcp.server.fastmcp import FastMCP, Image
from mcp.server.fastmcp.exceptions import ToolError
from mcp.types import ToolAnnotations
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from .config import CLIConfig
from .errors import HTTPError
from .http_client import APIClient


Identifier = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
PageIDs = Annotated[list[Identifier], Field(min_length=1)]
Result = dict[str, Any]

READ = ToolAnnotations(readOnlyHint=True, openWorldHint=False)
WRITE = ToolAnnotations(readOnlyHint=False, destructiveHint=False, openWorldHint=False)
GENERATE = ToolAnnotations(readOnlyHint=False, destructiveHint=False, openWorldHint=True)


class Slide(BaseModel):
    """A reviewed slide. Description is the full text and visual brief for the image model."""

    model_config = ConfigDict(extra="forbid")
    title: Text
    points: list[Text] = Field(default_factory=list)
    description: Text | None = None
    part: Text | None = None

    def as_page(self, index: int) -> Result:
        return {
            "order_index": index,
            "part": self.part,
            "outline_content": {"title": self.title, "points": self.points},
            "description_content": {"text": self.description or "\n".join([self.title, *self.points])},
        }


def _desktop_client(config: CLIConfig, root: Path) -> APIClient:
    # Electron grants a new loopback port on each launch. Check the instance
    # before sending an access code or any presentation content to that port.
    try:
        info = json.loads((root / "data" / "ppt-backend.json").read_text(encoding="utf-8"))
        port = info["port"]
        if type(port) is not int or not 1 <= port <= 65535 or not info["instance_id"]:
            raise ValueError
        origin = f"http://127.0.0.1:{port}"
        health = httpx.get(f"{origin}/health", timeout=2, trust_env=False)
        if health.status_code != 200 or health.json()["instance_id"] != info["instance_id"]:
            raise ValueError
    except (OSError, KeyError, TypeError, ValueError, httpx.HTTPError):
        raise ToolError("请打开 EchoFlow SlideMates 桌面版，检查 --desktop-root 指向设置中的数据目录。") from None
    return APIClient(replace(config, base_url=origin), trust_env=False)


def _file_path(path: str, prefix: str) -> str:
    # Only request files served by the configured PPT backend, never an arbitrary URL.
    if (
        not isinstance(path, str)
        or not path.startswith(prefix)
        or not re.fullmatch(r"[\w-][\w.-]*", path[len(prefix) :])
    ):
        raise ToolError("后端返回的文件路径无效，请刷新项目后重试。")
    return path


def _select_pages(project: Result, page_ids: list[str] | None) -> list[Result]:
    pages = project["pages"]
    if not pages:
        raise ToolError("项目为空，请先用 ppt_set_slides 写入页面。")
    if page_ids is None:
        return pages
    wanted = set(page_ids)
    if not wanted or len(wanted) != len(page_ids):
        raise ToolError("page_ids 必须包含至少一个页面 ID，且不能重复。")
    selected = [p for p in pages if p["page_id"] in wanted]
    if len(selected) != len(wanted):
        raise ToolError("页面不属于该项目，请用 ppt_get_project 获取完整 page_id。")
    return selected


def _ready(page: Result) -> bool:
    return page["status"] == "COMPLETED" and bool(page.get("generated_image_url"))


def _project_summary(project: Result) -> Result:
    pages = project["pages"]
    first = pages[0].get("outline_content") if pages else None
    title = project.get("project_title") or (first or {}).get("title")
    if not title:
        title = project.get("idea_prompt") or project.get("outline_text") or project.get("description_text")
    ready = sum(_ready(page) for page in pages)
    # The backend may mark a project completed after rendering just the selected pages.
    if any(p["status"] in ("QUEUED", "GENERATING") for p in pages):
        status = "GENERATING_IMAGES"
    elif pages and ready == len(pages):
        status = "COMPLETED"
    elif ready:
        status = "PARTIAL"
    elif any(p["status"] == "FAILED" for p in pages):
        status = "FAILED"
    else:
        status = project["status"]
    return {
        "project_id": project["project_id"],
        "title": (title or "")[:255],
        "status": status,
        "page_count": len(pages),
        "generated_page_count": ready,
        "all_pages_generated": bool(pages) and ready == len(pages),
        "updated_at": project["updated_at"],
    }


def _require_ready(pages: list[Result]) -> None:
    missing = [f"{p['order_index'] + 1} ({p['page_id']}, {p['status']})" for p in pages if not _ready(p)]
    if missing:
        raise ToolError("请等待生成结束或补做以下页面后重试：" + "、".join(missing))


def _templates(api: APIClient) -> list[Result]:
    images = api.get("/api/user-templates")["data"]["templates"]
    styles = api.get("/api/user-style-templates")["data"]["templates"]
    return [
        {
            "template_id": t["template_id"],
            "name": t["name"],
            "kind": "image",
            "image_path": t["template_image_url"],
        }
        for t in images
    ] + [
        {"template_id": t["id"], "name": t["name"], "kind": "style", "description": t["description"]}
        for t in styles
    ]


def _task_result(api: APIClient, project_id: str, task: Result) -> Result:
    progress = task.get("progress") or {}
    status = task["status"]
    # A batch can finish with failed individual pages. Preserve that distinction
    # even when the underlying scheduler has marked the job COMPLETED.
    if status == "COMPLETED" and progress.get("failed", 0):
        status = "PARTIAL" if progress.get("completed") else "FAILED"
    result = {
        "project_id": project_id,
        "task_id": task["task_id"],
        "task_type": task["task_type"],
        "status": status,
        "progress": {
            key: progress[key]
            for key in ("total", "completed", "failed", "failed_page_ids", "current_step", "error_code")
            if key in progress
        },
    }
    if status == "COMPLETED" and progress.get("download_url"):
        path = _file_path(progress["download_url"], f"/files/{project_id}/exports/")
        result["download_url"] = api.config.base_url + path
    if status in ("FAILED", "PARTIAL"):
        result["message"] = "请在 PPT 中查看失败原因。可用 ppt_get_project 检查各页状态。"
    return result


def _request_error(exc: HTTPError) -> ToolError:
    details = exc.details or {}
    status = details.get("status_code")
    if status in (401, 403):
        return ToolError("后端拒绝访问，请检查 BANANA_CLI_ACCESS_CODE。")
    if details.get("error_code") == "PAGE_STATE_CHANGED":
        return ToolError("所选页面正在生成或已变化，请用 ppt_get_project 刷新页面状态。")
    if not status:
        return ToolError("无法连接 PPT 后端，请检查服务和 BANANA_CLI_BASE_URL。写入超时后请先核对项目。")
    if status == 400 and details.get("error_code") == "INVALID_REQUEST":
        return ToolError(exc.message)
    return ToolError(f"PPT 请求失败 (HTTP {status})，请核对项目、页面和后端配置。")


def create_server(config: CLIConfig, *, desktop_root: Path | None = None) -> FastMCP:
    server = FastMCP(
        "echoflow-slidemates",
        log_level="WARNING",
        instructions=(
            "先确认内容，再创建项目、写入页面、按需生成。生图、改图和可编辑导出可能产生模型费用。"
            "任务返回 task_id 后用 ppt_get_task 查询，勿重复提交。预览后再导出。"
        ),
    )

    def client() -> APIClient:
        if desktop_root:
            return _desktop_client(config, desktop_root)
        local = urlsplit(config.base_url).hostname in {"127.0.0.1", "localhost", "::1"}
        return APIClient(config, trust_env=not local)

    def tool(annotations: ToolAnnotations):
        """Run the synchronous CLI client off the stdio loop and keep credentials out of errors."""

        def register(fn):
            @wraps(fn)
            async def invoke(**kwargs):
                try:
                    return await asyncio.to_thread(fn, **kwargs)
                except HTTPError as exc:
                    raise _request_error(exc) from None
                except (KeyError, TypeError):
                    raise ToolError("后端响应格式异常，请检查是否连接到了 EchoFlow SlideMates API。") from None

            return server.tool(annotations=annotations)(invoke)

        return register

    @tool(READ)
    def ppt_list_projects(
        limit: Annotated[int, Field(ge=1, le=100)] = 20,
        offset: Annotated[int, Field(ge=0)] = 0,
    ) -> Result:
        """按最近更新时间列出历史项目。返回完整 project_id、标题、状态和页数。"""
        data = client().get("/api/projects", params={"limit": limit, "offset": offset})["data"]
        projects = [_project_summary(project) for project in data["projects"]]
        next_offset = offset + len(projects)
        return {
            "projects": projects,
            "total": data["total"],
            "next_offset": next_offset if next_offset < data["total"] else None,
        }

    @tool(READ)
    def ppt_get_project(project_id: Identifier) -> Result:
        """读取项目的逐页大纲、描述、生成状态和 page_id。页面顺序从 1 开始。"""
        project = client().get(f"/api/projects/{project_id}")["data"]
        pages = [
            {
                "page_id": p["page_id"],
                "number": p["order_index"] + 1,
                "part": p.get("part"),
                "outline": p.get("outline_content"),
                "description": p.get("description_content"),
                "status": p["status"],
                "has_image": bool(p.get("generated_image_url")),
            }
            for p in project["pages"]
        ]
        return {
            **_project_summary(project),
            "pages": pages,
            "aspect_ratio": project.get("image_aspect_ratio"),
            "template_style": project.get("template_style"),
            "has_template_image": bool(project.get("template_image_url")),
        }

    @tool(READ)
    def ppt_list_templates() -> Result:
        """列出后端保存的用户图片模板和文字风格，返回建项目可用的 template_id。"""
        return {"templates": _templates(client())}

    @tool(WRITE)
    def ppt_create_project(
        title: Annotated[Text, Field(max_length=255)],
        template_id: Identifier | None = None,
        template_style: Text | None = None,
        aspect_ratio: Annotated[str, Field(pattern=r"^\d+:\d+$")] = "16:9",
    ) -> Result:
        """新建空白项目。选用 ppt_list_templates 中的模板或填写风格，默认简洁商务风。"""
        if template_id and template_style:
            raise ToolError("template_id 和 template_style 请选择一项。")
        api = client()
        image = None
        if template_id:
            template = next((t for t in _templates(api) if t["template_id"] == template_id), None)
            if not template:
                raise ToolError("找不到模板，请用 ppt_list_templates 更新模板列表。")
            if template["kind"] == "style":
                template_style = template["description"]
            else:
                path = _file_path(template["image_path"], f"/files/user-templates/{template_id}/")
                image = (path.split("/")[-1], api.get(path, raw=True).content)
        elif not template_style:
            template_style = "简洁商务风，统一字体，清晰层级，充足留白"
        project = api.post(
            "/api/projects",
            json_data={
                "creation_type": "blank",
                "project_title": title,
                "template_style": template_style,
                "image_aspect_ratio": aspect_ratio,
            },
        )["data"]
        project_id = project["project_id"]
        if image:
            try:
                api.post(f"/api/projects/{project_id}/template", files={"template_image": image})
            except HTTPError:
                raise ToolError(f"项目 {project_id} 已创建，模板上传未确认。请打开原项目核对模板。") from None
        return {"project_id": project_id, "title": title, "status": project["status"]}

    @tool(WRITE)
    def ppt_set_slides(project_id: Identifier, slides: Annotated[list[Slide], Field(min_length=1)]) -> Result:
        """给空项目一次写入全部页面。每页提供 title、points，可选 description 和章节 part。相同内容可重试。"""
        api = client()
        path = f"/api/projects/{project_id}"
        pages = [slide.as_page(i) for i, slide in enumerate(slides)]
        saved = api.get(path)["data"]["pages"]
        if not saved:
            try:
                saved = api.post(f"{path}/pages/batch", json_data={"pages": pages, "if_empty": True})["data"]
            except HTTPError as exc:
                if (exc.details or {}).get("error_code") != "PROJECT_NOT_EMPTY":
                    raise
                # A concurrent retry may have saved this exact draft first.
                saved = api.get(path)["data"]["pages"]
        if len(saved) != len(pages) or any(
            old.get(key) != value for old, new in zip(saved, pages) for key, value in new.items()
        ):
            raise ToolError("项目已有其他内容，请新建空项目或在编辑器中修改。")
        return {"project_id": project_id, "page_ids": [p["page_id"] for p in saved]}

    @tool(GENERATE)
    def ppt_generate_slides(
        project_id: Identifier,
        page_ids: PageIDs | Literal["all"],
        language: Literal["zh", "en", "ja", "auto"] = "zh",
    ) -> Result:
        """调用图片模型生成指定页面。page_ids 为完整 ID 列表，明确传 all 会重新生成整份。返回 task_id。"""
        api = client()
        path = f"/api/projects/{project_id}"
        project = api.get(path)["data"]
        pages = _select_pages(project, None if page_ids == "all" else page_ids)
        for page in pages:
            if page["status"] in ("GENERATING", "QUEUED"):
                raise ToolError(f"页面 {page['page_id']} 正在生成，请稍后查询状态。")
            if not page.get("description_content"):
                raise ToolError(f"页面 {page['page_id']} 缺少描述，请先在编辑器中补充。")
        ids = [p["page_id"] for p in pages]
        task = api.post(
            f"{path}/generate/images",
            json_data={
                "page_ids": ids,
                "language": language,
                "use_template": True,
                "if_idle": True,
            },
        )["data"]
        return {"project_id": project_id, "page_ids": ids, "task_id": task["task_id"]}

    @tool(GENERATE)
    def ppt_edit_slide(project_id: Identifier, page_id: Identifier, instruction: Text) -> Result:
        """用自然语言修改一张已生成的幻灯片图片，保留图片历史版本。返回 task_id。"""
        api = client()
        path = f"/api/projects/{project_id}"
        page = _select_pages(api.get(path)["data"], [page_id])[0]
        # Failed edits retain the previous successful image as a retry source.
        if page["status"] not in ("COMPLETED", "FAILED") or not page.get("generated_image_url"):
            raise ToolError("请先生成这页图片，等待生成完成后再编辑。")
        task = api.post(
            f"{path}/pages/{page_id}/edit/image",
            json_data={
                "edit_instruction": instruction,
                "context_images": {"use_template": True},
                "if_idle": True,
            },
        )["data"]
        return {"project_id": project_id, "page_id": page_id, "task_id": task["task_id"]}

    @tool(READ)
    def ppt_preview(project_id: Identifier, page_id: Identifier) -> Image:
        """获取一页实际预览图，供检查文字、配色与版式。"""
        api = client()
        page = _select_pages(api.get(f"/api/projects/{project_id}")["data"], [page_id])[0]
        _require_ready([page])
        path = _file_path(page["generated_image_url"], f"/files/{project_id}/pages/")
        response = api.get(path, raw=True)
        mime = response.headers.get("content-type", "").split(";")[0]
        if mime not in ("image/jpeg", "image/png", "image/webp", "image/gif") or not response.content:
            raise ToolError("未能获取有效的预览图。")
        return Image(data=response.content, format=mime.split("/")[1])

    @tool(READ)
    def ppt_get_task(project_id: Identifier, task_id: Identifier) -> Result:
        """查询一次任务进度。PARTIAL 表示部分页面失败，按 failed_page_ids 补做。可编辑导出完成后返回下载地址。"""
        api = client()
        task = api.get(f"/api/projects/{project_id}/tasks/{task_id}")["data"]
        return _task_result(api, project_id, task)

    @tool(GENERATE)
    def ppt_export(
        project_id: Identifier,
        format: Literal["pptx", "pdf", "editable-pptx"] = "pptx",
        page_ids: PageIDs | None = None,
    ) -> Result:
        """按项目顺序导出，默认全部页。pptx 为图片版，pdf 为文档。editable-pptx 可能调用模型，返回 task_id。"""
        api = client()
        path = f"/api/projects/{project_id}"
        pages = _select_pages(api.get(path)["data"], page_ids)
        _require_ready(pages)
        ids = [p["page_id"] for p in pages]
        if format == "editable-pptx":
            job = api.post(
                f"{path}/export/editable-pptx", json_data={"page_ids": ids, "require_complete": True}
            )["data"]
            return {"project_id": project_id, "task_id": job["task_id"], "format": format}
        export = api.get(
            f"{path}/export/{format}",
            params={
                "page_ids": ",".join(ids),
                "require_complete": "1",
                "filename": f"echoflow-{uuid4().hex}.{format}",
            },
        )["data"]
        download = _file_path(export["download_url"], f"/files/{project_id}/exports/")
        return {
            "project_id": project_id,
            "format": format,
            "page_count": len(ids),
            "download_url": api.config.base_url + download,
        }

    return server
