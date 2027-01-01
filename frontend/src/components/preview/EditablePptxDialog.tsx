import { useEffect, useState } from 'react';
import { updateProject } from '@/api/endpoints';
import { CheckboxOption } from '@/components/shared/Checkbox';
import { HelpTip } from '@/components/shared/HelpTip';
import { Modal } from '@/components/shared/Modal';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Project } from '@/types';
import { RadioOptions } from '@/components/shared/RadioOption';
import { ExportActions } from './ExportActions';
import { previewI18n } from './previewI18n';
import type { ExportRequest } from './useSlideExport';

interface EditablePptxDialogProps {
  open: boolean;
  project: Project;
  selectedNumbers: number[];
  onClose: () => void;
  onExport: (request: ExportRequest) => void;
}

export function EditablePptxDialog({ open, project, selectedNumbers, onClose, onExport }: EditablePptxDialogProps) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const syncProject = useProjectStore(state => state.syncProject);
  const projectId = project.id || project.project_id;
  const extractIcons = project.enable_icon_subject_extraction ?? true;
  const [transparent, setTransparent] = useState(extractIcons);
  const [mode, setMode] = useState<'simple' | 'full'>('simple');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setTransparent(extractIcons);
  }, [open, extractIcons]);

  async function submit() {
    if (mode === 'full' && transparent !== extractIcons) {
      setSaving(true);
      try {
        await updateProject(projectId, { enable_icon_subject_extraction: transparent });
        if (useProjectStore.getState().currentProject?.id !== projectId) return;
        await syncProject(projectId);
      } catch (error) {
        const detail = error instanceof Error ? error.message : t('slidePreview.unknownError');
        show({ message: t('slidePreview.saveFailed', { error: detail }), type: 'error' });
        return;
      } finally {
        setSaving(false);
      }
    }
    onExport({ type: 'editable-pptx', mode });
  }

  return (
    <Modal
      isOpen={open} title={t('preview.editablePptxDialogTitle')}
      onClose={() => { if (!saving) onClose(); }} showCloseButton={!saving}
    >
      <fieldset className="space-y-4" disabled={saving}>
        <RadioOptions<'simple' | 'full'>
          name="editable-pptx-mode" label={t('preview.editablePptxMode')}
          value={mode} onChange={setMode} disabled={saving}
          options={[
            {
              value: 'simple', label: t('preview.editablePptxSimple'), description: t('preview.editablePptxSimpleDesc'),
              help: <HelpTip label={t('preview.editablePptxSimpleHelp')}>{t('preview.editablePptxSimpleHint')}</HelpTip>,
            },
            { value: 'full', label: t('preview.editablePptxFull'), description: t('preview.editablePptxFullDesc') },
          ]}
        />
        {mode === 'full' && (
          <CheckboxOption
            checked={transparent} onCheckedChange={setTransparent}
            label={t('preview.editablePptxIconTransparent')} description={t('preview.editablePptxIconTransparentDesc')}
          >
            {transparent && <span className="mt-2 block break-words text-xs text-warning">{t('preview.editablePptxModelHint')}</span>}
          </CheckboxOption>
        )}
      </fieldset>
      <div className="mt-4 flex items-center text-sm">
        <span className="mr-3 shrink-0 font-medium">{t('preview.editablePptxRangeLabel')}</span>
        <span className="ml-auto text-foreground-secondary">
          {selectedNumbers.length
            ? t('preview.editablePptxRangePages', { pages: selectedNumbers.join(', '), count: selectedNumbers.length })
            : t('preview.editablePptxRangeAll', { count: project.pages.length })}
        </span>
        <HelpTip label={t('preview.editablePptxRangeLabel')}>{t('preview.editablePptxRangeTip')}</HelpTip>
      </div>
      <ExportActions onClose={onClose} onExport={submit} loading={saving} />
    </Modal>
  );
}
