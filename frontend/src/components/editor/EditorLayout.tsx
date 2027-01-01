import { useState, type ReactNode } from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown, FileText, List, PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react';
import { useT } from '@/hooks/useT';
import type { Page } from '@/types';
import { cn, DESKTOP_TITLEBAR_HEIGHT, isDesktop } from '@/utils';
import { AiRefineInput, type AiRefineInputProps } from '@/components/shared/AiRefineInput';

const copy = {
  zh: { pages: '页面目录', collapse: '收起侧栏', expand: '展开侧栏', page: '第 {{n}} 页' },
  en: { pages: 'Slides', collapse: 'Hide sidebar', expand: 'Show sidebar', page: 'Slide {{n}}' },
};

export function EditorSection({ title, icon: Icon, children, defaultOpen, testId }: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  defaultOpen?: boolean;
  testId?: string;
}) {
  return (
    <Collapsible.Root defaultOpen={defaultOpen} className="border-b border-border-secondary">
      <Collapsible.Trigger
        data-testid={testId} title={title}
        className="group flex min-h-12 w-full items-center gap-2.5 px-5 text-left text-sm font-semibold hover:bg-background-tertiary"
      >
        <Icon size={17} className="text-action" />
        {title}
        <ChevronDown size={16} className="ml-auto text-foreground-tertiary transition-transform group-data-[state=open]:rotate-180" />
      </Collapsible.Trigger>
      <Collapsible.Content className="space-y-4 px-4 pb-4">{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}

function PageIndex({ pages }: { pages: Page[] }) {
  const t = useT(copy);
  const [active, setActive] = useState<string>();
  if (!pages.length) return null;
  return (
    <nav aria-label={t('pages')} className="hidden p-3 lg:block">
      <h2 className="mb-2 flex items-center gap-2 px-2 py-2 text-sm font-semibold">
        <List size={17} className="text-action" />{t('pages')}
      </h2>
      {pages.map((page, index) => {
        const id = page.id || page.page_id;
        return (
          <button
            key={id || index}
            type="button"
            className={cn('control h-10 w-full justify-start px-2 text-left text-[13px]',
              active === id && 'bg-action-tint text-action')}
            onClick={() => {
              setActive(id);
              document.getElementById('slide-' + index)?.scrollIntoView({ block: 'start' });
            }}
          >
            <span className="w-6 shrink-0 text-xs tabular-nums text-foreground-tertiary">{index + 1}</span>
            <span className="truncate">{page.outline_content?.title || t('page', { n: index + 1 })}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function EmptyPages({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[42vh] max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <FileText size={38} strokeWidth={1.4} className="text-foreground-tertiary" />
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">{hint}</p>
      {children}
    </div>
  );
}

interface EditorLayoutProps {
  header: ReactNode;
  sidebar: ReactNode;
  pages: Page[];
  title: string;
  count: ReactNode;
  actions: ReactNode;
  children: ReactNode;
  refine: Omit<AiRefineInputProps, 'title'>;
}

export function EditorLayout({ header, sidebar, title, count, actions, pages, children, refine }: EditorLayoutProps) {
  const t = useT(copy);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const toggleLabel = t(sidebarOpen ? 'collapse' : 'expand');

  return (
    <div className="flex flex-col overflow-hidden" style={{ height: `calc(100dvh - ${isDesktop ? DESKTOP_TITLEBAR_HEIGHT : 0}px)` }}>
      {header}
      <div className="min-h-0 flex-1 overflow-y-auto lg:flex lg:overflow-hidden">
        <aside className={cn(
          'shrink-0 bg-background-secondary lg:w-[304px] lg:overflow-y-auto lg:border-r lg:border-border xl:w-[336px]',
          !sidebarOpen && 'lg:hidden'
        )}>
          {sidebar}
          <PageIndex pages={pages} />
        </aside>
        <main className="flex min-h-full min-w-0 flex-1 flex-col lg:h-full lg:min-h-0 lg:overflow-y-auto">
          <div className="sticky top-0 z-10 border-b border-border bg-canvas">
            <div className="mx-auto flex max-w-[1140px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6 lg:py-4">
              <button
                type="button"
                className="control-square hidden lg:inline-flex"
                aria-label={toggleLabel}
                title={toggleLabel}
                aria-expanded={sidebarOpen}
                onClick={() => setSidebarOpen(!sidebarOpen)}
              >
                {sidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
              </button>
              <h1 className="section-title">{title}</h1>
              <span className="mr-auto text-[13px] tabular-nums text-foreground-tertiary">{count}</span>
              <div className="flex flex-wrap items-center gap-2">{actions}</div>
            </div>
          </div>
          <div className="mx-auto w-full max-w-[1140px] flex-1 space-y-4 p-4 sm:p-6">
            {children}
          </div>
          {!refine.disabled && (
            <div className="sticky bottom-0 z-10 bg-gradient-to-t from-canvas via-canvas to-transparent px-3 pb-3 pt-5 sm:px-6 sm:pb-5">
              <AiRefineInput title="" className="mx-auto max-w-[820px]" {...refine} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
