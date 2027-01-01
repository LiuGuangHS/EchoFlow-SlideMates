import type { ReactNode } from 'react';
import { cn } from '@/utils';

interface PageShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function PageShell({ title, description, actions, children, className }: PageShellProps) {
  return (
    <main className={cn('studio-width pb-14 pt-7 sm:pt-10', className)}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-sm text-foreground-secondary">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </main>
  );
}
