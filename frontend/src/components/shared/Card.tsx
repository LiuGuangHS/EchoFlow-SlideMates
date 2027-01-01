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
        'rounded-card border border-border bg-background-secondary',
        hoverable && 'cursor-pointer transition-colors hover:border-border-hover',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
