import React, { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import * as Popover from '@radix-ui/react-popover';
import { ImagePlus, ImageIcon, Upload } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { escapeMarkdown, isUploadingUrl } from '@/hooks/useImagePaste';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { parseMarkdownSegments, removeMarkdownImage } from '@/utils/markdownImages';
import { ImagePreviewList } from './ImagePreviewList';
import {
  clearChipSelection, editorContent, handleChipDelete, serializeDOM, setChip, syncEditor,
} from './markdownEditor';

const markdownTextareaI18n = {
  zh: {
    markdownTextarea: {
      dropImages: '拖放图片到此处',
      dropImagesOrFiles: '拖放图片或文件到此处',
      uploadImage: '上传图片',
      image: '图片',
      localUpload: '本地上传',
      selectFromLibrary: '从素材库选择',
      imageDescription: '图片描述',
      doubleClickToEdit: '双击编辑描述',
      uploading: '上传中...',
    }
  },
  en: {
    markdownTextarea: {
      dropImages: 'Drop images here',
      dropImagesOrFiles: 'Drop images or files here',
      uploadImage: 'Upload image',
      image: 'Image',
      localUpload: 'Local upload',
      selectFromLibrary: 'Select from library',
      imageDescription: 'Image description',
      doubleClickToEdit: 'Double-click to edit description',
      uploading: 'Uploading...',
    }
  }
};

interface MarkdownTextareaProps {
  value: string;
  onChange: (value: string) => void;
  onPaste?: (e: React.ClipboardEvent<HTMLDivElement>) => void;
  /** Called when files are dropped or selected via upload button.
   *  When `onDocumentFiles` is also provided, only image files (MIME
   *  `image/*`) are passed here; non-image files go to `onDocumentFiles`. */
  onFiles?: (files: File[]) => void;
  /** Called when non-image files are dropped. Providing this prop enables
   *  document drag-and-drop: the drop overlay updates its label and dropped
   *  files are split by MIME type. When not provided, legacy behavior applies
   *  (all dropped files go to `onFiles`). */
  onDocumentFiles?: (files: File[]) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  placeholder?: string;
  label?: string;
  error?: string;
  className?: string;
  rows?: number;
  composer?: boolean;
  disabled?: boolean;
  /** Show the inline image upload button. Default: true when onFiles is provided */
  showUploadButton?: boolean;
  /** Extra content rendered on the left side of the toolbar (after built-in buttons) */
  toolbarLeft?: React.ReactNode;
  /** Content rendered on the right side of the toolbar */
  toolbarRight?: React.ReactNode;
  /** Show compact image preview strip. Default: true */
  showImagePreview?: boolean;
  /** Called when user chooses "Select from library". When provided, upload button shows a dropdown. */
  onSelectFromLibrary?: () => void;
}

/** Ref handle for MarkdownTextarea */
export interface MarkdownTextareaRef {
  /** Insert text at the current cursor position */
  insertAtCursor: (text: string) => void;
  /** Focus the editor */
  focus: () => void;
}

function ImageCaptionEditor({ chip, label, onClose }: {
  chip: HTMLElement;
  label: string;
  onClose: (caption?: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const anchor = useMemo(() => ({ current: chip }), [chip]);

  return (
    <Popover.Root open onOpenChange={open => { if (!open) onClose(input.current?.value); }}>
      <Popover.Anchor virtualRef={anchor} />
      <Popover.Portal>
        <Popover.Content
          aria-label={label} side="top" sideOffset={6} collisionPadding={12} align="start"
          className="menu-surface w-64 max-w-[calc(100vw-24px)]"
          onEscapeKeyDown={event => {
            event.preventDefault();
            onClose();
          }}
        >
          <input
            ref={input} type="text" aria-label={label} placeholder={label} defaultValue={chip.dataset.alt}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onClose(event.currentTarget.value);
              }
            }}
            className="h-9 w-full rounded-lg bg-background-tertiary px-2.5 text-sm text-foreground outline-none"
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export const MarkdownTextarea = forwardRef<MarkdownTextareaRef, MarkdownTextareaProps>(({
  value,
  onChange,
  onPaste,
  onFiles,
  onDocumentFiles,
  onBlur,
  onFocus,
  placeholder,
  label,
  error,
  className,
  rows = 4,
  composer = false,
  disabled = false,
  showUploadButton,
  toolbarLeft,
  toolbarRight,
  showImagePreview = true,
  onSelectFromLibrary,
}, ref) => {
  const t = useT(markdownTextareaI18n);
  const labelId = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  const lastValue = useRef<string>();
  const lastSelection = useRef<Range | null>(null);
  const [editingChip, setEditingChip] = useState<HTMLElement>();
  const shouldShowUpload = showUploadButton ?? !!onFiles;
  const hasToolbar = shouldShowUpload || toolbarLeft || toolbarRight;
  const labels = {
    edit: t('markdownTextarea.doubleClickToEdit'),
    uploading: t('markdownTextarea.uploading'),
  };

  useEffect(() => {
    if (!editorRef.current || lastValue.current === value) return;
    syncEditor(editorRef.current, lastValue.current, value, labels);
    lastValue.current = value;
  }, [value]);

  const emitChange = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const markdown = editor.innerHTML === '<br>' ? '' : serializeDOM(editor);
    lastValue.current = markdown;
    onChange(markdown);
  }, [onChange]);

  // When a picker takes focus, insert at the last caret in this editor.
  function insertAtCursor(text: string) {
    const editor = editorRef.current;
    if (!editor || !text || disabled) return;
    const selection = window.getSelection();
    const current = selection?.rangeCount ? selection.getRangeAt(0) : undefined;
    let range = current && editor.contains(current.commonAncestorContainer) ? current : lastSelection.current;
    if (!range || !editor.contains(range.commonAncestorContainer)) {
      range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
    }
    const fragment = editorContent(parseMarkdownSegments(text), labels);
    const last = fragment.lastChild;
    if (!last) return;
    range.deleteContents();
    range.insertNode(fragment);
    range.setStartAfter(last);
    range.collapse(true);
    lastSelection.current = range.cloneRange();
    if (document.activeElement === editor) {
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    emitChange();
  }

  useImperativeHandle(ref, () => ({
    insertAtCursor,
    focus: () => editorRef.current?.focus(),
  }));

  function finishCaption(caption?: string) {
    const chip = editingChip;
    setEditingChip(undefined);
    if (caption === undefined || !chip || !editorRef.current?.contains(chip)) return;
    const url = chip.dataset.url || '';
    const alt = caption.trim() || 'image';
    const raw = '![' + escapeMarkdown(alt) + '](' + url + ')';
    setChip(chip, { alt, url, raw }, labels);
    emitChange();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || disabled) return;
    if (event.key === 'Backspace' || event.key === 'Delete') {
      if (handleChipDelete(event.currentTarget, event.key === 'Backspace', emitChange)) event.preventDefault();
    } else {
      clearChipSelection(event.currentTarget);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    onPaste?.(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    insertAtCursor(event.clipboardData.getData('text/plain'));
  }

  function handleClipboard(event: React.ClipboardEvent<HTMLDivElement>) {
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    event.preventDefault();
    event.clipboardData.setData('text/plain', serializeDOM(range.cloneContents()));
    if (event.type === 'cut' && !disabled) {
      range.deleteContents();
      emitChange();
    }
  }

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    noClick: true,
    noKeyboard: true,
    preventDropOnDocument: false,
    disabled: disabled || (!onFiles && !onDocumentFiles),
    onDrop(files) {
      if (!onDocumentFiles) {
        if (files.length) onFiles?.(files);
        return;
      }
      const images = files.filter(file => file.type.startsWith('image/'));
      const documents = files.filter(file => !file.type.startsWith('image/'));
      if (images.length) onFiles?.(images);
      if (documents.length) onDocumentFiles(documents);
    },
  });

  const uploadButton = (
    <button
      type="button" title={t('markdownTextarea.uploadImage')} aria-label={t('markdownTextarea.uploadImage')}
      className={composer ? 'control h-9 px-2 sm:px-3' : 'control-square size-8'}
      onClick={onSelectFromLibrary ? undefined : open} disabled={disabled}
    >
      <ImagePlus size={18} />
      {composer && <span className="hidden sm:inline">{t('markdownTextarea.image')}</span>}
    </button>
  );

  return (
    <div className="w-full">
      {label && (
        <label id={labelId} className="mb-2 block text-sm font-medium text-foreground-secondary" onClick={() => editorRef.current?.focus()}>
          {label}
        </label>
      )}
      <div
        {...getRootProps()}
        className={cn(
          'relative transition-shadow',
          !composer && 'rounded-lg border border-border bg-background-secondary focus-within:border-accent focus-within:ring-2 focus-within:ring-action-tint',
          isDragActive && 'ring-2 ring-accent',
          error && 'border-error focus-within:ring-error',
          className
        )}
      >
        <div className="relative">
          <div
            ref={editorRef}
            contentEditable={!disabled}
            role="textbox"
            aria-disabled={disabled}
            aria-labelledby={label ? labelId : undefined}
            aria-label={label ? undefined : placeholder}
            aria-multiline="true"
            onKeyDown={handleKeyDown}
            onInput={event => {
              clearChipSelection(event.currentTarget);
              emitChange();
            }}
            onPaste={handlePaste}
            onCopy={handleClipboard}
            onCut={handleClipboard}
            onClick={event => clearChipSelection(event.currentTarget)}
            onDoubleClick={event => {
              const chip = (event.target as HTMLElement).closest<HTMLElement>('.md-chip');
              if (!chip || disabled || isUploadingUrl(chip.dataset.url || '')) return;
              event.preventDefault();
              setEditingChip(chip);
            }}
            onBlur={() => {
              const selection = window.getSelection();
              if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
                lastSelection.current = selection.getRangeAt(0).cloneRange();
              }
              onBlur?.();
            }}
            onFocus={onFocus}
            style={{ minHeight: rows * 24 }}
            className={cn(
              'w-full overflow-y-auto whitespace-pre-wrap break-words text-foreground outline-none',
              composer ? 'max-h-[45vh] px-0.5 py-3 text-base leading-7 sm:text-[17px]' : 'resize-y px-4 py-3'
            )}
          />
          {!value.trim() && placeholder && !isDragActive && (
            <div
              aria-hidden="true"
              className={cn('pointer-events-none absolute inset-x-0 top-0 select-none py-3 text-foreground-tertiary',
                composer ? 'px-0.5 text-base leading-7 sm:text-[17px]' : 'px-4'
              )}
            >
              {placeholder}
            </div>
          )}
          {editingChip && (
            <ImageCaptionEditor chip={editingChip} label={t('markdownTextarea.imageDescription')} onClose={finishCaption} />
          )}
        </div>

        {hasToolbar && (
          <div
            className={cn('flex cursor-text items-center gap-1', composer ? 'pt-2' : 'px-2 py-1.5')}
            onMouseDown={event => {
              if (!event.currentTarget.contains(event.target as Node)) return;
              if ((event.target as HTMLElement).closest('button, a, input, [role="button"]')) return;
              event.preventDefault();
              editorRef.current?.focus();
            }}
          >
            <div className="flex min-w-0 items-center gap-0.5">
              {shouldShowUpload && (onSelectFromLibrary ? (
                <Menu.Root modal={false}>
                  <Menu.Trigger asChild>{uploadButton}</Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Content className="menu-surface min-w-44" align="start" sideOffset={6} collisionPadding={12}>
                      <Menu.Item className="menu-option" onSelect={open}>
                        <Upload size={16} />{t('markdownTextarea.localUpload')}
                      </Menu.Item>
                      <Menu.Item className="menu-option" onSelect={onSelectFromLibrary}>
                        <ImageIcon size={16} />{t('markdownTextarea.selectFromLibrary')}
                      </Menu.Item>
                    </Menu.Content>
                  </Menu.Portal>
                </Menu.Root>
              ) : uploadButton)}
              {toolbarLeft}
            </div>
            <div className="flex-1" />
            {toolbarRight && <div className="flex items-center gap-1">{toolbarRight}</div>}
          </div>
        )}

        {showImagePreview && (
          <ImagePreviewList
            content={value} compact className="border-t border-border-secondary"
            onRemoveImage={disabled ? undefined : (_, index) => onChange(removeMarkdownImage(value, index))}
          />
        )}

        {isDragActive && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-accent bg-background-secondary/90 text-sm font-medium text-action backdrop-blur-sm">
            <Upload size={28} />
            {t(onDocumentFiles ? 'markdownTextarea.dropImagesOrFiles' : 'markdownTextarea.dropImages')}
          </div>
        )}
        {shouldShowUpload && <input {...getInputProps({ accept: 'image/*', disabled })} />}
      </div>
      {error && <p className="mt-1 text-sm text-error">{error}</p>}
    </div>
  );
});

MarkdownTextarea.displayName = 'MarkdownTextarea';
