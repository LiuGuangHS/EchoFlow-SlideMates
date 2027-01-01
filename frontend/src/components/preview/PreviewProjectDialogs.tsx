import { useEffect, useState } from 'react';
import { uploadTemplate } from '@/api/endpoints';
import { Button } from '@/components/shared/Button';
import { Modal } from '@/components/shared/Modal';
import { ProjectSettingsModal } from '@/components/shared/ProjectSettingsModal';
import { TemplateSelector } from '@/components/shared/TemplateSelector';
import { TextStyleSelector } from '@/components/shared/TextStyleSelector';
import { Toggle } from '@/components/shared/Toggle';
import { useToast } from '@/components/shared/Toast';
import { UnifyProjectTemplates } from '@/components/template/SwitchToSingleModeDialog';
import { resolveTemplateFile, type TemplateChoice } from '@/components/template/templateImages';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Project } from '@/types';
import { getDescriptionText } from '@/utils/projectUtils';
import { useProjectSettings } from './useProjectSettings';
import { previewI18n } from './previewI18n';

export type PreviewDialog = 'settings' | 'template' | 'switch-single' | 'materials';
interface PreviewProjectDialogsProps {
  project: Project;
  dialog?: PreviewDialog;
  onClose: () => void;
}

function sourceText(project: Project) {
  const text = project.pages.map(page => [
    page.outline_content?.title, ...(page.outline_content?.points || []), getDescriptionText(page.description_content),
  ].filter(Boolean).join('\n')).filter(Boolean).join('\n\n');
  return text || project.idea_prompt || project.outline_text || project.description_text || '';
}

export function PreviewProjectDialogs({ project, dialog, onClose }: PreviewProjectDialogsProps) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const projectId = project.id || project.project_id;
  const syncProject = useProjectStore(state => state.syncProject);
  const [choice, setChoice] = useState<TemplateChoice | null>(null);
  const [textMode, setTextMode] = useState(false);
  const [styleDraft, setStyleDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const settings = useProjectSettings(project);
  const saving = !!settings.saving || uploading;

  useEffect(() => {
    if (dialog === 'template') setStyleDraft(settings.style);
  }, [dialog, settings.style]);

  async function chooseTemplate(next: TemplateChoice | null) {
    if (!next || saving) return;
    setUploading(true);
    try {
      const file = await resolveTemplateFile(next);
      if (!file) {
        show({ message: t('slidePreview.loadTemplateFailed'), type: 'error' });
        return;
      }
      await uploadTemplate(projectId, file);
      if (useProjectStore.getState().currentProject?.id !== projectId) return;
      await syncProject(projectId);
      if (useProjectStore.getState().currentProject?.id !== projectId) return;
      setChoice(next);
      show({ message: t('slidePreview.templateChanged'), type: 'success' });
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : t('slidePreview.unknownError');
      show({ message: t('slidePreview.templateChangeFailed', { error: message }), type: 'error' });
    } finally {
      setUploading(false);
    }
  }

  if (dialog === 'switch-single') {
    return <UnifyProjectTemplates projectId={projectId} onClose={onClose} />;
  }

  if (dialog === 'template') {
    return (
      <Modal
        isOpen title={t('preview.changeTemplate')} size="xl"
        onClose={() => { if (!saving) onClose(); }} showCloseButton={!saving}
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
              <Toggle checked={textMode} onCheckedChange={setTextMode} disabled={saving} />
              {t('preview.useTextStyle')}
            </label>
            {uploading && <span className="text-sm text-action">{t('preview.uploadingTemplate')}</span>}
          </div>
          {textMode ? (
            <>
              <TextStyleSelector value={styleDraft} onChange={setStyleDraft} onToast={show} sourceContent={sourceText(project)} />
              <div className="flex justify-end">
                <Button loading={saving} onClick={async () => {
                  if (await settings.saveStyle(styleDraft)) onClose();
                }}>
                  {t('preview.applyStyle')}
                </Button>
              </div>
            </>
          ) : (
            <TemplateSelector onSelect={chooseTemplate} choice={choice} disabled={saving} inProject projectId={projectId} />
          )}
        </div>
      </Modal>
    );
  }

  if (dialog !== 'settings') return null;

  return <ProjectSettingsModal settings={settings} onClose={onClose} sourceContent={sourceText(project)} />;
}
