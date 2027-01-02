import { create } from 'zustand';
import { createImageTasks, type ImageTasks } from './imageTasks';
import { createPageEdits, type PageEdit } from './pageEdits';
import { createStreamRenderer } from './streamRenderer';
import { createProjectTemplates, type ProjectTemplates } from './projectTemplates';
import type { Project, Task } from '@/types';
import * as api from '@/api/endpoints';
import {
  normalizeProject,
  normalizeErrorMessage,
} from '@/utils';
import { devLog } from '@/utils/logger';
import { triggerDownload } from '@/api/client';
import { getT } from '@/utils/i18nHelper';

const storeI18n = {
  zh: {
    store: {
      createFailed: '创建项目失败',
      createNoId: '项目创建失败：未返回项目ID',
      syncFailed: '同步项目失败',
      saveFailed: '页面保存失败，改动已保留，请重试。',
      projectNotFound: '项目不存在，可能已被删除',
      requestFailed: '请求失败',
      requestFailedStatus: '请求失败: {{status}}',
      networkError: '网络错误，请检查后端服务是否启动',
      updateOrderFailed: '更新顺序失败',
      newPage: '新页面',
      addPageFailed: '添加页面失败',
      deletePageFailed: '删除页面失败',
      taskStartFailed: '任务启动失败',
      taskFailed: '任务失败',
      unknownTaskStatus: '未知任务状态: {{status}}',
      taskQueryFailed: '任务查询失败',
      generateOutlineFailed: '生成大纲失败',
      generateFromDescFailed: '从描述生成失败',
      projectIdMissing: '项目ID不存在',
      noTaskId: '未收到任务ID',
      generateDescFailed: '生成描述失败',
      generateDescTimeout: '生成描述失败：轮询超时',
      startGenerationFailed: '启动生成任务失败',
      regenerateFailed: '重新生成失败',
      exportLinkFailed: '导出链接获取失败',
      exportFailed: '导出失败',
      exportEditableFailed: '导出可编辑PPTX失败',
    }
  },
  en: {
    store: {
      createFailed: 'Failed to create project',
      createNoId: 'Project creation failed: no project ID returned',
      syncFailed: 'Failed to sync project',
      saveFailed: 'Your slide changes could not be saved. Please retry.',
      projectNotFound: 'Project not found, it may have been deleted',
      requestFailed: 'Request failed',
      requestFailedStatus: 'Request failed: {{status}}',
      networkError: 'Network error, please check if the backend service is running',
      updateOrderFailed: 'Failed to update page order',
      newPage: 'New Page',
      addPageFailed: 'Failed to add page',
      deletePageFailed: 'Failed to delete page',
      taskStartFailed: 'Failed to start task',
      taskFailed: 'Task failed',
      unknownTaskStatus: 'Unknown task status: {{status}}',
      taskQueryFailed: 'Failed to query task',
      generateOutlineFailed: 'Failed to generate outline',
      generateFromDescFailed: 'Failed to generate from description',
      projectIdMissing: 'Project ID not found',
      noTaskId: 'No task ID received',
      generateDescFailed: 'Failed to generate description',
      generateDescTimeout: 'Failed to generate description: polling timeout',
      startGenerationFailed: 'Failed to start generation task',
      regenerateFailed: 'Failed to regenerate',
      exportLinkFailed: 'Failed to get export link',
      exportFailed: 'Export failed',
      exportEditableFailed: 'Failed to export editable PPTX',
    }
  }
};
const t = getT(storeI18n);

// 清理旧原型遗留的 per-project localStorage key（交接文档 §3：旧 demo 数据不迁移）。
// 模块加载时执行一次，把废弃的模板相关 key 直接删除。
(function cleanupLegacyTemplateLocalStorageKeys() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const legacyPrefixes = ['template_mode_', 'template_assets_', 'page_template_assign_'];
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && legacyPrefixes.some((prefix) => key.startsWith(prefix))) {
        toRemove.push(key);
      }
    }
    toRemove.forEach((key) => localStorage.removeItem(key));
  } catch {
    // localStorage 不可用时静默跳过
  }
})();

export interface ProjectState extends ImageTasks, ProjectTemplates {
  // 状态
  currentProject: Project | null;
  isGlobalLoading: boolean;
  // 有页面改动正在防抖队列中或写回后端（用于「保存中/已保存」提示）
  isSavingPages: boolean;
  pageSaveFailed: boolean;
  activeTaskId: string | null;
  taskProgress: { total: number; completed: number } | null;
  error: string | null;
  // 流式大纲生成中
  isOutlineStreaming: boolean;
  // 正在流式生成大纲的项目。任务仍可在后台完成，但只能更新自己的项目。
  outlineStreamingProjectIds: string[];
  outlinePreviewPages: api.OutlineStreamPage[] | null;
  // 批量生成描述中（流式或并行）
  isGeneratingDescriptions: boolean;

  // Actions
  setCurrentProject: (project: Project | null) => void;
  isCurrentProject: (projectId: string) => boolean;
  setGlobalLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  // 项目操作
  initializeProject: (type: 'idea' | 'outline' | 'description' | 'blank', content: string, templateImage?: File, templateStyle?: string, referenceFileIds?: string[], aspectRatio?: string) => Promise<void>;
  syncProject: (projectId?: string, signal?: AbortSignal) => Promise<void>;
  
  // 页面操作
  updatePageLocal: (pageId: string, data: PageEdit, projectId?: string) => void;
  saveAllPages: (projectId?: string) => Promise<boolean>;
  reorderPages: (newOrder: string[]) => Promise<void>;
  addNewPage: () => Promise<void>;
  deletePageById: (pageId: string) => Promise<void>;
  
  // 异步任务
  startAsyncTask: (apiCall: () => Promise<any>) => Promise<void>;
  pollTask: (taskId: string) => Promise<void>;

  // 生成操作
  generateOutline: () => Promise<void>;
  generateOutlineStream: (lockPageCount?: boolean) => Promise<{ complete: boolean; active: boolean } | undefined>;
  generateFromDescription: () => Promise<void>;
  generateDescriptions: (detailLevel?: string) => Promise<void>;
  generatePageDescription: (pageId: string, detailLevel?: string) => Promise<void>;
  regenerateRenovationPage: (pageId: string, keepLayout?: boolean) => Promise<void>;
  // 导出
  exportPPTX: (pageIds?: string[]) => Promise<void>;
  exportPDF: (pageIds?: string[]) => Promise<void>;
  exportEditablePPTX: (filename?: string, pageIds?: string[]) => Promise<void>;
}

export const useProjectStore = create<ProjectState>((set, get, store) => {
  let projectRequest: { id: string; signal?: AbortSignal } | undefined;
  const descriptionBatches = new Set<string>();
  // Same-project refreshes keep the guard. Reopening a project starts a new visit.
  function projectGuard() {
    function isCurrentProject(id: string) {
      const state = get();
      return state.isCurrentProject === isCurrentProject && state.currentProject?.id === id;
    }
    return isCurrentProject;
  }

  const pageEdits = createPageEdits(
    (projectId, saving, failed) => {
      const { currentProject, isSavingPages, pageSaveFailed } = get();
      if ((currentProject?.id || currentProject?.project_id) !== projectId) return;
      if (saving === isSavingPages && failed === pageSaveFailed) return;
      set({
        isSavingPages: saving, pageSaveFailed: failed,
        ...(failed && { error: t('store.saveFailed') }),
      });
    },
    async projectId => {
      const { currentProject, pageGeneratingTasks, syncProject } = get();
      if ((currentProject?.id || currentProject?.project_id) === projectId && !Object.keys(pageGeneratingTasks).length) {
        await syncProject(projectId);
      }
    }
  );

  return {
  // 初始状态
  currentProject: null,
  isCurrentProject: projectGuard(),
  isGlobalLoading: false,
  isSavingPages: false,
  pageSaveFailed: false,
  activeTaskId: null,
  taskProgress: null,
  error: null,
  ...createImageTasks(set, get, store),
  isOutlineStreaming: false,
  outlineStreamingProjectIds: [],
  outlinePreviewPages: null,
  isGeneratingDescriptions: false,
  ...createProjectTemplates(set, get, store),

  // Setters
  setCurrentProject: (project) => {
    const current = get().currentProject;
    const projectId = project?.id || project?.project_id;
    const next = project && pageEdits.merge(project);
    if (projectId && (current?.id || current?.project_id) === projectId) {
      set({ currentProject: next });
      return;
    }
    projectRequest = undefined;
    set({
      currentProject: next, isCurrentProject: projectGuard(),
      templateAssets: [], retainedTemplatePdfs: [], outlinePreviewPages: null,
      pageGeneratingTasks: {}, warningMessage: null,
      isGeneratingDescriptions: !!projectId && descriptionBatches.has(projectId),
      ...pageEdits.status(projectId),
    });
  },
  setGlobalLoading: (loading) => set({ isGlobalLoading: loading }),
  setError: (error) => set({ error }),

  // 初始化项目
  initializeProject: async (type, content, templateImage, templateStyle, referenceFileIds, aspectRatio) => {
    set({ isGlobalLoading: true, error: null });
    try {
      const request: any = {};
      const normalizedContent = typeof content === 'string' ? content.trim() : '';

      if (type === 'blank') {
        // 空白项目没有任何文本内容，必须显式声明类型
        request.creation_type = 'blank';
      } else if (type === 'idea') {
        request.idea_prompt = normalizedContent;
      } else if (type === 'outline') {
        request.outline_text = normalizedContent;
      } else if (type === 'description') {
        request.description_text = normalizedContent;
      }

      // 添加风格描述（如果有）
      if (templateStyle && templateStyle.trim()) {
        request.template_style = templateStyle.trim();
      }

      // 添加画面比例（如果有）
      if (aspectRatio) {
        request.image_aspect_ratio = aspectRatio;
      }

      // 1. 创建项目
      const response = await api.createProject(request);
      const projectId = response.data?.project_id;

      if (!projectId) {
        throw new Error(t('store.createNoId'));
      }

      // 2. 关联参考文件到项目（在生成之前，确保 AI 能读取参考文件）
      if (referenceFileIds && referenceFileIds.length > 0) {
        try {
          await Promise.all(
            referenceFileIds.map(fileId => api.associateFileToProject(fileId, projectId))
          );
          devLog(`[初始化项目] 已关联 ${referenceFileIds.length} 个参考文件`);
        } catch (error) {
          console.warn('[初始化项目] 关联参考文件失败:', error);
        }
      }

      // 3. 如果有模板图片，上传模板
      if (templateImage) {
        try {
          await api.uploadTemplate(projectId, templateImage);
        } catch (error) {
          console.warn('模板上传失败:', error);
          // 模板上传失败不影响项目创建，继续执行
        }
      }

      // 4. 获取完整项目信息。大纲/描述入口的 AI 生成由大纲页的 SSE 流程接管。
      const projectResponse = await api.getProject(projectId);
      const project = normalizeProject(projectResponse.data);

      if (project) {
        get().setCurrentProject(project);
        // 保存到 localStorage
        localStorage.setItem('currentProjectId', project.id!);
      }
    } catch (error: any) {
      set({ error: normalizeErrorMessage(error.message || t('store.createFailed')) });
      throw error;
    } finally {
      set({ isGlobalLoading: false });
    }
  },

  // 同步项目数据
  syncProject: async (projectId, signal) => {
    const { currentProject } = get();
    const currentId = currentProject?.id || currentProject?.project_id;
    const targetProjectId = projectId || currentId || localStorage.getItem('currentProjectId');

    if (!targetProjectId) {
      console.warn('syncProject: 没有可用的项目ID');
      return;
    }

    // Background refreshes of the outgoing project must not supersede a route change.
    if (projectRequest && !projectRequest.signal?.aborted && projectRequest.id !== targetProjectId &&
        (!projectId || targetProjectId === currentId) && !signal) return;
    const request = { id: targetProjectId, signal };
    projectRequest = request;
    try {
      const response = await (signal ? api.getProject(targetProjectId, signal) : api.getProject(targetProjectId));
      if (request !== projectRequest || signal?.aborted) return;
      if (response.data) {
        const project = normalizeProject(response.data);
        if (project.id !== targetProjectId) return;
        devLog('[syncProject] 同步项目数据:', {
          projectId: project.id,
          pagesCount: project.pages?.length || 0,
          status: project.status
        });
        get().setCurrentProject(project);
        // 确保 localStorage 中保存了项目ID
        localStorage.setItem('currentProjectId', project.id!);
      }
    } catch (error: any) {
      if (request !== projectRequest || signal?.aborted) return;
      // 提取更详细的错误信息
      let errorMessage = t('store.syncFailed');
      let shouldClearStorage = false;
      
      if (error.response) {
        // 服务器返回了错误响应
        const errorData = error.response.data;
        if (error.response.status === 404) {
          // 404错误：项目不存在，清除localStorage
          errorMessage = errorData?.error?.message || t('store.projectNotFound');
          shouldClearStorage = true;
        } else if (errorData?.error?.message) {
          // 从后端错误格式中提取消息
          errorMessage = errorData.error.message;
        } else if (errorData?.message) {
          errorMessage = errorData.message;
        } else if (errorData?.error) {
          errorMessage = typeof errorData.error === 'string' ? errorData.error : errorData.error.message || t('store.requestFailed');
        } else {
          errorMessage = t('store.requestFailedStatus', { status: error.response.status });
        }
      } else if (error.request) {
        // 请求已发送但没有收到响应
        errorMessage = t('store.networkError');
      } else if (error.message) {
        // 其他错误
        errorMessage = error.message;
      }
      
      // 如果项目不存在，清除localStorage并重置当前项目
      // 不显示错误toast，因为这通常是自动同步时发现的过期项目ID
      if (shouldClearStorage) {
        console.warn('[syncProject] 项目不存在，清除localStorage');
        localStorage.removeItem('currentProjectId');
        get().setCurrentProject(null);
      } else {
        set({ error: normalizeErrorMessage(errorMessage) });
      }
    } finally {
      if (projectRequest === request) projectRequest = undefined;
    }
  },

  updatePageLocal: (pageId, data, sourceProjectId) => {
    const { currentProject } = get();
    const currentId = currentProject?.id || currentProject?.project_id;
    const projectId = sourceProjectId || currentId;
    if (!projectId) return;
    if (currentProject && currentId === projectId) {
      if (!currentProject.pages.some(page => (page.id || page.page_id) === pageId)) return;
      const pages = currentProject.pages.map(page =>
        (page.id || page.page_id) === pageId ? { ...page, ...data } : page
      );
      set({ currentProject: { ...currentProject, pages } });
    }
    pageEdits.enqueue(projectId, pageId, data);
  },

  saveAllPages: async (projectId) => {
    const { currentProject } = get();
    const target = projectId || currentProject?.id || currentProject?.project_id;
    return target ? pageEdits.flush(target) : true;
  },

  // 重新排序页面
  reorderPages: async (newOrder) => {
    const { currentProject } = get();
    if (!currentProject) return;

    // 乐观更新
    const reorderedPages = newOrder
      .map((id) => currentProject.pages.find((p) => p.id === id))
      .filter(Boolean) as any[];

    set({
      currentProject: {
        ...currentProject,
        pages: reorderedPages,
      },
    });

    try {
      await api.updatePagesOrder(currentProject.id || currentProject.project_id, newOrder);
    } catch (error: any) {
      set({ error: error.message || t('store.updateOrderFailed') });
      // 失败后重新同步
      await get().syncProject();
    }
  },

  // 添加新页面
  addNewPage: async () => {
    const { currentProject } = get();
    if (!currentProject) return;

    try {
      const newPage = {
        outline_content: { title: t('store.newPage'), points: [] },
        order_index: currentProject.pages.length,
      };

      const response = await api.addPage(currentProject.id || currentProject.project_id, newPage);
      if (response.data) {
        await get().syncProject();
      }
    } catch (error: any) {
      set({ error: error.message || t('store.addPageFailed') });
    }
  },

  // 删除页面
  deletePageById: async (pageId) => {
    const { currentProject } = get();
    if (!currentProject) return;
    const projectId = currentProject.id || currentProject.project_id;

    try {
      const response = await api.deletePage(projectId, pageId);
      if (response.success === false) throw new Error(t('store.deletePageFailed'));
      pageEdits.discard(projectId, pageId);
      if (get().currentProject?.id === projectId) await get().syncProject(projectId);
    } catch (error: any) {
      if (get().currentProject?.id === projectId) set({ error: error.message || t('store.deletePageFailed') });
    }
  },

  // 启动异步任务
  startAsyncTask: async (apiCall) => {
    devLog('[异步任务] 启动异步任务...');
    set({ isGlobalLoading: true, error: null });
    try {
      const response = await apiCall();
      devLog('[异步任务] API响应:', response);
      
      // task_id 在 response.data 中
      const taskId = response.data?.task_id;
      if (taskId) {
        devLog('[异步任务] 收到task_id:', taskId, '开始轮询...');
        set({ activeTaskId: taskId });
        await get().pollTask(taskId);
      } else {
        console.warn('[异步任务] 响应中没有task_id，可能是同步操作:', response);
        // 同步操作完成后，刷新项目数据
        await get().syncProject();
        set({ isGlobalLoading: false });
      }
    } catch (error: any) {
      console.error('[异步任务] 启动失败:', error);
      set({ error: error.message || t('store.taskStartFailed'), isGlobalLoading: false });
      throw error;
    }
  },

  // 轮询任务状态
  pollTask: async (taskId) => {
    devLog(`[轮询] 开始轮询任务: ${taskId}`);
    const clearActiveTask = (error?: string) => {
      set(state => {
        if (state.activeTaskId !== taskId) return state;
        return {
          activeTaskId: null,
          taskProgress: null,
          isGlobalLoading: false,
          ...(error ? { error } : {}),
        };
      });
    };
    const projectId = get().currentProject?.id;
    if (!projectId) {
      console.warn('[轮询] 没有当前项目，停止轮询');
      clearActiveTask();
      return;
    }

    const stopIfInactive = () => {
      const { activeTaskId, currentProject } = get();
      if (activeTaskId !== taskId) return true;
      if (currentProject?.id === projectId) return false;
      clearActiveTask();
      return true;
    };

    const poll = async () => {
      if (stopIfInactive()) return;
      try {
        devLog(`[轮询] 查询任务状态: ${taskId}`);
        const response = await api.getTaskStatus(projectId, taskId);
        if (stopIfInactive()) return;
        const task = response.data;
        
        if (!task) {
          console.warn('[轮询] 响应中没有任务数据');
          clearActiveTask();
          return;
        }

        // 更新进度
        if (task.progress) {
          set({ taskProgress: task.progress });
        }

        devLog(`[轮询] Task ${taskId} 状态: ${task.status}`, task);

        // 检查任务状态
        if (task.status === 'COMPLETED') {
          devLog(`[轮询] Task ${taskId} 已完成，刷新项目数据`);
          
          // 如果是导出可编辑PPTX任务，检查是否有下载链接
          if (task.task_type === 'EXPORT_EDITABLE_PPTX' && task.progress) {
            const progress = typeof task.progress === 'string' 
              ? JSON.parse(task.progress) 
              : task.progress;
            
            const downloadUrl = progress?.download_url;
            if (downloadUrl) {
              devLog('[导出可编辑PPTX] 从任务响应中获取下载链接:', downloadUrl);
              // 延迟一下，确保状态更新完成后再打开下载链接
              setTimeout(() => {
                triggerDownload(downloadUrl);
              }, 500);
            } else {
              console.warn('[导出可编辑PPTX] 任务完成但没有下载链接');
            }
          }
          
          clearActiveTask();
          // 刷新项目数据
          await get().syncProject();
        } else if (task.status === 'FAILED') {
          console.error(`[轮询] Task ${taskId} 失败:`, task.error_message || task.error);
          clearActiveTask(normalizeErrorMessage(task.error_message || task.error || t('store.taskFailed')));
        } else if (task.status === 'PENDING' || task.status === 'PROCESSING' || task.status === 'RUNNING') {
          // 继续轮询（PENDING 或 PROCESSING）
          devLog(`[轮询] Task ${taskId} 处理中，2秒后继续轮询...`);
          setTimeout(poll, 2000);
        } else {
          // 未知状态，停止轮询
          console.warn(`[轮询] Task ${taskId} 未知状态: ${task.status}，停止轮询`);
          clearActiveTask(t('store.unknownTaskStatus', { status: task.status }));
        }
      } catch (error: any) {
        if (stopIfInactive()) return;
        console.error('任务轮询错误:', error);
        clearActiveTask(normalizeErrorMessage(error.message || t('store.taskQueryFailed')));
      }
    };

    await poll();
  },

  // 生成大纲（同步操作，不需要轮询）
  generateOutline: async () => {
    const { currentProject } = get();
    if (!currentProject) return;

    set({ isGlobalLoading: true, error: null });
    try {
      const response = await api.generateOutline(currentProject.id!);
      devLog('[生成大纲] API响应:', response);
      
      // 刷新项目数据，确保获取最新的大纲页面
      await get().syncProject();
      
      // 再次确认数据已更新
      const { currentProject: updatedProject } = get();
      devLog('[生成大纲] 刷新后的项目:', updatedProject?.pages.length, '个页面');
    } catch (error: any) {
      console.error('[生成大纲] 错误:', error);
      const message =
        error.response?.data?.error?.message ||
        error.response?.data?.message ||
        error.message ||
        t('store.generateOutlineFailed');
      set({ error: normalizeErrorMessage(message) });
      throw error;
    } finally {
      set({ isGlobalLoading: false });
    }
  },

  // 流式生成大纲（SSE，逐页渲染）
  generateOutlineStream: async (lockPageCount?: boolean) => {
    const { currentProject } = get();
    const projectId = currentProject?.id;
    if (!currentProject || !projectId) return;

    if (get().outlineStreamingProjectIds.includes(projectId)) return;

    const finishStream = () => {
      set((state) => {
        const outlineStreamingProjectIds = state.outlineStreamingProjectIds.filter((id) => id !== projectId);
        return {
          outlineStreamingProjectIds,
          isOutlineStreaming: outlineStreamingProjectIds.length > 0,
          ...(state.currentProject?.id === projectId && { outlinePreviewPages: null }),
        };
      });
    };
    const { isCurrentProject } = get();
    const isViewingTargetProject = () => isCurrentProject(projectId);

    set((state) => ({
      outlineStreamingProjectIds: [...state.outlineStreamingProjectIds, projectId],
      isOutlineStreaming: true,
      outlinePreviewPages: [],
      error: null,
    }));

    // Preview events have no persisted ID. Only a terminal snapshot can replace editable pages.
    let result: Parameters<api.OutlineStreamCallbacks['onDone']>[0] | undefined;
    const renderer = createStreamRenderer<api.OutlineStreamPage>(150, page => {
      const previews = get().outlinePreviewPages;
      if (previews && isViewingTargetProject()) set({ outlinePreviewPages: [...previews, page] });
    });

    try {
      await api.generateOutlineStream(projectId, {
        onPage: renderer.push,
        onDone: data => { result = data; },
        onError: message => {
          if (isViewingTargetProject()) set({ error: normalizeErrorMessage(message) });
        },
      }, undefined, lockPageCount);
      const doneData = result;
      if (doneData) {
        const { currentProject: proj } = get();
        if (proj && isViewingTargetProject()) {
          const normalized = normalizeProject({ ...proj, pages: doneData.pages });
          set({ currentProject: normalized });
        }
        devLog('[流式大纲] 完成:', doneData.total, '个页面');
        return { complete: doneData.complete ?? false, active: isViewingTargetProject() };
      } else {
        return { complete: false, active: isViewingTargetProject() };
      }
    } catch (error: any) {
      console.error('[流式大纲] 错误:', error);
      if (!isViewingTargetProject()) {
        // 已切换离开发起生成的项目：过期失败不再抛出，避免在后来打开的项目中弹提示
        return { complete: false, active: false };
      }
      set({ error: normalizeErrorMessage(error.message || t('store.generateOutlineFailed')) });
      throw error;
    } finally {
      renderer.cancel();
      const current = get();
      if (!isViewingTargetProject() && current.isCurrentProject(projectId) && !current.currentProject?.pages.length) {
        await current.syncProject(projectId);
      }
      finishStream();
    }
  },

  // 从描述生成大纲和页面描述（同步操作）
  generateFromDescription: async () => {
    const { currentProject } = get();
    if (!currentProject) return;

    set({ isGlobalLoading: true, error: null });
    try {
      const response = await api.generateFromDescription(currentProject.id!);
      devLog('[从描述生成] API响应:', response);
      
      // 刷新项目数据，确保获取最新的大纲和描述
      await get().syncProject();
      
      // 再次确认数据已更新
      const { currentProject: updatedProject } = get();
      devLog('[从描述生成] 刷新后的项目:', updatedProject?.pages.length, '个页面');
    } catch (error: any) {
      console.error('[从描述生成] 错误:', error);
      set({ error: error.message || t('store.generateFromDescFailed') });
      throw error;
    } finally {
      set({ isGlobalLoading: false });
    }
  },

  // 生成描述（根据设置选择流式或并行模式）
  generateDescriptions: async (detailLevel?: string) => {
    const { currentProject } = get();
    if (!currentProject || !currentProject.id) return;

    const projectId = currentProject.id;
    const isCurrent = () => get().currentProject?.id === projectId;
    if (descriptionBatches.has(projectId) || !currentProject.pages.some(page => page.id)) return;

    let streaming = true;
    try {
      const cached = sessionStorage.getItem('banana-settings');
      const mode = cached && JSON.parse(cached)?.description_generation_mode;
      if (mode) streaming = mode === 'streaming';
    } catch { /* Use the default mode when settings cannot be read. */ }

    const pages = currentProject.pages.map(page =>
      page.id ? { ...page, status: 'GENERATING_DESCRIPTION' as const } : page
    );
    descriptionBatches.add(projectId);
    function finishBatch() {
      descriptionBatches.delete(projectId);
      if (isCurrent()) set({ isGeneratingDescriptions: false });
    }
    set({ currentProject: { ...currentProject, pages }, isGeneratingDescriptions: true, error: null });

    if (streaming) {
      let result: Parameters<api.DescriptionStreamCallbacks['onDone']>[0] | undefined;
      const renderer = createStreamRenderer<api.DescriptionStreamEvent>(100, event => {
        const project = get().currentProject;
        if (project?.id !== projectId) return;
        const updated = project.pages.map(page => page.id !== event.page_id ? page : {
          ...page,
          status: 'DESCRIPTION_GENERATED' as const,
          description_content: { text: event.text, extra_fields: event.extra_fields },
        });
        set({ currentProject: pageEdits.merge({ ...project, pages: updated }) });
      });

      try {
        await api.generateDescriptionsStream(projectId, {
          onDescription: renderer.push,
          onDone: data => { result = data; },
          onError: message => {
            if (isCurrent()) set({ error: normalizeErrorMessage(message) });
          },
        }, undefined, detailLevel);
        const project = get().currentProject;
        if (project?.id !== projectId) return;
        if (result) {
          const updated = normalizeProject({ ...project, pages: result.pages });
          set({
            currentProject: pageEdits.merge(updated),
            ...(result.warning && { error: result.warning }),
          });
        } else {
          await get().syncProject();
        }
      } catch (error: any) {
        if (!isCurrent()) return;
        await get().syncProject();
        if (!isCurrent()) return;
        set({ error: normalizeErrorMessage(error.message || t('store.generateDescFailed')) });
        throw error;
      } finally {
        renderer.cancel();
        finishBatch();
      }
      return;
    }

    try {
      const response = await api.generateDescriptions(projectId, undefined, detailLevel);
      if (!isCurrent()) return;
      const taskId = response.data?.task_id;
      if (!taskId) throw new Error(t('store.noTaskId'));

      let pollErrors = 0;
      while (isCurrent()) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (!isCurrent()) return;
        let task: Task | undefined;
        try {
          task = (await api.getTaskStatus(projectId, taskId)).data;
          if (!task) throw new Error(t('store.taskQueryFailed'));
          pollErrors = 0;
        } catch (error) {
          if (++pollErrors >= 10) {
            throw error instanceof Error ? error : new Error(t('store.generateDescTimeout'));
          }
          continue;
        }
        if (!isCurrent()) return;
        if (task.status === 'FAILED') {
          throw new Error(task.error_message || task.error || t('store.generateDescFailed'));
        }
        await get().syncProject(projectId);
        if (!isCurrent()) return;
        if (task.status !== 'COMPLETED') continue;

        // A completed task may become visible before its final page updates.
        const latest = get().currentProject;
        const incomplete = latest?.pages.some(page =>
          page.status === 'GENERATING_DESCRIPTION' || (!page.description_content && page.status !== 'FAILED')
        );
        if (incomplete) {
          await new Promise(resolve => setTimeout(resolve, 500));
          if (isCurrent()) await get().syncProject(projectId);
        }
        return;
      }
    } catch (error: any) {
      if (!isCurrent()) return;
      await get().syncProject(projectId);
      if (!isCurrent()) return;
      set({ error: normalizeErrorMessage(error.message || t('store.startGenerationFailed')) });
      throw error;
    } finally {
      finishBatch();
    }
  },

  // 生成单页描述
  generatePageDescription: async (pageId: string, detailLevel?: string) => {
    const { currentProject } = get();
    if (!currentProject) return;

    // 如果该页面正在生成，不重复提交
    const targetPage = currentProject.pages.find((p) => p.id === pageId);
    if (targetPage?.status === 'GENERATING_DESCRIPTION') {
      devLog(`[生成描述] 页面 ${pageId} 正在生成中，跳过重复请求`);
      return;
    }

    set({ error: null });

    // 乐观更新：设置页面状态为 GENERATING_DESCRIPTION
    const updatedPages = currentProject.pages.map((page) =>
      page.id === pageId ? { ...page, status: 'GENERATING_DESCRIPTION' as const } : page
    );
    set({ currentProject: { ...currentProject, pages: updatedPages } });

    try {
      const response = await api.generatePageDescription(currentProject.id || currentProject.project_id, pageId, true, undefined, detailLevel);

      if (response.data) {
        const updatedPageData = response.data;
        const { currentProject: latestProject } = get();
        if (latestProject && latestProject.id === currentProject.id) {
          const newPages = latestProject.pages.map((page) =>
            page.id === pageId ? { ...page, ...updatedPageData } : page
          );
          set({ currentProject: { ...latestProject, pages: newPages } });
          devLog(`[生成描述] 页面 ${pageId} 描述已更新，数据来自 API 响应`);
        }
      }
    } catch (error: any) {
      // 恢复页面状态
      await get().syncProject();
      set({ error: normalizeErrorMessage(error.message || t('store.generateDescFailed')) });
      throw error;
    }
  },

  // 重新生成 PPT 翻新项目的单页（重新解析原 PDF 并提取内容）
  regenerateRenovationPage: async (pageId: string, keepLayout: boolean = false) => {
    const { currentProject } = get();
    if (!currentProject) return;

    // 如果该页面正在生成，不重复提交
    const targetPage = currentProject.pages.find((p) => p.id === pageId);
    if (targetPage?.status === 'GENERATING_DESCRIPTION') {
      devLog(`[PPT翻新] 页面 ${pageId} 正在生成中，跳过重复请求`);
      return;
    }

    set({ error: null });

    // 乐观更新：设置页面状态为 GENERATING_DESCRIPTION
    const updatedPages = currentProject.pages.map((page) =>
      page.id === pageId ? { ...page, status: 'GENERATING_DESCRIPTION' as const } : page
    );
    set({ currentProject: { ...currentProject, pages: updatedPages } });

    try {
      const response = await api.regenerateRenovationPage(currentProject.id || currentProject.project_id, pageId, keepLayout);

      if (response.data) {
        const updatedPageData = response.data;
        const { currentProject: latestProject } = get();
        if (latestProject && latestProject.id === currentProject.id) {
          const newPages = latestProject.pages.map((page) =>
            page.id === pageId ? { ...page, ...updatedPageData } : page
          );
          set({ currentProject: { ...latestProject, pages: newPages } });
          devLog(`[PPT翻新] 页面 ${pageId} 大纲和描述已更新`);
        }
      }
    } catch (error: any) {
      await get().syncProject();
      set({ error: normalizeErrorMessage(error.message || t('store.regenerateFailed')) });
      throw error;
    }
  },

  // 导出PPTX
  exportPPTX: async (pageIds?: string[]) => {
    const { currentProject } = get();
    if (!currentProject) return;

    set({ isGlobalLoading: true, error: null });
    try {
      const response = await api.exportPPTX(currentProject.id || currentProject.project_id, pageIds);
      // 优先使用相对路径，避免 Docker 环境下的端口问题
      const downloadUrl =
        response.data?.download_url || response.data?.download_url_absolute;

      if (!downloadUrl) {
        throw new Error(t('store.exportLinkFailed'));
      }

      const filename = downloadUrl.split('/').pop()?.split('?')[0] || 'presentation.pptx';
      // 使用浏览器或桌面原生保存对话框直接下载，避免 axios 受带宽和超时影响
      triggerDownload(downloadUrl, filename);
    } catch (error: any) {
      set({ error: error.message || t('store.exportFailed') });
    } finally {
      set({ isGlobalLoading: false });
    }
  },

  // 导出PDF
  exportPDF: async (pageIds?: string[]) => {
    const { currentProject } = get();
    if (!currentProject) return;

    set({ isGlobalLoading: true, error: null });
    try {
      const response = await api.exportPDF(currentProject.id || currentProject.project_id, pageIds);
      // 优先使用相对路径，避免 Docker 环境下的端口问题
      const downloadUrl =
        response.data?.download_url || response.data?.download_url_absolute;

      if (!downloadUrl) {
        throw new Error(t('store.exportLinkFailed'));
      }

      const filename = downloadUrl.split('/').pop()?.split('?')[0] || 'presentation.pdf';
      // 使用浏览器或桌面原生保存对话框直接下载，避免 axios 受带宽和超时影响
      triggerDownload(downloadUrl, filename);
    } catch (error: any) {
      set({ error: error.message || t('store.exportFailed') });
    } finally {
      set({ isGlobalLoading: false });
    }
  },

  // 导出可编辑PPTX（异步任务）
  exportEditablePPTX: async (filename?: string, pageIds?: string[]) => {
    const { currentProject, startAsyncTask } = get();
    if (!currentProject) return;

    try {
      devLog('[导出可编辑PPTX] 启动异步导出任务...');
      // startAsyncTask 中的 pollTask 会在任务完成时自动处理下载
      await startAsyncTask(() => api.exportEditablePPTX(currentProject.id || currentProject.project_id, filename, pageIds));
      devLog('[导出可编辑PPTX] 异步任务完成');
    } catch (error: any) {
      console.error('[导出可编辑PPTX] 导出失败:', error);
      set({ error: error.message || t('store.exportEditableFailed') });
    }
  },
};});
