import { CheckSquare, Sparkles, Square } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Page } from '@/types';
import { isGeneratingImage } from '@/utils/projectUtils';
import { QualityControlToggle, type QualityControlProps } from './QualityControlToggle';
import { previewI18n } from './previewI18n';
import { SlideCard } from './SlideCard';

interface SlideFilmstripProps {
  pages: Page[];
  index: number;
  aspectRatio: string;
  quality: QualityControlProps;
  selection?: Set<string>;
  onSelection: (ids?: Set<string>) => void;
  onChange: (index: number) => void;
  onEdit: (index: number) => void;
  onGenerate: () => void;
}

export function SlideFilmstrip({
  pages, index, aspectRatio, quality, selection, onSelection, onChange, onEdit, onGenerate,
}: SlideFilmstripProps) {
  const t = useT(previewI18n);
  const generating = useProjectStore(state => state.pageGeneratingTasks);
  const deletePage = useProjectStore(state => state.deletePageById);
  const generatedIds = pages.filter(page => page.generated_image_path).map(page => page.id || page.page_id);
  const allSelected = selection?.size === generatedIds.length;
  const canGenerate = pages.some(page => {
    const id = page.id || page.page_id;
    return (!selection || selection.has(id)) && !generating[id] && !isGeneratingImage(page);
  });
  const buttonLabel = selection?.size
    ? t('preview.generateSelected', { count: selection.size })
    : t('preview.batchGenerate', { count: pages.length });

  function select(page: Page, position: number) {
    if (!selection || !page.generated_image_path) {
      onChange(position);
      return;
    }
    const id = page.id || page.page_id;
    const next = new Set(selection);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelection(next);
  }

  return (
    <aside className="grid min-h-0 w-full shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center xs:flex xs:flex-col xs:items-stretch border-b border-border bg-background-secondary xs:w-[180px] md:w-[218px] xs:border-b-0 xs:border-r xl:w-[252px] 2xl:w-[270px]">
      <div className="flex shrink-0 flex-col gap-3 px-3 py-2 xs:border-b xs:border-border-secondary md:px-4 md:py-4">
        <Button
          type="button" className="h-9 w-fit max-w-full px-3 text-[13px] xs:w-full xs:px-2 md:h-10 md:px-3 md:text-sm"
          icon={<Sparkles size={16} />} onClick={onGenerate}
          disabled={!canGenerate}
        >
          <span className="truncate">{buttonLabel}</span>
        </Button>
        <QualityControlToggle {...quality} />
      </div>
      <div className="contents min-h-0 overflow-y-auto xs:block xs:flex-1">
        <div className="z-10 flex items-center justify-between gap-2 bg-background-secondary pr-3 xs:sticky xs:top-0 xs:h-11 xs:px-3 md:h-12 md:px-4">
          <button
            type="button" aria-pressed={!!selection} className="control h-8 px-1 text-xs aria-pressed:text-action"
            onClick={() => onSelection(selection ? undefined : new Set())}
          >
            {selection ? <CheckSquare size={14} /> : <Square size={14} />}
            {t(selection ? 'preview.cancelMultiSelect' : 'preview.multiSelect')}
          </button>
          {selection ? (
            <button
              type="button" className="control h-8 px-1 text-xs text-action"
              onClick={() => onSelection(new Set(allSelected ? [] : generatedIds))}
            >
              {t(allSelected ? 'common.deselectAll' : 'common.selectAll')}
            </button>
          ) : (
            <span className="hidden text-xs tabular-nums text-foreground-tertiary xs:inline">
              {t('preview.pageCount', { count: pages.length })}
            </span>
          )}
        </div>
        <div className="col-span-2 flex gap-3 overflow-x-auto px-4 pb-3 pt-1 xs:flex-col xs:overflow-visible md:gap-5 md:px-5 xs:pb-6">
          {pages.map((page, position) => {
            const id = page.id || page.page_id;
            return (
              <SlideCard
                key={id} page={page} index={position} aspectRatio={aspectRatio}
                isSelected={index === position} isGenerating={!!generating[id]} checked={selection?.has(id)}
                onClick={() => select(page, position)} onEdit={() => onEdit(position)} onDelete={() => deletePage(id)}
              />
            );
          })}
        </div>
      </div>
    </aside>
  );
}
