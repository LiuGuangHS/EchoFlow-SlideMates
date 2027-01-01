import { useEffect, useRef, useState } from 'react';
import { useTimeout } from 'usehooks-ts';
import * as Collapsible from '@radix-ui/react-collapsible';
import { Check, ChevronDown, Info, Layers, Loader2, Mic, PanelRightClose } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DescriptionFields } from '@/components/editor/DescriptionFields';
import { Input } from '@/components/shared/Input';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Textarea } from '@/components/shared/Textarea';
import { useT } from '@/hooks/useT';
import type { Page } from '@/types';
import { cn } from '@/utils';
import { getExtraFields as readExtraFields } from '@/utils/projectUtils';
import { PageTemplateFields, type PageTemplateProps } from './PageTemplateFields';
import { PropertyPanel, type PanelControls } from './PropertyPanel';
import { drawerI18n } from './propertiesI18n';
import { usePageDescription } from './usePageDescription';

export { getDescriptionText } from '@/utils/projectUtils';
export { clampWidth, readStoredDrawerWidth, DRAWER_MIN_WIDTH, DRAWER_MAX_WIDTH, DRAWER_DEFAULT_WIDTH } from './usePreviewLayout';
export const getExtraFields = (description?: Page['description_content'] | null) => readExtraFields(description) ?? {};

interface PagePropertiesDrawerProps extends PageTemplateProps, PanelControls {
  page?: Page;
  projectId?: string;
  pageIndex: number;
  pageCount: number;
  versionCount: number;
  templateMode?: 'single' | 'multi';
  extraFieldNames?: string[];
  imagePromptFields?: string[];
  isSaving: boolean;
  saveFailed: boolean;
  onRetry: () => void;
  onUpdate: (pageId: string, data: Partial<Page>) => void;
}

const formatTimestamp = (value?: string, locale?: string) => {
  if (!value) return '—';
  // Page timestamps come back without a trailing Z, so treat naive values as UTC.
  const normalized = /[Z+]|-\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

function PageInfo({ page, versionCount }: { page: Page; versionCount: number }) {
  const t = useT(drawerI18n);
  const { i18n } = useTranslation();
  const rows = [
    ['versions', t('props.versionsValue', { count: versionCount })],
    ['createdAt', formatTimestamp(page.created_at, i18n.language)],
    ['updatedAt', formatTimestamp(page.updated_at, i18n.language)],
  ];
  return (
    <section className="space-y-3 border-t border-border-secondary pt-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
          <Info size={16} />{t('props.section.meta')}
        </h3>
        <StatusBadge status={page.status} />
      </div>
      <dl className="space-y-2 text-[13px] text-foreground-secondary">
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-2">
            <dt className="text-foreground-tertiary">{t('props.' + name)}</dt>
            <dd className="text-right tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function SaveStatus({ busy, failed, onRetry }: { busy: boolean; failed: boolean; onRetry: () => void }) {
  const t = useT(drawerI18n);
  const previous = useRef(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const finished = previous.current && !busy && !failed;
    previous.current = busy;
    setSaved(finished);
  }, [busy, failed]);

  useTimeout(() => setSaved(false), saved ? 2200 : null);

  return (
    <span
      data-testid="drawer-save-state" role="status"
      className={cn('ml-auto inline-flex items-center gap-1 whitespace-nowrap text-xs',
        busy ? 'text-foreground-secondary' : 'text-emerald-700 dark:text-emerald-400')}
    >
      {busy && <><Loader2 size={13} className="animate-spin" />{t('props.saving')}</>}
      {failed && <button type="button" onClick={onRetry} className="control px-2 text-xs text-error">{t('common.retry')}</button>}
      {!busy && !failed && saved && <><Check size={13} />{t('props.saved')}</>}
    </span>
  );
}

interface PageTextProps {
  page: Page;
  isSaving: boolean;
  onUpdate: PagePropertiesDrawerProps['onUpdate'];
}

// A focused field owns its local text until the queued update has settled.
function useTextField(value: string, isSaving: boolean, onChange: (value: string) => void) {
  const [local, setLocal] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused && !isSaving) setLocal(value);
  }, [value, focused, isSaving]);

  return {
    value: local,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setLocal(event.target.value);
      onChange(event.target.value);
    },
  };
}

function PageHeading({ page, isSaving, onUpdate }: PageTextProps) {
  const t = useT(drawerI18n);
  const id = page.id || page.page_id;
  const title = useTextField(page.outline_content?.title ?? '', isSaving, value =>
    onUpdate(id, { outline_content: { title: value, points: page.outline_content?.points ?? [] } }));
  const part = useTextField(page.part ?? '', isSaving, value => onUpdate(id, { part: value }));

  return (
    <div className="grid gap-4 [@container(min-width:450px)]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Input
        {...title} data-testid="drawer-title-input"
        label={t('props.pageTitle')} placeholder={t('props.pageTitlePlaceholder')}
      />
      <Input
        {...part} data-testid="drawer-part-input"
        label={t('props.part')} placeholder={t('props.partPlaceholder')}
      />
    </div>
  );
}

function Narration({ page, isSaving, onUpdate }: PageTextProps) {
  const t = useT(drawerI18n);
  const narration = useTextField(page.narration_text ?? '', isSaving, value =>
    onUpdate(page.id || page.page_id, { narration_text: value }));

  return (
    <Collapsible.Root className="border-y border-border-secondary py-2">
      <Collapsible.Trigger
        data-testid="drawer-narration-toggle"
        className="control group h-9 w-full justify-start gap-2 px-1 font-semibold"
      >
        <Mic size={16} />{t('props.narration')}
        {narration.value && (
          <span data-testid="drawer-narration-dot" className="size-1.5 rounded-full bg-accent group-data-[state=open]:hidden" />
        )}
        <ChevronDown size={16} className="ml-auto transition-transform group-data-[state=open]:rotate-180" />
      </Collapsible.Trigger>
      <Collapsible.Content className="space-y-2 pb-2">
        <p className="px-1 text-xs leading-relaxed text-foreground-tertiary">{t('props.narrationHint')}</p>
        <Textarea
          {...narration} data-testid="drawer-narration-input" rows={4}
          aria-label={t('props.narration')} placeholder={t('props.narrationPlaceholder')}
        />
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

export function PagePropertiesDrawer({
  page, projectId, pageIndex, pageCount, versionCount, templateMode, extraFieldNames, imagePromptFields,
  isOpen, isSaving, saveFailed, onRetry, width, onWidthChange, onClose, onUpdate, ...templateProps
}: PagePropertiesDrawerProps) {
  const t = useT(drawerI18n);
  const pageId = page?.id || page?.page_id;
  const description = usePageDescription(isOpen ? page : undefined, isSaving, onUpdate);

  return (
    <PropertyPanel isOpen={isOpen} width={width} onWidthChange={onWidthChange} onClose={onClose}>
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border pl-4 pr-2">
        <h2 className="min-w-0 truncate text-sm font-semibold">{t('props.title')}</h2>
        {page && (
          <span
            className="rounded-md bg-background-tertiary px-1.5 py-0.5 text-xs tabular-nums text-foreground-secondary"
            aria-label={t('props.pageIndexValue', { index: pageIndex + 1, total: pageCount })}
          >
            {pageIndex + 1}/{pageCount}
          </span>
        )}
        <SaveStatus busy={isSaving} failed={saveFailed} onRetry={onRetry} />
        <button
          type="button" id="close-page-properties" className="control-square"
          onClick={onClose} aria-label={t('props.close')} title={t('props.close')}
        >
          <PanelRightClose size={17} />
        </button>
      </header>

      {page ? (
        <div key={pageId} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 pb-7 [container-type:inline-size]">
          <PageHeading page={page} isSaving={isSaving} onUpdate={onUpdate} />
          <Narration page={page} isSaving={isSaving} onUpdate={onUpdate} />
          <DescriptionFields
            {...description} compact projectId={projectId}
            label={t('props.description')} placeholder={t('props.descriptionPlaceholder')}
            extraFieldNames={extraFieldNames} imagePromptFields={imagePromptFields}
          />
          {templateMode === 'multi' && (
            <PageTemplateFields
              {...templateProps} page={page}
              onChangeStyle={value => onUpdate(page.id || page.page_id, { template_style_text: value })}
            />
          )}
          <PageInfo page={page} versionCount={versionCount} />
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <Layers size={32} strokeWidth={1.5} className="text-foreground-tertiary" />
          <p className="text-sm font-medium">{t('props.emptyTitle')}</p>
          <p className="text-xs text-foreground-tertiary">{t('props.emptyHint')}</p>
        </div>
      )}
    </PropertyPanel>
  );
}
