import React from 'react';
import { cn } from '@/renderer/utils/cn.js';
import {
  TONE_BADGE_CLASS,
  TONE_DOT_CLASS,
  type CanonicalStatusTone,
} from './StatusIndicator.js';

export type StatusBadgeVariant =
  | 'live'
  | 'ready'
  | 'safe'
  | 'idle'
  | 'warning'
  | 'error'
  | 'stopped'
  | 'cancelled';

export interface StatusBadgeProps {
  status: StatusBadgeVariant;
  label?: string;
  pulse?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  'data-testid'?: string;
}

const DEFAULT_LABELS: Record<StatusBadgeVariant, string> = {
  live: 'Live',
  ready: 'Ready',
  safe: 'Safe',
  idle: 'Idle',
  warning: 'Warning',
  error: 'Error',
  stopped: 'Stopped',
  cancelled: 'Cancelled',
};

const VARIANT_TO_TONE: Record<StatusBadgeVariant, CanonicalStatusTone> = {
  live: 'success',
  ready: 'success',
  safe: 'success',
  idle: 'warning',
  warning: 'warning',
  error: 'error',
  stopped: 'neutral',
  cancelled: 'neutral',
};

/**
 * Compact bordered status badge built on canonical semantic tokens (zero ping/glow).
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  size = 'md',
  className,
  'data-testid': testId = 'status-badge',
}) => {
  const tone = VARIANT_TO_TONE[status];
  const displayLabel = label ?? DEFAULT_LABELS[status];

  return (
    <span
      data-testid={testId}
      data-status={status}
      data-tone={tone}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[4px] border font-medium select-none whitespace-nowrap shrink-0',
        size === 'sm' ? 'px-1.5 h-5 text-[11px]' : 'px-2 h-6 text-[12px]',
        TONE_BADGE_CLASS[tone],
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn('rounded-full h-1.5 w-1.5 shrink-0', TONE_DOT_CLASS[tone])}
      />
      <span>{displayLabel}</span>
    </span>
  );
};
