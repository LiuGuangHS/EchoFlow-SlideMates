import { useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import useSWR from 'swr';
import { getSettings, updateSettings } from '@/api/endpoints';
import { useConfirm } from '@/components/shared/ConfirmDialog';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Project } from '@/types';
import { normalizeErrorMessage } from '@/utils';
import { isGeneratingImage } from '@/utils/projectUtils';
import { previewI18n } from './previewI18n';

export function usePreviewPreferences() {
  const t = useT(previewI18n);
  const { show } = useToast();
  const [enabled, setEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extraFields, setExtraFields] = useState<string[]>([]);
  const [imageFields, setImageFields] = useState<string[]>();
  const touched = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getSettings().then(({ data }) => {
      if (cancelled || !data) return;
      if (!touched.current) setEnabled(!!data.enable_image_quality_control);
      if (Array.isArray(data.description_extra_fields)) setExtraFields(data.description_extra_fields);
      if (Array.isArray(data.image_prompt_extra_fields)) setImageFields(data.image_prompt_extra_fields);
    }).catch(error => console.error('Could not load preview preferences', error));
    return () => { cancelled = true; };
  }, []);

  async function toggleQuality() {
    touched.current = true;
    setSaving(true);
    setEnabled(!enabled);
    try {
      const { data } = await updateSettings({ enable_image_quality_control: !enabled });
      if (data) {
        setEnabled(!!data.enable_image_quality_control);
        sessionStorage.setItem('banana-settings', JSON.stringify(data));
      }
      show({ message: t('preview.qualityControlSaved'), type: 'success' });
    } catch (error) {
      setEnabled(enabled);
      const detail = isAxiosError(error) && error.response?.data?.error?.message;
      show({
        message: t('preview.qualityControlSaveFailed') + ' · ' + (detail || (error instanceof Error ? error.message : t('slidePreview.unknownError'))),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  return { quality: { enabled, saving, onToggle: toggleQuality }, extraFields, imageFields };
}

export function useSlideGeneration(project: Project, selection?: Set<string>) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const batch = useConfirm();
  const resolution = useConfirm();
  const projectId = project.id || project.project_id;
  const generating = useProjectStore(state => state.pageGeneratingTasks);
  const generateImages = useProjectStore(state => state.generateImages);
  const generatePageImage = useProjectStore(state => state.generatePageImage);
  const warningMessage = useProjectStore(state => state.warningMessage);
  const checking = useRef(false);

  // A reopened project has server-side page statuses but no local task IDs.
  // Locally submitted jobs already refresh the whole project while polling.
  const resume = !Object.keys(generating).length && project.pages.some(isGeneratingImage);
  useSWR(resume ? ['pending-images', projectId] : null, async ([, id]) => {
    const store = useProjectStore.getState();
    if (store.currentProject?.id === id && !Object.keys(store.pageGeneratingTasks).length) {
      await store.syncProject(id);
    }
  }, { refreshInterval: 2000, revalidateOnMount: false });

  useEffect(() => {
    if (warningMessage) show({ message: warningMessage, type: 'warning', duration: 6000 });
  }, [warningMessage, show]);

  async function checkResolution(proceed: () => void) {
    if (checking.current) return;
    checking.current = true;
    const skip = localStorage.getItem('skip1KResolutionWarning') === 'true';
    const settings = skip ? undefined : await getSettings().catch(() => undefined);
    checking.current = false;
    if (useProjectStore.getState().currentProject?.id !== projectId) return;
    if (settings?.data?.image_resolution === '1K') {
      resolution.confirm(
        [t('preview.resolution1KWarningText'), t('preview.resolution1KWarningHint')].join(' '),
        remember => {
          if (remember) localStorage.setItem('skip1KResolutionWarning', 'true');
          proceed();
        },
        {
          title: t('preview.resolution1KWarning'),
          checkboxLabel: t('preview.dontShowAgain'),
          confirmText: t('preview.generateAnyway'),
        }
      );
    } else {
      proceed();
    }
  }

  async function run(pageId?: string, pageIds?: string[]) {
    if (!await useProjectStore.getState().saveAllPages(projectId)) return;
    if (useProjectStore.getState().currentProject?.id !== projectId) return;
    try {
      if (pageId) {
        await generatePageImage(pageId, true);
        show({ message: t('slidePreview.generationStarted'), type: 'success' });
      } else {
        await generateImages(pageIds);
      }
    } catch (error) {
      const data = isAxiosError(error) ? error.response?.data : undefined;
      const detail = data?.error?.message || data?.message || data?.error || (error instanceof Error && error.message);
      show({ message: normalizeErrorMessage(detail || t('preview.generationFailed')), type: 'error' });
    }
  }

  function generateAll() {
    const pages = project.pages.filter(page => !selection || selection.has(page.id || page.page_id));
    if (!pages.length) return;
    const ids = selection ? pages.map(page => page.id || page.page_id) : undefined;
    const submit = () => run(undefined, ids);
    return checkResolution(() => {
      if (pages.some(page => page.generated_image_path)) {
        batch.confirm(
          selection ? t('preview.confirmRegenerateSelected', { count: pages.length }) : t('preview.confirmRegenerateAll'),
          submit,
          { title: t('preview.confirmRegenerateTitle') }
        );
      } else {
        void submit();
      }
    });
  }

  function regenerate(pageId?: string) {
    if (!pageId) return;
    if (generating[pageId]) {
      show({ message: t('slidePreview.pageGenerating') });
      return;
    }
    return checkResolution(() => run(pageId));
  }

  return { regenerate, generateAll, generating, resolutionDialog: resolution.ConfirmDialog, batchDialog: batch.ConfirmDialog };
}
