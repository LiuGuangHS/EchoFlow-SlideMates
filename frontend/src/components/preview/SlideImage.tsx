import { useRef, useState } from 'react';
import { Crop } from 'lucide-react';
import { ReactCrop, convertToPixelCrop, type PercentCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { previewI18n } from './previewI18n';

interface SlideImageProps {
  url: string;
  alt: string;
  onCrop?: (files: File[]) => void;
  inline?: boolean;
}

// A slide may have been generated before the project aspect ratio changed.
// Only the intersection of the selection and the displayed image has source pixels.
function cropSlide(image: HTMLImageElement, selection: PercentCrop) {
  const { naturalWidth, naturalHeight } = image;
  const box = image.getBoundingClientRect();
  if (!naturalWidth || !naturalHeight || !box.width || !box.height) return;
  const rect = convertToPixelCrop(selection, box.width, box.height);
  if (rect.width < 10 || rect.height < 10) return;
  const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
  const left = (box.width - naturalWidth * scale) / 2;
  const top = (box.height - naturalHeight * scale) / 2;
  const x = Math.max(0, (rect.x - left) / scale);
  const y = Math.max(0, (rect.y - top) / scale);
  const width = Math.min(naturalWidth, (rect.x + rect.width - left) / scale) - x;
  const height = Math.min(naturalHeight, (rect.y + rect.height - top) / scale) - y;
  if (width <= 0 || height <= 0) return;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d');
  if (!context) return;
  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function SlideImage({ url, alt, onCrop, inline }: SlideImageProps) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const image = useRef<HTMLImageElement>(null);
  const [selecting, setSelecting] = useState(true);
  const [selection, setSelection] = useState<PercentCrop>();

  function finish(event: PointerEvent) {
    if (event.type === 'pointercancel') {
      setSelection(undefined);
      return;
    }
    if (!onCrop || !image.current || !selection) return;
    try {
      const canvas = cropSlide(image.current, selection);
      canvas?.toBlob(blob => {
        if (!blob) return;
        onCrop([new File([blob], 'crop-' + Date.now() + '.png', { type: 'image/png' })]);
        show({ type: 'success', message: t('slidePreview.regionCropSuccess') });
      }, 'image/png');
    } catch {
      show({ type: 'error', message: t('slidePreview.regionCropFailed') });
    }
  }

  const content = (
    <img
      ref={image} draggable={false} alt={alt} src={url}
      className="block size-full select-none object-contain" crossOrigin="anonymous"
    />
  );
  if (!onCrop) return content;
  return (
    <div className="relative size-full">
      <ReactCrop
        className="slide-crop size-full" crop={selection} disabled={!selecting}
        onChange={(_, percent) => setSelection(percent)} onDragEnd={finish}
        renderSelectionAddon={() => (
          <span data-testid={inline ? 'inline-edit-selection' : undefined} className="pointer-events-none absolute inset-0 border-2 border-accent" />
        )}
      >
        {content}
      </ReactCrop>
      <button
        type="button" aria-pressed={selecting}
        className={cn(
          'control absolute left-2 top-2 h-8 gap-1.5 px-2.5 text-xs shadow-md',
          selecting ? 'bg-accent-600 text-white hover:bg-accent-700 hover:text-white' : 'bg-background-elevated'
        )}
        onClick={() => {
          setSelection(undefined);
          setSelecting(!selecting);
        }}
      >
        <Crop size={14} />{t(selecting ? 'preview.endRegionSelect' : 'preview.regionSelect')}
      </button>
    </div>
  );
}
