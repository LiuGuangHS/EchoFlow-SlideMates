import { Presentation } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { Button } from '@/components/shared/Button';
import { useT } from '@/hooks/useT';
import type { Page } from '@/types';
import { cn } from '@/utils';
import { previewI18n } from './previewI18n';
import { OpenProperties } from './PropertyPanel';
import { SlideEditPrompt } from './SlideEditPrompt';
import { SlideImage } from './SlideImage';
import { SlidePlaceholder } from './SlidePlaceholder';
import { SlideToolbar } from './SlideToolbar';
import type { SlideEdit } from './useSlideEdit';

interface SlideCanvasProps extends React.ComponentProps<typeof SlideToolbar> {
  page?: Page;
  aspectRatio: string;
  edit: SlideEdit;
  onReturn: () => void;
  onOpenProperties?: () => void;
}

export function SlideCanvas({ page, aspectRatio, edit, onReturn, onOpenProperties, quality, ...toolbar }: SlideCanvasProps) {
  const t = useT(previewI18n);
  const { generating, index, onGenerate } = toolbar;
  const queued = page?.status === 'QUEUED';
  if (!page) {
    return (
      <main className="canvas-grid flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Presentation size={42} strokeWidth={1.3} className="text-foreground-tertiary" />
        <h2 className="text-lg font-semibold">{t('preview.noPages')}</h2>
        <p className="text-sm text-foreground-secondary">{t('preview.noPagesHint')}</p>
        <Button onClick={onReturn}>{t('preview.backToEdit')}</Button>
      </main>
    );
  }

  return (
    <main className="preview-canvas canvas-grid flex min-h-0 min-w-0 flex-1 flex-col [container-type:inline-size]">
      {onOpenProperties && <OpenProperties onOpen={onOpenProperties} />}
      <div className="min-h-0 flex-1 overflow-auto [container-type:size]">
        <div className="preview-stage flex min-h-full w-full flex-col items-center justify-center gap-5 p-4 md:gap-7 md:p-6 lg:[--stage-reserve:150px] xl:p-9 xl:[--stage-reserve:170px]">
          <div
            className={cn(
              'relative w-full shrink-0 overflow-hidden rounded-lg bg-background-secondary shadow-panel ring-1 ring-border',
              edit.inline && 'ring-2 ring-accent'
            )}
            style={{ aspectRatio, maxWidth: 'clamp(72px, calc((100cqh - var(--stage-reserve, 48px)) * ' + aspectRatio + '), 1400px)' }}
          >
            {page.generated_image_path ? (
              <SlideImage
                key={(page.id || page.page_id) + String(edit.inline)}
                url={getImageUrl(page.generated_image_path, page.updated_at)}
                alt={'Slide ' + (index + 1)} inline onCrop={edit.inline ? edit.addFiles : undefined}
              />
            ) : (
              <SlidePlaceholder queued={queued} generating={generating} onGenerate={onGenerate} />
            )}
          </div>
          <div className="hidden w-full lg:block">
            {edit.inline ? <SlideEditPrompt edit={edit} generating={generating} /> : <SlideToolbar {...toolbar} />}
          </div>
        </div>
      </div>
      <SlideToolbar {...toolbar} quality={quality} />
    </main>
  );
}
