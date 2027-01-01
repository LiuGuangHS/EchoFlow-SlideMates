import { useState } from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown, FileText, ImagePlus, List, Sparkles, Upload } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { Button } from '@/components/shared/Button';
import { Checkbox } from '@/components/shared/Checkbox';
import { Input } from '@/components/shared/Input';
import { Modal } from '@/components/shared/Modal';
import { Textarea } from '@/components/shared/Textarea';
import { useFileDialog } from '@/components/shared/useFileDialog';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Page, Project } from '@/types';
import { cn } from '@/utils';
import { getMarkdownImages } from '@/utils/markdownImages';
import { getDescriptionText, getExtraFields } from '@/utils/projectUtils';
import { EditReferences } from './SlideEditPrompt';
import { SlideImage } from './SlideImage';
import { previewI18n } from './previewI18n';
import type { SlideEdit } from './useSlideEdit';

interface SlideEditDialogProps {
  page: Page;
  project: Project;
  imageUrl: string;
  aspectRatio: string;
  generating: boolean;
  edit: SlideEdit;
}

function EditSection({ label, children, icon: Icon }: { label: string; children: React.ReactNode; icon: typeof List }) {
  return (
    <Collapsible.Root>
      <Collapsible.Trigger className="group flex w-full items-center gap-2 py-3 text-sm font-medium">
        <Icon size={16} className="text-action" />
        {label}
        <ChevronDown size={15} className="ml-auto transition-transform group-data-[state=open]:rotate-180" />
      </Collapsible.Trigger>
      <Collapsible.Content className="space-y-3 pb-3">{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}

export function SlideEditDialog({ page, project, imageUrl, aspectRatio, generating, edit }: SlideEditDialogProps) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const updatePage = useProjectStore(state => state.updatePageLocal);
  const [title, setTitle] = useState(page.outline_content?.title || '');
  const [points, setPoints] = useState(page.outline_content?.points?.join('\n') || '');
  const [description, setDescription] = useState(getDescriptionText(page.description_content));
  const [saving, setSaving] = useState(false);
  const { draft } = edit;
  const fileDialog = useFileDialog({ multiple: true, onFiles: edit.addFiles });
  const urls = getMarkdownImages(description)
    .map(image => image.url.trim())
    .filter(url => /^(https?:\/\/|\/files\/)/.test(url));

  async function saveText(generate: boolean) {
    const projectId = project.id || project.project_id;
    const store = useProjectStore.getState();
    if (saving || edit.submitting || store.currentProject?.id !== projectId) return;
    const changes: Partial<Page> = {};
    if (title !== (page.outline_content?.title || '') || points !== (page.outline_content?.points?.join('\n') || '')) {
      changes.outline_content = { title, points: points.split('\n').filter(point => point.trim()) };
    }
    if (description !== getDescriptionText(page.description_content)) {
      changes.description_content = { text: description, extra_fields: getExtraFields(page.description_content) };
    }
    const hasChanges = Object.keys(changes).length > 0;
    if (hasChanges) updatePage(page.id || page.page_id, changes, projectId);
    // Image submission already flushes the page queue and checks the active project.
    if (generate) return edit.submit();
    setSaving(true);
    try {
      if (!await store.saveAllPages(projectId) || useProjectStore.getState().currentProject?.id !== projectId) return;
      if (hasChanges) show({ type: 'success', message: t('slidePreview.outlineSaved') });
      edit.close();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen onClose={edit.close} title={t('preview.editPage')} size="lg">
      <div className="space-y-4">
        {imageUrl && (
          <div className="relative max-h-[42dvh] w-full overflow-hidden rounded-lg bg-background-tertiary" style={{ aspectRatio }}>
            <SlideImage url={imageUrl} alt="Current slide" onCrop={edit.addFiles} />
          </div>
        )}
        <Textarea
          label={t('preview.editPromptLabel')} placeholder={t('preview.editPromptPlaceholder')}
          value={draft.prompt} onChange={event => edit.change({ prompt: event.target.value })}
          rows={3} className="min-h-20"
        />
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4">
            <span className="mr-auto text-sm font-medium">{t('preview.selectContextImages')}</span>
            <button type="button" className="control h-9 text-[13px] text-action" onClick={() => edit.setPicking(true)}>
              <ImagePlus size={16} />{t('preview.selectFromMaterials')}
            </button>
            <button type="button" className="control h-9 text-[13px] text-action" onClick={fileDialog.open}>
              <Upload size={16} />{t('preview.upload')}
            </button>
            {fileDialog.input}
          </div>
          <EditReferences edit={edit} />
          {project.template_image_path && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <Checkbox checked={draft.useTemplate} onChange={event => edit.change({ useTemplate: event.target.checked })} />
              {t('preview.useTemplateImage')}
              <img
                src={getImageUrl(project.template_image_path, project.updated_at)}
                alt={t('preview.useTemplateImage')} className="h-9 w-14 rounded-md object-contain"
              />
            </label>
          )}
          {urls.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-sm">{t('preview.imagesInDescription')}</span>
              {Array.from(new Set(urls)).map((url, i) => {
                const selected = draft.descImageUrls.includes(url);
                return (
                  <button
                    key={url} aria-pressed={selected} type="button"
                    className={cn('size-14 overflow-hidden rounded-lg border border-border', selected && 'ring-2 ring-accent')}
                    onClick={() => edit.change({
                      descImageUrls: selected ? draft.descImageUrls.filter(item => item !== url) : [...draft.descImageUrls, url],
                    })}
                  >
                    <img src={getImageUrl(url)} alt={t('preview.imagesInDescription') + ' ' + (i + 1)} className="size-full object-contain" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <fieldset disabled={saving || edit.submitting} className="min-w-0 divide-y divide-border-secondary border-y border-border-secondary">
          <EditSection icon={List} label={t('preview.pageOutline')}>
            <Input label={t('outline.titleLabel')} value={title} onChange={event => setTitle(event.target.value)} placeholder={t('preview.enterTitle')} />
            <Textarea
              label={t('preview.pointsPerLine')} rows={4} value={points}
              onChange={event => setPoints(event.target.value)} placeholder={t('preview.enterPointsPerLine')}
            />
          </EditSection>
          <EditSection icon={FileText} label={t('preview.pageDescription')}>
            <Textarea
              rows={7} value={description} onChange={event => setDescription(event.target.value)}
              placeholder={t('preview.enterDescription')} aria-label={t('preview.pageDescription')}
            />
          </EditSection>
        </fieldset>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="secondary" size="sm" className="mr-auto"
            loading={saving} disabled={edit.submitting} onClick={() => saveText(false)}
          >
            {t('preview.saveOutlineOnly')}
          </Button>
          <Button variant="ghost" size="sm" onClick={edit.close}>{t('common.cancel')}</Button>
          <Button
            icon={<Sparkles size={16} />} loading={edit.submitting}
            onClick={() => saveText(true)}
            disabled={saving || !draft.prompt.trim() || !imageUrl || generating}
          >
            {t('preview.generateImage')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
