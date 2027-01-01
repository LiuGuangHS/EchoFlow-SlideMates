import { Check } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils';

export function Checkbox({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <span className="relative inline-grid size-4 shrink-0 place-items-center">
      <input
        type="checkbox"
        className={cn(
          'peer size-4 cursor-pointer appearance-none rounded-[5px] border border-border-hover bg-background-secondary transition-colors hover:border-accent checked:border-accent-600 checked:bg-accent-600 disabled:opacity-60',
          className
        )}
        {...props}
      />
      <Check size={12} strokeWidth={3} className="pointer-events-none absolute text-white opacity-0 peer-checked:opacity-100" />
    </span>
  );
}

interface CheckboxOptionProps {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children?: ReactNode;
}

export function CheckboxOption({ label, description, checked, onCheckedChange, children }: CheckboxOptionProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <Checkbox checked={checked} onChange={event => onCheckedChange(event.target.checked)} />
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="mt-1 block text-[13px] leading-relaxed text-foreground-secondary">{description}</span>
        {children}
      </span>
    </label>
  );
}
