import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { OutlineList } from '@/components/outline/OutlineList';
import { useProjectStore } from '@/store/useProjectStore';
import * as api from '@/api/endpoints';
import type { Page, Project } from '@/types';

vi.mock('@/hooks/useT', () => ({ useT: () => (key: string) => key }));

const page: Page = {
  page_id: 'p1', order_index: 0, status: 'DRAFT', outline_content: { title: 'Original', points: [] },
};

describe('outline editing', () => {
  afterAll(() => { vi.restoreAllMocks(); });
  afterEach(() => {
    act(() => useProjectStore.getState().setCurrentProject(null));
  });

  it.each([undefined, 'Introduction'])('saves a title with the chapter cleared from %s', async part => {
    const saved = { ...page, part };
    const project: Project = {
      id: 'slides', project_id: 'slides', idea_prompt: '', status: 'DRAFT', pages: [saved], created_at: '', updated_at: '',
    };
    vi.spyOn(api, 'getProject').mockResolvedValue({ success: true, data: project });
    vi.spyOn(api, 'updatePageOutline').mockImplementation(async (_, __, outline) => {
      saved.outline_content = outline;
      return { success: true, data: saved };
    });
    vi.spyOn(api, 'updatePage').mockImplementation(async (_, __, changes) => {
      const body = JSON.parse(JSON.stringify(changes));
      if (!Object.keys(body).length) throw new Error('Request body is required');
      Object.assign(saved, body);
      return { success: true, data: saved };
    });

    const store = useProjectStore.getState();
    store.setCurrentProject(project);
    render(<OutlineList projectId="slides" pages={project.pages} streaming={false} refining={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'common.edit' }));
    fireEvent.change(screen.getByDisplayValue('Original'), { target: { value: 'Updated' } });
    fireEvent.change(screen.getByPlaceholderText('outlineCard.chapter'), { target: { value: ' ' } });
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
    await act(async () => { expect(await store.saveAllPages()).toBe(true); });
    expect(saved.outline_content?.title).toBe('Updated');
    expect(saved.part || '').toBe('');
  });

  it('prevents edits and deletion until streamed cards have persistent IDs', () => {
    const props = { projectId: 'slides', refining: false };
    const preview = { ...page, page_id: 'streaming-0' };
    const { rerender } = render(<OutlineList {...props} streaming pages={[preview]} />);
    expect(screen.getByRole('heading', { name: 'Original' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'common.edit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'common.delete' })).toBeDisabled();
    rerender(<OutlineList {...props} streaming={false} pages={[page]} />);
    expect(screen.getByRole('button', { name: 'common.edit' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'common.delete' })).toBeEnabled();
  });
});
