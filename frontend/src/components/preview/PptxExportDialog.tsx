import { useState } from 'react';
import { Checkbox } from '@/components/shared/Checkbox';
import { Modal } from '@/components/shared/Modal';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { ExportActions } from './ExportActions';
import { previewI18n } from './previewI18n';
import type { ExportRequest } from './useSlideExport';

const PPTX_TRANSITION_OPTIONS = [
  { value: 'fade', labelKey: 'pptxTransitionFade' },
  { value: 'page_turn', labelKey: 'pptxTransitionPageTurn' },
  { value: 'push', labelKey: 'pptxTransitionPush' },
  { value: 'wipe', labelKey: 'pptxTransitionWipe' },
  { value: 'split', labelKey: 'pptxTransitionSplit' },
  { value: 'blinds', labelKey: 'pptxTransitionBlinds' },
  { value: 'checker', labelKey: 'pptxTransitionChecker' },
  { value: 'wheel', labelKey: 'pptxTransitionWheel' },
];

interface PptxExportDialogProps {
  open: boolean;
  onClose: () => void;
  onExport: (request: ExportRequest) => void;
}

export function PptxExportDialog({ open, onClose, onExport }: PptxExportDialogProps) {
  const t = useT(previewI18n);
  const [enabled, setEnabled] = useState(false);
  const [effects, setEffects] = useState(['fade']);
  const invalid = enabled && !effects.length;

  return (
    <Modal isOpen={open} title={t('preview.pptxExportTitle')} onClose={onClose}>
      <label className="flex cursor-pointer items-start gap-3">
        <Checkbox className="mt-1" checked={enabled} onChange={event => setEnabled(event.target.checked)} />
        <span className="space-y-1 text-sm">
          <strong className="block font-semibold">{t('preview.pptxTransitionToggle')}</strong>
          <span className="block leading-relaxed text-foreground-secondary">{t('preview.pptxTransitionDesc')}</span>
        </span>
      </label>
      {enabled && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {PPTX_TRANSITION_OPTIONS.map(({ value, labelKey }) => {
            const checked = effects.includes(value);
            return (
              <label
                key={value}
                className={cn('flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium',
                  checked ? 'border-accent bg-action-tint text-action' : 'border-border hover:bg-background-hover')}
              >
                <Checkbox
                  checked={checked}
                  onChange={() => setEffects(checked ? effects.filter(effect => effect !== value) : [...effects, value])}
                />
                {t('preview.' + labelKey)}
              </label>
            );
          })}
        </div>
      )}
      {invalid && <p className="mt-3 text-sm text-error" role="alert">{t('preview.pptxTransitionRequired')}</p>}
      <ExportActions
        onClose={onClose}
        disabled={invalid}
        onExport={() => onExport({
          type: 'pptx', options: { transitionEnabled: enabled, transitionEffects: effects },
        })}
      />
    </Modal>
  );
}
