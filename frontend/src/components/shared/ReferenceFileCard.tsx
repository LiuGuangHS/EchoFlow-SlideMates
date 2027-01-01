import { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import useSWR from 'swr';
import { deleteReferenceFile, dissociateFileFromProject, getReferenceFile } from '@/api/endpoints';
import type { ReferenceFile } from '@/api/endpoints';
import { isParsing, startFileParse } from '@/hooks/useReferenceFiles';
import { useT } from '@/hooks/useT';
import { IconButton } from './IconButton';
import { ReferenceFileInfo } from './ReferenceFileInfo';
import { useToast, type ToastHandler } from './Toast';

const labels = {
  zh: {
    parse: '重新解析', remove: '从项目中移除', delete: '删除文件', preview: '解析完成后可预览',
    parseFailed: '解析失败，请重试', removeFailed: '移除文件失败，请重试',
  },
  en: {
    parse: 'Reparse', remove: 'Remove from Project', delete: 'Delete File', preview: 'Preview available after parsing',
    parseFailed: 'Could not parse the file. Please retry.', removeFailed: 'Could not remove the file. Please retry.',
  },
};

export interface ReferenceFileCardProps {
  file: ReferenceFile;
  onDelete: (fileId: string) => void;
  onStatusChange?: (file: ReferenceFile) => void;
  deleteMode?: 'delete' | 'remove' | 'draft';
  onClick?: () => void;
  showToast?: ToastHandler;
}

export function ReferenceFileCard({
  file, onDelete, onStatusChange, deleteMode = 'delete', onClick, showToast,
}: ReferenceFileCardProps) {
  const t = useT(labels);
  const { show } = useToast();
  const notify = showToast || show;
  const [busy, setBusy] = useState<'delete' | 'parse'>();
  const parsing = isParsing(file);
  useSWR(
    parsing ? ['reference-parse', file.id] : null,
    async () => (await getReferenceFile(file.id)).data?.file,
    {
      refreshInterval: 2000,
      revalidateOnMount: false,
      revalidateOnFocus: false,
      onSuccess: data => { if (data) onStatusChange?.(data); },
    }
  );

  async function remove() {
    setBusy('delete');
    try {
      if (deleteMode === 'delete') await deleteReferenceFile(file.id);
      if (deleteMode === 'remove') await dissociateFileFromProject(file.id);
      onDelete(file.id);
    } catch {
      notify({ type: 'error', message: t('removeFailed') });
    } finally {
      setBusy(undefined);
    }
  }

  async function parse() {
    setBusy('parse');
    try {
      const updated = await startFileParse(file);
      onStatusChange?.(updated);
    } catch {
      notify({ type: 'error', message: t('parseFailed') });
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-1 rounded-xl border border-border bg-background-secondary p-2" data-testid="reference-file">
      <button
        type="button" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md text-left hover:text-action"
        onClick={() => parsing ? notify({ type: 'info', message: t('preview') }) : onClick?.()}
      >
        <ReferenceFileInfo file={file} />
      </button>
      {!parsing && <IconButton size="sm" label={t('parse')} icon={<RefreshCw size={15} />} loading={busy === 'parse'} disabled={!!busy} onClick={parse} />}
      <IconButton
        size="sm" label={t(deleteMode === 'delete' ? 'delete' : 'remove')} icon={<X size={15} />} variant="danger"
        disabled={!!busy} loading={busy === 'delete'} onClick={remove}
      />
    </div>
  );
}
