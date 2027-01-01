import type { ReactNode } from 'react';
import { FileUp, Upload } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { useFileDialog } from '@/components/shared/useFileDialog';
import { Button } from '@/components/shared/Button';
import { useT } from '@/hooks/useT';
import type { TemplateAsset } from '@/types';
import { cn } from '@/utils';
import { TemplateThumbnail } from './TemplateThumbnail';
import { templateSetupI18n } from './templateSetupI18n';

const statuses = {
  pending: { key: 'statusPending', dot: 'bg-blue-300 animate-pulse' },
  processing: { key: 'statusProcessing', dot: 'bg-blue-300 animate-pulse' },
  completed: { key: 'statusCompleted', dot: 'bg-emerald-400' },
  failed: { key: 'statusFailed', dot: 'bg-red-400' },
};

export function TemplateStatus({ status, inline }: { status: TemplateAsset['analysis_status']; inline?: boolean }) {
  const t = useT(templateSetupI18n);
  const { dot, key } = statuses[status] || statuses.pending;
  const label = t('ts.' + key);
  return (
    <span title={label} className={cn(
      'flex shrink-0 items-center gap-1.5 text-[11px] font-medium',
      inline ? 'text-foreground-secondary' : 'rounded-md bg-slate-950/75 px-2 py-0.5 text-white'
    )}>
      <span className={cn('size-1.5 rounded-full', dot)} />
      <span className={inline ? 'sr-only sm:not-sr-only' : undefined}>{label}</span>
    </span>
  );
}

interface GalleryProps {
  assets: TemplateAsset[];
  selectedId?: string | null;
  disabled?: boolean;
  onPick: (assetId: string) => void;
  children?: ReactNode;
}

export function TemplateGallery({ assets, selectedId, disabled, onPick, children }: GalleryProps) {
  const t = useT(templateSetupI18n);

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
      {children}
      {assets.map((asset, index) => (
        <TemplateThumbnail
          key={asset.id}
          fit="contain"
          name={asset.user_label || t('ts.templateRef', { num: index + 1 })}
          image={getImageUrl(asset.thumb_url || asset.image_url)}
          badge={<TemplateStatus inline status={asset.analysis_status} />}
          disabled={disabled}
          selected={selectedId === asset.id}
          onSelect={() => onPick(asset.id)}
        />
      ))}
    </div>
  );
}

interface UploadProps {
  pdf?: boolean;
  loading?: boolean;
  disabled?: boolean;
  onFile: (file: File) => void;
  children: string;
}

export function TemplateUploadButton({ pdf, loading, disabled, onFile, children }: UploadProps) {
  const { open, input } = useFileDialog({
    accept: pdf ? 'application/pdf' : 'image/png,image/jpeg,image/jpg,image/gif,image/webp',
    disabled: disabled || loading, onFiles: ([file]) => onFile(file),
  });
  const Icon = pdf ? FileUp : Upload;

  return (
    <>
      <Button
        type="button" variant="secondary" size="sm" icon={<Icon size={15} />}
        loading={loading} disabled={disabled} onClick={open}
      >
        {children}
      </Button>
      {input}
    </>
  );
}
