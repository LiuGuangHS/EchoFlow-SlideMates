import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ASPECT_RATIO_OPTIONS } from '@/config/aspectRatio';
import { cn } from '@/utils';

interface RatioProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

function RatioIcon({ value }: { value: string }) {
  const [width, height] = value.split(':').map(Number);
  const unit = 18 / Math.max(width, height);
  return (
    <span className="grid size-[18px] shrink-0 place-items-center" aria-hidden="true">
      <span className="rounded-[2px] border-[1.5px] border-current" style={{ width: width * unit, height: height * unit }} />
    </span>
  );
}

export function AspectRatioOptions({ value, onChange, disabled, compact }: RatioProps & { compact?: boolean }) {
  return (
    <div className={compact ? 'grid grid-cols-2 gap-1' : 'flex flex-wrap gap-2'}>
      {ASPECT_RATIO_OPTIONS.map(option => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            'control gap-2 border text-[13px] tabular-nums',
            compact ? 'h-10 w-[90px] justify-start px-3' : 'h-9 px-2.5',
            value === option.value
              ? 'border-banana-500 bg-action-tint text-action'
              : compact ? 'border-transparent' : 'border-border bg-background-secondary hover:border-border-hover'
          )}
        >
          {compact && <RatioIcon value={option.value} />}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function AspectRatioPicker({ value, onChange, disabled }: RatioProps) {
  const [open, setOpen] = useState(false);
  const { i18n } = useTranslation();
  const title = i18n.language?.startsWith('zh') ? '画面比例' : 'Aspect ratio';

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger disabled={disabled} title={title} className="control h-9 gap-1.5 px-2 tabular-nums sm:px-3">
        <RatioIcon value={value} />
        {value}
        <ChevronDown size={14} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="menu-surface" aria-label={title} sideOffset={8} collisionPadding={12}>
          <AspectRatioOptions compact value={value} onChange={ratio => {
            onChange(ratio);
            setOpen(false);
          }} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
