import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '@/hooks/useT';
import { previewI18n } from './previewI18n';

export interface SlidePosition {
  index: number;
  total: number;
  onChange: (index: number) => void;
}

export function SlideNavigation({ index, total, onChange, className }: SlidePosition & { className: string }) {
  const t = useT(previewI18n);
  return (
    <>
      <button
        type="button" className={className} disabled={index === 0}
        aria-label={t('preview.prevPage')} title={t('preview.prevPage')}
        onClick={() => onChange(index - 1)}
      >
        <ChevronLeft size={18} />
      </button>
      <span className="px-1.5 text-sm font-medium tabular-nums" aria-live="polite">
        {index + 1} / {total}
      </span>
      <button
        type="button" className={className} disabled={index + 1 >= total}
        aria-label={t('preview.nextPage')} title={t('preview.nextPage')}
        onClick={() => onChange(index + 1)}
      >
        <ChevronRight size={18} />
      </button>
    </>
  );
}
