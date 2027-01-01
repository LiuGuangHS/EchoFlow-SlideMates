import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { ProgressBar } from '@/components/shared/ProgressBar';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import type { Task } from '@/types';

const labels = {
  zh: {
    tmp: {
      matching: '正在自动匹配模板…', done: '自动匹配完成', failed: '自动匹配失败',
      progress: '已处理 {{completed}}/{{total}} 页', matched: '已匹配 {{count}} 页',
      undecided: '{{count}} 页待确认', failedPages: '{{count}} 页失败',
      matchedOne: '已匹配 1 页', undecidedOne: '1 页待确认', failedOne: '1 页失败',
    },
  },
  en: {
    tmp: {
      matching: 'Auto-matching templates…', done: 'Auto-match completed', failed: 'Auto-match failed',
      progress: 'Processed {{completed}}/{{total}} pages', matched: '{{count}} pages matched',
      undecided: '{{count}} pages need review', failedPages: '{{count}} pages failed',
      matchedOne: '1 page matched', undecidedOne: '1 page needs review', failedOne: '1 page failed',
    },
  },
};

export interface TemplateMatchProgressProps {
  task: Task | null;
}

export function TemplateMatchProgress({ task }: TemplateMatchProgressProps) {
  const t = useT(labels);
  if (!task) return null;

  const { status, progress } = task;
  const done = status === 'COMPLETED';
  const failed = status === 'FAILED';
  const total = progress?.total_pages ?? progress?.total ?? 0;
  const completed = done ? total : progress?.completed ?? 0;
  const message = t(done ? 'tmp.done' : failed ? 'tmp.failed' : 'tmp.matching');
  const Icon = done ? CheckCircle2 : failed ? XCircle : Loader2;

  return (
    <div role="status" data-testid="template-match-progress" className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground-secondary">
        <span className={cn('flex items-center gap-2 text-sm font-medium', done && 'text-success', failed && 'text-error')}>
          <Icon size={16} className={!done && !failed ? 'animate-spin text-action' : undefined} />
          {message}
        </span>
        {done && typeof progress?.matched === 'number' ? (
          <span>{t(progress.matched === 1 ? 'tmp.matchedOne' : 'tmp.matched', { count: progress.matched })}</span>
        ) : total > 0 && <span>{t('tmp.progress', { completed, total })}</span>}
        {progress && progress.undecided > 0 && <span>{t(progress.undecided === 1 ? 'tmp.undecidedOne' : 'tmp.undecided', { count: progress.undecided })}</span>}
        {!!progress?.failed && <span className="text-error">{t(progress.failed === 1 ? 'tmp.failedOne' : 'tmp.failedPages', { count: progress.failed })}</span>}
      </div>
      {!failed && (
        <ProgressBar
          label={message} max={total || 1} value={done ? total || 1 : total ? completed : undefined}
          className={done ? 'accent-success' : undefined}
        />
      )}
      {failed && task.error_message && <p className="text-xs text-error">{task.error_message}</p>}
    </div>
  );
}

export default TemplateMatchProgress;
