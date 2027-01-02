import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { isAxiosError } from 'axios';
import { Download, FileSpreadsheet, FileText, Film, Image, Trash2, X } from 'lucide-react';
import { triggerDownload } from '@/api/client';
import { deleteExport, listExports, type ExportedFile } from '@/api/endpoints';
import { Button } from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/ConfirmDialog';
import { useT } from '@/hooks/useT';
import { useExportTasksStore } from '@/store/useExportTasksStore';
import { formatFileSize } from '@/utils';
import { exportI18n } from './exportI18n';

const icons: Record<string, typeof FileText> = {
  video: Film, pptx: FileSpreadsheet, pdf: FileText, images: Image, image: Image,
};

export function DownloadButton({ url, filename }: { url: string; filename?: string }) {
  const { t } = useTranslation();
  return (
    <Button
      variant="ghost" size="sm" icon={<Download size={15} />}
      onClick={() => triggerDownload(url, filename)} className="px-2 text-xs text-action"
    >
      {t('common.download')}
    </Button>
  );
}

interface ExportedFilesProps {
  projectId: string;
  completedIds: string[];
  hasTasks: boolean;
}

export function ExportedFiles({ projectId, completedIds, hasTasks }: ExportedFilesProps) {
  const t = useT(exportI18n);
  const { i18n } = useTranslation();
  const { confirm, ConfirmDialog } = useConfirm();
  const [deleting, setDeleting] = useState<string>();
  const [deleteError, setDeleteError] = useState<string>();
  const { data: files = [], isLoading, error, mutate } = useSWR(
    ['project-exports', projectId, completedIds] as const,
    async ([, id]) => (await listExports(id)).data?.files || [],
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );

  async function remove(file: ExportedFile) {
    setDeleting(file.filename);
    setDeleteError(undefined);
    try {
      await deleteExport(projectId, file.filename);
      await mutate(current => current?.filter(item => item.filename !== file.filename), { revalidate: false });
      const { tasks, removeTask } = useExportTasksStore.getState();
      for (const task of tasks) {
        if (task.projectId !== projectId) continue;
        if (task.filename === file.filename || task.downloadUrl?.endsWith('/' + file.filename)) removeTask(task.id);
      }
    } catch (error) {
      const detail = isAxiosError(error) && error.response?.data?.error?.message;
      setDeleteError(detail || (error instanceof Error ? error.message : t('export.deleteExportFailed')));
    } finally {
      setDeleting(undefined);
    }
  }

  function requestDelete(file: ExportedFile) {
    confirm(t('export.deleteExportMessage', { filename: file.filename }), () => remove(file), {
      title: t('export.deleteExportTitle'), confirmText: t('export.deleteExportConfirm'), variant: 'danger',
    });
  }

  if (error && !files.length) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-foreground-secondary">
        {t('export.filesFailed')}
        <Button variant="secondary" size="sm" onClick={() => mutate()}>{t('common.retry')}</Button>
      </div>
    );
  }
  if (!files.length) {
    if (hasTasks) return null;
    return (
      <p role="status" className="px-4 py-8 text-center text-sm text-foreground-secondary">
        {t(isLoading ? 'common.loading' : 'export.empty')}
      </p>
    );
  }

  return (
    <section className="px-3 py-2">
      <h3 className="px-1 py-2 text-xs font-medium text-foreground-tertiary">{t('export.exportedFiles')}</h3>
      {deleteError && (
        <div role="alert" className="flex items-center justify-between gap-2 px-1 py-2 text-xs text-error">
          <span className="break-words">{deleteError}</span>
          <button className="control-square" onClick={() => setDeleteError(undefined)} aria-label={t('export.dismissDeleteError')}>
            <X size={14} />
          </button>
        </div>
      )}
      <ul className="divide-y divide-border-secondary">
        {files.map(file => {
          const Icon = icons[file.type] || FileText;
          return (
            <li key={file.filename} className="flex items-center gap-1 py-2">
              <Icon size={17} className="mx-1.5 shrink-0 text-foreground-secondary" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium" title={file.filename}>{file.filename}</div>
                <div className="mt-0.5 text-xs text-foreground-tertiary">
                  {formatFileSize(file.size)} · {new Date(file.modified_at).toLocaleString(i18n.language, {
                    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                </div>
              </div>
              <DownloadButton url={file.download_url} filename={file.filename} />
              <Button
                variant="ghost" size="sm" icon={<Trash2 size={15} />} onClick={() => requestDelete(file)}
                loading={deleting === file.filename} disabled={!!deleting} className="w-8 px-0 hover:text-error"
                title={t('common.delete')} aria-label={t('common.delete') + ' ' + file.filename}
              />
            </li>
          );
        })}
      </ul>
      {ConfirmDialog}
    </section>
  );
}
