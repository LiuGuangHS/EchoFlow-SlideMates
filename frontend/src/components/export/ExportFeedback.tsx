import { Fragment, useState } from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { Modal } from '@/components/shared/Modal';
import { useT } from '@/hooks/useT';
import { useExportTasksStore, type ExportTask } from '@/store/useExportTasksStore';
import { exportI18n } from './exportI18n';

export function MonitoringNotice({ task }: { task: ExportTask }) {
  const t = useT(exportI18n);
  const poll = useExportTasksStore(state => state.pollTask);
  const { monitoring } = task;
  if (!monitoring) return null;
  const paused = monitoring.state === 'paused';
  return (
    <div className="space-y-1 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/25 dark:text-amber-200">
      <p className="flex items-center gap-2 font-semibold">
        {paused ? <WifiOff size={14} /> : <RefreshCw size={14} className="animate-spin" />}
        {t('export.monitoringInterrupted')}
      </p>
      <p>{monitoring.message}</p>
      <p>{t('export.backendNotFailed')}</p>
      <div className="flex items-center justify-between gap-2">
        {t('export.retryCount', { count: monitoring.consecutiveErrors })}
        {paused && (
          <Button size="sm" variant="secondary" onClick={() => poll(task.id, task.projectId, task.taskId)}>
            {t('export.retryStatus')}
          </Button>
        )}
      </div>
    </div>
  );
}

const stages: Record<string, string> = {
  export_pipeline: 'pipelineStage',
  style_extraction: 'styleExtractionStage',
  text_erasure: 'textErasureStage',
  queue_submission: 'queueSubmissionStage',
  text_render: 'textRenderStage',
  task_watchdog: 'taskWatchdogStage',
};

const helpKeys: Record<string, string> = {
  EXPORT_INTERRUPTED: 'checkpointHelp',
  TASK_INTERRUPTED: 'taskInterruptedHelp',
  TASK_STALLED: 'taskStalledHelp',
};

export function ExportFailure({ task }: { task: ExportTask }) {
  const t = useT(exportI18n);
  const { progress, errorMessage } = task;
  const code = progress?.error_code || '';
  const details = progress?.error_details;
  const stage = progress?.error_stage || details?.stage || '';
  const interrupted = code === 'EXPORT_INTERRUPTED';
  const help = helpKeys[code] ? t('export.' + helpKeys[code]) : progress?.help_text;
  const fields = [
    [t('export.errorCode'), code],
    [t('export.failureStage'), stages[stage] ? t('export.' + stages[stage]) : stage],
    [t('export.provider'), details?.provider],
    [t('export.model'), details?.model],
  ].filter(([, value]) => value);

  return (
    <div className="space-y-2 text-xs leading-relaxed [overflow-wrap:anywhere]">
      <div className="space-y-1.5 rounded-lg bg-rose-50 p-3 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
        <p className="font-semibold">{t('export.exportFailed')}</p>
        <p className="whitespace-pre-wrap">{interrupted ? t('export.interrupted') : errorMessage}</p>
        {!!fields.length && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {fields.map(([label, value]) => (
              <Fragment key={label}><dt className="font-medium">{label}</dt><dd>{value}</dd></Fragment>
            ))}
          </dl>
        )}
        {!!details?.request_timeout_seconds && !!details.max_attempts && (
          <p>{t('export.retryPolicy', { seconds: details.request_timeout_seconds, attempts: details.max_attempts })}</p>
        )}
        {details?.technical_message && (
          <details>
            <summary className="cursor-pointer font-medium">{t('export.technicalReason')}</summary>
            <p className="mt-1 font-mono">{details.technical_message}</p>
          </details>
        )}
      </div>
      {help && <p className="rounded-lg bg-action-tint px-3 py-2 text-foreground">{help}</p>}
      {!interrupted && <p className="text-foreground-secondary">{t('export.settingsTip')}</p>}
      {(/codex/i.test(errorMessage || '') || /codex/i.test(details?.provider || '')) && (
        <p className="text-foreground-secondary">{t('export.codexReconnectTip')}</p>
      )}
    </div>
  );
}

export function ExportWarnings({ progress }: Pick<ExportTask, 'progress'>) {
  const [open, setOpen] = useState(false);
  const t = useT(exportI18n);
  const warnings = progress?.warnings;
  if (!warnings?.length) return null;

  const details = progress?.warning_details;
  const groups = [
    { key: 'styleExtractionFailed', items: details?.style_extraction_failed?.map(item => item.element_id + ': ' + item.reason) },
    { key: 'textRenderFailed', items: details?.text_render_failed?.map(item => '“' + item.text + '” ' + item.reason) },
  ];
  return (
    <>
      <button
        className="flex w-full items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 hover:bg-amber-100 dark:bg-amber-900/25 dark:text-amber-200"
        type="button" onClick={() => setOpen(true)}
      >
        <AlertTriangle size={15} />{t('export.warnings', { count: warnings.length })}
        <span className="ml-auto">{t('export.clickToView')}</span>
      </button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={t('export.warningsCount', { count: warnings.length })} size="lg">
        <div className="space-y-4 text-sm leading-relaxed [overflow-wrap:anywhere]">
          <ul className="list-disc space-y-2 pl-5">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
          {groups.map(({ key, items }) => items?.length ? (
            <section key={key} className="rounded-lg bg-background-tertiary p-3">
              <h3 className="font-semibold">{t('export.' + key, { count: items.length })}</h3>
              <ul className="mt-2 space-y-1 text-foreground-secondary">
                {items.slice(0, 10).map((item, index) => <li key={index}>{item}</li>)}
                {items.length > 10 && <li>{t('export.moreItems', { count: items.length - 10 })}</li>}
              </ul>
            </section>
          ) : null)}
          <Button className="ml-auto flex" onClick={() => setOpen(false)}>{t('common.close')}</Button>
        </div>
      </Modal>
    </>
  );
}
