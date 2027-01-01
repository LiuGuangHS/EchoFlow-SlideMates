import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import useSWR from 'swr';
import { listProjects } from '@/api/endpoints';
import { useT } from '@/hooks/useT';
import { getProjectTitle } from '@/utils/projectUtils';
import { IconButton } from './IconButton';

const labels = {
  zh: {
    materials: { filter: '筛选项目', all: '全部素材', none: '未关联项目', asc: '名称 A–Z', desc: '名称 Z–A' },
    references: { filter: '所有附件', all: '所有附件', none: '未归类附件', asc: '文件名 A–Z', desc: '文件名 Z–A' },
    current: '当前项目', sort: '排序方式', newest: '从新到旧', oldest: '从旧到新', refresh: '刷新列表',
  },
  en: {
    materials: { filter: 'Filter by project', all: 'All materials', none: 'Unassociated', asc: 'Name A–Z', desc: 'Name Z–A' },
    references: { filter: 'All Attachments', all: 'All Attachments', none: 'Unclassified', asc: 'Name A-Z', desc: 'Name Z-A' },
    current: 'Current project', sort: 'Sort by', newest: 'Newest first', oldest: 'Oldest first', refresh: 'Refresh List',
  },
};

export type LibraryOrder = 'newest' | 'oldest' | 'asc' | 'desc' | 'name-asc' | 'name-desc';

export function sortLibrary<Item extends { created_at: string }>(
  items: Item[], order: LibraryOrder, name: (item: Item) => string,
) {
  const byDate = order === 'newest' || order === 'oldest';
  const direction = order === 'newest' || order.endsWith('desc') ? -1 : 1;
  return [...items].sort((a, b) => direction * (byDate
    ? Date.parse(a.created_at) - Date.parse(b.created_at)
    : name(a).localeCompare(name(b))));
}

async function loadProjects() {
  const { data } = await listProjects(100, 0);
  return (data?.projects ?? []).map(project => ({
    id: project.project_id || project.id, title: getProjectTitle(project),
  }));
}

interface LibraryToolbarProps {
  kind: 'materials' | 'references';
  projectId?: string | null;
  filter: string;
  onFilter: (value: string) => void;
  order: LibraryOrder;
  onOrder?: (order: LibraryOrder) => void;
  refreshing: boolean;
  onRefresh: () => void;
  disabled?: boolean;
  children: ReactNode;
}

export function LibraryToolbar({
  kind, projectId, filter, onFilter, order, onOrder, refreshing, onRefresh, disabled, children,
}: LibraryToolbarProps) {
  const t = useT(labels);
  const { data: projects = [] } = useSWR('library-projects', loadProjects, {
    revalidateOnFocus: false, shouldRetryOnError: false,
  });
  const current = projects.find(project => project.id === projectId);
  const materials = kind === 'materials';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label={t(kind + '.filter')} value={filter} onChange={event => onFilter(event.target.value)}
        disabled={disabled} className="field h-10 min-w-0 max-w-full flex-1 basis-32 truncate sm:max-w-64"
      >
        <option value="all">{t(kind + '.all')}</option>
        <option value="none">{t(kind + '.none')}</option>
        {projectId && <option value={projectId}>{t('current')}{current && ' · ' + current.title}</option>}
        {projects.map(project => project.id && project.id !== projectId && (
          <option key={project.id} value={project.id}>{project.title}</option>
        ))}
      </select>
      {onOrder && (
        <select
          aria-label={t('sort')} value={order} className="field h-10 px-2"
          onChange={event => onOrder(event.target.value as LibraryOrder)}
        >
          <option value="newest">{t('newest')}</option>
          <option value="oldest">{t('oldest')}</option>
          <option value={materials ? 'asc' : 'name-asc'}>{t(kind + '.asc')}</option>
          <option value={materials ? 'desc' : 'name-desc'}>{t(kind + '.desc')}</option>
        </select>
      )}
      <IconButton
        label={t(materials ? 'common.refresh' : 'refresh')} icon={<RefreshCw size={16} />}
        loading={refreshing} disabled={disabled} onClick={onRefresh}
      />
      {children}
    </div>
  );
}
