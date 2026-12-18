import React from 'react';
import { AlertCircle, X } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';

export interface ErrorBannerProps {
  message: string;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
  compact?: boolean;
  'data-testid'?: string;
}

/**
 * Shared inline error alert using canonical semantic error tokens (WCAG AA contrast).
 */
export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  message,
  onDismiss,
  dismissLabel = 'Dismiss error',
  className,
  compact = false,
  'data-testid': testId,
}) => (
  <div
    role="alert"
    data-testid={testId}
    className={cn(
      'flex items-center justify-between gap-2 bg-error-bg border border-error/25 text-error-text',
      compact
        ? 'px-3 py-1.5 text-[12px] border-x-0 border-t-0 shrink-0'
        : 'px-3 py-2 rounded-[6px] text-[12px]',
      className
    )}
  >
    <span className="flex items-center gap-2 min-w-0">
      <AlertCircle size={14} className="shrink-0" />
      <span className="truncate">{message}</span>
    </span>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        aria-label={dismissLabel}
        className="p-0.5 rounded-[4px] text-fg-secondary hover:text-fg hover:bg-hover shrink-0 cursor-pointer"
      >
        <X size={13} />
      </button>
    )}
  </div>
);
