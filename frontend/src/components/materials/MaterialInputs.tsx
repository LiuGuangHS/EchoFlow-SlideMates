import type { ReactNode } from 'react';
import { FolderOpen, ImagePlus, Plus } from 'lucide-react';
import { useT } from '@/hooks/useT';
import { materialGeneratorI18n } from './materialGeneratorI18n';
import { useFileDialog } from '@/components/shared/useFileDialog';
import { ReferenceImage } from '@/components/shared/ReferenceImage';

interface UploadProps {
  kind: 'ref' | 'extra' | 'source';
  label: string;
  onFiles: (files: File[]) => void;
  children: ReactNode;
  className: string;
}

export function MaterialUpload({ kind, label, onFiles, children, className }: UploadProps) {
  const { open, input } = useFileDialog({
    multiple: kind === 'extra', testId: 'material-' + kind + '-input', onFiles,
  });
  return (
    <>
      <button
        type="button"
        data-testid={'material-' + kind + '-trigger'}
        className={className}
        onClick={open}
        aria-label={label}
        title={label}
      >
        {children}
      </button>
      {input}
    </>
  );
}

interface ReferencesProps {
  primary: File | null;
  extras: File[];
  onPrimaryChange: (file: File | null) => void;
  onExtrasChange: (files: File[]) => void;
  onLibrary: () => void;
}

export function MaterialReferences({ primary, extras, onPrimaryChange, onExtrasChange, onLibrary }: ReferencesProps) {
  const t = useT(materialGeneratorI18n);
  const style = 'control h-16 flex-col gap-1 border border-dashed border-border-hover px-3 text-xs';
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-foreground-secondary">{t('material.referenceImages')}</h3>
        <button type="button" onClick={onLibrary} className="control h-8 gap-1.5 px-1 text-xs text-action">
          <FolderOpen size={15} />{t('material.selectFromLibrary')}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {primary ? (
          <ReferenceImage source={primary} removeLabel={t('material.remove') + ' ' + primary.name} onRemove={() => onPrimaryChange(null)} />
        ) : (
          <MaterialUpload kind="ref" label={t('material.mainReference')} onFiles={files => onPrimaryChange(files[0])} className={style}>
            <ImagePlus size={18} />{t('material.mainReference')}
          </MaterialUpload>
        )}
        {extras.map((file, index) => (
          <ReferenceImage
            key={file.name + '-' + index}
            source={file} removeLabel={t('material.remove') + ' ' + file.name}
            onRemove={() => onExtrasChange(extras.filter((_, i) => i !== index))}
          />
        ))}
        <MaterialUpload kind="extra" label={t('material.extraReference')} onFiles={files => onExtrasChange([...extras, ...files])} className={style}>
          <Plus size={18} />{t('material.extraReference')}
        </MaterialUpload>
      </div>
    </section>
  );
}
