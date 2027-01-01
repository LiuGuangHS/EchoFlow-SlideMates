import { useState } from 'react';
import { Modal } from '@/components/shared/Modal';
import { Button } from '@/components/shared/Button';
import { Textarea } from '@/components/shared/Textarea';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { TemplateAsset } from '@/types';
import { TemplateGallery, TemplateUploadButton } from './TemplateGallery';

const i18n = {
  zh: {
    ssm: {
      title: '转为统一模板',
      desc: '所有页面将统一使用同一张模板。请选择一张现有模板，或上传一张新模板。',
      styleLabel: '统一风格描述（可选）',
      stylePlaceholder: '为所有页面追加统一的风格说明…',
      uploadNew: '上传新模板',
      empty: '模板库为空，请上传一张模板',
      confirm: '确认转换',
      converting: '转换中…',
      cancel: '取消',
      failed: '切换模板失败，请重试',
    },
  },
  en: {
    ssm: {
      title: 'Switch to unified template',
      desc: 'All pages will use the same template. Pick an existing one, or upload a new template.',
      styleLabel: 'Unified style description (optional)',
      stylePlaceholder: 'Append a unified style note for all pages…',
      uploadNew: 'Upload new template',
      empty: 'Template library is empty, please upload one',
      confirm: 'Confirm switch',
      converting: 'Switching…',
      cancel: 'Cancel',
      failed: 'Could not switch templates. Please retry.',
    },
  },
};

export interface SwitchToSingleModeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  assets: TemplateAsset[];
  /** 选择现有模板作为统一模板。 */
  onConfirmExisting: (assetId: string, unifiedStyleText?: string) => Promise<void>;
  /** 上传新模板并作为统一模板。 */
  onConfirmUpload: (file: File, unifiedStyleText?: string) => Promise<void>;
}

export function SwitchToSingleModeDialog({
  isOpen, onClose, assets, onConfirmExisting, onConfirmUpload,
}: SwitchToSingleModeDialogProps) {
  const t = useT(i18n);
  const [choice, setChoice] = useState<string | File>();
  const [styleText, setStyleText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const selectedId = typeof choice === 'string' ? choice : undefined;
  const pendingFile = choice instanceof File ? choice : undefined;
  const canConfirm = pendingFile || assets.some(asset => asset.id === selectedId);

  function close() {
    setChoice(undefined);
    setStyleText('');
    setFailed(false);
    onClose();
  }

  async function confirm() {
    if (!canConfirm || submitting) return;
    setSubmitting(true);
    setFailed(false);
    try {
      const style = styleText.trim() || undefined;
      if (pendingFile) await onConfirmUpload(pendingFile, style);
      else if (selectedId) await onConfirmExisting(selectedId, style);
      close();
    } catch {
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen} title={t('ssm.title')} size="wide" showCloseButton={!submitting}
      onClose={() => { if (!submitting) close(); }}
    >
      <div className="space-y-5">
        <p className="text-sm text-foreground-secondary">{t('ssm.desc')}</p>
        <div className="flex items-center gap-3">
          <TemplateUploadButton onFile={setChoice} disabled={submitting}>{t('ssm.uploadNew')}</TemplateUploadButton>
          {pendingFile && <span className="truncate text-sm text-action">{pendingFile.name}</span>}
        </div>
        {!assets.length && !pendingFile && (
          <p className="py-6 text-center text-sm text-foreground-secondary">{t('ssm.empty')}</p>
        )}
        <TemplateGallery assets={assets} selectedId={selectedId} disabled={submitting} onPick={setChoice} />
        <Textarea
          className="min-h-20" rows={2} label={t('ssm.styleLabel')} placeholder={t('ssm.stylePlaceholder')}
          value={styleText} disabled={submitting} onChange={event => setStyleText(event.target.value)}
        />
        {failed && <p role="alert" className="text-sm text-error">{t('ssm.failed')}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close} disabled={submitting}>{t('ssm.cancel')}</Button>
          <Button loading={submitting} disabled={!canConfirm} onClick={confirm}>
            {t(submitting ? 'ssm.converting' : 'ssm.confirm')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function UnifyProjectTemplates({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const assets = useProjectStore(state => state.templateAssets);
  const switchMode = useProjectStore(state => state.switchTemplateMode);
  const switchWithUpload = useProjectStore(state => state.switchTemplateModeWithUpload);

  return (
    <SwitchToSingleModeDialog
      isOpen assets={assets} onClose={onClose}
      onConfirmExisting={(assetId, style) => switchMode(projectId, {
        mode: 'single', unified_asset_id: assetId, unified_style_text: style ?? null,
      })}
      onConfirmUpload={(file, style) => switchWithUpload(projectId, file, style)}
    />
  );
}

export default SwitchToSingleModeDialog;
