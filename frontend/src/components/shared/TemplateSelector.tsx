import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { ImagePlus, Loader2, Plus, X } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { deleteUserTemplate, uploadUserTemplate, type Material, type UserTemplate } from '@/api/endpoints';
import { TemplateThumbnail } from '@/components/template/TemplateThumbnail';
import { loadUserTemplates, presetTemplates, type TemplateChoice } from '@/components/template/templateImages';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { useFileDialog } from './useFileDialog';
import { Checkbox } from './Checkbox';
import { MaterialSelector, materialUrlToFile } from './MaterialSelector';
import { useToast } from './Toast';

export { getTemplateFile } from '@/components/template/templateImages';

const labels = {
  zh: {
    library: '我的模板', presets: '预设模板', upload: '上传模板', remove: '删除模板', clear: '取消选择',
    material: '从素材库选择作为模板', save: '上传模板时同时保存到我的模板库',
    uploaded: '模板已保存', uploadFailed: '模板上传失败', removed: '模板已删除', removeFailed: '删除模板失败',
    loadFailed: '我的模板加载失败', retry: '重新加载', materialError: '加载素材失败',
  },
  en: {
    library: 'My templates', presets: 'Preset templates', upload: 'Upload Template', remove: 'Delete Template', clear: 'Deselect',
    material: 'Select from materials as template', save: 'Save to my template library when uploading',
    uploaded: 'Template saved', uploadFailed: 'Failed to upload template', removed: 'Template deleted',
    removeFailed: 'Failed to delete template', loadFailed: 'Could not load your templates', retry: 'Retry',
    materialError: 'Failed to load material',
  },
};

interface TemplateSelectorProps {
  choice: TemplateChoice | null;
  onSelect: (choice: TemplateChoice | null) => void;
  projectId?: string | null;
  inProject?: boolean;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}

export function TemplateSelector({
  choice, onSelect, projectId, inProject = false, disabled, onBusyChange,
}: TemplateSelectorProps) {
  const t = useT(labels);
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('zh') ? 'zh' : 'en';
  const { show } = useToast();
  const { data: templates = [], error, isValidating, mutate } = useSWR('user-templates', loadUserTemplates, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [saveToLibrary, setSaveToLibrary] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);

  const selectFile = async (file: File, save: boolean) => {
    if (!save) {
      onSelect({ kind: 'file', file });
      return;
    }
    const { data } = await uploadUserTemplate(file);
    if (!data) throw new Error(t('uploadFailed'));
    // SWR drops a list response overtaken by a mutation. Re-read it after that upload.
    await mutate((current = []) => [data, ...current.filter(item => item.template_id !== data.template_id)], {
      revalidate: isValidating || !!error,
    });
    onSelect({ kind: 'saved', template: data });
    show({ message: t('uploaded'), type: 'success' });
  };

  const handleUpload = async (source: File | Material, save = true) => {
    setBusy(true);
    try {
      const file = source instanceof File ? source : await materialUrlToFile(source);
      await selectFile(file, save);
    } catch {
      show({ message: t(source instanceof File ? 'uploadFailed' : 'materialError'), type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (template: UserTemplate) => {
    setBusy(true);
    try {
      await deleteUserTemplate(template.template_id);
      await mutate((current = []) => current.filter(item => item.template_id !== template.template_id), false);
      show({ message: t('removed'), type: 'success' });
    } catch {
      show({ message: t('removeFailed'), type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const { open, input } = useFileDialog({
    disabled: disabled || busy, onFiles: ([file]) => handleUpload(file, saveToLibrary),
  });
  const grid = cn('grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4', inProject ? 'sm:gap-4' : 'sm:gap-5 lg:gap-6');

  return (
    <>
      <fieldset className="min-w-0 space-y-5" disabled={disabled || busy} aria-busy={busy}>
        {choice?.kind === 'file' && (
          <div className="flex w-fit max-w-full items-center gap-2 rounded-lg bg-action-tint px-3 py-1 text-sm text-action">
            <ImagePlus size={16} />
            <span className="truncate">{choice.file.name}</span>
            <button type="button" onClick={() => onSelect(null)} className="control-square" aria-label={t('clear')}><X size={16} /></button>
          </div>
        )}
        {error && (
          <p role="alert" className="flex items-center gap-3 text-sm text-foreground-secondary">
            {t('loadFailed')}
            <button type="button" className="text-action" onClick={() => mutate()}>{t('retry')}</button>
          </p>
        )}
        {templates.length > 0 && (
          <section>
            <h3 className="mb-3 text-sm font-semibold">{t('library')}</h3>
            <div className={grid}>
              {templates.map(template => {
                const selected = choice?.kind === 'saved' && choice.template.template_id === template.template_id;
                return (
                  <TemplateThumbnail
                    key={template.template_id}
                    image={getImageUrl(template.thumb_url || template.template_image_url)}
                    name={template.name || t('library')}
                    selected={selected}
                    onSelect={() => onSelect(selected && !inProject ? null : { kind: 'saved', template })}
                    onDelete={() => remove(template)}
                    deleteLabel={t('remove')}
                  />
                );
              })}
            </div>
          </section>
        )}
        <section>
          {templates.length > 0 && <h3 className="mb-3 text-sm font-semibold">{t('presets')}</h3>}
          <div className={grid}>
            {presetTemplates.map(preset => {
              const selected = choice?.kind === 'preset' && choice.id === preset.id;
              return (
                <TemplateThumbnail
                  key={preset.id}
                  image={preset.thumb}
                  name={preset[lang]}
                  selected={selected}
                  onSelect={() => onSelect(selected && !inProject ? null : { kind: 'preset', id: preset.id })}
                />
              );
            })}
            <div>
              <button
                type="button"
                className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-hover bg-background-secondary text-sm font-medium text-foreground-secondary transition-colors hover:border-accent hover:bg-action-tint hover:text-action"
                onClick={open}
              >
                {busy ? <Loader2 className="animate-spin" size={22} /> : <Plus size={22} />}
                {t('upload')}
              </button>
              {input}
            </div>
          </div>
        </section>
        {(inProject || projectId) && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-foreground-secondary">
            {inProject && (
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox checked={saveToLibrary} onChange={event => setSaveToLibrary(event.target.checked)} />
                {t('save')}
              </label>
            )}
            <button type="button" onClick={() => setMaterialsOpen(true)} className="control h-9 text-action">
              <ImagePlus size={16} />
              {t('material')}
            </button>
          </div>
        )}
      </fieldset>
      <MaterialSelector
        projectId={projectId ?? undefined}
        isOpen={materialsOpen}
        onClose={() => setMaterialsOpen(false)}
        onSelect={([material], save) => { if (material) handleUpload(material, save); }}
        showSaveAsTemplateOption
      />
    </>
  );
}
