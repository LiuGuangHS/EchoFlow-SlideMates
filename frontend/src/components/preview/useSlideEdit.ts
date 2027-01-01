import { useEffect, useState } from 'react';
import { useEventListener, useMediaQuery } from 'usehooks-ts';
import type { Material } from '@/api/endpoints';
import { materialUrlToFile } from '@/components/shared/MaterialSelector';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import { DESKTOP_PREVIEW } from './usePreviewLayout';
import { previewI18n } from './previewI18n';

interface EditDraft {
  prompt: string;
  useTemplate: boolean;
  descImageUrls: string[];
  files: File[];
}
const emptyDraft: EditDraft = { prompt: '', useTemplate: false, descImageUrls: [], files: [] };

interface EditSession {
  pageId: string;
  inline: boolean;
}

export function useSlideEdit(pageId?: string) {
  const { show } = useToast();
  const t = useT(previewI18n);
  const editPageImage = useProjectStore(state => state.editPageImage);
  const desktop = useMediaQuery(DESKTOP_PREVIEW);
  const [session, setSession] = useState<EditSession>();
  const [drafts, setDrafts] = useState<Record<string, EditDraft>>({});
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [picking, setPicking] = useState(false);
  const active = !!session && session.pageId === pageId;
  const inline = active && session.inline;
  const draft = (pageId && drafts[pageId]) || emptyDraft;
  const submitting = !!pageId && pending.has(pageId);

  function begin(id: string) {
    setSession({ pageId: id, inline: desktop });
  }

  function close() {
    setPicking(false);
    setSession(current => current === session ? undefined : current);
  }

  useEffect(() => {
    if (!active || (inline && !desktop)) close();
  }, [active, inline, desktop]);

  useEventListener('keydown', event => {
    if (inline && event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[role="dialog"]')) {
      close();
    }
  });

  // Async crops and library downloads always attach to their originating slide.
  function change(update: Partial<EditDraft> | ((current: EditDraft) => Partial<EditDraft>)) {
    if (!pageId) return;
    setDrafts(previous => {
      const current = previous[pageId] || emptyDraft;
      const changes = typeof update === 'function' ? update(current) : update;
      return { ...previous, [pageId]: { ...current, ...changes } };
    });
  }

  function addFiles(files: File[]) {
    if (files.length) change(current => ({ files: [...current.files, ...files] }));
  }

  async function addMaterials(materials: Material[]) {
    try {
      const files = await Promise.all(materials.map(material => materialUrlToFile(material)));
      addFiles(files);
      show({ message: t('slidePreview.materialsAdded', { count: files.length }), type: 'success' });
    } catch (error) {
      const detail = error instanceof Error ? error.message : t('slidePreview.unknownError');
      show({ message: t('slidePreview.loadMaterialFailed', { error: detail }), type: 'error' });
    }
  }

  async function submit() {
    if (!pageId || !draft.prompt.trim() || !active || submitting) return;
    const { currentProject, saveAllPages } = useProjectStore.getState();
    const projectId = currentProject?.id;
    if (!projectId) return;
    setPending(previous => new Set(previous).add(pageId));
    try {
      if (!await saveAllPages(projectId) || useProjectStore.getState().currentProject?.id !== projectId) return;
      await editPageImage(pageId, draft.prompt, {
        useTemplate: draft.useTemplate,
        descImageUrls: draft.descImageUrls,
        uploadedFiles: draft.files.length ? draft.files : undefined,
      });
      setSession(current => current === session ? undefined : current);
    } catch (error) {
      const message = error instanceof Error ? error.message : t('preview.generationFailed');
      show({ type: 'error', message });
    } finally {
      setPending(previous => {
        const next = new Set(previous);
        next.delete(pageId);
        return next;
      });
    }
  }

  return { draft, inline, modal: active && !inline, begin, close, change, addFiles, picking, setPicking, addMaterials, submit, submitting };
}

export type SlideEdit = ReturnType<typeof useSlideEdit>;
