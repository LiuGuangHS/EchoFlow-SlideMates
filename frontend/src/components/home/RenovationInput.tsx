import { Checkbox } from '@/components/shared/Checkbox';
import type { ReactNode } from 'react';
import { useDropzone } from 'react-dropzone';
import { FileText, UploadCloud, X } from 'lucide-react';
import { useT } from '@/hooks/useT';
import { useToast } from '@/components/shared/Toast';
import { cn } from '@/utils';

const labels = {
  zh: {
    upload: '点击或拖拽上传 PDF / PPTX 文件', formats: '支持 PDF、PPTX 和 PPT，画面比例跟随原稿',
    invalid: '请选择一个 PDF、PPTX 或 PPT 文件', keep: '保留原始排版布局', remove: '移除文件',
    tip: '上传 PDF 可以减少格式转换的时间。',
  },
  en: {
    upload: 'Click or drop a PDF or PowerPoint file here', formats: 'PDF, PPTX or PPT. Slides use the original aspect ratio.',
    invalid: 'Choose one PDF, PPTX or PPT file.', keep: 'Keep original layout', remove: 'Remove file',
    tip: 'Upload a PDF to skip the conversion step.',
  },
};

interface RenovationInputProps {
  file: File | null;
  onChange: (file: File | null) => void;
  keepLayout: boolean;
  onKeepLayoutChange: (value: boolean) => void;
  disabled: boolean;
  submit: ReactNode;
}

export function RenovationInput({ file, onChange, keepLayout, onKeepLayoutChange, disabled, submit }: RenovationInputProps) {
  const t = useT(labels);
  const { show } = useToast();
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    disabled,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.ms-powerpoint': ['.ppt'],
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
    },
    onDrop([next]) {
      if (!next || !/\.(pdf|pptx?)$/i.test(next.name)) {
        show({ message: t('invalid'), type: 'error' });
        return;
      }
      onChange(next);
      if (/\.pptx?$/i.test(next.name)) show({ message: t('tip'), type: 'info' });
    },
  });

  return (
    <div className="pt-4">
      <div className="relative">
        <div {...getRootProps({ role: 'button', 'aria-label': t('upload') })} className={cn(
          'flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 text-center text-sm transition-colors',
          isDragActive ? 'border-accent bg-action-tint' : 'border-border-hover bg-background-tertiary hover:border-accent'
        )}>
          <input {...getInputProps()} />
          {file ? (
            <>
              <FileText className="text-action" size={25} />
              <span className="max-w-full truncate font-medium">{file.name}</span>
              <span className="text-xs text-foreground-tertiary">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
            </>
          ) : (
            <>
              <UploadCloud className="text-action" size={26} />
              <span className="font-medium">{t('upload')}</span>
              <span className="text-xs text-foreground-tertiary">{t('formats')}</span>
            </>
          )}
        </div>
        {file && (
          <button type="button" disabled={disabled} onClick={() => onChange(null)} className="control-square absolute right-2 top-2" aria-label={t('remove')}>
            <X size={17} />
          </button>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground-secondary">
          <Checkbox checked={keepLayout} disabled={disabled} onChange={event => onKeepLayoutChange(event.target.checked)} />
          {t('keep')}
        </label>
        {submit}
      </div>
    </div>
  );
}
