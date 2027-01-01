import { lazy, Suspense, useState } from 'react';
import { ArrowRight, Paperclip } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { useFileDialog } from '@/components/shared/useFileDialog';
import { ReferenceFileList } from '@/components/shared/ReferenceFileList';
import { AspectRatioPicker } from '@/components/shared/AspectRatioPicker';
import { MarkdownTextarea } from '@/components/shared/MarkdownTextarea';
import { ReportForm } from '@/components/shared/ReportForm';
import { useT } from '@/hooks/useT';
import { CreationModeBar } from './CreationModeBar';
import type { useCreationDraft } from './useCreationDraft';
import { referenceAccept } from '@/config/referenceFiles';
import { useDraftAttachments } from './useDraftAttachments';
import type { useProjectCreation } from './useProjectCreation';

const ReferenceFileSelector = lazy(() => import('@/components/shared/ReferenceFileSelector').then(module => ({ default: module.ReferenceFileSelector })));
const RenovationInput = lazy(() => import('./RenovationInput').then(module => ({ default: module.RenovationInput })));

const labels = {
  zh: {
    idea: '输入主题或想法，例如「为产品团队做一份 8 页的季度复盘」',
    outline: '粘贴大纲，每页写一个标题和几个要点，页面之间用空行分隔。',
    description: '按页描述内容、布局和配图，页面之间用空行分隔。',
    report: '填写表单后，可以在这里编辑生成要求。',
    project: '创建演示文稿', add: '选择参考文件', reference: '参考文件', parsing: '解析中…', uploading: '上传中…',
  },
  en: {
    idea: 'Describe your presentation, e.g. “An 8-slide quarterly review for the product team.”',
    outline: 'Paste slide titles and bullet points. Separate slides with a blank line.',
    description: 'Describe the content, layout and imagery of each slide. Separate slides with a blank line.',
    report: 'Fill in the form, then edit the prompt here.',
    project: 'Create a presentation', add: 'Select reference file', reference: 'Reference files', parsing: 'Parsing…', uploading: 'Uploading…',
  },
};

interface ProjectComposerProps {
  draft: ReturnType<typeof useCreationDraft>;
  creation: ReturnType<typeof useProjectCreation>;
  ratio: string;
  setRatio: (ratio: string) => void;
  templateBusy: boolean;
}

export function ProjectComposer({ draft, creation, ratio, setRatio, templateBusy }: ProjectComposerProps) {
  const t = useT(labels);
  const { mode, structured, content, setContent, fields, reportMode, update, zh } = draft;
  const { busy, submitting, create } = creation;
  const attachments = useDraftAttachments(setContent);
  const documents = useFileDialog({ accept: referenceAccept, multiple: true, onFiles: attachments.addDocuments });
  const [file, setFile] = useState<File | null>(null);
  const [keepLayout, setKeepLayout] = useState(false);
  const renovation = mode === 'ppt_renovation';
  const parsing = !renovation && attachments.parsing;
  const uploading = templateBusy || (!renovation && attachments.uploading);
  const valid = renovation ? Boolean(file) : Boolean(content.trim() && (!structured || fields.topic.trim()));
  const canCreate = valid && !busy && !uploading && !parsing;

  function submit() {
    if (!canCreate) return;
    if (mode === 'ppt_renovation') {
      if (file) create({ mode, file, keepLayout });
    } else {
      create({ mode, content, references: attachments.files });
    }
  }

  const next = (
    <Button
      onClick={submit}
      disabled={!canCreate}
      loading={submitting === mode}
      className="h-10 gap-2 rounded-[10px] px-3 disabled:opacity-75 sm:min-w-[110px] sm:px-5"
    >
      {parsing ? t('parsing') : uploading ? t('uploading') : t('common.next')}
      {!submitting && <ArrowRight size={17} />}
    </Button>
  );

  return (
    <section
      aria-label={t('project')}
      className="mx-auto max-w-[932px] rounded-[20px] border border-white/90 bg-background-secondary px-3.5 pb-4 shadow-panel transition-shadow focus-within:shadow-[0_12px_48px_rgba(18,73,162,0.16)] dark:border-border sm:rounded-[24px] sm:px-6 sm:pb-5"
    >
      <CreationModeBar
        mode={mode}
        reportMode={reportMode}
        disabled={busy || attachments.uploading}
        onChange={nextMode => update({ mode: nextMode })}
        setReportMode={report => update({ reportMode: report })}
      />
      {mode === 'ppt_renovation' ? (
        <Suspense fallback={<div role="status" className="grid min-h-40 place-items-center text-foreground-secondary">{t('common.loading')}</div>}>
          <RenovationInput
            file={file}
            onChange={setFile}
            disabled={busy}
            keepLayout={keepLayout}
            onKeepLayoutChange={setKeepLayout}
            submit={next}
          />
        </Suspense>
      ) : (
        <>
          {structured && (
            <ReportForm
              fields={fields}
              manuallyEdited={draft.editedReport !== null}
              zh={zh}
              disabled={busy}
              onChange={nextFields => update({ fields: nextFields })}
              onRebuild={() => update({ editedReport: null })}
            />
          )}
          <MarkdownTextarea
            {...attachments.editorProps}
            composer
            disabled={busy}
            placeholder={t(structured ? 'report' : mode)}
            value={content}
            onChange={setContent}
            rows={mode === 'idea' ? 4 : 7}
            className="pt-1.5"
            toolbarLeft={
              <>
                <button
                  type="button"
                  onClick={() => attachments.setFilePicker(true)}
                  disabled={busy}
                  className="control h-9 px-2 sm:px-3"
                  aria-label={t('add')}
                  title={t('add')}
                >
                  <Paperclip size={17} />
                  <span className="hidden sm:inline">{t('reference')}</span>
                </button>
                <span className="mx-1 h-4 w-px bg-border" />
                <AspectRatioPicker value={ratio} onChange={setRatio} disabled={busy} />
              </>
            }
            toolbarRight={next}
          />
          {documents.input}
          <ReferenceFileList
            files={attachments.files}
            onFileDelete={attachments.removeFile}
            onFileStatusChange={attachments.updateFile}
            deleteMode="remove"
            className="mt-4 border-t border-border-secondary pt-4"
          />
          {attachments.materialPicker}
          <Suspense fallback={null}>
            {attachments.filePicker && (
              <ReferenceFileSelector
                projectId={null} isOpen multiple
                onClose={() => attachments.setFilePicker(false)}
                onSelect={attachments.selectFiles}
                initialSelectedIds={attachments.selectedIds}
              />
            )}
          </Suspense>
        </>
      )}
    </section>
  );
}
