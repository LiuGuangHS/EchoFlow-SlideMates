import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { isAxiosError } from 'axios';
import { uploadReferenceFile, type ReferenceFile } from '@/api/endpoints';
import { useMarkdownAttachments } from '@/components/shared/useMarkdownAttachments';
import { useToast } from '@/components/shared/Toast';
import { isParsing, startFileParse } from '@/hooks/useReferenceFiles';
import { useT } from '@/hooks/useT';
import { maxReferenceBytes, referenceExtensions } from '@/config/referenceFiles';

const labels = {
  zh: {
    busy: '正在上传文件，请等待当前上传完成后再试',
    unsupported: '不支持的文件类型: {{type}}', tooLarge: '文件过大：{{size}}MB，最大支持 200MB',
    failed: '文件上传失败', parseFailed: '文件解析失败，请重试', added: '已添加 {{count}} 个参考文件',
    pptTip: '如需保留原始排版，建议先将演示文稿转换成 PDF 再上传。',
  },
  en: {
    busy: 'Wait for the current upload to finish before adding more files.',
    unsupported: 'Unsupported file type: {{type}}', tooLarge: 'File too large: {{size}}MB. Maximum 200MB.',
    failed: 'File upload failed', parseFailed: 'File parsing failed. Please retry.', added: 'Added {{count}} reference file(s)',
    pptTip: 'Convert your presentation to PDF before uploading to preserve the layout.',
  },
};

export function useDraftAttachments(setContent: Dispatch<SetStateAction<string>>) {
  const t = useT(labels);
  const { show } = useToast();
  const [files, setFiles] = useState<ReferenceFile[]>([]);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [filePicker, setFilePicker] = useState(false);
  const selectedIds = useMemo(() => files.map(file => file.id), [files]);
  const images = useMarkdownAttachments({ setContent, onDocumentFiles: addDocuments });

  function mergeFiles(selected: ReferenceFile[]) {
    setFiles(previous => {
      const items = new Map(previous.map(file => [file.id, file]));
      selected.forEach(file => items.set(file.id, file));
      return [...items.values()];
    });
  }

  function updateFile(updated: ReferenceFile) {
    setFiles(previous => previous.map(file => file.id === updated.id ? updated : file));
  }

  async function uploadDocument(file: File) {
    const tooLarge = t('tooLarge', { size: (file.size / 1024 / 1024).toFixed(1) });
    if (file.size > maxReferenceBytes) {
      show({ message: tooLarge, type: 'error' });
      return;
    }
    if (/\.pptx?$/i.test(file.name)) show({ message: t('pptTip'), type: 'info' });

    try {
      const { data } = await uploadReferenceFile(file, null);
      const uploaded = data?.file;
      if (!uploaded) throw new Error(t('failed'));
      mergeFiles([uploaded]);
      if (uploaded.parse_status !== 'pending') return;

      try {
        updateFile(await startFileParse(uploaded));
      } catch {
        updateFile({ ...uploaded, parse_status: 'failed', error_message: t('parseFailed') });
        show({ message: t('parseFailed'), type: 'error' });
      }
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const message = response?.status === 413 ? tooLarge : response?.data?.error?.message || t('failed');
      show({ message, type: 'error' });
    }
  }

  async function addDocuments(incoming: File[]) {
    if (uploadingDocs) {
      show({ message: t('busy'), type: 'info' });
      return;
    }
    const rejected = new Set<string>();
    const accepted = incoming.filter(file => {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext && referenceExtensions.includes(ext)) return true;
      rejected.add(ext || file.type || file.name);
      return false;
    });
    if (rejected.size) show({ message: t('unsupported', { type: [...rejected].join(', ') }), type: 'info' });
    setUploadingDocs(true);
    try {
      for (const file of accepted) await uploadDocument(file);
    } finally {
      setUploadingDocs(false);
    }
  }

  return {
    files, selectedIds, filePicker, setFilePicker, addDocuments, updateFile,
    editorProps: images.editorProps, materialPicker: images.picker,
    removeFile: (id: string) => setFiles(previous => previous.filter(file => file.id !== id)),
    selectFiles: (selected: ReferenceFile[]) => {
      setFiles(selected);
      show({ message: t('added', { count: selected.length }), type: 'success' });
    },
    uploading: uploadingDocs || images.isUploading,
    parsing: files.some(isParsing),
  };
}
