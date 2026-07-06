import React from 'react';
import { cn } from '@/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  hoverable = false,
  className,
  ...props
}) => {
  return (
    <div
      className={cn(
        'bg-white/90 dark:bg-background-secondary rounded-3xl shadow-[0_18px_40px_rgba(40,45,80,0.08)] border border-indigo-100/70 dark:border-border-primary backdrop-blur-sm',
        hoverable && 'hover:shadow-[0_24px_52px_rgba(40,45,80,0.12)] hover:-translate-y-1 hover:border-indigo-300 transition-all duration-200 cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

