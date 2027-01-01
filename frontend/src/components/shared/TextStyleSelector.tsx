import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Check, ImagePlus, Save, Sparkles, X } from 'lucide-react';
import useSWR from 'swr';
import {
  createUserStyleTemplate, deleteUserStyleTemplate, extractStyleFromImage,
  generateStyleFromContent, listUserStyleTemplates,
} from '@/api/endpoints';
import { PRESET_STYLES } from '@/config/presetStyles';
import { presetStylesI18n } from '@/config/presetStylesI18n';
import { useFileDialog } from './useFileDialog';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { Button } from './Button';
import { Input } from './Input';
import { Modal } from './Modal';
import { Textarea } from './Textarea';
import { useToast } from './Toast';

const STYLE_COLORS = [
  '#EF4444', '#F97316', '#EAB308', '#22C55E',
  '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899',
];

const i18n = {
  zh: {
    presetStyles: presetStylesI18n.zh,
    stylePlaceholder: '描述您想要的 PPT 风格，例如：简约商务风格，使用蓝色和白色配色，字体清晰大方...',
    presetStylesLabel: '预设风格：',
    myStylesLabel: '我的风格：',
    color: '标记颜色',
    generateFromContent: '根据内容生成风格',
    generating: '生成中...',
    generateSuccess: '风格生成成功',
    generateFailed: '风格生成失败',
    noSourceContent: '请先输入 PPT 主题或内容，再根据内容生成风格',
    extractFromImage: '从图片提取风格',
    extracting: '提取中...',
    extractSuccess: '风格提取成功',
    extractFailed: '风格提取失败',
    saveAsTemplate: '保存为模板',
    saveStyle: '保存',
    cancel: '取消',
    styleName: '风格名称',
    styleNamePlaceholder: '输入风格名称...',
    saveSuccess: '风格模板已保存',
    saveFailed: '保存失败',
    deleteSuccess: '风格模板已删除',
    deleteFailed: '删除失败',
    noContent: '请先输入风格描述',
  },
  en: {
    presetStyles: presetStylesI18n.en,
    stylePlaceholder: 'Describe your desired PPT style, e.g., minimalist business style...',
    presetStylesLabel: 'Preset styles:',
    myStylesLabel: 'My styles:',
    color: 'Label color',
    generateFromContent: 'Generate from content',
    generating: 'Generating...',
    generateSuccess: 'Style generated successfully',
    generateFailed: 'Style generation failed',
    noSourceContent: 'Please enter PPT topic or content first',
    extractFromImage: 'Extract from image',
    extracting: 'Extracting...',
    extractSuccess: 'Style extracted successfully',
    extractFailed: 'Style extraction failed',
    saveAsTemplate: 'Save as template',
    saveStyle: 'Save',
    cancel: 'Cancel',
    styleName: 'Style name',
    styleNamePlaceholder: 'Enter style name...',
    saveSuccess: 'Style template saved',
    saveFailed: 'Save failed',
    deleteSuccess: 'Style template deleted',
    deleteFailed: 'Delete failed',
    noContent: 'Please enter a style description first',
  },
};

interface TextStyleSelectorProps {
  value: string;
  onChange: (value: string) => void;
  onToast?: (msg: { message: string; type: 'success' | 'error' }) => void;
  sourceContent?: string;
}

interface StyleChoiceProps {
  name: string;
  color?: string | null;
  description: string;
  preview?: string;
  selected: boolean;
  onSelect: () => void;
  onDelete?: () => void;
}

function StyleChoice({ name, color, description, preview, selected, onSelect, onDelete }: StyleChoiceProps) {
  const t = useT(i18n);
  return (
    <div className={cn(
      'group flex min-w-0 items-center rounded-lg border transition-colors',
      selected ? 'border-accent bg-action-tint text-action' : 'border-border text-foreground-secondary hover:border-border-hover'
    )}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button" aria-pressed={selected} onClick={onSelect}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 text-left text-[13px] font-medium"
          >
            {preview ? (
              <img src={preview} loading="lazy" alt="" className="h-8 w-12 shrink-0 rounded-md object-cover" />
            ) : (
              <span className="ml-1 size-3 shrink-0 rounded-full" style={{ backgroundColor: color || 'var(--accent)' }} />
            )}
            <span className="min-w-0 truncate">{name}</span>
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            className="menu-surface pointer-events-none z-[80] w-[min(320px,85vw)] p-3 text-xs leading-relaxed"
            sideOffset={7} collisionPadding={12}
          >
            {preview && <img src={preview} alt="" className="mb-2 aspect-video w-full rounded-md object-cover" />}
            <span className="line-clamp-5">{description}</span>
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
      {onDelete && (
        <button type="button" className="control-square mr-1 h-7 w-7 hover:text-error" onClick={onDelete} aria-label={t('common.delete')}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}

function SaveStyleDialog({ onSave, onClose }: { onSave: (name: string, color: string) => Promise<void>; onClose: () => void }) {
  const t = useT(i18n);
  const [name, setName] = useState('');
  const [color, setColor] = useState(STYLE_COLORS[5]);
  const [saving, setSaving] = useState(false);
  return (
    <Modal isOpen onClose={onClose} title={t('saveAsTemplate')} size="sm">
      <form className="space-y-5" onSubmit={async event => {
        event.preventDefault();
        if (saving || !name.trim()) return;
        setSaving(true);
        try {
          await onSave(name.trim(), color);
        } finally {
          setSaving(false);
        }
      }}>
        <Input
          label={t('styleName')} type="text" value={name} onChange={event => setName(event.target.value)}
          placeholder={t('styleNamePlaceholder')} required autoFocus
        />
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-foreground-secondary">{t('color')}</legend>
          <div className="flex flex-wrap gap-1.5">
            {STYLE_COLORS.map(value => (
              <button
                key={value} aria-label={value} aria-pressed={color === value}
                type="button" className="grid h-7 w-7 place-items-center rounded-full text-white"
                style={{ backgroundColor: value }} onClick={() => setColor(value)}
              >
                {color === value && <Check size={15} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>{t('cancel')}</Button>
          <Button type="submit" loading={saving} disabled={!name.trim()}>{t('saveStyle')}</Button>
        </div>
      </form>
    </Modal>
  );
}

async function loadStyles() {
  return (await listUserStyleTemplates()).data?.templates || [];
}

export function TextStyleSelector({ value, onChange, onToast, sourceContent }: TextStyleSelectorProps) {
  const t = useT(i18n);
  const { i18n: language } = useTranslation();
  const { show } = useToast();
  const notify = onToast || show;
  const [busy, setBusy] = useState<'generate' | 'extract'>();
  const [saving, setSaving] = useState(false);
  const imageDialog = useFileDialog({ disabled: !!busy, onFiles: ([file]) => generate(file) });
  const request = useRef(0);
  const { data: styles = [], mutate } = useSWR('user-style-templates', loadStyles, { revalidateOnFocus: false });
  useEffect(() => () => { request.current++; }, []);

  function choose(description: string) {
    request.current++;
    setBusy(undefined);
    onChange(description);
  }

  async function generate(image?: File) {
    const content = sourceContent?.trim() || '';
    if (!image && !content) {
      notify({ message: t('noSourceContent'), type: 'error' });
      return;
    }
    const id = ++request.current;
    const mode = image ? 'extract' : 'generate';
    setBusy(mode);
    try {
      const result = image
        ? await extractStyleFromImage(image)
        : await generateStyleFromContent(content, language.language?.startsWith('zh') ? 'zh' : 'en');
      if (request.current !== id) return;
      if (!result.data?.style_description) throw new Error();
      onChange(result.data.style_description);
      notify({ message: t(mode + 'Success'), type: 'success' });
    } catch (error) {
      if (request.current !== id) return;
      const detail = error instanceof Error && error.message ? ' · ' + error.message : '';
      notify({ message: t(mode + 'Failed') + detail, type: 'error' });
    } finally {
      if (request.current === id) setBusy(undefined);
    }
  }

  async function save(name: string, color: string) {
    try {
      await createUserStyleTemplate({ name, color, description: value.trim() });
      setSaving(false);
      notify({ message: t('saveSuccess'), type: 'success' });
      await mutate();
    } catch {
      notify({ message: t('saveFailed'), type: 'error' });
    }
  }

  async function remove(id: string) {
    try {
      await deleteUserStyleTemplate(id);
      await mutate(current => current?.filter(item => item.id !== id), { revalidate: false });
      notify({ message: t('deleteSuccess'), type: 'success' });
    } catch {
      notify({ message: t('deleteFailed'), type: 'error' });
    }
  }

  return (
    <Tooltip.Provider delayDuration={400}>
      <div className="space-y-4">
        <div className="overflow-hidden rounded-xl border border-border bg-background-secondary focus-within:border-accent">
          <Textarea
            placeholder={t('stylePlaceholder')} aria-label={t('stylePlaceholder')} value={value}
            onChange={event => choose(event.target.value)} rows={3}
            className="min-h-24 rounded-none border-0 p-4 focus:ring-0"
          />
          <div className="flex flex-wrap items-center gap-1 border-t border-border-secondary p-2 sm:gap-2">
            <Button
              variant="ghost" size="sm" disabled={!!busy} loading={busy === 'generate'}
              onClick={() => generate()} icon={<Sparkles size={15} />} className="px-2 text-[13px] text-action"
            >
              {t(busy === 'generate' ? 'generating' : 'generateFromContent')}
            </Button>
            <Button
              variant="ghost" size="sm" disabled={!!busy} loading={busy === 'extract'}
              onClick={imageDialog.open} icon={<ImagePlus size={15} />} className="px-2 text-[13px]"
            >
              {t(busy === 'extract' ? 'extracting' : 'extractFromImage')}
            </Button>
            {imageDialog.input}
            <Button
              size="sm" variant="secondary" className="ml-auto px-2.5 text-[13px]" icon={<Save size={14} />}
              onClick={() => value.trim() ? setSaving(true) : notify({ message: t('noContent'), type: 'error' })}
            >
              {t('saveAsTemplate')}
            </Button>
          </div>
        </div>
        {!!styles.length && (
          <div>
            <h3 className="mb-2 text-sm font-medium">{t('myStylesLabel')}</h3>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,148px),1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(165px,1fr))]">
              {styles.map(style => (
                <StyleChoice
                  key={style.id} name={style.name} color={style.color} description={style.description}
                  selected={value === style.description} onSelect={() => choose(style.description)}
                  onDelete={() => remove(style.id)}
                />
              ))}
            </div>
          </div>
        )}
        <div>
          <h3 className="mb-2 text-sm font-medium">{t('presetStylesLabel')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PRESET_STYLES.map(style => (
              <StyleChoice
                key={style.id} name={t(style.nameKey)} description={t(style.descriptionKey)} color={style.color}
                preview={style.previewImage} selected={value === t(style.descriptionKey)}
                onSelect={() => choose(t(style.descriptionKey))}
              />
            ))}
          </div>
        </div>
        {saving && <SaveStyleDialog onClose={() => setSaving(false)} onSave={save} />}
      </div>
    </Tooltip.Provider>
  );
}
