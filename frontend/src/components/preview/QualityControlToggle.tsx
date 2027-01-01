import * as Tooltip from '@radix-ui/react-tooltip';
import { BadgeCheck } from 'lucide-react';
import { Toggle } from '@/components/shared/Toggle';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { previewI18n } from './previewI18n';

export interface QualityControlProps {
  enabled: boolean;
  saving: boolean;
  onToggle: () => void;
}

export function QualityControlToggle({ enabled, saving, onToggle, compact }: QualityControlProps & { compact?: boolean }) {
  const t = useT(previewI18n);
  return (
    <label className={cn('cursor-pointer items-center justify-between gap-2 text-[13px] text-foreground-secondary', compact ? 'preview-quality flex' : 'hidden lg:flex')}>
      {compact && <BadgeCheck size={17} aria-hidden="true" className="hidden" />}
      <span>{t('preview.qualityControl')}</span>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <Toggle checked={enabled} aria-label={t('preview.qualityControl')} onCheckedChange={onToggle} disabled={saving} />
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            data-testid={compact ? 'quality-control-tooltip-docked' : 'quality-control-tooltip'}
            className="z-[60] w-[min(320px,85vw)] rounded-xl bg-slate-900 p-3 text-xs leading-relaxed text-white shadow-lg dark:bg-slate-700"
            side={compact ? 'top' : 'bottom'} sideOffset={6} collisionPadding={12}
          >
            <strong className="mb-1 block">{t(enabled ? 'preview.qualityControlOn' : 'preview.qualityControlOff')}</strong>
            {t('preview.qualityControlTooltip')}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </label>
  );
}
