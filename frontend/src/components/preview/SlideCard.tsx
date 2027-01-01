import { useEffect, useRef } from 'react';
import { Check, Edit2, Image as ImageIcon, Trash2 } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { useT } from '@/hooks/useT';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Skeleton } from '@/components/shared/Loading';
import { useConfirm } from '@/components/shared/ConfirmDialog';
import type { Page } from '@/types';
import { cn } from '@/utils';
import { isGeneratingImage } from '@/utils/projectUtils';

const labels = {
  zh: { confirm: '确定要删除这一页吗？', title: '确认删除', cover: '封面', page: '第 {{n}} 页' },
  en: { confirm: 'Are you sure you want to delete this page?', title: 'Confirm Delete', cover: 'Cover', page: 'Slide {{n}}' },
};

interface SlideCardProps {
  page: Page;
  index: number;
  isSelected: boolean;
  checked?: boolean;
  onClick: () => void;
  onEdit: () => void;
  onDelete: () => void;
  isGenerating: boolean;
  aspectRatio: string;
}

export function SlideCard({ page, index, isSelected, checked, onClick, onEdit, onDelete, isGenerating, aspectRatio }: SlideCardProps) {
  const t = useT(labels);
  const { confirm, ConfirmDialog } = useConfirm();
  const button = useRef<HTMLButtonElement>(null);
  const generating = isGenerating || isGeneratingImage(page);
  const title = page.outline_content?.title || t('page', { n: index + 1 });
  const selecting = checked !== undefined;
  const selected = selecting ? checked : isSelected;
  const image = page.generated_image_path && getImageUrl(page.generated_image_path, page.updated_at);

  useEffect(() => {
    if (isSelected) button.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [index, isSelected]);

  return (
    <div className="group relative w-28 shrink-0 xs:w-full">
      <button
        type="button" ref={button}
        className="block w-full scroll-mt-12 rounded-lg text-left outline-offset-4"
        aria-current={!selecting && isSelected ? 'page' : undefined}
        aria-pressed={checked} onClick={onClick} title={title}
      >
        <span
          className={cn(
            'relative flex h-[62px] w-full items-center justify-center overflow-hidden rounded-lg bg-background-tertiary ring-1 transition-shadow xs:h-auto xs:max-h-56',
            selected ? 'outline outline-2 outline-offset-2 outline-accent ring-transparent' : 'ring-border group-hover:ring-border-hover',
            selecting && !image && 'opacity-60'
          )}
          style={{ aspectRatio }}
        >
          {generating ? <Skeleton className="size-full" /> : image ? (
            <img src={image} alt={'Slide ' + (index + 1)} loading="lazy" decoding="async" className="size-full object-contain" />
          ) : (
            <ImageIcon size={25} strokeWidth={1.4} className="text-foreground-tertiary" />
          )}
          {selecting && image && (
            <span className={cn('absolute left-2 top-2 grid size-5 place-items-center rounded-md border shadow-sm',
              checked ? 'border-accent-600 bg-accent-600 text-white' : 'border-border-hover bg-background-secondary')}>
              {checked && <Check size={14} />}
            </span>
          )}
          {page.status !== 'COMPLETED' && (
            <span className="absolute bottom-1.5 right-1.5 text-xs"><StatusBadge status={page.status} /></span>
          )}
        </span>
        <span className={cn(
          'mt-2 flex items-center gap-2 text-xs font-medium md:text-[13px]',
          selected ? 'text-action' : 'text-foreground-secondary'
        )}>
          <span className="min-w-0 flex-1 truncate">{index + 1}. {title}</span>
          {page.status === 'COMPLETED' && <StatusBadge status={page.status} compact />}
          {index === 0 && <span className="hidden shrink-0 text-xs text-foreground-tertiary md:block">{t('cover')}</span>}
        </span>
      </button>
      {image && !generating && !selecting && (
        <div className="invisible absolute right-2 top-2 hidden rounded-lg bg-background-secondary p-0.5 shadow-md group-focus-within:visible group-hover:visible md:flex">
          <button type="button" title={t('common.edit')} aria-label={t('common.edit')} className="control-square size-8" onClick={onEdit}>
            <Edit2 size={15} />
          </button>
          <button
            type="button" title={t('common.delete')} aria-label={t('common.delete')} className="control-square size-8 hover:text-error"
            onClick={() => confirm(t('confirm'), onDelete, { title: t('title'), variant: 'danger' })}
          >
            <Trash2 size={15} />
          </button>
        </div>
      )}
      {ConfirmDialog}
    </div>
  );
}
