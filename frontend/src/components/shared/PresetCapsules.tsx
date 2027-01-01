import { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useBoolean } from 'usehooks-ts';
import { useT } from '@/hooks/useT';
import { loadStoredPresets, type StoredPreset } from '@/utils/presetStorage';
import { Button } from './Button';
import { Input } from './Input';
import { Modal } from './Modal';
import { Textarea } from './Textarea';

const presetI18n = {
  zh: {
    preset: {
      addCustom: '自定义',
      modalTitle: '添加自定义预设',
      nameLabel: '预设名称',
      namePlaceholder: '例如：学术风格',
      contentLabel: '提示词内容',
      contentPlaceholder: '例如：使用学术论文的严谨表述，引用数据时标注来源',
      add: '添加',
      cancel: '取消', remove: '删除预设「{{name}}」',
    },
  },
  en: {
    preset: {
      addCustom: 'Custom',
      modalTitle: 'Add Custom Preset',
      nameLabel: 'Preset Name',
      namePlaceholder: 'e.g., Academic style',
      contentLabel: 'Prompt Content',
      contentPlaceholder: 'e.g., Use rigorous academic language, cite data sources',
      add: 'Add',
      cancel: 'Cancel', remove: 'Delete preset “{{name}}”',
    },
  },
};

export type Preset = StoredPreset;
export type PresetType = 'outline' | 'description';

interface AddPresetDialogProps {
  type: PresetType;
  onAdd: (preset: Preset) => void;
  onClose: () => void;
}

function AddPresetDialog({ type, onAdd, onClose }: AddPresetDialogProps) {
  const t = useT(presetI18n);
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const valid = !!name.trim() && !!content.trim();

  return (
    <Modal isOpen onClose={onClose} title={t('preset.modalTitle')} size="sm" initialFocus={nameRef}>
      <form
        className="space-y-4"
        onSubmit={event => {
          event.preventDefault();
          if (valid) onAdd({ name: name.trim(), content: content.trim() });
        }}
      >
        <Input
          ref={nameRef} data-testid={type + '-preset-name-input'} label={t('preset.nameLabel')}
          value={name} onChange={event => setName(event.target.value)} placeholder={t('preset.namePlaceholder')}
        />
        <Textarea
          data-testid={type + '-preset-content-input'} label={t('preset.contentLabel')} rows={3}
          value={content} onChange={event => setContent(event.target.value)} placeholder={t('preset.contentPlaceholder')}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" data-testid={type + '-preset-cancel'} onClick={onClose}>
            {t('preset.cancel')}
          </Button>
          <Button type="submit" data-testid={type + '-preset-confirm'} disabled={!valid}>
            {t('preset.add')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const STORAGE_KEY_PREFIX = 'presetCapsules_';

function loadUserPresets(type: PresetType): Preset[] {
  try {
    return loadStoredPresets(window.localStorage, `${STORAGE_KEY_PREFIX}${type}`);
  } catch {
    return [];
  }
}

function saveUserPresets(type: PresetType, presets: Preset[]) {
  try {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${type}`, JSON.stringify(presets));
  } catch {
    // Keep the in-memory presets usable when browser storage is unavailable.
  }
}

interface PresetCapsulesProps {
  type: PresetType;
  onAppend: (text: string) => void;
}

export default function PresetCapsules({ type, onAppend }: PresetCapsulesProps) {
  const t = useT(presetI18n);
  const [presets, setPresets] = useState(() => loadUserPresets(type));
  const { value: adding, setTrue: open, setFalse: close } = useBoolean();

  function update(next: Preset[]) {
    setPresets(next);
    saveUserPresets(type, next);
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5" data-testid={type + '-presets'}>
      {presets.map((preset, index) => (
        <span
          key={index} title={preset.content} data-testid={type + '-user-preset-' + index}
          className="inline-flex max-w-[220px] items-center rounded-lg bg-action-tint text-xs font-medium text-action"
        >
          <button type="button" className="truncate py-2 pl-3 pr-1 hover:underline" onClick={() => onAppend(preset.content)}>
            {preset.name}
          </button>
          <button
            type="button" data-testid={type + '-delete-preset-' + index}
            aria-label={t('preset.remove', { name: preset.name })}
            className="control-square size-7 text-action hover:text-error"
            onClick={() => update(presets.filter((_, i) => i !== index))}
          >
            <X size={13} />
          </button>
        </span>
      ))}
      <Button
        type="button" variant="ghost" size="sm" data-testid={type + '-add-preset'}
        onClick={open} icon={<Plus size={14} />} className="border border-dashed border-border-hover text-xs"
      >
        {t('preset.addCustom')}
      </Button>
      {adding && (
        <AddPresetDialog
          type={type} onClose={close}
          onAdd={preset => {
            update([...presets, preset]);
            close();
          }}
        />
      )}
    </div>
  );
}
