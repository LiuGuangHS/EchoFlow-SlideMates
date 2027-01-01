import { useEffect, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Download, FileText, Film, Image, ListChecks, Loader2, Presentation, TextCursorInput } from 'lucide-react';
import { getSettings } from '@/api/endpoints';
import { Button } from '@/components/shared/Button';
import { ExportTasksPanel } from '@/components/shared/ExportTasksPanel';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { isExportActive, useExportTasksStore } from '@/store/useExportTasksStore';
import type { Project } from '@/types';
import { EditablePptxDialog } from './EditablePptxDialog';
import { PptxExportDialog } from './PptxExportDialog';
import { VideoExportDialog, type VoiceSettings } from './VideoExportDialog';
import { useSlideExport, type ExportRequest } from './useSlideExport';
import { previewI18n } from './previewI18n';

const formats = [
  { type: 'pptx', label: 'exportPptx', icon: Presentation },
  { type: 'editable-pptx', label: 'exportEditablePptx', icon: TextCursorInput },
  { type: 'pdf', label: 'exportPdf', icon: FileText },
  { type: 'images', label: 'exportImages', icon: Image },
] as const;

interface PreviewExportProps {
  project: Project;
  selection?: Set<string>;
}

export function PreviewExport({ project, selection }: PreviewExportProps) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const projectId = project.id || project.project_id;
  const tasks = useExportTasksStore(state => state.tasks).filter(task => task.projectId === projectId);
  const active = tasks.some(isExportActive);
  const [panel, setPanel] = useState<'menu' | 'tasks' | 'pptx' | 'editable-pptx' | null>(null);
  const [videoSettings, setVideoSettings] = useState<VoiceSettings | null>(null);
  const [preparing, setPreparing] = useState(false);
  const settingsRequest = useRef(0);

  const pages = project.pages.filter(page => !selection || selection.has(page.id || page.page_id));
  const missingImages = pages.filter(page => !page.generated_image_path).length;
  const missingTip = missingImages ? t('preview.disabledExportTip', { count: missingImages }) : undefined;
  const pageIds = selection ? pages.map(page => page.id || page.page_id) : undefined;
  const selectedNumbers = selection
    ? project.pages.flatMap((page, index) => selection.has(page.id || page.page_id) ? [index + 1] : [])
    : [];
  const topic = project.idea_prompt?.trim() || project.pages.find(page => page.outline_content?.title)?.outline_content?.title || '';
  const startExport = useSlideExport(projectId, pageIds);

  useEffect(() => () => { settingsRequest.current++; }, []);

  function closePanel() {
    settingsRequest.current++;
    setPreparing(false);
    setPanel(null);
    setVideoSettings(null);
  }

  function submit(request: ExportRequest) {
    closePanel();
    void startExport(request);
  }

  async function prepareVideo() {
    const current = ++settingsRequest.current;
    setPreparing(true);
    try {
      const result = await getSettings();
      if (current !== settingsRequest.current) return;
      if (!result.data || result.success === false) throw new Error('Missing video settings');
      setPanel(null);
      setVideoSettings({
        language: result.data.output_language || 'zh',
        configured: (result.data.elevenlabs_api_key_length || 0) > 0,
      });
    } catch {
      if (current === settingsRequest.current) show({ type: 'error', message: t('preview.videoSettingsLoadFailed') });
    } finally {
      if (current === settingsRequest.current) setPreparing(false);
    }
  }

  return (
    <>
      <Popover.Root open={panel === 'tasks'} onOpenChange={open => open ? setPanel('tasks') : closePanel()}>
        <Popover.Trigger asChild>
          <button type="button" title={t('preview.exportTasks')} aria-label={t('preview.exportTasks')} className="control-square relative">
            {active ? <Loader2 size={18} className="animate-spin text-action" /> : <ListChecks size={19} />}
            {tasks.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 rounded-full bg-action-tint px-1 text-[10px] font-bold text-action">
                {tasks.length}
              </span>
            )}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="menu-surface w-[min(440px,calc(100vw-24px))] p-0" align="end" sideOffset={8} collisionPadding={12}
            data-testid="export-tasks-popover"
          >
            <ExportTasksPanel projectId={projectId} pages={project.pages} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Popover.Root open={panel === 'menu'} onOpenChange={open => open ? setPanel('menu') : closePanel()}>
        <Popover.Trigger asChild>
          <Button className="h-9 gap-2 px-3 sm:px-4" title={missingTip} disabled={!pages.length}>
            <Download size={16} className="hidden min-[375px]:block" />
            {t('preview.export')}{selection && ' (' + selectedNumbers.length + ')'}
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="menu-surface w-[min(280px,calc(100vw-24px))]" align="end" sideOffset={8} collisionPadding={12}>
            {selection && (
              <div className="px-3 py-2 text-xs text-foreground-secondary">
                {t('preview.exportSelectedPages', { count: pages.length })}
              </div>
            )}
            {missingTip && <p className="px-3 py-2 text-xs leading-relaxed text-warning">{missingTip}</p>}
            {formats.map(({ type, icon: Icon, label }) => (
              <button
                key={type} type="button" disabled={!!missingImages} title={missingTip}
                className="menu-option min-h-10 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  if (type === 'pptx' || type === 'editable-pptx') setPanel(type);
                  else submit({ type });
                }}
              >
                <Icon size={17} />{t('preview.' + label)}
              </button>
            ))}
            <div className="my-1 h-px bg-border-secondary" />
            <button type="button" disabled={preparing} className="menu-option min-h-10" onClick={prepareVideo}>
              {preparing ? <Loader2 size={17} className="animate-spin" /> : <Film size={17} />}
              {t(preparing ? 'preview.videoSettingsLoading' : 'preview.exportVideo')}
            </button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <PptxExportDialog open={panel === 'pptx'} onClose={closePanel} onExport={submit} />
      <EditablePptxDialog
        open={panel === 'editable-pptx'} project={project} selectedNumbers={selectedNumbers}
        onClose={closePanel} onExport={submit}
      />
      <VideoExportDialog
        settings={videoSettings} topic={topic} missingImages={missingImages} onClose={closePanel} onExport={submit}
      />
    </>
  );
}
