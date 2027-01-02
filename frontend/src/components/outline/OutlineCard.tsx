import React, { useState, useEffect } from 'react';
import { GripVertical, Edit2, Trash2, Check, X } from 'lucide-react';
import { cn } from '@/utils';
import { persistedMarkdown } from '@/utils/markdownImages';
import { useT } from '@/hooks/useT';
import { useMarkdownAttachments } from '@/components/shared/useMarkdownAttachments';
import { Button, Card, useConfirm, Markdown, ShimmerOverlay } from '@/components/shared';
import { MarkdownTextarea } from '@/components/shared/MarkdownTextarea';
import type { Page } from '@/types';

// OutlineCard 组件自包含翻译
const outlineCardI18n = {
  zh: {
    outlineCard: {
      move: "拖动调整顺序", page: "第 {{num}} 页", chapter: "章节", titleLabel: "标题",
      keyPointsPlaceholder: "要点（每行一个，支持粘贴图片）", confirmDeletePage: "确定要删除这一页吗？",
      confirmDeleteTitle: "确认删除",
      uploadingImage: "正在上传图片...",
      coverPage: "封面",
      coverPageTooltip: "第一页为封面页，通常包含标题和副标题"
    }
  },
  en: {
    outlineCard: {
      move: "Reorder slide", page: "Page {{num}}", chapter: "Chapter", titleLabel: "Title",
      keyPointsPlaceholder: "Key points (one per line, paste images supported)", confirmDeletePage: "Are you sure you want to delete this page?",
      confirmDeleteTitle: "Confirm Delete",
      uploadingImage: "Uploading image...",
      coverPage: "Cover",
      coverPageTooltip: "This is the cover page, usually containing the title and subtitle"
    }
  }
};

interface OutlineCardProps {
  page: Page;
  index: number;
  projectId?: string;
  onUpdate: (data: Partial<Page>) => void;
  onDelete: () => void;
  onClick: () => void;
  isSelected: boolean;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  isAiRefining?: boolean;
  readOnly?: boolean;
}

export const OutlineCard: React.FC<OutlineCardProps> = ({
  page,
  index,
  projectId,
  onUpdate,
  onDelete,
  onClick,
  isSelected,
  dragHandleProps,
  isAiRefining = false,
  readOnly = false,
}) => {
  const t = useT(outlineCardI18n);
  const { confirm, ConfirmDialog } = useConfirm();
  const outlineRaw = page.outline_content ?? { title: '', points: [] as string[] };
  const outline = { ...outlineRaw, points: outlineRaw.points ?? [] };
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(outline.title);
  const [editPoints, setEditPoints] = useState(outline.points.join('\n'));
  const [editPart, setEditPart] = useState(page.part || '');
  const { editorProps, picker, isUploading } = useMarkdownAttachments({ projectId, setContent: setEditPoints });

  // 当 page prop 变化时，同步更新本地编辑状态（如果不在编辑模式）
  useEffect(() => {
    if (!isEditing) {
      setEditTitle(outline.title);
      setEditPoints(outline.points.join('\n'));
      setEditPart(page.part || '');
    }
  }, [outline.title, outline.points, page.part, isEditing]);

  const handleSave = () => {
    const part = editPart.trim();
    onUpdate({
      outline_content: {
        title: editTitle,
        points: persistedMarkdown(editPoints).split('\n').filter((p) => p.trim()),
      },
      ...(part !== (page.part ?? '') && { part }),
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditTitle(outline.title);
    setEditPoints(outline.points.join('\n'));
    setEditPart(page.part || '');
    setIsEditing(false);
  };

  return (
    <Card
      className={cn(
        'relative p-3 transition-colors sm:px-5 sm:py-4',
        isSelected || isEditing ? 'border-accent ring-1 ring-accent' : 'hover:border-border-hover'
      )}
      onClick={!isEditing ? onClick : undefined}
    >
      <ShimmerOverlay show={isAiRefining} />
      <div className="mb-2 flex min-h-8 items-center gap-2">
        <div
          {...dragHandleProps}
          aria-label={t('outlineCard.move')}
          title={t('outlineCard.move')}
          className="control -ml-1 h-8 w-6 shrink-0 cursor-grab touch-none text-foreground-tertiary active:cursor-grabbing"
        >
          <GripVertical size={17} />
        </div>
        <span className="shrink-0 text-[13px] font-semibold tabular-nums text-action">
          {t('outlineCard.page', { num: index + 1 })}
        </span>
        {index === 0 && !isEditing && (
          <span title={t('outlineCard.coverPageTooltip')} className="shrink-0 rounded-md bg-action-tint px-2 py-0.5 text-xs text-action">
            {t('outlineCard.coverPage')}
          </span>
        )}
        {isEditing ? (
          <input
            type="text"
            value={editPart}
            onChange={event => setEditPart(event.target.value)}
            className="field ml-1 h-8 flex-1 text-[13px] sm:max-w-[320px]"
            placeholder={t('outlineCard.chapter')}
          />
        ) : (
          <>
            {page.part && <span className="truncate text-[13px] text-foreground-tertiary">{page.part}</span>}
            <div className="ml-auto flex shrink-0 gap-1">
              <button
                type="button" className="control-square size-8"
                disabled={readOnly}
                aria-label={t('common.edit')} title={t('common.edit')}
                onClick={event => { event.stopPropagation(); setIsEditing(true); }}
              >
                <Edit2 size={16} />
              </button>
              <button
                type="button" className="control-square size-8 hover:text-red-500"
                disabled={readOnly}
                aria-label={t('common.delete')} title={t('common.delete')}
                onClick={event => {
                  event.stopPropagation();
                  confirm(t('outlineCard.confirmDeletePage'), onDelete, {
                    title: t('outlineCard.confirmDeleteTitle'), variant: 'danger',
                  });
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </>
        )}
      </div>
      {isEditing ? (
        <div className="space-y-3">
          <input
            type="text"
            autoFocus
            value={editTitle}
            onChange={event => setEditTitle(event.target.value)}
            className="field w-full text-base font-semibold"
            placeholder={t('outlineCard.titleLabel')}
          />
          <MarkdownTextarea
            {...editorProps}
            value={editPoints}
            onChange={setEditPoints}
            rows={5}
            placeholder={t('outlineCard.keyPointsPlaceholder')}
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={handleCancel} icon={<X size={15} />}>{t('common.cancel')}</Button>
            <Button size="sm" onClick={handleSave} disabled={readOnly || isUploading} icon={<Check size={15} />}>{t('common.save')}</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 break-words pb-1 pl-1 sm:pl-7">
          <h4 className="text-[17px] font-semibold leading-snug tracking-tight">{outline.title}</h4>
          <div className="text-sm leading-6 text-foreground-secondary">
            <Markdown>{outline.points.join('\n')}</Markdown>
          </div>
        </div>
      )}
      {ConfirmDialog}
      {picker}
    </Card>
  );
};
