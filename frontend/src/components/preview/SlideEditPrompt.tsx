import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ImagePlus, Sparkles, Upload, X } from 'lucide-react';
import TextareaAutosize from 'react-textarea-autosize';
import { Button } from '@/components/shared/Button';
import { useFileDialog } from '@/components/shared/useFileDialog';
import { ReferenceImage } from '@/components/shared/ReferenceImage';
import { useT } from '@/hooks/useT';
import { previewI18n } from './previewI18n';
import type { SlideEdit } from './useSlideEdit';

export function EditReferences({ edit }: { edit: SlideEdit }) {
  const t = useT(previewI18n);
  if (!edit.draft.files.length) return null;
  return (
    <div data-testid={edit.inline ? 'inline-edit-attachments' : undefined} className="flex items-center gap-3 overflow-x-auto p-2">
      {edit.draft.files.map((file, index) => (
        <ReferenceImage
          source={file} key={file.name + '-' + index} compact={edit.inline}
          alt={(edit.inline ? t('preview.uploadImages') : 'Uploaded') + ' ' + (index + 1)}
          testId={edit.inline ? 'inline-edit-attachment-thumb' : undefined}
          removeLabel={t('common.delete') + ' ' + (index + 1)}
          onRemove={() => edit.change(draft => ({ files: draft.files.filter((_, i) => i !== index) }))}
        />
      ))}
    </div>
  );
}

export function SlideEditPrompt({ edit, generating }: { edit: SlideEdit; generating: boolean }) {
  const t = useT(previewI18n);
  const [open, setOpen] = useState(false);
  const fileDialog = useFileDialog({
    multiple: true,
    onFiles: files => {
      edit.addFiles(files);
      setOpen(false);
    },
  });
  const canSubmit = !!edit.draft.prompt.trim() && !generating && !edit.submitting;

  return (
    <div className="mx-auto w-full max-w-[800px] rounded-2xl border border-border bg-background-secondary p-2 shadow-panel focus-within:border-accent">
      <EditReferences edit={edit} />
      <div data-testid="inline-edit-panel" className="flex items-end gap-1">
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger asChild>
            <button
              type="button" className="control-square" title={t('preview.addReference')} aria-label={t('preview.addReference')}
            >
              <ImagePlus size={18} />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className="menu-surface min-w-44" align="start" side="top" sideOffset={12} collisionPadding={12}>
              <Popover.Close className="menu-option" onClick={() => edit.setPicking(true)}>
                <ImagePlus size={16} />{t('preview.selectFromMaterials')}
              </Popover.Close>
              <Popover.Close className="menu-option" onClick={fileDialog.open}>
                <Upload size={16} />{t('preview.uploadImages')}
              </Popover.Close>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        {fileDialog.input}
        <TextareaAutosize
          data-testid="inline-edit-prompt" minRows={1} maxRows={5}
          value={edit.draft.prompt} placeholder={t('preview.inlineEditPromptPlaceholder')}
          aria-label={t('preview.editPromptLabel')}
          onChange={event => edit.change({ prompt: event.target.value })}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && canSubmit && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void edit.submit();
            }
          }}
          className="min-w-0 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-sm leading-6 outline-none placeholder:text-foreground-tertiary focus-visible:outline-none"
        />
        <button
          type="button" className="control-square" title={t('common.cancel')}
          aria-label={t('common.cancel')} onClick={edit.close}
        >
          <X size={17} />
        </button>
        <Button
          size="sm" className="h-9" onClick={edit.submit}
          icon={<Sparkles size={15} />} disabled={!canSubmit} loading={edit.submitting}
        >
          {t(generating ? 'preview.regenerating' : 'preview.generateImage')}
        </Button>
      </div>
    </div>
  );
}
