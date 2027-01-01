import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Toggle } from '@/components/shared/Toggle';
import { Input } from '@/components/shared/Input';
import type { useT } from '@/hooks/useT';

export interface SettingsFieldConfig {
  key: string;
  label: string;
  type: 'text' | 'password' | 'number' | 'select' | 'buttons' | 'switch';
  placeholder?: string;
  description?: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  link?: string;
}

export function SettingsHint({ children, id }: { children: ReactNode; id?: string }) {
  return <p id={id} className="mt-1.5 text-[13px] leading-relaxed text-foreground-secondary">{children}</p>;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  description?: string;
}

export function SettingsSelect({ label, description, children, ...props }: SelectProps) {
  const id = useId();
  const helpId = description ? id + '-help' : undefined;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-foreground-secondary">{label}</label>
      <select {...props} id={id} aria-describedby={helpId} className="field h-10 w-full">
        {children}
      </select>
      {description && <SettingsHint id={helpId}>{description}</SettingsHint>}
    </div>
  );
}

interface SettingsFieldProps {
  field: SettingsFieldConfig;
  value: string | number | boolean;
  placeholder?: string;
  isDisabled?: boolean;
  onChange: (value: string | number | boolean) => void;
  t: ReturnType<typeof useT>;
}

export function SettingsField({ field, value, placeholder = '', isDisabled, onChange, t }: SettingsFieldProps) {
  const { key, label, type, options, description } = field;
  const testId = 'setting-' + key;
  const id = useId();
  const hintId = description || field.link ? id + '-help' : undefined;

  if (type === 'buttons') {
    return (
      <fieldset disabled={isDisabled} data-testid={testId} aria-describedby={hintId}>
        <legend className="mb-2 text-sm font-medium text-foreground-secondary">{label}</legend>
        <div className="flex flex-wrap gap-2">
          {options?.map(option => (
            <button
              type="button" key={option.value} data-value={option.value}
              aria-pressed={value === option.value} onClick={() => onChange(option.value)}
              className="control h-9 border border-border px-4 aria-pressed:border-accent aria-pressed:bg-action-tint aria-pressed:text-action"
            >
              {option.label}
            </button>
          ))}
        </div>
        {description && <SettingsHint id={hintId}>{description}</SettingsHint>}
      </fieldset>
    );
  }

  if (type === 'select') {
    return (
      <div data-testid={testId}>
        <SettingsSelect label={label} description={description} value={String(value ?? '')}
          disabled={isDisabled} onChange={event => onChange(event.target.value)}
        >
          {!value && <option value="" disabled>{field.placeholder || t('settings.fields.selectPlaceholder')}</option>}
          {options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </SettingsSelect>
      </div>
    );
  }

  return (
    <div data-testid={testId} className={isDisabled ? 'opacity-60' : undefined}>
      {type === 'switch' ? (
        <div className="flex items-center justify-between gap-4">
          <label className="text-sm font-medium" htmlFor={id}>{label}</label>
          <Toggle id={id} aria-label={label} aria-describedby={hintId} disabled={isDisabled}
            checked={Boolean(value)} onCheckedChange={onChange}
          />
        </div>
      ) : (
        <Input
          id={id} label={label} aria-label={label} aria-describedby={hintId} type={type}
          placeholder={placeholder} value={value as string | number}
          onChange={event => {
            const input = event.target.value;
            onChange(type === 'number' ? parseInt(input, 10) || (field.min ?? 0) : input);
          }}
          min={field.min} max={field.max} disabled={isDisabled}
        />
      )}
      {hintId && (
        <SettingsHint id={hintId}>
          {description}
          {field.link && (
            <a href={field.link} target="_blank" rel="noopener noreferrer" className="ml-1 text-action hover:underline">
              {t('settings.fields.applyLink')}
            </a>
          )}
        </SettingsHint>
      )}
    </div>
  );
}
