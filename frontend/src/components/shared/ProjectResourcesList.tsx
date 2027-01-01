import { useState } from 'react';
import { FileText, ImageIcon, RefreshCw, X } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { materialName } from '@/components/materials/MaterialGrid';
import { useMaterialLibrary } from '@/components/materials/useMaterialLibrary';
import { useReferenceFiles } from '@/hooks/useReferenceFiles';
import { useT } from '@/hooks/useT';
import type { Material } from '@/types';
import { IconButton } from './IconButton';
import { ReferenceFileList } from './ReferenceFileList';
import type { ToastHandler } from './Toast';

const labels = {
  zh: { files: '已上传的文件', images: '已上传图片', refresh: '刷新列表', failed: '图片加载失败', remove: '删除此素材' },
  en: { files: 'Uploaded files', images: 'Uploaded images', refresh: 'Refresh list', failed: 'Image load failed', remove: 'Delete this material' },
};

interface ProjectResourcesListProps {
  projectId: string | null;
  className?: string;
  showFiles?: boolean;
  showImages?: boolean;
  onFileClick?: (fileId: string) => void;
  onImageClick?: (material: Material) => void;
  showToast?: ToastHandler;
}

function ResourceHeading({ kind, count, busy, refresh }: {
  kind: 'images' | 'files';
  count: number;
  busy: boolean;
  refresh: () => void;
}) {
  const t = useT(labels);
  const Icon = kind === 'files' ? FileText : ImageIcon;
  return (
    <span className="flex items-center gap-2 text-sm font-medium">
      <Icon size={16} />{t(kind)} ({count})
      <IconButton className="ml-auto" size="sm" label={t('refresh')} loading={busy} icon={<RefreshCw size={14} />} onClick={refresh} />
    </span>
  );
}

function ResourceImage({ item, onOpen, onRemove, deleting }: {
  item: Material;
  onOpen?: (item: Material) => void;
  onRemove: (item: Material) => void;
  deleting: boolean;
}) {
  const t = useT(labels);
  const [failed, setFailed] = useState(false);
  const name = materialName(item);
  return (
    <div className="relative shrink-0">
      <button
        type="button" title={name} onClick={() => onOpen?.(item)}
        className="group relative size-32 overflow-hidden rounded-lg border border-border bg-background-tertiary hover:border-accent"
      >
        {failed ? <span className="text-xs text-foreground-secondary">{t('failed')}</span> : (
          <img src={getImageUrl(item.url)} alt={name} className="size-full object-cover" onError={() => setFailed(true)} />
        )}
        <span className="absolute inset-x-0 bottom-0 truncate bg-black/70 p-1 text-xs text-white opacity-0 group-hover:opacity-100">
          {name}
        </span>
      </button>
      <IconButton
        size="sm" label={t('remove')} icon={<X size={15} />} loading={deleting}
        className="absolute right-1 top-1 bg-background-elevated" variant="danger" onClick={() => onRemove(item)}
      />
    </div>
  );
}

export function ProjectResourcesList({
  projectId, className = 'mb-4', showFiles = true, showImages = true, onFileClick, onImageClick, showToast,
}: ProjectResourcesListProps) {
  const files = useReferenceFiles(showFiles ? projectId : null);
  const images = useMaterialLibrary(showImages ? projectId : null, showToast);
  if (!projectId || (!files.data?.length && !images.items.length)) return null;

  return (
    <div className={className}>
      {!!files.data?.length && (
        <ReferenceFileList
          projectId={projectId} files={files.data} showToast={showToast} className="mb-4"
          title={<ResourceHeading kind="files" count={files.data.length} busy={files.isValidating} refresh={() => files.mutate()} />}
          onFileClick={onFileClick}
          onFileDelete={id => files.mutate(current => current?.filter(file => file.id !== id), false)}
          onFileStatusChange={updated => files.mutate(current => current?.map(file => file.id === updated.id ? updated : file), false)}
        />
      )}
      {!!images.items.length && (
        <section className="space-y-2">
          <ResourceHeading kind="images" count={images.items.length} busy={images.isValidating} refresh={() => images.reload()} />
          <div className="flex gap-3 overflow-x-auto pb-2">
            {images.items.map(item => (
              <ResourceImage
                key={item.id + item.url} item={item} onOpen={onImageClick}
                onRemove={images.remove} deleting={images.deleting.has(item.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default ProjectResourcesList;
