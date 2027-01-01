import { AlertTriangle, CheckCircle2, FileText, Loader2, XCircle } from 'lucide-react';
import type { ReferenceFile } from '@/api/endpoints';
import { useT } from '@/hooks/useT';
import { cn, formatFileSize } from '@/utils';

const labels = {
  zh: {
    pending: '等待解析', parsing: '解析中…', completed: '解析完成', failed: '解析失败',
    caption: '{{count}} 张图片未能生成描述', onConfirm: '确认后解析',
  },
  en: {
    pending: 'Pending', parsing: 'Parsing…', completed: 'Completed', failed: 'Failed',
    caption: '{{count}} images failed to generate captions', onConfirm: 'Parse on confirm',
  },
};

const statuses = {
  pending: { icon: Loader2, color: 'text-foreground-tertiary' },
  parsing: { icon: Loader2, color: 'text-action' },
  completed: { icon: CheckCircle2, color: 'text-emerald-700 dark:text-emerald-400' },
  failed: { icon: XCircle, color: 'text-error' },
};

export function ReferenceFileInfo({ file, picker = false }: { file: ReferenceFile; picker?: boolean }) {
  const t = useT(labels);
  const { icon: Icon, color } = statuses[file.parse_status] || statuses.pending;
  const problem = file.parse_status === 'failed' && file.error_message;
  const captions = file.parse_status === 'completed' && file.image_caption_failed_count;

  return (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-action-tint text-action">
        <FileText size={18} />
      </span>
      <span className="min-w-0 flex-1 space-y-1 text-left">
        <span className="block truncate text-sm font-medium" title={file.filename}>{file.filename}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground-tertiary">
          {formatFileSize(file.file_size)}
          <span className={cn('flex items-center gap-1', color)}>
            <Icon size={12} className={cn(file.parse_status === 'parsing' && 'animate-spin')} />
            {t(file.parse_status)}
          </span>
          {picker && file.parse_status === 'pending' && t('onConfirm')}
        </span>
        {problem && <span className="block truncate text-xs text-error" title={problem}>{problem}</span>}
        {!!captions && (
          <span className="flex items-center gap-1 text-xs text-warning">
            <AlertTriangle size={12} />{t('caption', { count: captions })}
          </span>
        )}
      </span>
    </>
  );
}
