import React from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Icon node (e.g. a lucide icon). */
  icon: React.ReactNode;
  /** Accessible name + hover tooltip text. */
  label: string;
  variant?: 'default' | 'primary' | 'danger';
  size?: 'sm' | 'md';
  active?: boolean;
  loading?: boolean;
  /** Tooltip placement relative to the button. */
  tooltipSide?: 'top' | 'bottom';
}

const variants = {
  default: 'text-foreground-secondary hover:bg-background-hover hover:text-foreground',
  primary: 'text-action hover:bg-action-tint',
  danger: 'text-foreground-tertiary hover:bg-red-500/10 hover:text-red-500',
};

export function IconButton({
  icon, label, variant = 'default', size = 'md', active, loading,
  tooltipSide = 'top', className, disabled, ...props
}: IconButtonProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          disabled={disabled || loading}
          aria-busy={loading || undefined}
          className={cn(
            'control-square',
            size === 'sm' && 'size-8',
            variants[variant],
            active && 'bg-action-tint text-action',
            className
          )}
          {...props}
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : icon}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={tooltipSide} sideOffset={5} collisionPadding={8}
          className="pointer-events-none z-[80] max-w-64 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-md"
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
