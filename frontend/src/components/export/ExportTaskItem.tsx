import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { CheckCircle, Clock, Loader2, X, XCircle } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { ProgressBar, taskPercent } from '@/components/shared/ProgressBar';
import { useT } from '@/hooks/useT';
import { useExportTasksStore, type ExportTask } from '@/store/useExportTasksStore';
import type { Page } from '@/types';
import { ExportFailure, ExportWarnings, MonitoringNotice } from './ExportFeedback';
import { DownloadButton } from './ExportedFiles';
import { exportI18n } from './exportI18n';

const taskLabels = {
  pptx: 'export.exportPptx', pdf: 'export.exportPdf', 'editable-pptx': 'export.exportEditablePptx',
  images: 'export.exportImages', video: 'export.exportVideo',
};

function PageRange({ ids, pages }: { ids?: string[]; pages: Page[] }) {
  const t = useT(exportI18n);
  if (!ids?.length) return t('export.allPages');
  const selected = new Set(ids);
  const indices = pages.flatMap((page, index) => selected.has(page.id || page.page_id) ? [index + 1] : []);
  const start = indices[0];
  const end = indices[indices.length - 1];
  if (indices.length !== ids.length || end - start + 1 !== indices.length) {
    return t('export.pagesCount', { count: ids.length });
  }
  return start === end ? t('export.singlePage', { num: start }) : t('export.pageRange', { start, end });
}

function StatusIcon({ status }: Pick<ExportTask, 'status'>) {
  if (status === 'PENDING') return <Clock size={16} className="text-foreground-tertiary" />;
  if (status === 'COMPLETED') return <CheckCircle size={16} className="text-emerald-600 dark:text-emerald-400" />;
  if (status === 'FAILED') return <XCircle size={16} className="text-error" />;
  return <Loader2 size={16} className="animate-spin text-action" />;
}

function TaskProgress({ task }: { task: ExportTask }) {
  const t = useT(exportI18n);
  const { progress } = task;
  const percent = taskPercent(progress);
  const label = progress?.current_step || t('export.preparing');
  return (
    <div className="space-y-2 text-xs text-foreground-secondary">
      <div className="flex items-center justify-between gap-3">
        <span>{label}</span>
        {percent > 0 && <span className="font-medium tabular-nums text-action">{percent}%</span>}
      </div>
      <ProgressBar label={label} value={percent || undefined} />
      {progress?.messages?.slice(-2).map((message, index) => <p key={index}>{message}</p>)}
      <MonitoringNotice task={task} />
    </div>
  );
}

function ResumeButton({ task }: { task: ExportTask }) {
  const t = useT(exportI18n);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function resume() {
    setBusy(true);
    setProblem(undefined);
    try {
      await useExportTasksStore.getState().resumeTask(task);
    } catch (error) {
      const detail = isAxiosError(error) && error.response?.data?.error?.message;
      setProblem(detail || (error instanceof Error ? error.message : t('export.exportFailed')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {problem && <span role="alert" className="text-xs text-error">{problem}</span>}
      <Button size="sm" variant="secondary" onClick={resume} loading={busy}>
        {t(busy ? 'export.resumingExport' : 'export.resumeExport')}
      </Button>
    </div>
  );
}

export function ExportTaskItem({ task, pages }: { task: ExportTask; pages: Page[] }) {
  const t = useT(exportI18n);
  const { i18n } = useTranslation();
  const remove = useExportTasksStore(state => state.removeTask);
  const done = task.status === 'COMPLETED';
  const failed = task.status === 'FAILED';
  return (
    <li className="space-y-2 py-3 [overflow-wrap:anywhere]">
      <div className="flex items-center gap-2">
        <StatusIcon status={task.status} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{t(taskLabels[task.type])}</div>
          <div className="mt-0.5 text-xs text-foreground-tertiary">
            <PageRange ids={task.pageIds} pages={pages} /> · {' '}
            <time dateTime={task.createdAt}>
              {new Date(task.createdAt).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
            </time>
          </div>
        </div>
        {done && task.downloadUrl && <DownloadButton url={task.downloadUrl} filename={task.filename} />}
        <button
          className="control-square size-8" onClick={() => remove(task.id)}
          title={t('common.delete')} aria-label={t('export.remove')}
        >
          <X size={15} />
        </button>
      </div>
      {!done && !failed && <TaskProgress task={task} />}
      {done && <ExportWarnings progress={task.progress} />}
      {failed && <ExportFailure task={task} />}
      {!!task.progress?.reused_nodes && (
        <p className="text-xs text-foreground-secondary">{t('export.reusedNodes', { count: task.progress.reused_nodes })}</p>
      )}
      {failed && task.type === 'editable-pptx' && task.progress?.resumable && <ResumeButton task={task} />}
    </li>
  );
}
