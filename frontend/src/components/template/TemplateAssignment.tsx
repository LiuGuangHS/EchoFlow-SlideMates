import { useState } from 'react';
import { LayoutTemplate, PenLine, Sparkles, Wand2 } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { Button } from '@/components/shared/Button';
import { IconButton } from '@/components/shared/IconButton';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import type { Page, TemplateAsset } from '@/types';
import { templateSetupI18n } from './templateSetupI18n';

interface AssignmentProps {
  page: Page;
  index: number;
  asset?: TemplateAsset;
  assetIndex: number;
  matching: boolean;
  batchMatching: boolean;
  blocked: string | null;
  onHighlight: (assetId: string | null) => void;
  onPick: () => void;
  onMatch: () => void;
  onSave: (text: string) => Promise<void>;
}

export function TemplateAssignment({
  page, index, asset, assetIndex, matching, batchMatching, blocked, onHighlight, onPick, onMatch, onSave,
}: AssignmentProps) {
  const t = useT(templateSetupI18n);
  const { show } = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const title = page.outline_content?.title || t('ts.page', { num: index + 1 });
  const confidence = page.template_match_confidence;

  async function save() {
    if (draft === null || saving) return;
    setSaving(true);
    try {
      await onSave(draft);
      setDraft(null);
    } catch {
      show({ message: t('ts.saveFailed'), type: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="min-w-0 space-y-3 px-3 py-4 hover:bg-background-tertiary sm:px-5"
      onMouseEnter={() => onHighlight(asset?.id || null)}
      onMouseLeave={() => onHighlight(null)}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="hidden w-5 shrink-0 text-center text-sm tabular-nums text-foreground-tertiary sm:block">{index + 1}</span>
        <button type="button" onClick={onPick} aria-label={t('ts.pickTemplate') + ' · ' + title}
          className="relative flex aspect-video w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-canvas hover:border-accent sm:w-[120px]">
          {asset ? (
            <>
              <img src={getImageUrl(asset.thumb_url || asset.image_url)} alt={asset.user_label || asset.id} className="size-full object-contain" />
              <span className="absolute bottom-1 left-1 rounded bg-slate-950/70 px-1.5 text-[11px] text-white">#{assetIndex + 1}</span>
            </>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-foreground-tertiary">
              <LayoutTemplate size={14} />{t('ts.unconfirmed')}
            </span>
          )}
        </button>
        <div className="min-w-24 flex-1 space-y-1.5 text-xs text-foreground-secondary">
          <h3 className="line-clamp-2 break-words text-sm font-semibold text-foreground sm:text-[15px]">{title}</h3>
          {page.template_selection_source === 'auto' && (
            <span className="inline-flex items-center gap-1 text-action" title={page.template_match_reason || undefined}>
              <Wand2 size={13} />{t('ts.autoMatched')}
              {typeof confidence === 'number' && <span>{Math.round(confidence * 100)}%</span>}
            </span>
          )}
          {page.template_selection_source === 'manual' && asset && <p>{t('ts.manualPicked')}</p>}
          {page.template_style_text && (
            <p className="line-clamp-2 break-words">{t('ts.currentStyle')} · {page.template_style_text}</p>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <IconButton size="sm" variant="primary" icon={<LayoutTemplate size={16} />} label={t('ts.pickTemplate')} onClick={onPick} />
          <IconButton size="sm" icon={<Sparkles size={16} />} label={blocked || t('ts.autoMatchPage')} disabled={!!blocked || batchMatching} loading={matching} onClick={onMatch} />
          <IconButton size="sm" icon={<PenLine size={16} />} label={t('ts.editStyle')} active={draft !== null} disabled={saving}
            onClick={() => setDraft(draft === null ? page.template_style_text || '' : null)} />
        </div>
      </div>
      {draft !== null && (
        <div className="flex items-end gap-2">
          <textarea
            className="field min-h-20 flex-1 resize-y" placeholder={t('ts.stylePlaceholder')}
            autoFocus disabled={saving} aria-label={t('ts.editStyle')} value={draft} onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault();
                void save();
              }
            }}
          />
          <Button size="sm" loading={saving} onClick={save}>{t('ts.saveStyle')}</Button>
        </div>
      )}
    </div>
  );
}
