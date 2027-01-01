import useSWR from 'swr';
import { getReferenceFile } from '@/api/endpoints';
import { useT } from '@/hooks/useT';
import { Modal } from './Modal';
import { Loading } from './Loading';
import { Markdown } from './Markdown';

const filePreviewI18n = {
  zh: {
    filePreview: {
      title: "文件预览", loading: "加载文件内容中...",
      notParsed: "文件尚未解析完成，无法预览", loadFailed: "加载文件内容失败"
    }
  },
  en: {
    filePreview: {
      title: "File Preview", loading: "Loading file content...",
      notParsed: "File not yet parsed, cannot preview", loadFailed: "Failed to load file content"
    }
  }
};

interface FilePreviewModalProps {
  fileId: string | null;
  onClose: () => void;
}

export function FilePreviewModal({ fileId, onClose }: FilePreviewModalProps) {
  const t = useT(filePreviewI18n);
  const { data: file, isLoading, error } = useSWR(
    fileId ? ['reference-preview', fileId] : null,
    async ([, id]) => (await getReferenceFile(id)).data?.file,
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );

  return (
    <Modal isOpen={!!fileId} onClose={onClose} title={file?.filename || t('filePreview.title')} size="xl">
      {isLoading ? (
        <Loading message={t('filePreview.loading')} />
      ) : file?.parse_status === 'completed' ? (
        <Markdown className="prose max-w-none overflow-x-hidden [overflow-wrap:anywhere] [&_pre]:whitespace-pre-wrap">
          {file.markdown_content || t('common.noData')}
        </Markdown>
      ) : (
        <p className="py-10 text-center text-sm text-foreground-secondary" role="status">
          {file?.error_message || t(error ? 'filePreview.loadFailed' : 'filePreview.notParsed')}
        </p>
      )}
    </Modal>
  );
}
