import { useMemo } from 'react';
import { getImageUrl } from '@/api/client';
import { getUploadingPreviewUrl, isUploadingUrl } from '@/hooks/useImagePaste';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { getMarkdownImages, imageName } from '@/utils/markdownImages';
import { ReferenceImage } from './ReferenceImage';

const labels = {
  zh: { title: '图片预览', remove: '移除图片' },
  en: { title: 'Image Preview', remove: 'Remove image' },
};

interface ImagePreviewListProps {
  content: string;
  onRemoveImage?: (url: string, index: number) => void;
  className?: string;
  compact?: boolean;
}

export function ImagePreviewList({ content, onRemoveImage, className, compact }: ImagePreviewListProps) {
  const t = useT(labels);
  const images = useMemo(() => getMarkdownImages(content), [content]);
  if (!images.length) return null;
  return (
    <div className={className}>
      {!compact && <p className="mb-1 text-sm font-medium text-foreground-secondary">{t('title')} ({images.length})</p>}
      <div className={cn('flex items-center gap-3 overflow-x-auto py-2', compact ? 'px-3' : 'px-1')}>
        {images.map((image, index) => {
          const name = imageName(image);
          return (
            <ReferenceImage
              key={image.url + '-' + index} compact={compact} alt={name}
              source={getImageUrl(getUploadingPreviewUrl(image.url))} busy={isUploadingUrl(image.url)}
              removeLabel={t('remove') + ' ' + name}
              onRemove={onRemoveImage && (() => onRemoveImage(image.url, index))}
            />
          );
        })}
      </div>
    </div>
  );
}

export default ImagePreviewList;
