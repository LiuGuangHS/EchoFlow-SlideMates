import { Image as ImageIcon, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { previewI18n } from './previewI18n';

interface SlidePlaceholderProps {
  queued: boolean;
  generating: boolean;
  onGenerate?: () => void;
}

export function SlidePlaceholder({ queued, generating, onGenerate }: SlidePlaceholderProps) {
  const t = useT(previewI18n);
  const busy = queued || generating;
  return (
    <div className={cn(
      'preview-empty flex size-full flex-col items-center justify-center gap-2 text-center [container-type:size] sm:gap-4',
      onGenerate ? 'text-foreground-secondary' : 'bg-slate-900 text-white/60'
    )}>
      {busy ? (
        <Loader2 size={28} className={cn('animate-spin', onGenerate && 'text-action')} />
      ) : (
        <ImageIcon size={34} strokeWidth={1.3} className="preview-empty-icon opacity-60" />
      )}
      <span className="px-1 text-sm" role="status">
        {t(queued ? 'preview.queued' : generating ? 'preview.generating' : 'preview.notGenerated')}
      </span>
      {!busy && onGenerate && (
        <Button
          variant="secondary" onClick={onGenerate} aria-label={t('preview.generateThisPage')}
          className="gap-2 whitespace-nowrap" title={t('preview.generateThisPage')}
        >
          <Sparkles size={16} />
          <span>{t('preview.generateThisPage')}</span>
        </Button>
      )}
    </div>
  );
}
