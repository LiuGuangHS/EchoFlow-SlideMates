import { useEffect, useState, type ComponentType } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Button } from '@/components/shared/Button';
import { Loading } from '@/components/shared/Loading';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Project } from '@/types';

const labels = {
  zh: { loading: '加载项目中…', failed: '无法加载此项目', history: '返回历史项目' },
  en: { loading: 'Loading project…', failed: 'Could not load this project', history: 'Back to history' },
};

export interface EditorProjectProps {
  projectId: string;
  currentProject: Project;
  fromHistory: boolean;
}

export function EditorProject({ editor: Editor, refreshDescriptions = false }: {
  editor: ComponentType<EditorProjectProps>;
  refreshDescriptions?: boolean;
}) {
  const { projectId } = useParams();
  const { state } = useLocation();
  const t = useT(labels);
  const [failed, setFailed] = useState<string>();
  const [retry, setRetry] = useState(0);
  const currentProject = useProjectStore(store => store.currentProject);
  const syncProject = useProjectStore(store => store.syncProject);

  useEffect(() => {
    const project = useProjectStore.getState().currentProject;
    if (!projectId || (project?.id === projectId && (!refreshDescriptions || project.pages.some(page => page.description_content)))) return;
    const controller = new AbortController();
    setFailed(undefined);
    void syncProject(projectId, controller.signal).then(() => {
      if (!controller.signal.aborted && useProjectStore.getState().currentProject?.id !== projectId) setFailed(projectId);
    });
    return () => controller.abort();
  }, [projectId, syncProject, refreshDescriptions, retry]);

  if (!projectId || currentProject?.id !== projectId) {
    if (failed !== projectId) return <Loading fullscreen message={t('loading')} />;
    return (
      <main className="flex min-h-[80dvh] flex-col items-center justify-center gap-5">
        <h1 className="text-xl font-semibold">{t('failed')}</h1>
        <div className="flex items-center gap-5">
          <Link className="text-sm text-foreground-secondary hover:text-action" to="/history">{t('history')}</Link>
          <Button onClick={() => setRetry(value => value + 1)}>{t('common.retry')}</Button>
        </div>
      </main>
    );
  }
  return <Editor key={projectId} currentProject={currentProject} projectId={projectId} fromHistory={state?.from === 'history'} />;
}
