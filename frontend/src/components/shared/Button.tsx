import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: ReactNode;
}

const variants = {
  danger: 'bg-rose-600 text-white shadow-sm enabled:hover:bg-rose-700',
  primary: 'bg-gradient-to-r from-[#276ef2] to-[#185cde] text-white shadow-sm enabled:hover:from-[#1a5fda] enabled:hover:to-[#134dc0]',
  secondary: 'bg-background-secondary border border-indigo-100 dark:border-border-primary text-foreground hover:border-border-hover hover:bg-background-tertiary',
  ghost: 'bg-transparent text-foreground-secondary hover:text-foreground hover:bg-background-hover',
};

const sizes = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className,
  disabled,
  ...props
}, ref) => (
  <button
    ref={ref}
    className={cn(
      'inline-flex shrink-0 items-center justify-center rounded-lg font-semibold transition-colors duration-150 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 touch-manipulation',
      variants[variant],
      sizes[size],
      className
    )}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    {...props}
  >
    {(loading || icon) && (
      <span className={children ? 'mr-2' : undefined} aria-hidden="true">
        {loading ? <Loader2 size={16} className="animate-spin" /> : icon}
      </span>
    )}
    {children}
  </button>
));

Button.displayName = 'Button';
