import { useRef, useState } from 'react';
import { ReactCrop, convertToPercentCrop, convertToPixelCrop, type PercentCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { Crop, FolderOpen, ImageIcon, Layers, Loader2, Upload, X } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import type { MaterialSelectionRect } from '@/api/endpoints';
import type { MaterialRun } from '@/hooks/useMaterialRuns';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { useImagePreview } from '@/hooks/useImagePreview';
import { MaterialUpload } from './MaterialInputs';
import { materialGeneratorI18n } from './materialGeneratorI18n';

export type Stage = 'source' | 'result';

interface CanvasProps {
  stage: Stage;
  onStage: (stage: Stage) => void;
  source: File | null;
  onSource: (file: File) => void;
  onLibrary: () => void;
  allowSelection: boolean;
  selection: MaterialSelectionRect | null;
  onSelection: (rect: MaterialSelectionRect | null) => void;
  run?: MaterialRun;
  onClear: () => void;
  onPromote: (url: string) => void;
  ratio: string;
}

function SourceImage({ source, selection, onSelection, allowSelection }: Pick<CanvasProps, 'source' | 'selection' | 'onSelection' | 'allowSelection'>) {
  const t = useT(materialGeneratorI18n);
  const url = useImagePreview(source);
  const image = useRef<HTMLImageElement>(null);
  const [selecting, setSelecting] = useState(false);
  const enabled = allowSelection && selecting;
  const crop = allowSelection && selection
    ? convertToPercentCrop({ ...selection, unit: 'px' }, selection.image_width, selection.image_height)
    : undefined;

  function changeRegion(percent: PercentCrop) {
    const img = image.current;
    if (!img?.naturalWidth || !img.naturalHeight) return;
    const { naturalWidth: width, naturalHeight: height } = img;
    // Keep the selection anchored to the original image through resizing and fullscreen changes.
    const rect = convertToPixelCrop(percent, width, height);
    const x = Math.round(rect.x);
    const y = Math.round(rect.y);
    onSelection({
      x, y,
      width: Math.min(width - x, Math.round(rect.width)),
      height: Math.min(height - y, Math.round(rect.height)),
      image_width: width,
      image_height: height,
    });
  }

  return (
    <div data-testid="material-source-canvas" className="flex w-full min-w-0 flex-col items-center justify-center gap-3">
      {url ? (
        <>
          <ReactCrop
            crop={crop}
            disabled={!enabled}
            onChange={(_, percent) => changeRegion(percent)}
          >
            <img ref={image} src={url} alt={t('material.sourceImage')} draggable={false} className="block max-h-[47vh] w-auto max-w-full select-none" />
          </ReactCrop>
          {allowSelection && (
            <div className="flex flex-wrap items-center justify-center gap-2 px-2">
              <button
                type="button"
                data-testid="material-selection-toggle"
                className={cn('control h-9 border border-border bg-background-secondary px-3', enabled && 'border-accent text-action')}
                aria-pressed={enabled}
                onClick={() => setSelecting(!selecting)}
              >
                <Crop size={15} />{t(enabled ? 'material.stopSelection' : 'material.startSelection')}
              </button>
              <span className="text-xs text-foreground-secondary">
                {selection && selection.width > 2 && selection.height > 2
                  ? t('material.selectionReady', { width: selection.width, height: selection.height })
                  : t(enabled ? 'material.ready' : 'material.selectionHint')}
              </span>
            </div>
          )}
        </>
      ) : (
        <>
          <ImageIcon className="text-foreground-tertiary" size={32} strokeWidth={1.5} />
          <p className="text-center text-sm text-foreground-secondary">{t('material.sourceImageHint')}</p>
        </>
      )}
    </div>
  );
}

function ResultPlaceholder({ run, ratio }: Pick<CanvasProps, 'run' | 'ratio'>) {
  const t = useT(materialGeneratorI18n);
  const [width, height] = ratio.split(':').map(Number);
  const pending = run?.status === 'pending' && !run.paused;
  const status = run?.paused ? 'paused' : run?.status;
  return (
    <div
      className="flex max-w-full flex-col items-center justify-center gap-3 rounded-lg border border-border bg-background-secondary px-3 py-4 text-center text-sm text-foreground-tertiary shadow-sm"
      style={{ aspectRatio: width / height, width: 'min(80%, ' + 36 * width / height + 'vh)' }}
      role="status"
    >
      {pending ? <Loader2 size={26} className="animate-spin text-action" /> : <ImageIcon size={30} strokeWidth={1.4} />}
      {status ? t('material.runStatus.' + status) : t('material.generatedPreview')}
    </div>
  );
}

export function MaterialCanvas({
  stage, onStage, source, onSource, onLibrary, allowSelection, selection, onSelection, run, onClear, onPromote, ratio,
}: CanvasProps) {
  const t = useT(materialGeneratorI18n);
  const preview = run?.previewUrl && getImageUrl(run.previewUrl);
  return (
    <>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4">
        <div className="flex items-center gap-1">
          {(['source', 'result'] as const).map(view => (
            <button
              type="button" key={view}
              aria-pressed={stage === view}
              className={cn('control h-8 px-2.5', stage === view && 'bg-action-tint text-action')}
              onClick={() => onStage(view)}
            >
              {t(view === 'source' ? 'material.sourceImage' : 'material.generatedResult')}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1">
          {stage === 'result' && preview ? (
            <>
              <button type="button" onClick={() => onPromote(preview)} className="control h-8 px-2 text-xs text-action">
                <Layers size={16} />{t('material.useResultAsSource')}
              </button>
              <button type="button" className="control-square" aria-label={t('material.clearResult')} title={t('material.clearResult')} onClick={onClear}>
                <X size={17} />
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={onLibrary} className="control-square" aria-label={t('material.selectFromLibrary')} title={t('material.selectFromLibrary')}>
                <FolderOpen size={17} />
              </button>
              <MaterialUpload kind="source" label={t('material.sourceImage')} onFiles={files => onSource(files[0])} className="control h-8 px-2 text-xs">
                <Upload size={15} />{t('common.upload')}
              </MaterialUpload>
            </>
          )}
        </div>
      </div>
      <div className="canvas-grid flex min-h-[280px] flex-1 items-center justify-center overflow-hidden p-3 sm:min-h-[350px] sm:p-5">
        {stage === 'source' ? (
          <SourceImage source={source} selection={selection} onSelection={onSelection} allowSelection={allowSelection} />
        ) : preview ? (
          <img src={preview} alt={t('material.generatedResult')} className="max-h-[55vh] max-w-full rounded-lg object-contain shadow-md" />
        ) : (
          <ResultPlaceholder run={run} ratio={ratio} />
        )}
      </div>
    </>
  );
}
