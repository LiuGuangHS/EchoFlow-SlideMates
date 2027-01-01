import { ImageOff } from 'lucide-react';
import { MarkdownTextarea } from '@/components/shared/MarkdownTextarea';
import { useMarkdownAttachments } from '@/components/shared/useMarkdownAttachments';
import { useT } from '@/hooks/useT';
import type { DescriptionDraft } from '@/utils/projectUtils';

const labels = {
  zh: { excluded: '不影响图片生成' },
  en: { excluded: 'Not used in image generation' },
};

export type ChangeDescription = (update: (draft: DescriptionDraft) => DescriptionDraft) => void;

interface DescriptionFieldsProps {
  projectId?: string;
  value: DescriptionDraft;
  onChange: ChangeDescription;
  label: string;
  placeholder: string;
  extraFieldNames?: string[];
  imagePromptFields?: string[];
  onFocus?: () => void;
  onBlur?: () => void;
  compact?: boolean;
}

interface FieldProps extends Pick<DescriptionFieldsProps, 'projectId' | 'onFocus' | 'onBlur' | 'compact'> {
  label: string;
  placeholder: string;
  value: string;
  onChange: (update: (text: string) => string) => void;
  extra?: boolean;
  excluded?: boolean;
}

function DescriptionInput({
  projectId, label, placeholder, value, onChange, extra, excluded, onFocus, onBlur, compact,
}: FieldProps) {
  const t = useT(labels);
  const { editorProps, picker } = useMarkdownAttachments({ projectId, setContent: onChange });

  return (
    <div data-testid={compact ? (extra ? 'drawer-extra-field-' + label : 'drawer-description-field') : undefined}>
      <MarkdownTextarea
        {...editorProps}
        label={label}
        placeholder={placeholder}
        value={value}
        onChange={text => onChange(() => text)}
        onFocus={onFocus}
        onBlur={onBlur}
        showUploadButton={!extra}
        rows={extra ? 2 : compact ? 4 : 6}
        className={compact ? 'text-sm [&_[contenteditable]]:max-h-[32vh]' : undefined}
        toolbarLeft={excluded && (
          <span className="inline-flex items-center gap-1 px-1 text-xs text-foreground-tertiary">
            <ImageOff size={13} />{t('excluded')}
          </span>
        )}
      />
      {picker}
    </div>
  );
}

export function DescriptionFields({
  value, onChange, label, placeholder, extraFieldNames = [], imagePromptFields, ...fieldProps
}: DescriptionFieldsProps) {
  const names = [...new Set([...extraFieldNames, ...Object.keys(value.fields)])];

  return (
    <>
      <DescriptionInput
        {...fieldProps} label={label} placeholder={placeholder} value={value.text}
        onChange={update => onChange(draft => ({ ...draft, text: update(draft.text) }))}
      />
      {names.map(name => (
        <DescriptionInput
          {...fieldProps} key={name} extra label={name} placeholder={name}
          value={value.fields[name] ?? ''}
          excluded={imagePromptFields && !imagePromptFields.includes(name)}
          onChange={update => onChange(draft => ({
            ...draft, fields: { ...draft.fields, [name]: update(draft.fields[name] ?? '') },
          }))}
        />
      ))}
    </>
  );
}
