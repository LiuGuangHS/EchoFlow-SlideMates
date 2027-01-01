import { cn } from '@/utils';

export interface TaskProgressData {
  total: number;
  completed: number;
  percent?: number;
  current_step?: string;
  messages?: string[];
}

export function taskPercent(progress?: TaskProgressData) {
  if (!progress) return 0;
  const ratio = progress.total > 0 ? Math.round(progress.completed / progress.total * 100) : 0;
  return Math.max(0, Math.min(100, progress.percent ?? ratio));
}

interface ProgressBarProps {
  label: string;
  value?: number;
  max?: number;
  className?: string;
}

export function ProgressBar({ label, value, max = 100, className }: ProgressBarProps) {
  return (
    <progress
      aria-label={label} value={value} max={max}
      className={cn('block h-1.5 w-full overflow-hidden rounded-full accent-action', className)}
    />
  );
}
