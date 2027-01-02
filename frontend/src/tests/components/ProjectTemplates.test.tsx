import { act, renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/api/endpoints';
import { useProjectTemplates } from '@/components/template/useProjectTemplates';
import { useProjectStore } from '@/store/useProjectStore';
import type { TemplateAsset } from '@/types';

function openProject(id: string) {
  useProjectStore.getState().setCurrentProject({
    id, project_id: id, idea_prompt: id, status: 'DRAFT', pages: [], created_at: '', updated_at: '',
  });
}

function library(id: string) {
  const asset: TemplateAsset = {
    id, image_url: '/' + id + '.png', thumb_url: null, user_label: null, sort_order: 0,
    analysis_status: 'completed', analysis_json: null, analysis_notes: null, analysis_error: null,
    source: 'upload', user_edited_analysis: false,
  };
  return { data: { assets: [asset], retained_pdfs: [{ source_pdf_id: id, mtime: 1 }] } };
}

describe('project template requests', () => {
  afterEach(() => {
    act(() => useProjectStore.getState().setCurrentProject(null));
    vi.restoreAllMocks();
  });

  it('loads a fresh library when reopening A before its first request returns', async () => {
    let finish!: () => void;
    const pending = new Promise<ReturnType<typeof library>>(resolve => {
      finish = () => resolve(library('old-A'));
    });
    vi.spyOn(api, 'listTemplateAssets')
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(library('B'))
      .mockResolvedValueOnce(library('new-A'));

    openProject('A');
    const hook = renderHook(id => useProjectTemplates(id), {
      initialProps: 'A',
      wrapper: ({ children }) => <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>,
    });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(true));
    act(() => openProject('B'));
    hook.rerender('B');
    await waitFor(() => expect(hook.result.current.assets).toEqual(library('B').data.assets));
    expect(useProjectStore.getState().retainedTemplatePdfs).toEqual(library('B').data.retained_pdfs);
    act(() => openProject('A'));
    hook.rerender('A');
    await act(async () => { finish(); await pending; });
    await waitFor(() => expect(hook.result.current.assets).toEqual(library('new-A').data.assets));
    expect(useProjectStore.getState().retainedTemplatePdfs).toEqual(library('new-A').data.retained_pdfs);
  });

  it('keeps the new analysis pending when an older rename response arrives', async () => {
    openProject('slides');
    const store = useProjectStore.getState();
    const { assets, retained_pdfs } = library('cover').data;
    useProjectStore.setState({ templateAssets: assets, retainedTemplatePdfs: retained_pdfs });
    const renamed = { ...assets[0], user_label: 'Cover' };
    let finish!: () => void;
    vi.spyOn(api, 'updateTemplateAsset').mockImplementationOnce(() => new Promise(resolve => {
      finish = () => resolve({ data: { asset: renamed } });
    }));
    vi.spyOn(api, 'reanalyzeTemplateAsset').mockResolvedValueOnce({ data: { analyze_task_id: 'analysis' } });

    const saving = store.updateTemplateAsset('slides', 'cover', { user_label: 'Cover' });
    await store.reanalyzeTemplateAsset('slides', 'cover');
    finish();
    await saving;
    expect(useProjectStore.getState().templateAssets).toEqual([{ ...renamed, analysis_status: 'pending' }]);
    expect(useProjectStore.getState().retainedTemplatePdfs).toEqual(retained_pdfs);
  });
});
