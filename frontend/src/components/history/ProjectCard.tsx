import { Checkbox } from '@/components/shared/Checkbox';
import { useState } from 'react';
import { FileText, Pencil, Trash2 } from 'lucide-react';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { getProjectTitle, getFirstPageImage, formatDate, getStatusText } from '@/utils/projectUtils';
import type { Project } from '@/types';

const copy = {
  zh: { pages: '{{count}} 页', select: '选择「{{title}}」', edit: '修改项目名称', open: '打开「{{title}}」' },
  en: { pages: '{{count}} slides', select: 'Select {{title}}', edit: 'Rename project', open: 'Open {{title}}' },
};

interface ProjectCardProps {
  project: Project;
  selected: boolean;
  selecting: boolean;
  disabled: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onDelete: () => void;
  onRename: (title: string) => Promise<boolean>;
}

export function ProjectCard({
  project, selected, selecting, disabled, onOpen, onToggle, onDelete, onRename,
}: ProjectCardProps) {
  const t = useT(copy);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failedImage, setFailedImage] = useState('');
  const title = getProjectTitle(project);
  const cover = getFirstPageImage(project);
  const firstPage = project.pages?.[0]?.outline_content;
  const points = firstPage?.points?.slice(0, 3) ?? [];

  async function save(value: string) {
    if (saving) return;
    if (value.trim() === title) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const saved = await onRename(value.trim());
    setSaving(false);
    if (saved) setEditing(false);
  }

  return (
    <article data-project-id={project.id || project.project_id} className="group min-w-0">
      <div className="relative">
        <button
          type="button"
          onClick={selecting ? onToggle : onOpen}
          disabled={disabled || editing}
          aria-label={t(selecting ? 'select' : 'open', { title })}
          className={cn(
            'block aspect-video w-full overflow-hidden rounded-xl border bg-background-secondary text-left shadow-sm transition-shadow',
            selected ? 'border-accent ring-2 ring-accent' : 'border-border hover:shadow-md'
          )}
        >
          {cover && cover !== failedImage ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              className="size-full object-contain"
              onError={() => setFailedImage(cover)}
            />
          ) : (
            <span className="flex h-full flex-col justify-center gap-2 px-[11%]">
              <span className="mb-1 h-1 w-9 bg-accent" />
              <span className="line-clamp-2 break-words text-lg font-semibold leading-tight">{firstPage?.title || title}</span>
              {points.map((point, index) => (
                <span key={index} className="truncate text-xs text-foreground-tertiary">{point}</span>
              ))}
            </span>
          )}
        </button>
        <label className={cn(
          'absolute left-2 top-2 grid size-8 cursor-pointer place-items-center rounded-lg bg-background-elevated shadow transition-opacity',
          !selecting && 'focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0'
        )}>
          <Checkbox checked={selected} disabled={disabled} onChange={onToggle} aria-label={t('select', { title })} />
        </label>
        <span className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-slate-950/75 px-2 py-1 text-xs text-white">
          <FileText size={12} />
          {t('pages', { count: project.pages?.length || 0 })}
        </span>
      </div>
      <div className="mt-2 flex min-h-9 items-center gap-2">
        {editing ? (
          <input
            type="text"
            aria-label={t('edit')}
            autoFocus
            defaultValue={title}
            onFocus={event => event.target.select()}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') setEditing(false);
            }}
            onBlur={event => save(event.currentTarget.value)}
            readOnly={saving}
            className="h-9 min-w-0 flex-1 rounded-lg border border-accent bg-background-primary px-2 text-base"
          />
        ) : (
          <h2 className="min-w-0 flex-1 text-base font-semibold">
            <button
              className="flex w-full items-center gap-2 text-left hover:text-action"
              disabled={disabled || selecting}
              onClick={() => setEditing(true)}
              title={t('edit')}
            >
              <span className="truncate">{title}</span>
              <Pencil size={14} className="shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100" />
            </button>
          </h2>
        )}
        <button
          type="button"
          onClick={onDelete}
          disabled={disabled || selecting || editing}
          className="control-square size-8 text-foreground-tertiary hover:text-red-500"
          title={t('common.delete')}
          aria-label={t('common.delete')}
        >
          <Trash2 size={16} />
        </button>
      </div>
      <p className="flex flex-wrap gap-x-3 text-[13px] text-foreground-tertiary">
        <span>{getStatusText(project)}</span>
        <time>{formatDate(project.updated_at || project.created_at)}</time>
      </p>
    </article>
  );
}
