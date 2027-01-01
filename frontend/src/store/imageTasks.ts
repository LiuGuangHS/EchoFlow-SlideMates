import type { StateCreator } from 'zustand';
import * as api from '@/api/endpoints';
import type { ApiResponse, Task } from '@/types';
import { normalizeErrorMessage } from '@/utils';
import { getT } from '@/utils/i18nHelper';
import { isGeneratingImage } from '@/utils/projectUtils';
import type { ProjectState } from './useProjectStore';

const t = getT({
  zh: { failed: '图片生成失败' },
  en: { failed: 'Image generation failed' },
});

export interface ImageTasks {
  pageGeneratingTasks: Record<string, string>;
  warningMessage: string | null;
  generatePageImage: (pageId: string, forceRegenerate?: boolean) => Promise<void>;
  generateImages: (pageIds?: string[]) => Promise<void>;
  editPageImage: (pageId: string, prompt: string, context?: Parameters<typeof api.editPageImage>[3]) => Promise<void>;
  pollImageTask: (taskId: string, pageIds: string[]) => void;
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const createImageTasks: StateCreator<ProjectState, [], [], ImageTasks> = (set, get) => {
  // Reserve each page during submission, before the server has assigned a task ID.
  const submitting = new Set<string>();

  async function submit(
    requestedIds: string[] | undefined,
    request: (projectId: string, ids?: string[]) => Promise<ApiResponse>
  ) {
    const { currentProject, pageGeneratingTasks } = get();
    if (!currentProject) return;
    const projectId = currentProject.id || currentProject.project_id;
    const requested = requestedIds && new Set(requestedIds);
    const ids = currentProject.pages.filter(page => {
      const id = page.id || page.page_id;
      return (!requested || requested.has(id)) && !submitting.has(id) && !pageGeneratingTasks[id] && !isGeneratingImage(page);
    }).map(page => page.id || page.page_id);
    if (!ids.length) return;

    ids.forEach(id => submitting.add(id));
    set({ error: null, warningMessage: null });
    try {
      const all = !requested && ids.length === currentProject.pages.length;
      const response = await request(projectId, all ? undefined : ids);
      if (get().currentProject?.id !== projectId) return;
      const taskId = response.data?.task_id;
      if (taskId) {
        const tasks = { ...get().pageGeneratingTasks };
        for (const id of ids) tasks[id] = taskId;
        set({ pageGeneratingTasks: tasks });
      }
      await get().syncProject(projectId);
      if (taskId && get().currentProject?.id === projectId) get().pollImageTask(taskId, ids);
    } catch (error) {
      if (get().currentProject?.id !== projectId) return;
      await get().syncProject(projectId);
      throw error;
    } finally {
      ids.forEach(id => submitting.delete(id));
    }
  }

  function pollImageTask(taskId: string, pageIds: string[]) {
    const projectId = get().currentProject?.id;

    function release(ids: string[]) {
      const tasks = { ...get().pageGeneratingTasks };
      const owned = ids.filter(id => tasks[id] === taskId);
      if (!owned.length) return;
      for (const id of owned) delete tasks[id];
      set({ pageGeneratingTasks: tasks });
    }

    function active() {
      const { currentProject, pageGeneratingTasks } = get();
      return !!projectId && currentProject?.id === projectId && pageIds.some(id => pageGeneratingTasks[id] === taskId);
    }

    async function poll() {
      if (!projectId) return;
      let errors = 0;
      while (active()) {
        let task: Task | undefined;
        try {
          task = (await api.getTaskStatus(projectId, taskId)).data;
          errors = 0;
        } catch {
          if (++errors >= 3) return;
          await delay(2000);
          continue;
        }
        if (!task || !active()) return;
        const warning = task.progress?.warning_message;
        if (warning && get().warningMessage !== warning) set({ warningMessage: warning });
        if (task.status === 'FAILED') {
          set({ error: normalizeErrorMessage(task.error_message || task.error || t('failed')) });
          await get().syncProject(projectId);
          return;
        }
        if (task.status === 'COMPLETED') {
          // A slide may be committed slightly later than the task status.
          for (let attempt = 0; attempt <= 5 && active(); attempt++) {
            await get().syncProject(projectId);
            if (!active()) return;
            const waiting = get().currentProject?.pages.some(page =>
              get().pageGeneratingTasks[page.id || page.page_id] === taskId &&
              page.status !== 'FAILED' && (!page.generated_image_path || isGeneratingImage(page))
            );
            if (!waiting || attempt === 5) return;
            await delay(1000);
          }
          return;
        }
        if (!['PENDING', 'PROCESSING', 'RUNNING'].includes(task.status)) return;
        await get().syncProject(projectId);
        if (!active()) return;
        const { currentProject, pageGeneratingTasks } = get();
        const owned = currentProject?.pages.filter(page => pageGeneratingTasks[page.id || page.page_id] === taskId);
        if (!owned?.length) return;
        const finished = owned.filter(page => page.status === 'COMPLETED' || page.status === 'FAILED');
        // The last image can be committed before the task publishes its warning or failure.
        // Keep ownership until the terminal response, releasing earlier slides as they finish.
        if (finished.length < owned.length) release(finished.map(page => page.id || page.page_id));
        await delay(2000);
      }
    }

    void poll().finally(() => release(pageIds));
  }

  return {
    pageGeneratingTasks: {},
    warningMessage: null,
    pollImageTask,
    generateImages: ids => submit(ids, (projectId, available) => api.generateImages(projectId, undefined, available)),
    generatePageImage: (id, force = false) => submit([id], projectId => api.generatePageImage(projectId, id, force)),
    editPageImage: (id, prompt, context) => submit([id], projectId => api.editPageImage(projectId, id, prompt, context)),
  };
};
