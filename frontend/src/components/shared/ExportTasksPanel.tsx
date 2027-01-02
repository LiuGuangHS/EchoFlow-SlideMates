import { useEffect, useState } from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown, ListChecks, Trash2 } from 'lucide-react';
import { ExportedFiles } from '@/components/export/ExportedFiles';
import { ExportTaskItem } from '@/components/export/ExportTaskItem';
import { exportI18n } from '@/components/export/exportI18n';
import { useT } from '@/hooks/useT';
import { isExportActive, useExportTasksStore } from '@/store/useExportTasksStore';
import type { Page } from '@/types';
import { cn } from '@/utils';

interface ExportTasksPanelProps {
  projectId?: string;
  pages?: Page[];
  className?: string;
}

export function ExportTasksPanel({ projectId, pages = [], className }: ExportTasksPanelProps) {
  const t = useT(exportI18n);
  const [expanded, setExpanded] = useState(true);
  const { tasks, clearCompleted, restoreActiveTasks, loadServerTasks } = useExportTasksStore();
  const visible = projectId ? tasks.filter(task => task.projectId === projectId) : tasks;
  const active = visible.filter(isExportActive);
  const history = visible.filter(task => !isExportActive(task));
  const completedIds = history.filter(task => task.status === 'COMPLETED').map(task => task.id);

  useEffect(() => {
    restoreActiveTasks();
    if (projectId) void loadServerTasks(projectId);
  }, [projectId, restoreActiveTasks, loadServerTasks]);

  useEffect(() => {
    if (active.length) setExpanded(true);
  }, [active.length]);

  return (
    <Collapsible.Root open={expanded} onOpenChange={setExpanded} className={cn('bg-background-elevated', className)}>
      <Collapsible.Trigger className="group flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold hover:bg-background-hover">
        <ListChecks size={17} className="text-action" />
        {t('export.tasks')}
        {active.length > 0 && <span className="text-xs font-medium text-action">{t('export.inProgress', { count: active.length })}</span>}
        <ChevronDown size={16} className="ml-auto text-foreground-tertiary group-data-[state=open]:rotate-180" />
      </Collapsible.Trigger>
      <Collapsible.Content
        className="max-h-[min(65dvh,540px)] divide-y divide-border-secondary overflow-y-auto overscroll-contain border-t border-border-secondary"
        data-testid="export-tasks-list"
      >
        {active.length > 0 && (
          <ul className="divide-y divide-border-secondary px-4">
            {active.map(task => <ExportTaskItem key={task.id} task={task} pages={pages} />)}
          </ul>
        )}
        {history.length > 0 && (
          <section className="px-4 pt-1">
            <div className="flex items-center justify-between">
              <h3 className="text-xs text-foreground-tertiary">{t('shared.historyRecords')}</h3>
              <button type="button" onClick={() => clearCompleted(projectId)} className="control h-8 px-2 text-xs">
                <Trash2 size={13} />{t('export.clearHistory')}
              </button>
            </div>
            <ul className="divide-y divide-border-secondary">
              {history.map(task => <ExportTaskItem key={task.id} task={task} pages={pages} />)}
            </ul>
          </section>
        )}
        {projectId && <ExportedFiles key={projectId} projectId={projectId} completedIds={completedIds} hasTasks={!!visible.length} />}
        {!projectId && !visible.length && <p className="p-5 text-center text-sm text-foreground-secondary">{t('common.noData')}</p>}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
