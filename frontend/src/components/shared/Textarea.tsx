import { forwardRef, memo, useId, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/utils';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

const TextareaComponent = forwardRef<HTMLTextAreaElement, TextareaProps>(({
  label, error, className, id, 'aria-describedby': describedBy, ...props
}, ref) => {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = fieldId + '-error';

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={fieldId} className="mb-2 block text-sm font-medium text-foreground-secondary">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? [describedBy, errorId].filter(Boolean).join(' ') : describedBy}
        className={cn(
          'field block w-full min-h-[120px] resize-y leading-relaxed',
          error && 'border-red-500 focus:border-red-500 focus:ring-red-500/20',
          className
        )}
        {...props}
      />
      {error && <p id={errorId} className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
});

TextareaComponent.displayName = 'Textarea';
export const Textarea = memo(TextareaComponent);
