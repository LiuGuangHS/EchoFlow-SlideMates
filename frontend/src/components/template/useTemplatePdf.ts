import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import { templateSetupI18n } from './templateSetupI18n';

interface SplitNotice {
  sourcePdfId: string;
  failed: number;
}

export function useTemplatePdf(projectId: string) {
  const t = useT(templateSetupI18n);
  const { show } = useToast();
  const [processing, setProcessing] = useState(false);
  const [retryId, setRetryId] = useState<string>();
  const [notice, setNotice] = useState<SplitNotice>();
  const isCurrent = () => useProjectStore.getState().currentProject?.id === projectId;

  async function split(source: File | string) {
    if (processing) return;
    const { uploadTemplatePdf, resplitTemplatePdf, pollTemplateTask, loadTemplateAssets } = useProjectStore.getState();
    const retry = typeof source === 'string';
    setProcessing(true);
    setRetryId(retry ? source : undefined);
    let sourcePdfId: string | undefined;
    let refresh = false;
    try {
      const taskId = retry
        ? await resplitTemplatePdf(projectId, source)
        : await uploadTemplatePdf(projectId, source);
      // The initial split task ID identifies the retained original across subsequent retries.
      sourcePdfId = retry ? source : taskId;
      const task = await pollTemplateTask(taskId, projectId);
      if (!isCurrent()) return;
      refresh = true;
      const failed = Number(task.progress?.failed || 0);
      setNotice(failed > 0 ? { sourcePdfId, failed } : undefined);
      if (retry && !failed) show({ message: t('ts.resplitDone'), type: 'success' });
    } catch (error) {
      if (!isCurrent()) return;
      const code = isAxiosError(error) ? error.response?.data?.error?.code : undefined;
      if (code === 'TEMPLATE_PDF_NOT_FOUND') {
        setNotice(undefined);
        refresh = true;
        show({ message: t('ts.resplitExpired'), type: 'error' });
      } else if (code === 'SPLIT_IN_PROGRESS') {
        show({ message: t('ts.resplitBusy'), type: 'error' });
      } else {
        if (sourcePdfId) {
          setNotice({ sourcePdfId, failed: 0 });
          refresh = true;
        }
        show({ message: t(retry ? 'ts.resplitFailed' : 'ts.pdfSplitFailed'), type: 'error' });
      }
    } finally {
      // A failed library refresh does not change the result of the split itself.
      if (refresh && isCurrent()) {
        try {
          await loadTemplateAssets(projectId);
        } catch {
          if (isCurrent()) show({ message: t('ts.refreshFailed'), type: 'error' });
        }
      }
      setProcessing(false);
      setRetryId(undefined);
    }
  }

  return { split, processing, retryId, notice };
}
