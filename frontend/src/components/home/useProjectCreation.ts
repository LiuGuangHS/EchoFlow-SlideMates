import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import {
  associateFileToProject, associateMaterialsToProject, createPptRenovationProject,
  uploadTemplate, type ReferenceFile,
} from '@/api/endpoints';
import { useToast } from '@/components/shared/Toast';
import { resolveTemplateFile, type TemplateChoice } from '@/components/template/templateImages';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import { getMarkdownImages, persistedMarkdown } from '@/utils/markdownImages';
import type { CreationMode } from './useCreationDraft';

const labels = {
  zh: {
    createFailed: '项目创建失败',
    templateFailed: '加载模板失败，请重新选择或上传模板',
    uploadFailed: '已创建项目，模板上传失败，请在项目内重新选择',
    multiFailed: '切换到每页独立模板失败，请在项目内重试',
    linkFailed: '部分素材未能关联，请在项目内重新添加',
  },
  en: {
    createFailed: 'Failed to create project',
    templateFailed: 'Failed to load the template. Please select or upload it again.',
    uploadFailed: 'Your project was created. Select a template again to retry the upload.',
    multiFailed: 'Could not enable per-page templates. Please retry in the project.',
    linkFailed: 'Some materials could not be linked. Add them again in your project.',
  },
};

type Source =
  | { mode: 'ppt_renovation'; file: File; keepLayout: boolean }
  | { mode: Exclude<CreationMode, 'ppt_renovation'>; content: string; references: ReferenceFile[] }
  | { mode: 'blank' };

interface ProjectStyle {
  template: TemplateChoice | null;
  style: string;
  multi: boolean;
  ratio: string;
}

async function associateResources(projectId: string, content: string, files: ReferenceFile[]) {
  const urls = getMarkdownImages(content).map(image => image.url);
  const pending: Promise<unknown>[] = files
    .filter(file => file.parse_status !== 'completed')
    .map(file => associateFileToProject(file.id, projectId));
  if (urls.length) pending.push(associateMaterialsToProject(projectId, [...new Set(urls)]));
  return Promise.allSettled(pending);
}

export function useProjectCreation({ template, style, multi, ratio }: ProjectStyle, clearDraft: () => void) {
  const navigate = useNavigate();
  const t = useT(labels);
  const { show } = useToast();
  const initializeProject = useProjectStore(state => state.initializeProject);
  const switchTemplateMode = useProjectStore(state => state.switchTemplateMode);
  const loading = useProjectStore(state => state.isGlobalLoading);
  const [submitting, setSubmitting] = useState<Source['mode'] | null>(null);

  async function create(source: Source) {
    if (submitting || loading) return;
    setSubmitting(source.mode);
    try {
      const image = template && await resolveTemplateFile(template);
      if (template && !image) {
        show({ message: t('templateFailed'), type: 'error' });
        return;
      }

      const templateStyle = style.trim() || undefined;
      let projectId: string | undefined;
      if (source.mode === 'ppt_renovation') {
        const { data } = await createPptRenovationProject(source.file, { keepLayout: source.keepLayout, templateStyle });
        projectId = data?.project_id;
        if (!projectId) throw new Error(t('createFailed'));
        localStorage.setItem('currentProjectId', projectId);
        if (data?.task_id) localStorage.setItem('renovationTaskId', data.task_id);
        else localStorage.removeItem('renovationTaskId');
        if (image) {
          try {
            await uploadTemplate(projectId, image);
          } catch {
            show({ message: t('uploadFailed'), type: 'warning' });
          }
        }
      } else {
        const content = source.mode === 'blank' ? '' : persistedMarkdown(source.content);
        const files = source.mode === 'blank' ? [] : source.references;
        const ids = files.filter(file => file.parse_status === 'completed').map(file => file.id);
        await initializeProject(source.mode, content, image || undefined, templateStyle, ids.length ? ids : undefined, ratio);
        const project = useProjectStore.getState().currentProject;
        projectId = project?.id;
        if (!projectId) throw new Error(t('createFailed'));
        if (image && !project?.template_image_path) show({ message: t('uploadFailed'), type: 'warning' });
        const linked = await associateResources(projectId, content, files);
        if (linked.some(result => result.status === 'rejected')) {
          show({ message: t('linkFailed'), type: 'warning' });
        }
      }

      if (multi) {
        try {
          await switchTemplateMode(projectId, { mode: 'multi' });
        } catch {
          show({ message: t('multiFailed'), type: 'warning' });
        }
      }
      clearDraft();
      navigate(`/project/${projectId}/${source.mode === 'ppt_renovation' ? 'detail' : 'outline'}`);
    } catch (error) {
      const message = isAxiosError(error) ? error.response?.data?.error?.message : undefined;
      show({ message: message || (error instanceof Error && error.message) || t('createFailed'), type: 'error' });
    } finally {
      setSubmitting(null);
    }
  }

  return { create, submitting, busy: loading || submitting !== null };
}
