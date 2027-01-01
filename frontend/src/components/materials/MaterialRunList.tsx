import { AlertCircle, Check, Loader2, Pause } from 'lucide-react';
import type { MaterialRun } from '@/hooks/useMaterialRuns';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { materialGeneratorI18n } from './materialGeneratorI18n';

interface RunListProps {
  runs: MaterialRun[];
  activeId?: string;
  onSelect: (id: string) => void;
  onResume: (id: string) => void;
}

export function MaterialRunList({ runs, activeId, onSelect, onResume }: RunListProps) {
  const t = useT(materialGeneratorI18n);
  if (!runs.length) return null;
  return (
    <div className="min-w-0 space-y-2 border-t border-border p-4" data-testid="material-runs">
      <p className="text-xs text-foreground-tertiary">{t('material.backgroundHint')}</p>
      <div className="max-h-40 space-y-1 overflow-auto">
        {runs.map((run, index) => {
          const status = run.paused ? 'paused' : run.status;
          return (
            <div key={run.taskId}>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className={cn('control h-9 min-w-0 flex-1 justify-between px-2.5 text-left text-[13px]',
                    run.taskId === activeId && 'bg-action-tint text-action')}
                  onClick={() => onSelect(run.taskId)}
                  aria-pressed={run.taskId === activeId}
                >
                  <span className="truncate">#{index + 1} {run.prompt || t('material.toolEraseRegion')}</span>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs">
                    {status === 'pending' && <Loader2 size={14} className="animate-spin" />}
                    {status === 'completed' && <Check size={14} className="text-emerald-500" />}
                    {status === 'failed' && <AlertCircle size={14} className="text-red-500" />}
                    {status === 'paused' && <Pause size={14} />}
                    {t('material.runStatus.' + status)}
                  </span>
                </button>
                {run.paused && (
                  <button type="button" onClick={() => onResume(run.taskId)} className="control h-9 px-2 text-action">
                    {t('material.resumePolling')}
                  </button>
                )}
              </div>
              {run.error && <p role="alert" className="break-words px-2.5 py-1 text-sm text-red-600 dark:text-red-400">{run.error}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
