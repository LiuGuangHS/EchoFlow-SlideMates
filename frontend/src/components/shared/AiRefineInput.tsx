import React, { useState, memo } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Sparkles, History, ArrowUp, Loader2 } from 'lucide-react';
import { cn } from '@/utils';
import { useT } from '@/hooks/useT';

// AiRefineInput 组件自包含翻译
const aiRefineI18n = {
  zh: {
    aiRefine: {
      ctrlEnterSubmit: "（Ctrl+Enter 提交）", history: "历史",
      viewHistory: "查看 {{count}} 条历史修改", previousRequirements: "之前的修改要求：",
      submitTooltip: "提交 (Ctrl+Enter)"
    }
  },
  en: {
    aiRefine: {
      ctrlEnterSubmit: "(Ctrl+Enter to submit)", history: "History",
      viewHistory: "View {{count}} previous edits", previousRequirements: "Previous edit requests:",
      submitTooltip: "Submit (Ctrl+Enter)"
    }
  }
};

export interface AiRefineInputProps {
  /** 标题文字 */
  title: string;
  /** 输入框占位文字 */
  placeholder: string;
  /** 提交回调函数，接收当前要求和历史要求，返回 Promise */
  onSubmit: (requirement: string, previousRequirements: string[]) => Promise<void>;
  /** 是否禁用（例如没有内容可修改时） */
  disabled?: boolean;
  /** 自定义类名 */
  className?: string;
  /** 状态变化回调，通知父组件当前是否正在提交 */
  onStatusChange?: (isSubmitting: boolean) => void;
}

const AiRefineInputComponent: React.FC<AiRefineInputProps> = ({
  title,
  placeholder,
  onSubmit,
  disabled = false,
  className = '',
  onStatusChange,
}) => {
  const t = useT(aiRefineI18n);
  const [requirement, setRequirement] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  const handleSubmit = async () => {
    if (!requirement.trim() || isSubmitting || disabled) return;

    const currentRequirement = requirement.trim();
    setIsSubmitting(true);
    onStatusChange?.(true); // 通知父组件开始提交
    try {
      await onSubmit(currentRequirement, history);
      // 成功后将当前要求添加到历史
      setHistory(prev => [...prev, currentRequirement]);
      // 清空输入框
      setRequirement('');
    } catch {
      // The caller displays the error. Keep the instruction available for retry.
    } finally {
      setIsSubmitting(false);
      onStatusChange?.(false); // 通知父组件提交结束
    }
  };

  // 处理 Ctrl+Enter 快捷键
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!e.nativeEvent.isComposing && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  if (disabled) {
    return null;
  }

  return (
    <div className={cn('min-w-0', className)}>
      {title && <h2 className="mb-2 text-sm font-semibold">{title}</h2>}
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-background-secondary p-2 pl-4 shadow-panel focus-within:border-accent">
        <Sparkles size={18} className="shrink-0 text-action" />
        <input
          type="text"
          value={requirement}
          onChange={event => setRequirement(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={title || placeholder}
          className="h-9 min-w-0 flex-1 bg-transparent px-1 text-sm placeholder:text-foreground-tertiary focus:outline-none"
          disabled={isSubmitting}
        />
        {history.length > 0 && (
          <Popover.Root>
            <Popover.Trigger
              type="button"
              className="control-square"
              title={t('aiRefine.viewHistory', { count: history.length })}
              aria-label={t('aiRefine.history')}
            >
              <History size={17} />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                side="top" align="end" sideOffset={12} collisionPadding={12}
                className="menu-surface w-[min(360px,85vw)] p-4"
                aria-label={t('aiRefine.history')}
              >
                <h3 className="mb-3 text-sm font-semibold">{t('aiRefine.previousRequirements')}</h3>
                <ol className="max-h-60 list-decimal space-y-2 overflow-y-auto pl-5 text-sm text-foreground-secondary">
                  {history.map((entry, index) => <li key={index} className="break-words">{entry}</li>)}
                </ol>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!requirement.trim() || isSubmitting}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-600 text-white hover:bg-accent-700 disabled:bg-background-hover disabled:text-foreground-tertiary"
          title={t('aiRefine.submitTooltip')}
          aria-label={t('aiRefine.submitTooltip')}
        >
          {isSubmitting ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} />}
        </button>
      </div>
    </div>
  );
};

export const AiRefineInput = memo(AiRefineInputComponent);
