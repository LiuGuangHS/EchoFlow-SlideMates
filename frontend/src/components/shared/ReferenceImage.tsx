import { Loader2, X } from 'lucide-react';
import { useImagePreview } from '@/hooks/useImagePreview';
import { cn } from '@/utils';

interface ReferenceImageProps {
  source: File | string;
  alt?: string;
  busy?: boolean;
  compact?: boolean;
  removeLabel: string;
  onRemove?: () => void;
  testId?: string;
}

export function ReferenceImage({ source, alt, busy, onRemove, removeLabel, compact, testId }: ReferenceImageProps) {
  const preview = useImagePreview(typeof source === 'string' ? null : source);
  const url = typeof source === 'string' ? source : preview;
  const description = alt ?? (typeof source === 'string' ? '' : source.name);
  return (
    <div className="relative shrink-0" title={description}>
      <img
        src={url} alt={description} data-testid={testId}
        className={cn('rounded-lg border border-border bg-background-tertiary object-contain', compact ? 'size-12' : 'size-16', busy && 'opacity-60')}
      />
      {busy && <Loader2 className="absolute inset-0 m-auto animate-spin text-action" size={17} />}
      {!busy && onRemove && (
        <button
          type="button" aria-label={removeLabel}
          className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-slate-900 text-white hover:bg-red-600"
          onClick={onRemove}
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
