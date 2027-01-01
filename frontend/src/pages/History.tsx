import { Checkbox } from '@/components/shared/Checkbox';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useSWR from 'swr';
import { Inbox, Plus, Trash2 } from 'lucide-react';
import { Button, Loading, Pagination, useConfirm, useToast } from '@/components/shared';
import { ProjectCard } from '@/components/history/ProjectCard';
import { PageShell } from '@/components/workspace/PageShell';
import { useT } from '@/hooks/useT';
import * as api from '@/api/endpoints';
import { useProjectStore } from '@/store/useProjectStore';
import { normalizeProject } from '@/utils';
import { getProjectRoute, getProjectTitle } from '@/utils/projectUtils';
import type { Project } from '@/types';

const copy = {
  zh: {
    title: '历史项目', empty: '暂无历史项目', newProject: '创建新项目', perPage: '条/页',
    selected: '已选择 {{count}} 项', cancel: '取消选择', delete: '批量删除', deleteTitle: '确认删除',
    confirm: '确定要删除项目「{{title}}」吗？此操作不可恢复。',
    batchConfirm: '确定要删除选中的 {{count}} 个项目吗？此操作不可恢复。',
    deleted: '已删除 {{count}} 个项目', partial: '已删除 {{count}} 个项目，{{failed}} 个删除失败',
    deleteFailed: '删除项目失败', loadFailed: '加载历史项目失败', openFailed: '打开项目失败',
    titleEmpty: '项目名称不能为空', titleUpdated: '项目名称已更新', titleUpdateFailed: '更新项目名称失败',
  },
  en: {
    title: 'Project History', empty: 'No projects yet', newProject: 'Create new project', perPage: '/ page',
    selected: '{{count}} selected', cancel: 'Cancel selection', delete: 'Batch delete', deleteTitle: 'Confirm deletion',
    confirm: 'Delete “{{title}}”? This cannot be undone.', batchConfirm: 'Delete {{count}} selected projects? This cannot be undone.',
    deleted: 'Deleted {{count}} project(s)', partial: 'Deleted {{count}} project(s), {{failed}} failed',
    deleteFailed: 'Failed to delete projects', loadFailed: 'Failed to load project history', openFailed: 'Failed to open project',
    titleEmpty: 'Project name cannot be empty', titleUpdated: 'Project name updated', titleUpdateFailed: 'Failed to update the project name',
  },
};

const pageSizes = [5, 6, 12, 24];

async function listProjects([, page, size]: [string, number, number]) {
  const { data } = await api.listProjects(size, (page - 1) * size);
  if (!data?.projects) throw new Error('Missing project list');
  return { projects: data.projects.map(normalizeProject), total: data.total };
}

export function History() {
  const navigate = useNavigate();
  const t = useT(copy);
  const setCurrentProject = useProjectStore(state => state.setCurrentProject);
  const { show } = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => {
    const saved = Number(localStorage.getItem('history_page_size'));
    return pageSizes.includes(saved) ? saved : pageSizes[0];
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const { data, error, isLoading, mutate } = useSWR(['project-history', page, pageSize], listProjects, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    dedupingInterval: 0,
  });
  const projects = data?.projects ?? [];
  const totalPages = Math.ceil((data?.total ?? 0) / pageSize);
  const selecting = selected.size > 0;
  const allSelected = selecting && selected.size === projects.length;

  function changePage(next: number) {
    setSelected(new Set());
    setPage(next);
    window.scrollTo({ top: 0 });
  }

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function openProject(id: string) {
    setBusy(true);
    try {
      const { data: latest } = await api.getProject(id);
      if (!latest) throw new Error(t('openFailed'));
      const project = normalizeProject(latest);
      setCurrentProject(project);
      localStorage.setItem('currentProjectId', id);
      navigate(getProjectRoute(project), { state: { from: 'history' } });
    } catch {
      show({ message: t('openFailed'), type: 'error' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(ids: string[]) {
    setBusy(true);
    try {
      const results = await Promise.allSettled(ids.map(id => api.deleteProject(id)));
      const removed = ids.filter((_, index) => results[index].status === 'fulfilled');
      const failed = ids.length - removed.length;
      if (!removed.length) {
        show({ message: t('deleteFailed'), type: 'error' });
        return;
      }
      if (removed.includes(localStorage.getItem('currentProjectId') || '')) {
        localStorage.removeItem('currentProjectId');
        setCurrentProject(null);
      }
      setSelected(new Set());
      if (removed.length === projects.length && page > 1) changePage(page - 1);
      else await mutate();
      show({
        message: t(failed ? 'partial' : 'deleted', { count: removed.length, failed }),
        type: failed ? 'warning' : 'success',
      });
    } finally {
      setBusy(false);
    }
  }

  function askDelete(project?: Project) {
    const ids = project ? [project.id || project.project_id] : [...selected];
    const message = project
      ? t('confirm', { title: getProjectTitle(project) })
      : t('batchConfirm', { count: ids.length });
    confirm(message, () => remove(ids), {
      title: t('deleteTitle'), variant: 'danger', confirmText: t('common.delete'), cancelText: t('common.cancel'),
    });
  }

  async function rename(id: string, title: string) {
    if (!title) {
      show({ message: t('titleEmpty'), type: 'error' });
      return false;
    }
    try {
      await api.updateProject(id, { project_title: title });
      await mutate(previous => previous && ({
        ...previous,
        projects: previous.projects.map(item => item.id === id ? { ...item, project_title: title } : item),
      }), false);
      show({ message: t('titleUpdated'), type: 'success' });
      return true;
    } catch {
      show({ message: t('titleUpdateFailed'), type: 'error' });
      return false;
    }
  }

  const actions = projects.length > 0 && (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-foreground-secondary">
      <label className="inline-flex cursor-pointer items-center gap-2">
        <Checkbox
          disabled={busy}
          checked={allSelected}
          onChange={() => setSelected(allSelected ? new Set() : new Set(projects.map(project => project.project_id)))}
        />
        {allSelected ? t('common.deselectAll') : t('common.selectAll')}
      </label>
      {selecting && (
        <>
          <span>{t('selected', { count: selected.size })}</span>
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())} disabled={busy}>{t('cancel')}</Button>
          <Button variant="secondary" size="sm" className="text-red-500" icon={<Trash2 size={15} />} disabled={busy} onClick={() => askDelete()}>
            {t('delete')}
          </Button>
        </>
      )}
    </div>
  );

  return (
    <PageShell title={t('title')} actions={actions}>
      {isLoading ? (
        <div className="grid place-items-center py-20"><Loading /></div>
      ) : error ? (
        <div role="alert" className="grid place-items-center gap-4 py-20">
          {t('loadFailed')}
          <Button onClick={() => mutate()}>{t('common.retry')}</Button>
        </div>
      ) : !projects.length ? (
        <div className="grid place-items-center gap-5 py-24 text-center">
          <Inbox size={42} strokeWidth={1.5} className="text-foreground-tertiary" />
          <h2 className="text-xl font-semibold">{t('empty')}</h2>
          <Button onClick={() => navigate('/')} icon={<Plus size={17} />}>{t('newProject')}</Button>
        </div>
      ) : (
        <>
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              disabled={selecting || busy}
              className="control aspect-video flex-col self-start rounded-xl border border-dashed border-border-hover bg-background-secondary text-base hover:border-accent hover:bg-action-tint hover:text-action"
            >
              <Plus size={26} strokeWidth={1.6} />
              {t('newProject')}
            </button>
            {projects.map(project => {
              const id = project.id || project.project_id;
              return (
                <ProjectCard
                  key={id}
                  project={project}
                  selected={selected.has(id)}
                  selecting={selecting}
                  disabled={busy}
                  onOpen={() => openProject(id)}
                  onToggle={() => toggle(id)}
                  onDelete={() => askDelete(project)}
                  onRename={title => rename(id, title)}
                />
              );
            })}
          </div>
          <div className="mt-10">
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={changePage}
              pageSize={pageSize}
              pageSizeLabel={t('perPage')}
              pageSizeOptions={pageSizes}
              onPageSizeChange={size => {
                localStorage.setItem('history_page_size', String(size));
                setPageSize(size);
                changePage(1);
              }}
            />
          </div>
        </>
      )}
      {ConfirmDialog}
    </PageShell>
  );
}
