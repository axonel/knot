import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'error' | 'accent';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  mono?: boolean;
  className?: string;
  'data-testid'?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-hover text-fg-secondary border-border',
  success: 'bg-success-bg text-success border-success/25',
  warning: 'bg-warning-bg text-warning border-warning/25',
  error: 'bg-error-bg text-error-text border-error/25',
  accent: 'bg-accent-muted text-accent border-accent/25',
};

/**
 * Compact neutral or semantic metadata tag. Use StatusIndicator/StatusBadge for live states.
 */
export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  mono = false,
  className,
  'data-testid': testId,
}) => (
  <span
    data-testid={testId}
    className={cn(
      'inline-flex items-center gap-1 px-1.5 h-5 rounded-[4px] border text-[11px] font-medium whitespace-nowrap shrink-0',
      mono && 'font-mono tabular-nums',
      VARIANT_CLASSES[variant],
      className
    )}
  >
    {children}
  </span>
);
