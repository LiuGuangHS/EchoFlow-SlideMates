import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import * as Switch from '@radix-ui/react-switch';
import { cn } from '@/utils';

export const Toggle = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<typeof Switch.Root>>(
  ({ className, ...props }, ref) => (
    <Switch.Root
      ref={ref}
      className={cn(
        'inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-border-hover transition-colors data-[state=checked]:bg-accent-600 disabled:opacity-50',
        className
      )}
      {...props}
    >
      <Switch.Thumb className="size-[18px] translate-x-[3px] rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[23px]" />
    </Switch.Root>
  )
);

Toggle.displayName = 'Toggle';
