import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export interface ScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  axis?: 'y' | 'x' | 'both';
}

export const ScrollArea = React.forwardRef<HTMLDivElement, ScrollAreaProps>(
  ({ axis = 'y', className, children, ...rest }, ref) => (
    <div
      ref={ref}
      className={cn(
        'min-h-0 min-w-0',
        axis === 'y' && 'overflow-y-auto overflow-x-hidden',
        axis === 'x' && 'overflow-x-auto overflow-y-hidden',
        axis === 'both' && 'overflow-auto',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  )
);
ScrollArea.displayName = 'ScrollArea';
