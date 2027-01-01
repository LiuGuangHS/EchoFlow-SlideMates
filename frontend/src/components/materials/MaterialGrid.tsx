import { Check, Expand, Loader2, Trash2 } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { useT } from '@/hooks/useT';
import type { Material } from '@/types';
import { cn } from '@/utils';

const labels = {
  zh: { preview: '预览素材', remove: '删除素材', grid: '素材列表' },
  en: { preview: 'Preview material', remove: 'Delete material', grid: 'Materials' },
};

export function materialName(item: Material) {
  return item.prompt?.trim() || item.name?.trim() || item.original_filename?.trim()
    || item.source_filename?.trim() || item.filename || item.url;
}

interface MaterialGridProps {
  items: Material[];
  selected: ReadonlyMap<string, Material>;
  deleting: Set<string>;
  onToggle: (item: Material) => void;
  onPreview: (item: Material) => void;
  onDelete: (item: Material) => void;
  embedded: boolean;
}

export function MaterialGrid({ items, selected, deleting, onToggle, onPreview, onDelete, embedded }: MaterialGridProps) {
  const t = useT(labels);

  return (
    <div
      role="group"
      aria-label={t('grid')}
      className={cn(
        'grid grid-cols-2 gap-x-3 gap-y-5 p-1 sm:grid-cols-4',
        embedded ? 'sm:gap-5' : 'max-h-96 overflow-y-auto'
      )}
    >
      {items.map(item => {
        const active = selected.has(item.id);
        const busy = deleting.has(item.id);
        const name = materialName(item);
        return (
          <div key={item.id} className="group relative min-w-0">
            <button
              type="button"
              onClick={() => onToggle(item)}
              aria-pressed={active}
              disabled={busy}
              title={name}
              className="block w-full rounded-xl text-left"
            >
              <span className={cn(
                'relative block overflow-hidden rounded-xl border bg-background-tertiary',
                embedded ? 'aspect-video' : 'aspect-[4/3]',
                active ? 'border-accent ring-2 ring-accent' : 'border-border hover:border-border-hover'
              )}>
                <img src={getImageUrl(item.url)} alt={name} loading="lazy" className="size-full object-contain" />
                {active && (
                  <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-accent-600 text-white ring-2 ring-white">
                    <Check aria-hidden="true" size={15} strokeWidth={3} />
                  </span>
                )}
              </span>
              <span aria-hidden="true" className="mt-2 block truncate text-[13px] font-medium text-foreground-secondary">{name}</span>
            </button>
            <div className="absolute right-1.5 top-1.5 flex gap-1 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0">
              <button
                type="button"
                className="control-square size-7 bg-background-elevated shadow-sm"
                aria-label={t('preview')}
                title={t('preview')}
                onClick={() => onPreview(item)}
              >
                <Expand size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="control-square size-7 bg-background-elevated shadow-sm hover:text-red-500"
                aria-label={t('remove')}
                title={t('remove')}
                onClick={() => onDelete(item)}
                disabled={busy}
              >
                {busy ? <Loader2 size={14} aria-hidden="true" className="animate-spin" /> : <Trash2 size={14} aria-hidden="true" />}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
