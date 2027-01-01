import type { ReactNode } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { HelpCircle } from 'lucide-react';

interface HelpTipProps {
  label: string;
  children: ReactNode;
  testId?: string;
  side?: 'top' | 'bottom' | 'right' | 'left';
}

export function HelpTip({ label, children, testId, side = 'top' }: HelpTipProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button type="button" aria-label={label} className="control-square size-7 text-foreground-tertiary">
          <HelpCircle size={15} />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          data-testid={testId}
          className="z-[90] max-w-[min(20rem,85vw)] rounded-lg bg-slate-900 px-3 py-2.5 text-xs leading-relaxed text-white shadow-lg dark:bg-slate-700"
          collisionPadding={12} sideOffset={6} side={side}
        >
          {children}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
