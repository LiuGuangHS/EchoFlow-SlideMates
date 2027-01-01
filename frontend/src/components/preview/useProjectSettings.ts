import { useState } from 'react';
import { updateProject } from '@/api/endpoints';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Project } from '@/types';
import { previewI18n } from './previewI18n';

type Draft = Pick<Project,
  'image_aspect_ratio' | 'extra_requirements' | 'template_style' | 'export_extractor_method' |
  'export_inpaint_method' | 'export_allow_partial' | 'enable_icon_subject_extraction'
>;
type Section = 'aspectRatioSaved' | 'extraRequirementsSaved' | 'styleDescSaved' | 'exportSettingsSaved';

export function useProjectSettings(project: Project) {
  const projectId = project.id || project.project_id;
  const { show } = useToast();
  const t = useT(previewI18n);
  const [draft, setDraft] = useState<Draft>({});
  const [saving, setSaving] = useState<Section>();
  const settings = { ...project, ...draft };
  const ratio = settings.image_aspect_ratio || '16:9';
  const requirements = settings.extra_requirements || '';
  const style = settings.template_style || '';
  const exportOptions = {
    export_extractor_method: settings.export_extractor_method || 'hybrid',
    export_inpaint_method: settings.export_inpaint_method || 'hybrid',
    export_allow_partial: settings.export_allow_partial ?? false,
    enable_icon_subject_extraction: settings.enable_icon_subject_extraction ?? true,
  };

  function change(changes: Draft) {
    setDraft(current => ({ ...current, ...changes }));
  }

  async function save(section: Section, values: Draft) {
    if (saving) return false;
    setSaving(section);
    try {
      await updateProject(projectId, values);
      const store = useProjectStore.getState();
      if (store.currentProject?.id !== projectId) return false;
      await store.syncProject(projectId);
      if (useProjectStore.getState().currentProject?.id !== projectId) return false;

      // Keep edits made during the request, including changes on other tabs.
      setDraft(current => Object.fromEntries(Object.entries(current).filter(([key, value]) =>
        !(key in values) || value !== draft[key as keyof Draft]
      )));
      show({ message: t('slidePreview.' + section), type: 'success' });
      return true;
    } catch (error) {
      const detail = error instanceof Error ? error.message : t('slidePreview.unknownError');
      show({ message: t('slidePreview.saveFailed', { error: detail }), type: 'error' });
      return false;
    } finally {
      setSaving(undefined);
    }
  }

  return {
    ratio, requirements, style, exportOptions, change, saving,
    hasImages: project.pages.some(page => page.generated_image_path),
    saveRatio: () => save('aspectRatioSaved', { image_aspect_ratio: ratio }),
    saveRequirements: () => save('extraRequirementsSaved', { extra_requirements: requirements }),
    saveStyle: (value = style) => save('styleDescSaved', { template_style: value }),
    saveExport: () => save('exportSettingsSaved', exportOptions),
  };
}

export type ProjectSettings = ReturnType<typeof useProjectSettings>;
