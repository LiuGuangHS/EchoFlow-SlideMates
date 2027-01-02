import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/api/endpoints';
import { Home } from '@/pages/Home';

function renderHome() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <TooltipProvider><Home /></TooltipProvider>
      </MemoryRouter>
    </SWRConfig>
  );
}

function documentFile(id: string): api.ReferenceFile {
  return {
    id, filename: id + '.pdf', project_id: null, file_size: 100, file_type: 'application/pdf',
    parse_status: 'completed', markdown_content: '', error_message: null, created_at: '', updated_at: '',
  };
}

describe('home attachments', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.spyOn(api, 'listUserTemplates').mockResolvedValue({ data: { templates: [] } });
  });
  afterAll(() => { vi.restoreAllMocks(); });

  it('keeps a dropped document selected when the reopened file list is stale', async () => {
    const first = documentFile('first');
    const second = documentFile('second');
    vi.spyOn(api, 'listProjects').mockResolvedValue({ data: { projects: [], total: 0 } });
    vi.spyOn(api, 'listProjectReferenceFiles')
      .mockResolvedValueOnce({ data: { files: [second] } })
      .mockResolvedValue({ data: { files: [first, second] } });
    vi.spyOn(api, 'uploadReferenceFile').mockResolvedValue({ data: { file: first } });
    renderHome();
    const pick = screen.getByRole('button', { name: /选择参考文件|Select reference file/ });
    fireEvent.click(pick);
    await screen.findByRole('checkbox', { name: second.filename });
    fireEvent.click(screen.getByRole('button', { name: /取消|Cancel/ }));
    const file = new File(['content'], first.filename, { type: 'application/pdf' });
    fireEvent.drop(screen.getByRole('textbox'), { dataTransfer: { files: [file], types: ['Files'] } });
    await screen.findByTitle(first.filename);

    fireEvent.click(pick);
    const dialog = within(await screen.findByRole('dialog'));
    expect(await dialog.findByRole('checkbox', { name: first.filename })).toBeChecked();
    fireEvent.click(dialog.getByRole('checkbox', { name: second.filename }));
    fireEvent.click(dialog.getByRole('button', { name: /确定|Confirm/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByTitle(first.filename)).toBeVisible();
    expect(screen.getByTitle(second.filename)).toBeVisible();
  });

  it('shows both the uploaded and existing templates when the first list resolves late', async () => {
    const old = { template_id: 'old', name: 'Old template', template_image_url: '/old.png' };
    const added = { template_id: 'new', name: 'New template', template_image_url: '/new.png' };
    let finish!: () => void;
    const pending = new Promise<Awaited<ReturnType<typeof api.listUserTemplates>>>(resolve => {
      finish = () => resolve({ data: { templates: [old] } });
    });
    vi.mocked(api.listUserTemplates)
      .mockReturnValueOnce(pending)
      .mockResolvedValue({ data: { templates: [added, old] } });
    vi.spyOn(api, 'uploadUserTemplate').mockResolvedValue({ data: added });
    const { container } = renderHome();
    const input = container.querySelector('fieldset input[type="file"]')!;
    fireEvent.change(input, { target: { files: [new File(['image'], 'new.png', { type: 'image/png' })] } });
    await screen.findByAltText('New template');
    await act(async () => { finish(); await pending; });
    expect(await screen.findByAltText('Old template')).toBeVisible();
    expect(screen.getAllByAltText('New template')).toHaveLength(1);
  });

  it('submits a previously entered style together with the chosen template image', async () => {
    const template = { template_id: 't', name: 'Business', template_image_url: '/template.png' };
    vi.mocked(api.listUserTemplates).mockResolvedValue({ data: { templates: [template] } });
    vi.spyOn(api, 'listUserStyleTemplates').mockResolvedValue({ data: { templates: [] } });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('image', { headers: { 'Content-Type': 'image/png' } }));
    const project = {
      project_id: 'styled', status: 'DRAFT' as const, pages: [], idea_prompt: '', created_at: '', updated_at: '',
      template_image_url: template.template_image_url,
    };
    const create = vi.spyOn(api, 'createProject').mockResolvedValue({ data: project });
    const upload = vi.spyOn(api, 'uploadTemplate').mockResolvedValue({ data: template });
    vi.spyOn(api, 'getProject').mockResolvedValue({ data: project });
    renderHome();
    const textStyle = screen.getByRole('checkbox', { name: /使用文字描述风格|Use text description/ });
    fireEvent.click(textStyle);
    const style = await screen.findByPlaceholderText(/描述您想要的|Describe your desired/);
    fireEvent.change(style, { target: { value: 'Blue and white' } });
    fireEvent.click(textStyle);
    fireEvent.click(await screen.findByRole('button', { name: 'Business' }));
    fireEvent.click(screen.getByRole('button', { name: /从空白项目开始|blank project/i }));
    await waitFor(() => expect(upload).toHaveBeenCalledWith('styled', expect.any(File)));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ template_style: 'Blue and white' }));
  });
});
