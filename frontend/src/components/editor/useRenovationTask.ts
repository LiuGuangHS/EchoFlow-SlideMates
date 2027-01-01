import { useRef, useState } from 'react';
import useSWR from 'swr';
import { getTaskStatus } from '@/api/endpoints';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import { normalizeRenovationErrorMessage } from '@/utils';

const labels = {
  zh: { failed: 'PDF 解析失败，请返回重试', disconnected: '与服务器通信失败，请检查网络后刷新页面重试' },
  en: { failed: 'PDF parsing failed. Please go back and retry.', disconnected: 'Lost connection to the server. Please check your network and refresh the page.' },
};

export function useRenovationTask(projectId: string) {
  const t = useT(labels);
  const { show } = useToast();
  const [taskId, setTaskId] = useState(() => localStorage.getItem('renovationTaskId'));
  const failures = useRef(0);

  function finish() {
    if (localStorage.getItem('renovationTaskId') === taskId) localStorage.removeItem('renovationTaskId');
    setTaskId(null);
  }

  const { data } = useSWR(taskId ? ['renovation', projectId, taskId] : null, async ([, id, task]) => {
    const result = await getTaskStatus(id, task);
    if (!result.data) throw new Error('Missing renovation task');
    return result.data;
  }, {
    revalidateOnFocus: false,
    refreshInterval: 2000,
    errorRetryInterval: 3000,
    errorRetryCount: 4,
    onSuccess(task) {
      failures.current = 0;
      const { currentProject, syncProject } = useProjectStore.getState();
      if (currentProject?.id !== projectId) return;
      void syncProject(projectId);
      if (task.status === 'COMPLETED' || task.status === 'FAILED') finish();
      if (task.status === 'FAILED') {
        show({ message: normalizeRenovationErrorMessage(task.error_message || t('failed')), type: 'error' });
      }
    },
    onError() {
      if (++failures.current >= 5) {
        finish();
        show({ message: t('disconnected'), type: 'error' });
      }
    },
  });

  return { processing: Boolean(taskId), completed: data?.progress?.completed || 0, total: data?.progress?.total || 0 };
}
