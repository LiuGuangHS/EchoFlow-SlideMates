import { useId, type ReactNode } from 'react';
import * as RadioGroup from '@radix-ui/react-radio-group';
import { cn } from '@/utils';

interface RadioOption<Value extends string> {
  value: Value;
  label: string;
  description: string;
  badge?: ReactNode;
  help?: ReactNode;
}

interface RadioOptionsProps<Value extends string> {
  name: string;
  label: string;
  description?: string;
  options: readonly RadioOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
}

export function RadioOptions<Value extends string>({
  name, label, description, options, value, onChange, disabled,
}: RadioOptionsProps<Value>) {
  const id = useId();
  return (
    <RadioGroup.Root
      name={name} value={value} disabled={disabled} className="space-y-2"
      aria-labelledby={id} aria-describedby={description ? id + '-hint' : undefined}
      onValueChange={next => {
        const selected = options.find(option => option.value === next);
        if (selected) onChange(selected.value);
      }}
    >
      <h4 id={id} className="text-sm font-semibold">{label}</h4>
      {description && <p id={id + '-hint'} className="pb-1 text-sm text-foreground-secondary">{description}</p>}
      {options.map(option => (
        <div
          key={option.value}
          className={cn('flex items-start rounded-xl border transition-colors',
            value === option.value ? 'border-accent bg-action-tint' : 'border-border hover:border-border-hover')}
        >
          <RadioGroup.Item
            value={option.value} aria-label={option.label} aria-describedby={id + '-' + option.value}
            className="group flex min-w-0 flex-1 items-start gap-3 rounded-xl p-3 text-left text-sm disabled:opacity-60"
          >
            <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-border-hover bg-background-secondary group-data-[state=checked]:border-accent">
              <RadioGroup.Indicator className="size-2 rounded-full bg-action" />
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">{option.label}{option.badge}</span>
              <span id={id + '-' + option.value} className="mt-1 block text-[13px] leading-relaxed text-foreground-secondary">
                {option.description}
              </span>
            </span>
          </RadioGroup.Item>
          {option.help && <span className="mr-2 mt-2">{option.help}</span>}
        </div>
      ))}
    </RadioGroup.Root>
  );
}
