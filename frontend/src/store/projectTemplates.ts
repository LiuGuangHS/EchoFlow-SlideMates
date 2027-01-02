import type { StateCreator } from 'zustand';
import * as api from '@/api/endpoints';
import type { Page, RetainedTemplatePdf, Task, TemplateAsset } from '@/types';
import { getT } from '@/utils/i18nHelper';
import type { ProjectState } from './useProjectStore';

const t = getT({
  zh: { failed: '模板处理失败' },
  en: { failed: 'Template processing failed' },
});

export interface ProjectTemplates {
  templateAssets: TemplateAsset[];
  retainedTemplatePdfs: RetainedTemplatePdf[];
  loadTemplateAssets: (projectId: string) => Promise<TemplateAsset[]>;
  uploadTemplateAsset: (...args: Parameters<typeof api.uploadTemplateAsset>) => Promise<TemplateAsset>;
  uploadTemplatePdf: (projectId: string, file: File) => Promise<string>;
  resplitTemplatePdf: (projectId: string, sourcePdfId: string) => Promise<string>;
  updateTemplateAsset: (...args: Parameters<typeof api.updateTemplateAsset>) => Promise<TemplateAsset>;
  deleteTemplateAsset: (projectId: string, assetId: string) => Promise<string[]>;
  reanalyzeTemplateAsset: (projectId: string, assetId: string) => Promise<string>;
  updatePageTemplate: (...args: Parameters<typeof api.updatePageTemplate>) => Promise<void>;
  switchTemplateMode: (...args: Parameters<typeof api.switchTemplateMode>) => Promise<void>;
  switchTemplateModeWithUpload: (projectId: string, file: File, unifiedStyleText?: string) => Promise<void>;
  autoMatchAll: (...args: Parameters<typeof api.autoMatchAllTemplates>) => Promise<string>;
  autoMatchPage: (projectId: string, pageId: string) => Promise<string>;
  pollTemplateTask: (taskId: string, projectId: string, onProgress?: (task: Task) => void) => Promise<Task>;
}

export const createProjectTemplates: StateCreator<ProjectState, [], [], ProjectTemplates> = (set, get) => {
  let libraryRequest = 0;
  const isCurrent = (projectId: string) => get().currentProject?.id === projectId;

  async function loadTemplateAssets(projectId: string): Promise<TemplateAsset[]> {
    const { isCurrentProject } = get();
    if (!isCurrentProject(projectId)) return [];
    const request = ++libraryRequest;
    const before = get().templateAssets;
    const { data } = await api.listTemplateAssets(projectId);
    if (!isCurrentProject(projectId) || request !== libraryRequest) return [];
    // A mutation completed during the read. Get the new list, including the retained PDFs.
    if (before !== get().templateAssets) return loadTemplateAssets(projectId);
    if (!data?.assets) throw new Error(t('failed'));
    set({ templateAssets: data.assets, retainedTemplatePdfs: data.retained_pdfs || [] });
    return data.assets;
  }

  function addAsset(asset: TemplateAsset) {
    const { templateAssets } = get();
    if (!templateAssets.some(item => item.id === asset.id)) {
      set({ templateAssets: [...templateAssets, asset] });
    }
  }

  function patchPages(ids: Set<string>, patch: Partial<Page>) {
    const { currentProject, setCurrentProject } = get();
    if (!currentProject || !ids.size) return;
    setCurrentProject({
      ...currentProject,
      pages: currentProject.pages.map(page => ids.has(page.id || page.page_id)
        ? { ...page, ...patch, id: page.id, page_id: page.page_id }
        : page),
    });
  }

  async function pollTemplateTask(taskId: string, projectId: string, onProgress?: (task: Task) => void) {
    // Analysis, PDF splitting and matching can run alongside the main generation task.
    let consecutiveErrors = 0;
    for (let attempt = 0; attempt < 450; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 2000));
      if (!isCurrent(projectId)) throw new Error('Project changed, polling stopped');
      let task: Task | undefined;
      try {
        task = (await api.getTaskStatus(projectId, taskId)).data;
        consecutiveErrors = 0;
      } catch (error) {
        if (++consecutiveErrors >= 5) throw error;
        continue;
      }
      if (!isCurrent(projectId)) throw new Error('Project changed, polling stopped');
      if (!task) continue;
      onProgress?.(task);
      if (task.status === 'COMPLETED') return task;
      if (task.status === 'FAILED') throw new Error(task.error_message || task.error || t('failed'));
    }
    throw new Error(t('failed'));
  }

  return {
    templateAssets: [],
    retainedTemplatePdfs: [],
    loadTemplateAssets,
    pollTemplateTask,

    async uploadTemplateAsset(projectId, file, options) {
      const { data } = await api.uploadTemplateAsset(projectId, file, options);
      if (!data?.asset) throw new Error(t('failed'));
      if (!isCurrent(projectId)) return data.asset;
      addAsset(data.asset);
      if (data.analyze_task_id) {
        // A failed analysis also needs a refresh so its error is visible on the card.
        const refresh = () => loadTemplateAssets(projectId).catch(() => undefined);
        void pollTemplateTask(data.analyze_task_id, projectId).then(refresh, refresh);
      }
      if (options?.bindToPageId) {
        patchPages(new Set([options.bindToPageId]), {
          template_asset_id: data.asset.id, template_selection_source: 'manual',
          template_match_reason: null, template_match_confidence: null,
        });
      }
      return data.asset;
    },

    async uploadTemplatePdf(projectId, file) {
      const { data } = await api.uploadTemplatePdf(projectId, file);
      if (!data?.task_id) throw new Error(t('failed'));
      return data.task_id;
    },

    async resplitTemplatePdf(projectId, sourcePdfId) {
      const { data } = await api.resplitTemplatePdf(projectId, sourcePdfId);
      if (!data?.task_id) throw new Error(t('failed'));
      return data.task_id;
    },

    async updateTemplateAsset(projectId, assetId, patch) {
      const { isCurrentProject } = get();
      const { data } = await api.updateTemplateAsset(projectId, assetId, patch);
      if (!data?.asset || data.asset.id !== assetId) throw new Error(t('failed'));
      if (isCurrentProject(projectId)) {
        // A rename receipt may predate a new analysis. Apply only the fields saved by this PATCH.
        const fields: Partial<TemplateAsset> = {};
        for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
          Object.assign(fields, { [key]: data.asset[key] });
        }
        if ('analysis_json' in patch) fields.user_edited_analysis = data.asset.user_edited_analysis;
        set(state => ({
          templateAssets: state.templateAssets.map(asset => asset.id === assetId ? { ...asset, ...fields } : asset),
        }));
      }
      return data.asset;
    },

    async deleteTemplateAsset(projectId, assetId) {
      const { data } = await api.deleteTemplateAsset(projectId, assetId);
      const cleared = data?.cleared_page_ids || [];
      if (!isCurrent(projectId)) return cleared;
      set(state => ({ templateAssets: state.templateAssets.filter(asset => asset.id !== assetId) }));
      patchPages(new Set(cleared), {
        template_asset_id: null, template_selection_source: null,
        template_match_reason: null, template_match_confidence: null,
      });
      return cleared;
    },

    async reanalyzeTemplateAsset(projectId, assetId) {
      const { data } = await api.reanalyzeTemplateAsset(projectId, assetId);
      if (!data?.analyze_task_id) throw new Error(t('failed'));
      if (isCurrent(projectId)) {
        set(state => ({
          templateAssets: state.templateAssets.map(asset => asset.id === assetId
            ? { ...asset, analysis_status: 'pending', analysis_error: null } : asset),
        }));
      }
      return data.analyze_task_id;
    },

    async updatePageTemplate(projectId, pageId, patch) {
      const { data } = await api.updatePageTemplate(projectId, pageId, patch);
      if (isCurrent(projectId) && data?.page) patchPages(new Set([pageId]), data.page);
    },

    async switchTemplateMode(projectId, payload) {
      await api.switchTemplateMode(projectId, payload);
      if (isCurrent(projectId)) await get().syncProject(projectId);
    },

    async switchTemplateModeWithUpload(projectId, file, unifiedStyleText) {
      const { data } = await api.switchTemplateModeSingleWithUpload(projectId, file, unifiedStyleText);
      if (!isCurrent(projectId)) return;
      if (data?.asset) addAsset(data.asset);
      await get().syncProject(projectId);
    },

    async autoMatchAll(projectId, options) {
      const { data } = await api.autoMatchAllTemplates(projectId, options);
      if (!data?.task_id) throw new Error(t('failed'));
      return data.task_id;
    },

    async autoMatchPage(projectId, pageId) {
      const { data } = await api.autoMatchPageTemplate(projectId, pageId);
      if (!data?.task_id) throw new Error(t('failed'));
      return data.task_id;
    },
  };
};
