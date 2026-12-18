import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export interface TooltipProps {
  content: string;
  children: React.ReactElement<{ title?: string }>;
  side?: 'top' | 'bottom';
  className?: string;
}

/**
 * Lightweight hover/focus tooltip without floating JS portal overhead.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  side = 'top',
  className,
}) => {
  return (
    <span className={cn('relative inline-flex group/tooltip', className)}>
      {React.cloneElement(children, {
        title: children.props.title ?? content,
      })}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none opacity-0 group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100',
          'transition-opacity duration-120 absolute left-1/2 -translate-x-1/2 z-50 whitespace-nowrap',
          'px-2 py-1 rounded-[4px] bg-selected border border-border text-[11px] text-fg',
          side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
        )}
      >
        {content}
      </span>
    </span>
  );
};
