import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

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

const VARIANT_STYLES: Record<
  StatusBadgeVariant,
  { container: string; dot: string }
> = {
  live: {
    container: 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/20',
    dot: 'bg-[#22C55E]',
  },
  ready: {
    container: 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/20',
    dot: 'bg-[#22C55E]',
  },
  safe: {
    container: 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/20',
    dot: 'bg-[#22C55E]',
  },
  idle: {
    container: 'bg-[#F59E0B]/[0.12] text-[#F59E0B] border-[#F59E0B]/20',
    dot: 'bg-[#F59E0B]',
  },
  warning: {
    container: 'bg-[#F59E0B]/[0.12] text-[#F59E0B] border-[#F59E0B]/20',
    dot: 'bg-[#F59E0B]',
  },
  error: {
    container: 'bg-[#EF4444]/[0.12] text-[#EF4444] border-[#EF4444]/20',
    dot: 'bg-[#EF4444]',
  },
  stopped: {
    container: 'bg-[#71717A]/[0.14] text-[#71717A] border-[#71717A]/20',
    dot: 'bg-[#71717A]',
  },
  cancelled: {
    container: 'bg-[#71717A]/[0.14] text-[#71717A] border-[#71717A]/20',
    dot: 'bg-[#71717A]',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  pulse = false,
  size = 'md',
  className,
  'data-testid': testId = 'status-badge',
}) => {
  const styles = VARIANT_STYLES[status];
  const displayLabel = label ?? DEFAULT_LABELS[status];

  return (
    <span
      data-testid={testId}
      data-status={status}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-mono font-medium select-none shrink-0',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]',
        styles.container,
        className
      )}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {pulse && (
          <span
            className={cn(
              'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
              styles.dot
            )}
          />
        )}
        <span
          className={cn('relative inline-flex rounded-full h-1.5 w-1.5', styles.dot)}
        />
      </span>
      <span>{displayLabel}</span>
    </span>
  );
};
