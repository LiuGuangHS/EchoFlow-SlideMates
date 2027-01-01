import React, { useCallback, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Upload } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { cn } from '@/utils';
import { Button } from './Button';
import { Modal } from './Modal';
import { Textarea } from './Textarea';

interface ImportMarkdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (markdown: string) => Promise<void>;
  title: string;
  description: string;
  pasteLabel: string;
  pastePlaceholder: string;
  uploadLabel: string;
  uploadHint: string;
  uploadFormatsHint: string;
  importButtonLabel: string;
  cancelButtonLabel: string;
  emptyError: string;
  readFileError: string;
  invalidFileTypeError: string;
  getPreviewCount?: (markdown: string) => number;
  previewReadyLabel?: (count: number) => string;
  previewEmptyLabel?: string;
}

export const ImportMarkdownModal: React.FC<ImportMarkdownModalProps> = ({
  isOpen,
  onClose,
  onImport,
  title,
  description,
  pasteLabel,
  pastePlaceholder,
  uploadLabel,
  uploadHint,
  uploadFormatsHint,
  importButtonLabel,
  cancelButtonLabel,
  emptyError,
  readFileError,
  invalidFileTypeError,
  getPreviewCount,
  previewReadyLabel,
  previewEmptyLabel,
}) => {
  const invalidPreviewMessage = previewEmptyLabel || 'No valid pages detected';
  const readSequence = useRef(0);
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');
  const trimmedContent = content.trim();
  const previewCount = useMemo(() => {
    if (!trimmedContent || !getPreviewCount) return null;
    try {
      return getPreviewCount(trimmedContent);
    } catch {
      return 0;
    }
  }, [getPreviewCount, trimmedContent]);
  const hasInvalidPreview = previewCount === 0;
  const isImportDisabled = !trimmedContent || hasInvalidPreview || isImporting;

  const resetState = useCallback(() => {
    setContent('');
    setError('');
    setIsImporting(false);
    readSequence.current += 1;
    setSelectedFileName('');
  }, []);

  const isSupportedMarkdownFile = useCallback((file: File) => {
    if (!file || typeof file.name !== 'string') return false;
    const lowerName = file.name.toLowerCase();
    const hasSupportedExtension = ['.md', '.markdown', '.txt'].some((extension) => lowerName.endsWith(extension));
    const hasSupportedType = typeof file.type === 'string' && ['text/markdown', 'text/plain'].includes(file.type);
    return hasSupportedExtension || hasSupportedType;
  }, []);

  const handleClose = useCallback(() => {
    if (isImporting) return;
    resetState();
    onClose();
  }, [isImporting, onClose, resetState]);

  const readFile = useCallback(async (file: File) => {
    const sequence = ++readSequence.current;
    if (!isSupportedMarkdownFile(file)) {
      setSelectedFileName('');
      setError(invalidFileTypeError);
      return;
    }

    try {
      const text = await file.text();
      if (sequence !== readSequence.current) return;
      setContent(text);
      setSelectedFileName(file.name);
      setError('');
    } catch {
      if (sequence === readSequence.current) setError(readFileError);
    }
  }, [invalidFileTypeError, isSupportedMarkdownFile, readFileError]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'text/markdown': ['.md', '.markdown'], 'text/plain': ['.txt'] },
    disabled: isImporting,
    multiple: false,
    onDropAccepted: files => { void readFile(files[0]); },
    onDropRejected: () => {
      readSequence.current += 1;
      setSelectedFileName('');
      setError(invalidFileTypeError);
    },
  });

  const handleImportClick = useCallback(async () => {
    const markdown = trimmedContent;
    if (!markdown) {
      setError(emptyError);
      return;
    }
    if (hasInvalidPreview) {
      setError(invalidPreviewMessage);
      return;
    }

    setIsImporting(true);
    setError('');
    try {
      await onImport(markdown);
      resetState();
      onClose();
    } catch {
      // Let caller own toast/error message; keep modal open for retry.
    } finally {
      setIsImporting(false);
    }
  }, [emptyError, hasInvalidPreview, invalidPreviewMessage, onClose, onImport, resetState, trimmedContent]);

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title} size="lg">
      <div className="space-y-4">
        <p className="text-sm leading-6 text-foreground-secondary">
          {description}
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground-secondary">
            <FileText size={16} />
            {pasteLabel}
          </div>
          <Textarea
            aria-label={pasteLabel}
            value={content}
            onChange={(e) => {
              readSequence.current += 1;
              setContent(e.target.value);
              if (error) setError('');
            }}
            placeholder={pastePlaceholder}
            className="min-h-[180px] rounded-xl font-mono text-sm"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground-secondary">
            <Upload size={16} />
            {uploadLabel}
          </div>
          <div
            {...getRootProps({ role: 'button', 'aria-label': uploadLabel })}
            className={cn(
              'flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-5 text-center transition-colors',
              isDragActive ? 'border-accent bg-action-tint' : 'border-border-hover bg-background-tertiary hover:border-accent'
            )}
          >
            <input {...getInputProps()} />
            <Upload size={22} className="mb-2 text-action" />
            <div className="break-all text-sm font-medium">{selectedFileName || uploadHint}</div>
            <div className="mt-1.5 text-xs text-foreground-tertiary">{uploadFormatsHint}</div>
          </div>
        </div>

        {previewCount !== null && (
          <div
            className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
              previewCount > 0
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
            }`}
            role="status"
          >
            {previewCount > 0 ? (
              <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0" />
            ) : (
              <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
            )}
            <span>
              {previewCount > 0
                ? (previewReadyLabel ? previewReadyLabel(previewCount) : `${previewCount} pages detected`)
                : invalidPreviewMessage}
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={handleClose} disabled={isImporting}>
            {cancelButtonLabel}
          </Button>
          <Button size="sm" onClick={handleImportClick} loading={isImporting} disabled={isImportDisabled}>
            {importButtonLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
