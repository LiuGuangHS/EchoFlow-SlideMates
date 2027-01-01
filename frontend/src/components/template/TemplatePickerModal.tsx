import { useState } from 'react';
import { Ban } from 'lucide-react';
import { Modal } from '@/components/shared/Modal';
import { useT } from '@/hooks/useT';
import type { TemplateAsset } from '@/types';
import { cn } from '@/utils';
import { TemplateGallery, TemplateUploadButton } from './TemplateGallery';

const labels = {
  zh: {
    tpm: {
      title: '选择模板', none: '不使用模板', uploadNew: '上传新模板', uploading: '上传中…',
      empty: '模板库为空，请先上传模板', failed: '模板保存失败，请重试', uploadFailed: '模板上传失败，请重新选择图片',
    },
  },
  en: {
    tpm: {
      title: 'Select template', none: 'No template', uploadNew: 'Upload new template', uploading: 'Uploading…',
      empty: 'Template library is empty, upload one first', failed: 'Could not save this template. Please retry.',
      uploadFailed: 'Could not upload this template. Please select an image again.',
    },
  },
};

export interface TemplatePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: TemplateAsset[];
  currentAssetId?: string | null;
  /** 选中某张模板（或传 null 清空）。 */
  onSelect: (assetId: string | null) => void | Promise<void>;
  /** 上传新模板，应返回新建的 asset 以便自动选中。 */
  onUpload?: (file: File) => Promise<TemplateAsset>;
  /** 是否展示"不使用模板"选项，默认 true。 */
  allowNone?: boolean;
}

export function TemplatePickerModal({
  isOpen, onClose, assets, currentAssetId, onSelect, onUpload, allowNone = true,
}: TemplatePickerModalProps) {
  const t = useT(labels);
  const [pending, setPending] = useState<'upload' | 'select'>();
  const [failure, setFailure] = useState<string>();

  function close() {
    if (pending) return;
    setFailure(undefined);
    onClose();
  }

  async function select(assetId: string | null) {
    setPending('select');
    setFailure(undefined);
    try {
      await onSelect(assetId);
      onClose();
    } catch {
      setFailure('tpm.failed');
    } finally {
      setPending(undefined);
    }
  }

  async function upload(file: File) {
    if (!onUpload) return;
    setPending('upload');
    setFailure(undefined);
    try {
      const asset = await onUpload(file);
      await select(asset.id);
    } catch {
      setFailure('tpm.uploadFailed');
      setPending(undefined);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={close} showCloseButton={!pending} title={t('tpm.title')} size="wide">
      <div className="space-y-5">
        {onUpload && (
          <TemplateUploadButton onFile={upload} loading={pending === 'upload'} disabled={!!pending}>
            {t(pending === 'upload' ? 'tpm.uploading' : 'tpm.uploadNew')}
          </TemplateUploadButton>
        )}
        {failure && <p role="alert" className="text-sm text-error">{t(failure)}</p>}
        {!assets.length && <p className="py-6 text-center text-sm text-foreground-secondary">{t('tpm.empty')}</p>}
        <TemplateGallery assets={assets} selectedId={currentAssetId} onPick={select} disabled={!!pending}>
          {allowNone && (
            <button
              type="button"
              disabled={!!pending}
              aria-pressed={!currentAssetId}
              onClick={() => select(null)}
              className={cn(
                'flex aspect-video flex-col items-center justify-center gap-1.5 self-start rounded-xl border border-dashed text-sm font-medium transition-colors',
                currentAssetId ? 'border-border-hover text-foreground-secondary hover:border-accent hover:text-action' : 'border-accent bg-action-tint text-action'
              )}
            >
              <Ban size={20} />{t('tpm.none')}
            </button>
          )}
        </TemplateGallery>
      </div>
    </Modal>
  );
}

export default TemplatePickerModal;
