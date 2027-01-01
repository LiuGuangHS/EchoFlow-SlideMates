import React, { useState } from 'react';
import { Edit2, RefreshCw, Tag, Layout, Image, Focus, MessageSquare, ImageOff } from 'lucide-react';
import { buildDescriptionContent, getDescriptionText, getExtraFields, readDescription, type DescriptionDraft } from '@/utils/projectUtils';
import { cn } from '@/utils';
import { useT } from '@/hooks/useT';
import { DescriptionFields } from '@/components/editor/DescriptionFields';
import { hasPendingImage } from '@/utils/markdownImages';
import { Card, ContextualStatusBadge, Button, Modal, Skeleton, Markdown } from '@/components/shared';
import { useDescriptionGeneratingState } from '@/hooks/useGeneratingState';
import type { Page } from '@/types';

// DescriptionCard 组件自包含翻译
const descriptionCardI18n = {
  zh: {
    descriptionCard: {
      page: "第 {{num}} 页", regenerate: "重新生成",
      descriptionTitle: "编辑页面描述", description: "页面文字",
      noDescription: "还没有生成描述",
      uploadingImage: "正在上传图片...",
      descriptionPlaceholder: "只写会渲染到页面上的文字（标题、要点、数据等），支持粘贴图片；配图与排版要求请写到下方对应字段",
      coverPage: "封面",
      coverPageTooltip: "第一页为封面页，默认保持简洁风格",
      notInImagePrompt: "不影响图片生成"
    }
  },
  en: {
    descriptionCard: {
      page: "Page {{num}}", regenerate: "Regenerate",
      descriptionTitle: "Edit Descriptions", description: "Page Text",
      noDescription: "No description generated yet",
      uploadingImage: "Uploading image...",
      descriptionPlaceholder: "Only the text to be rendered on the slide (title, points, data); put visuals and layout requirements in the fields below. Supports pasting images",
      coverPage: "Cover",
      coverPageTooltip: "This is the cover page, default to keep simple style",
      notInImagePrompt: "Not used in image generation"
    }
  }
};

export interface DescriptionCardProps {
  page: Page;
  index: number;
  projectId?: string;
  extraFieldNames?: string[];
  imagePromptFields?: string[];
  onUpdate: (data: Partial<Page>) => void;
  onRegenerate: () => void;
  isAiRefining?: boolean;
}

const fieldIcons: Record<string, typeof Tag> = {
  配图与素材: Image, 版式与重点: Layout, 演讲者备注: MessageSquare,
  视觉元素: Image, 视觉焦点: Focus, 排版布局: Layout, 排版建议: Layout,
};

function DescriptionField({ name, text, excluded }: { name: string; text: string; excluded: boolean }) {
  const t = useT(descriptionCardI18n);
  const Icon = fieldIcons[name] || Tag;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground-tertiary">
        <Icon size={14} />{name}
        {excluded && (
          <span className="inline-flex items-center gap-1 text-[11px]">
            <ImageOff size={12} />{t('descriptionCard.notInImagePrompt')}
          </span>
        )}
      </div>
      <Markdown>{text}</Markdown>
    </div>
  );
}

export const DescriptionCard: React.FC<DescriptionCardProps> = React.memo(({
  page,
  index,
  projectId,
  extraFieldNames = [],
  imagePromptFields,
  onUpdate,
  onRegenerate,
  isAiRefining = false,
}) => {
  const t = useT(descriptionCardI18n);

  const text = getDescriptionText(page.description_content);
  const extraFields = getExtraFields(page.description_content) ?? {};

  const [draft, setDraft] = useState<DescriptionDraft | null>(null);
  const generating = useDescriptionGeneratingState(page, isAiRefining);

  const handleEdit = () => setDraft(readDescription(page.description_content));

  function handleSave() {
    if (!draft) return;
    onUpdate({ description_content: buildDescriptionContent(draft) });
    setDraft(null);
  }

  // 合并已有和配置中的字段名（按配置顺序，附加已有但不在配置中的）
  const allFieldNames = [...new Set([...extraFieldNames, ...Object.keys(extraFields)])];
  const populatedFields = allFieldNames.filter(name => extraFields[name]);

  return (
    <>
      <Card className="min-w-0 overflow-hidden" data-testid="description-card">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-3 pt-4 sm:px-5">
          <span className="shrink-0 text-[13px] font-semibold tabular-nums text-action">
            {t('descriptionCard.page', { num: index + 1 })}
          </span>
          {index === 0 && (
            <span title={t('descriptionCard.coverPageTooltip')} className="rounded-md bg-action-tint px-2 py-0.5 text-xs text-action">
              {t('descriptionCard.coverPage')}
            </span>
          )}
          {page.part && <span className="min-w-0 truncate text-[13px] text-foreground-tertiary">{page.part}</span>}
          <div className="ml-auto">
            <ContextualStatusBadge page={page} context="description" />
          </div>
        </div>
        {page.outline_content?.title && (
          <h3 className="break-words px-4 pb-3 text-[17px] font-semibold leading-snug tracking-tight sm:px-5">
            {page.outline_content.title}
          </h3>
        )}
        <div
          className="desc-card-scroll max-h-96 overflow-y-auto break-words px-4 pb-4 text-sm leading-6 text-foreground-secondary sm:px-5"
          data-testid="description-card-content"
        >
          {generating ? (
            <div role="status" className="space-y-2 py-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-3/4" />
              <p className="text-xs text-foreground-tertiary">{t('common.generating')}</p>
            </div>
          ) : (
            <div className={cn('grid gap-4', populatedFields.length && 'xl:grid-cols-[minmax(0,1fr)_minmax(260px,37%)] xl:gap-6')}>
              <div className="min-w-0">
                {text ? <Markdown>{text}</Markdown> : (
                  <p className="text-foreground-tertiary">{t('descriptionCard.noDescription')}</p>
                )}
              </div>
              {populatedFields.length > 0 && (
                <div className="min-w-0 space-y-4 rounded-xl bg-background-tertiary p-4 text-[13px]">
                  {populatedFields.map(name => (
                    <DescriptionField
                      key={name} name={name} text={extraFields[name]}
                      excluded={Boolean(imagePromptFields && !imagePromptFields.includes(name))}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="flex justify-end gap-1 border-t border-border-secondary px-3 py-2">
          <Button variant="ghost" size="sm" icon={<Edit2 size={15} />} onClick={handleEdit} disabled={generating}>
            {t('common.edit')}
          </Button>
          <Button
            variant="ghost" size="sm" className="text-action"
            icon={<RefreshCw size={15} className={generating ? 'animate-spin' : ''} />}
            onClick={onRegenerate} disabled={generating}
          >
            {generating ? t('common.generating') : t('descriptionCard.regenerate')}
          </Button>
        </div>
      </Card>

      {draft && (
        <Modal isOpen onClose={() => setDraft(null)} title={t('descriptionCard.descriptionTitle')} size="lg">
          <div className="space-y-4">
            <DescriptionFields
              projectId={projectId}
              value={draft} onChange={update => setDraft(previous => previous && update(previous))}
              label={t('descriptionCard.description')} placeholder={t('descriptionCard.descriptionPlaceholder')}
              extraFieldNames={extraFieldNames} imagePromptFields={imagePromptFields}
            />
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="ghost" onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
              <Button
                onClick={handleSave}
                disabled={hasPendingImage(draft.text) || Object.values(draft.fields).some(hasPendingImage)}
              >
                {t('common.save')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}, (prev, next) =>
  prev.index === next.index &&
  prev.isAiRefining === next.isAiRefining &&
  prev.projectId === next.projectId &&
  prev.page.id === next.page.id &&
  prev.page.status === next.page.status &&
  prev.page.part === next.page.part &&
  prev.page.outline_content?.title === next.page.outline_content?.title &&
  getDescriptionText(prev.page.description_content) === getDescriptionText(next.page.description_content) &&
  JSON.stringify(getExtraFields(prev.page.description_content)) === JSON.stringify(getExtraFields(next.page.description_content)) &&
  JSON.stringify(prev.extraFieldNames) === JSON.stringify(next.extraFieldNames) &&
  JSON.stringify(prev.imagePromptFields) === JSON.stringify(next.imagePromptFields)
);
