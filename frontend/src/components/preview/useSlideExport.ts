import { isAxiosError } from 'axios';
import { triggerDownload } from '@/api/client';
import { exportPPTX, exportPDF, exportImages, exportEditablePPTX, exportVideo } from '@/api/endpoints';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import { useExportTasksStore } from '@/store/useExportTasksStore';
import { normalizeErrorMessage } from '@/utils';
import { generateUuid } from '@/utils/uuid';
import { previewI18n } from './previewI18n';

export type ExportRequest =
  | { type: 'pptx'; options: NonNullable<Parameters<typeof exportPPTX>[2]> }
  | { type: 'images' | 'pdf' }
  | { type: 'editable-pptx'; mode: 'simple' | 'full' }
  | { type: 'video'; options: NonNullable<Parameters<typeof exportVideo>[1]> };

export function useSlideExport(projectId: string, pageIds?: string[]) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const addTask = useExportTasksStore(state => state.addTask);
  const pollTask = useExportTasksStore(state => state.pollTask);

  return async (request: ExportRequest) => {
    if (!await useProjectStore.getState().saveAllPages(projectId)) return;
    const { type } = request;
    const task = { id: 'export-' + generateUuid(), projectId, pageIds, type };
    const clientTaskId = type === 'editable-pptx' ? generateUuid() : '';
    const fallback = t('preview.messages.exportFailed');
    try {
      if (request.type === 'editable-pptx' || request.type === 'video') {
        addTask({ ...task, taskId: clientTaskId, status: 'PROCESSING' });
        show({ message: t('slidePreview.exportStarted'), type: 'success' });
        const response = request.type === 'editable-pptx'
          ? await exportEditablePPTX(projectId, undefined, pageIds, clientTaskId, request.mode)
          : await exportVideo(projectId, { ...request.options, pageIds });
        const taskId = response.data?.task_id;
        if (!taskId) throw new Error(fallback);
        addTask({ ...task, taskId, status: 'PROCESSING' });
        void pollTask(task.id, projectId, taskId);
        return;
      }

      const response = request.type === 'pptx'
        ? await exportPPTX(projectId, pageIds, request.options)
        : await (request.type === 'pdf' ? exportPDF : exportImages)(projectId, pageIds);
      const downloadUrl = response.data?.download_url || response.data?.download_url_absolute;
      if (!downloadUrl) throw new Error(fallback);
      addTask({ ...task, taskId: '', status: 'COMPLETED', downloadUrl });
      triggerDownload(downloadUrl);
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      // The server may have accepted the export before the connection closed.
      // Check the original client ID instead of submitting a duplicate job.
      if (clientTaskId && (!response || [408, 429, 500, 502, 503, 504].includes(response.status))) {
        const message = t('slidePreview.exportStartResponseLost');
        addTask({
          ...task,
          taskId: clientTaskId,
          status: 'PROCESSING',
          monitoring: {
            state: 'retrying',
            code: 'EXPORT_CREATE_RESPONSE_INTERRUPTED',
            message,
            consecutiveErrors: 1,
            lastErrorAt: new Date().toISOString(),
          },
        });
        show({ message, type: 'warning' });
        void pollTask(task.id, projectId, clientTaskId);
        return;
      }

      const data = response?.data;
      const errorMessage = normalizeErrorMessage(
        data?.error?.message || data?.message || data?.error || (error instanceof Error && error.message) || fallback
      );
      addTask({ ...task, taskId: clientTaskId, status: 'FAILED', errorMessage });
      show({ message: errorMessage, type: 'error' });
    }
  };
}
