import { useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useSWRConfig } from 'swr';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { uploadReferenceFile, deleteReferenceFile, type ReferenceFile } from '@/api/endpoints';
import { referenceExtensions, referenceAccept, maxReferenceBytes } from '@/config/referenceFiles';
import { useLibrarySelection } from '@/hooks/useLibrarySelection';
import { startFileParse, useReferenceFiles } from '@/hooks/useReferenceFiles';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { LibraryToolbar, sortLibrary, type LibraryOrder } from './LibraryToolbar';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { IconButton } from './IconButton';
import { Modal } from './Modal';
import { ReferenceFileInfo } from './ReferenceFileInfo';
import { useToast } from './Toast';

const referenceFileSelectorI18n = {
  zh: {
    referenceFile: {
      title: "选择参考文件", totalFiles: "共 {{count}} 个文件",
      selectedCount: "已选择 {{count}} 个",
      deleteFile: "删除文件",
      uploading: "上传中...", uploadFile: "上传文件", clearSelection: "清空选择",
      noRefFiles: "暂无参考文件", noRefFilesHint: '点击「上传文件」按钮添加文件',
      cancel: "取消", confirm: "确定",
      messages: {
        loadFailed: "加载参考文件列表失败", uploadSuccess: "成功上传 {{count}} 个文件", uploadFailed: "上传文件失败",
        deleteSuccess: "文件删除成功", deleteFailed: "删除文件失败",
        maxSelection: "最多只能选择 {{count}} 个文件",
        parseFailed: "触发文件解析失败"
      }
    },
    shared: { pptTip: "提示：建议将PPT转换为PDF格式上传，可获得更好的解析效果" }
  },
  en: {
    referenceFile: {
      title: "Select Reference Files", totalFiles: "{{count}} files",
      selectedCount: "{{count}} selected",
      deleteFile: "Delete File",
      uploading: "Uploading...", uploadFile: "Upload File", clearSelection: "Clear Selection",
      noRefFiles: "No reference files", noRefFilesHint: "Click \"Upload File\" to add files",
      cancel: "Cancel", confirm: "Confirm",
      messages: {
        loadFailed: "Failed to load reference file list", uploadSuccess: "Successfully uploaded {{count}} file(s)", uploadFailed: "Failed to upload file",
        deleteSuccess: "File deleted successfully", deleteFailed: "Failed to delete file",
        maxSelection: "Maximum {{count}} files can be selected",
        parseFailed: "Failed to trigger file parsing"
      }
    },
    shared: { pptTip: "Tip: Convert PPT to PDF for better parsing results" }
  }
};

interface ReferenceFileSelectorProps {
  projectId?: string | null; // 可选，如果不提供则使用全局文件
  isOpen: boolean;
  onClose: () => void;
  onSelect: (files: ReferenceFile[]) => void;
  multiple?: boolean; // 是否支持多选
  maxSelection?: number; // 最大选择数量
  initialSelectedIds?: string[]; // 初始已选择的文件ID列表
}

function ReferencePicker({
  projectId, onClose, onSelect, multiple = true, maxSelection, initialSelectedIds = [],
}: ReferenceFileSelectorProps) {
  const t = useT(referenceFileSelectorI18n);
  const { show } = useToast();
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState<LibraryOrder>('newest');
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const { selected, toggle, setAll, chosen, remove: deselect, clear } = useLibrarySelection<ReferenceFile>({
    multiple, maxSelection,
    onLimit: count => show({ message: t('referenceFile.messages.maxSelection', { count }), type: 'info' }),
  });
  const [initialized, setInitialized] = useState(false);
  const busy = uploading || submitting || !!deleting;
  const { mutate: updateLists } = useSWRConfig();
  const { data: files, mutate, isValidating, error } = useReferenceFiles(filter, {
    shouldRetryOnError: false,
    refreshInterval: data => data?.some(file => file.parse_status === 'parsing') ? 2000 : 0,
  });

  useEffect(() => {
    if (!files || initialized) return;
    setAll(files.filter(file => initialSelectedIds.includes(file.id)).map(file => [file.id, file]));
    setInitialized(true);
  }, [files, initialSelectedIds, initialized, setAll]);

  async function confirm() {
    setSubmitting(true);
    try {
      const parsed = await Promise.all(chosen(files ?? []).map(async file => {
        if (file.parse_status !== 'pending' && file.parse_status !== 'failed') return file;
        try {
          return await startFileParse(file);
        } catch {
          return { ...file, parse_status: 'failed' as const, error_message: t('referenceFile.messages.parseFailed') };
        }
      }));
      if (parsed.some(file => file.parse_status === 'failed')) {
        show({ message: t('referenceFile.messages.parseFailed'), type: 'error' });
      }
      onSelect(parsed);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  async function upload(incoming: File[]) {
    const targetId = filter === 'all' || filter === 'none' ? null : filter;
    if (incoming.some(file => /\.pptx?$/i.test(file.name))) show({ message: t('shared.pptTip') });
    setUploading(true);
    try {
      const results = await Promise.allSettled(incoming.map(file => uploadReferenceFile(file, targetId)));
      const uploaded = results.flatMap(result => result.status === 'fulfilled' && result.value.data?.file ? [result.value.data.file] : []);
      if (uploaded.length) {
        await mutate(current => {
          const merged = new Map(current?.map(file => [file.id, file]));
          uploaded.forEach(file => merged.set(file.id, file));
          return Array.from(merged.values());
        });
        show({ type: 'success', message: t('referenceFile.messages.uploadSuccess', { count: uploaded.length }) });
      }
      if (uploaded.length < incoming.length) show({ type: 'error', message: t('referenceFile.messages.uploadFailed') });
    } finally {
      setUploading(false);
    }
  }

  const dropzone = useDropzone({
    noClick: true, noKeyboard: true, disabled: busy,
    maxSize: maxReferenceBytes,
    validator: file => referenceExtensions.includes(file.name.split('.').pop()?.toLowerCase() || '')
      ? null : { code: 'file-invalid-type', message: t('referenceFile.messages.uploadFailed') },
    onDropAccepted: upload,
    onDropRejected: () => show({ type: 'error', message: t('referenceFile.messages.uploadFailed') }),
  });

  async function remove(id: string) {
    setDeleting(id);
    try {
      await deleteReferenceFile(id);
      deselect(id);
      await updateLists(
        key => Array.isArray(key) && key[0] === 'reference-files',
        (cached?: ReferenceFile[]) => cached?.filter(file => file.id !== id),
        { revalidate: false },
      );
      show({ type: 'success', message: t('referenceFile.messages.deleteSuccess') });
    } catch {
      show({ type: 'error', message: t('referenceFile.messages.deleteFailed') });
    } finally {
      setDeleting(undefined);
    }
  }

  return (
    <div {...dropzone.getRootProps()} className="space-y-4">
      <LibraryToolbar
        kind="references" projectId={projectId} filter={filter} onFilter={setFilter}
        order={sort} onOrder={setSort} refreshing={isValidating} onRefresh={() => mutate()} disabled={busy}
      >
        <Button
          icon={<Upload size={16} />} loading={uploading} disabled={busy} onClick={dropzone.open}
          className="w-full sm:w-auto"
        >
          {t(uploading ? 'referenceFile.uploading' : 'referenceFile.uploadFile')}
        </Button>
        <input {...dropzone.getInputProps({ accept: referenceAccept })} />
      </LibraryToolbar>
      <div className={cn(
        'max-h-[45dvh] min-h-48 overflow-y-auto rounded-xl border border-border',
        dropzone.isDragActive && 'border-dashed border-accent bg-action-tint'
      )}>
        {error ? (
          <div role="alert" className="p-8 text-center text-sm text-error">{t('referenceFile.messages.loadFailed')}</div>
        ) : !files ? (
          <div className="grid min-h-48 place-items-center"><Loader2 className="animate-spin text-action" size={20} /></div>
        ) : files.length ? (
          <ul className="divide-y divide-border-secondary" aria-label={t('referenceFile.title')}>
            {sortLibrary(files, sort, file => file.filename).map(file => (
              <li key={file.id} className={cn('flex items-center gap-1 pr-2 hover:bg-background-hover', selected.has(file.id) && 'bg-action-tint')}>
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-3">
                  <Checkbox
                    checked={selected.has(file.id)} aria-label={file.filename}
                    disabled={busy} onChange={() => toggle(file)}
                  />
                  <ReferenceFileInfo file={file} picker />
                </label>
                <IconButton
                  variant="danger" icon={<Trash2 size={16} />} loading={deleting === file.id} disabled={busy}
                  label={t('referenceFile.deleteFile')} onClick={() => remove(file.id)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex min-h-48 flex-col items-center justify-center gap-2 p-4 text-center text-sm text-foreground-secondary">
            <FileText size={26} />
            <p>{t('referenceFile.noRefFiles')}</p>
            <p className="text-xs text-foreground-tertiary">{t('referenceFile.noRefFilesHint')}</p>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-xs text-foreground-secondary">
          {selected.size ? t('referenceFile.selectedCount', { count: selected.size }) : t('referenceFile.totalFiles', { count: files?.length || 0 })}
        </span>
        {selected.size > 0 && (
          <button className="control h-9 px-1 text-xs" disabled={busy} onClick={clear}>
            {t('referenceFile.clearSelection')}
          </button>
        )}
        <Button variant="ghost" onClick={onClose}>{t('referenceFile.cancel')}</Button>
        <Button loading={submitting} disabled={busy || !selected.size} onClick={confirm}>
          {t('referenceFile.confirm')} {selected.size > 0 && '(' + selected.size + ')'}
        </Button>
      </div>
    </div>
  );
}

export function ReferenceFileSelector(props: ReferenceFileSelectorProps) {
  const t = useT(referenceFileSelectorI18n);
  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose} title={t('referenceFile.title')} size="lg">
      <ReferencePicker {...props} />
    </Modal>
  );
}
