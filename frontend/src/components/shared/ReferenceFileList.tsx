import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { ReferenceFile } from '@/api/endpoints';
import { useReferenceFiles } from '@/hooks/useReferenceFiles';
import { useT } from '@/hooks/useT';
import { ReferenceFileCard } from './ReferenceFileCard';
import { useToast, type ToastHandler } from './Toast';

const FilePreviewModal = lazy(() => import('./FilePreviewModal').then(module => ({ default: module.FilePreviewModal })));

const referenceFileListI18n = {
  zh: { referenceFile: { uploadedFiles: "已上传的文件", messages: { loadFailed: "加载参考文件列表失败" } } },
  en: { referenceFile: { uploadedFiles: "Uploaded Files", messages: { loadFailed: "Failed to load reference file list" } } }
};

interface ReferenceFileListProps {
  // 两种模式：1. 从 API 加载（传入 projectId） 2. 直接显示（传入 files）
  projectId?: string | null;
  files?: ReferenceFile[]; // 如果传入 files，则直接显示，不从 API 加载
  onFileClick?: (fileId: string) => void;
  onFileStatusChange?: (file: ReferenceFile) => void;
  onFileDelete?: (fileId: string) => void; // 如果传入，使用外部删除逻辑
  deleteMode?: 'delete' | 'remove';
  title?: ReactNode; // 自定义标题
  className?: string; // 自定义样式
  showToast?: ToastHandler;
}

export function ReferenceFileList({
  projectId, files: externalFiles, onFileClick, onFileStatusChange, onFileDelete,
  deleteMode = 'remove', title, className = 'mb-6', showToast: notify,
}: ReferenceFileListProps) {
  const t = useT(referenceFileListI18n);
  const { show } = useToast();
  const showToast = notify ?? show;
  const [preview, setPreview] = useState<string | null>(null);
  const { data, mutate } = useReferenceFiles(externalFiles ? null : projectId, {
    onError: () => showToast({ type: 'error', message: t('referenceFile.messages.loadFailed') }),
  });
  const files = externalFiles ?? data ?? [];
  if (!files.length) return null;

  return (
    <div className={className}>
      <h3 className="mb-2 text-sm font-medium">{title ?? t('referenceFile.uploadedFiles')}</h3>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-2">
        {files.map(file => (
          <ReferenceFileCard
            key={file.id} file={file} showToast={showToast} onClick={() => (onFileClick ?? setPreview)(file.id)}
            deleteMode={!projectId && externalFiles && deleteMode === 'remove' ? 'draft' : deleteMode}
            onDelete={id => {
              if (!externalFiles) void mutate(current => current?.filter(item => item.id !== id), false);
              onFileDelete?.(id);
            }}
            onStatusChange={updated => {
              if (!externalFiles) void mutate(current => current?.map(item => item.id === updated.id ? updated : item), false);
              onFileStatusChange?.(updated);
            }}
          />
        ))}
      </div>
      {preview && (
        <Suspense fallback={null}>
          <FilePreviewModal fileId={preview} onClose={() => setPreview(null)} />
        </Suspense>
      )}
    </div>
  );
}
