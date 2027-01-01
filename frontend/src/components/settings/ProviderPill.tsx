import { forwardRef } from 'react';
import * as RadioGroup from '@radix-ui/react-radio-group';
import { Sparkles } from 'lucide-react';

interface ProviderPillProps extends RadioGroup.RadioGroupItemProps {
  label: string;
  hint?: string;
}

export const ProviderPill = forwardRef<HTMLButtonElement, ProviderPillProps>(
  ({ label, hint, ...props }, ref) => (
    <RadioGroup.Item
      {...props}
      ref={ref}
      data-provider={props.value}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm text-foreground-secondary transition-colors hover:border-accent-300 hover:bg-background-hover data-[state=checked]:border-accent data-[state=checked]:bg-action-tint data-[state=checked]:font-semibold data-[state=checked]:text-action"
    >
      {label}
      {hint && (
        <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
          <Sparkles size={12} aria-hidden="true" />{hint}
        </span>
      )}
    </RadioGroup.Item>
  )
);

ProviderPill.displayName = 'ProviderPill';
