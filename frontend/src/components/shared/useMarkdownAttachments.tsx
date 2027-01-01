import { useRef, type ClipboardEvent } from 'react';
import { useBoolean } from 'usehooks-ts';
import { buildMaterialsMarkdown, useImagePaste } from '@/hooks/useImagePaste';
import type { MarkdownTextareaRef } from './MarkdownTextarea';
import { MaterialSelector } from './MaterialSelector';
import { useToast } from './Toast';

interface MarkdownAttachments {
  projectId?: string;
  setContent: (update: (previous: string) => string) => void;
  onDocumentFiles?: (files: File[]) => void;
}

export function useMarkdownAttachments({ projectId, setContent, onDocumentFiles }: MarkdownAttachments) {
  const editor = useRef<MarkdownTextareaRef>(null);
  const { show } = useToast();
  const { value: picking, setTrue: open, setFalse: close } = useBoolean();
  const { handleFiles, handlePaste, isUploading } = useImagePaste({
    projectId, setContent, showToast: show, warnUnsupportedTypes: !onDocumentFiles,
    insertAtCursor: markdown => editor.current?.insertAtCursor(markdown),
  });

  function paste(event: ClipboardEvent<HTMLDivElement>) {
    void handlePaste(event);
    if (!onDocumentFiles) return;
    const documents = Array.from(event.clipboardData.items)
      .map(item => item.kind === 'file' && item.getAsFile())
      .filter((file): file is File => !!file && !file.type.startsWith('image/'));
    if (documents.length) {
      event.preventDefault();
      onDocumentFiles(documents);
    }
  }

  return {
    isUploading,
    editorProps: {
      ref: editor, onPaste: paste, onFiles: handleFiles, onDocumentFiles, onSelectFromLibrary: open,
    },
    picker: picking && (
      <MaterialSelector
        projectId={projectId} isOpen multiple onClose={close}
        onSelect={materials => editor.current?.insertAtCursor(buildMaterialsMarkdown(materials, setContent) + '\n')}
      />
    ),
  };
}
