import useSWR from 'swr';
import { useProjectStore } from '@/store/useProjectStore';

export function useProjectTemplates(projectId?: string) {
  const assets = useProjectStore(state => state.templateAssets);
  const load = useProjectStore(state => state.loadTemplateAssets);
  const analyzing = assets.some(asset => ['pending', 'processing'].includes(asset.analysis_status));

  // The store updates images and retained PDFs together. SWR schedules one refresh per project,
  // including the per-page analysis jobs started by a PDF split without individual task IDs.
  const { error, isLoading, mutate } = useSWR(
    projectId ? ['project-templates', projectId] : null,
    async ([, id]) => {
      await load(id);
      return true;
    },
    {
      dedupingInterval: 0,
      revalidateOnFocus: false,
      refreshInterval: analyzing ? 2000 : 0,
      errorRetryInterval: 2000,
    }
  );

  return { assets, analyzing, error, isLoading, retry: () => mutate() };
}
