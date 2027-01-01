import type { ReactNode } from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { AlertTriangle, ChevronDown, Lightbulb } from 'lucide-react';
import { cn } from '@/utils';

export function SettingsSection({ id, title, icon, children, description, testId, nested }: {
  id: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
  description?: string;
  testId?: string;
  nested?: boolean;
}) {
  return (
    <section
      id={'settings-' + id}
      aria-label={title}
      data-testid={testId}
      className={cn('scroll-mt-36 lg:scroll-mt-24', !nested && 'studio-panel p-4 sm:p-6')}
    >
      <h2 className="section-title flex items-center gap-2.5">
        <span className="text-action">{icon}</span>
        {title}
      </h2>
      {description && <p className="mt-1.5 text-sm text-foreground-secondary">{description}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

export function SettingsAdvanced({ open, onToggle, label, children }: {
  open: boolean;
  onToggle: (open: boolean) => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <Collapsible.Root
      id="settings-advancedSettings"
      open={open}
      onOpenChange={onToggle}
      className="studio-panel scroll-mt-36 px-4 sm:px-6 lg:scroll-mt-24"
    >
      <Collapsible.Trigger className="group flex w-full items-center justify-between py-5 text-left hover:text-action">
        <span className="text-lg font-semibold">{label}</span>
        <ChevronDown size={19} className="text-foreground-tertiary transition-transform group-data-[state=open]:rotate-180" />
      </Collapsible.Trigger>
      <Collapsible.Content className="space-y-7 border-t border-border-secondary py-5">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

export function SettingsRow({ title, description, action, children, testId }: {
  title: ReactNode;
  description: string;
  action: ReactNode;
  children?: ReactNode;
  testId?: string;
}) {
  return (
    <div data-testid={testId} className="space-y-2 border-b border-border-secondary py-4 last:border-b-0">
      <div className="flex flex-col items-start justify-between gap-3 md:flex-row md:items-center">
        <div>
          <div className="font-semibold">{title}</div>
          <div className="mt-1 text-sm text-foreground-secondary">{description}</div>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function SettingsActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-[5] flex flex-wrap items-center justify-end gap-2 border-t border-border bg-canvas py-3 max-[375px]:[&_button]:px-2 max-[375px]:[&_button]:text-[13px]">
      {children}
    </div>
  );
}

export function SettingNote({ children, warning = false }: { children: ReactNode; warning?: boolean }) {
  const Icon = warning ? AlertTriangle : Lightbulb;
  return (
    <div className="flex gap-2 text-xs leading-relaxed text-foreground-tertiary">
      <Icon size={15} className={cn('mt-0.5 shrink-0', warning ? 'text-warning' : 'text-action')} />
      <p>{children}</p>
    </div>
  );
}
