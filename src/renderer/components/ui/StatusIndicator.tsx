import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export type CanonicalStatusTone = 'success' | 'warning' | 'error' | 'neutral';

export type CanonicalStatus =
  | 'connected'
  | 'disconnected'
  | 'live'
  | 'ready'
  | 'safe'
  | 'active'
  | 'running'
  | 'queued'
  | 'idle'
  | 'paused'
  | 'awaiting_approval'
  | 'needs_attention'
  | 'interrupted'
  | 'warning'
  | 'approved'
  | 'completed'
  | 'succeeded'
  | 'failed'
  | 'error'
  | 'stopped'
  | 'cancelled'
  | 'archived';

const STATUS_META: Record<CanonicalStatus, { tone: CanonicalStatusTone; label: string }> = {
  connected: { tone: 'success', label: 'Connected' },
  disconnected: { tone: 'neutral', label: 'Disconnected' },
  live: { tone: 'success', label: 'Live' },
  ready: { tone: 'success', label: 'Ready' },
  safe: { tone: 'success', label: 'Safe' },
  active: { tone: 'success', label: 'Active' },
  running: { tone: 'success', label: 'Running' },
  queued: { tone: 'warning', label: 'Queued' },
  idle: { tone: 'warning', label: 'Idle' },
  paused: { tone: 'warning', label: 'Paused' },
  awaiting_approval: { tone: 'warning', label: 'Awaiting approval' },
  needs_attention: { tone: 'warning', label: 'Needs attention' },
  interrupted: { tone: 'warning', label: 'Interrupted' },
  warning: { tone: 'warning', label: 'Warning' },
  approved: { tone: 'success', label: 'Approved' },
  completed: { tone: 'success', label: 'Completed' },
  succeeded: { tone: 'success', label: 'Completed' },
  failed: { tone: 'error', label: 'Failed' },
  error: { tone: 'error', label: 'Error' },
  stopped: { tone: 'neutral', label: 'Stopped' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
  archived: { tone: 'neutral', label: 'Archived' },
};

export const TONE_DOT_CLASS: Record<CanonicalStatusTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-error',
  neutral: 'bg-neutral-status',
};

export const TONE_TEXT_CLASS: Record<CanonicalStatusTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error-text',
  neutral: 'text-fg-muted',
};

export const TONE_BADGE_CLASS: Record<CanonicalStatusTone, string> = {
  success: 'bg-success-bg text-success border-success/25',
  warning: 'bg-warning-bg text-warning border-warning/25',
  error: 'bg-error-bg text-error-text border-error/25',
  neutral: 'bg-neutral-status-bg text-fg-secondary border-border',
};

export function resolveStatusMeta(status: CanonicalStatus | string): {
  tone: CanonicalStatusTone;
  label: string;
} {
  if (status in STATUS_META) {
    return STATUS_META[status as CanonicalStatus];
  }
  return { tone: 'neutral', label: status };
}

export interface StatusIndicatorProps {
  status: CanonicalStatus | string;
  label?: string;
  showLabel?: boolean;
  tone?: CanonicalStatusTone;
  size?: 'sm' | 'md';
  className?: string;
  'data-testid'?: string;
}

/**
 * Single canonical inline status dot + short plain label (no pill clutter or ping animation).
 */
export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
  showLabel = true,
  tone,
  size = 'md',
  className,
  'data-testid': testId,
}) => {
  const meta = resolveStatusMeta(status);
  const resolvedTone = tone ?? meta.tone;
  const displayLabel = label ?? meta.label;

  return (
    <span
      data-testid={testId}
      data-status={status}
      data-tone={resolvedTone}
      className={cn(
        'inline-flex items-center gap-1.5 select-none whitespace-nowrap shrink-0',
        size === 'sm' ? 'text-[11px]' : 'text-[12px]',
        className
      )}
      title={!showLabel ? displayLabel : undefined}
      aria-label={!showLabel ? displayLabel : undefined}
    >
      <span
        aria-hidden="true"
        className={cn(
          'rounded-full shrink-0',
          size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2',
          TONE_DOT_CLASS[resolvedTone]
        )}
      />
      {showLabel && (
        <span className="font-medium text-fg-secondary">{displayLabel}</span>
      )}
    </span>
  );
};
