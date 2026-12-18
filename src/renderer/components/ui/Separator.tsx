import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export interface SeparatorProps {
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export const Separator: React.FC<SeparatorProps> = ({
  orientation = 'horizontal',
  className,
}) => (
  <div
    role="separator"
    aria-orientation={orientation}
    className={cn(
      'bg-border-subtle shrink-0',
      orientation === 'horizontal' ? 'h-px w-full' : 'w-px self-stretch',
      className
    )}
  />
);
