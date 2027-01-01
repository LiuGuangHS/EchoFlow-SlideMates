import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils';
import { Button } from './Button';
import { ProgressBar, taskPercent, type TaskProgressData } from './ProgressBar';

interface LoadingProps {
  fullscreen?: boolean;
  message?: string;
  progress?: TaskProgressData;
  /** Callback when user clicks "Run in Background" button */
  onBackgroundClick?: () => void;
  /** Label for the background button */
  backgroundButtonLabel?: string;
}

export const Loading: React.FC<LoadingProps> = ({
  fullscreen = false,
  message,
  progress,
  onBackgroundClick,
  backgroundButtonLabel,
}) => {
  const { t } = useTranslation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const defaultMessage = message || t('common.loading');
  const defaultBackgroundLabel = backgroundButtonLabel || t('common.runInBackground');

  // 自动滚动到最新消息
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [progress?.messages]);

  const percent = taskPercent(progress);
  const messages = progress?.messages ?? [];
  const content = (
    <div className="flex w-full max-w-md flex-col items-center justify-center gap-4 px-4">
      <Loader2 size={36} className="animate-spin text-action" />
      <p className="text-center font-medium text-foreground" role="status">{defaultMessage}</p>
      {progress && (
        <div className="flex w-full items-center gap-4">
          <ProgressBar label={defaultMessage} value={percent} />
          <span className="text-sm font-medium tabular-nums text-action">{percent}%</span>
        </div>
      )}
      {!!messages.length && (
        <div role="log" className="max-h-32 w-full overflow-y-auto rounded-lg border border-border bg-background-secondary p-3 text-xs">
          {messages.map((message, index) => (
            <div
              key={index}
              className={cn('py-0.5', index === messages.length - 1 ? 'font-medium text-action' : 'text-foreground-secondary')}
            >
              {message}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      )}
    </div>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color-mix(in_srgb,var(--canvas)_90%,transparent)] backdrop-blur-sm">
        {onBackgroundClick && (
          <Button
            variant="secondary" onClick={onBackgroundClick} icon={<ArrowLeft size={16} />}
            className="absolute left-4 top-4 shadow-sm"
          >
            {defaultBackgroundLabel}
          </Button>
        )}
        {content}
      </div>
    );
  }

  return content;
};

// 骨架屏组件
export const Skeleton: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <div
      className={cn(
        'animate-shimmer bg-gradient-to-r from-gray-200 dark:from-background-hover via-banana-50 dark:via-background-elevated to-gray-200 dark:to-background-hover',
        'bg-[length:200%_100%]',
        className
      )}
    />
  );
};

