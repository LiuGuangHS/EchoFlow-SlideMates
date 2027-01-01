import type { ReactNode } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { cn } from '@/utils';

interface TemplateThumbnailProps {
  image: string;
  name: string;
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
  fit?: 'contain' | 'cover';
  badge?: ReactNode;
  onDelete?: () => void;
  deleteLabel?: string;
}

export function TemplateThumbnail({
  image, name, selected, onSelect, disabled, fit = 'cover', badge, onDelete, deleteLabel,
}: TemplateThumbnailProps) {
  return (
    <div className="group relative min-w-0">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={selected}
        onClick={onSelect}
        className="block w-full rounded-xl text-left disabled:cursor-wait"
      >
        <span className={cn(
          'relative block aspect-video overflow-hidden rounded-xl bg-background-secondary shadow-sm transition-shadow after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-inset after:ring-slate-900/10 dark:after:ring-white/10',
          selected ? 'ring-[3px] ring-accent ring-offset-2 ring-offset-canvas' : 'group-hover:shadow-md'
        )}>
          <img src={image} alt={name} className={cn(
            'size-full',
            fit === 'contain' ? 'object-contain' : 'object-cover transition-transform duration-300 group-hover:scale-[1.03]'
          )} />
          {selected && (
            <span className="absolute right-2.5 top-2.5 grid size-6 place-items-center rounded-full bg-accent-600 text-white shadow ring-2 ring-white">
              <Check size={15} strokeWidth={3} />
            </span>
          )}
        </span>
        <span className="mt-2.5 flex items-center gap-2">
          <span aria-hidden="true" className={cn(
            'min-w-0 flex-1 truncate text-sm font-medium',
            selected ? 'text-action' : 'text-foreground-secondary group-hover:text-foreground'
          )}>
            {name}
          </span>
          {badge}
        </span>
      </button>
      {onDelete && !selected && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={deleteLabel}
          title={deleteLabel}
          className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg bg-background-elevated text-foreground-secondary shadow-sm hover:text-red-500 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
        >
          <Trash2 size={15} />
        </button>
      )}
    </div>
  );
}
