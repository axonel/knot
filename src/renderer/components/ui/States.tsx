import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';
import { Button } from './Button.js';

export interface SpinnerProps {
  size?: number;
  className?: string;
  label?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({
  size = 14,
  className,
  label = 'Loading',
}) => (
  <Loader2
    size={size}
    role="status"
    aria-label={label}
    className={cn('animate-spin text-fg-muted shrink-0', className)}
  />
);

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center text-center',
      compact ? 'px-4 py-6 gap-1.5' : 'px-6 py-10 gap-2',
      className
    )}
  >
    {icon && <div className="text-fg-muted mb-1">{icon}</div>}
    <p className="text-[13px] font-medium text-fg">{title}</p>
    {description && (
      <p className="text-[12px] text-fg-secondary max-w-xs leading-relaxed">
        {description}
      </p>
    )}
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export interface LoadingStateProps {
  label?: string;
  compact?: boolean;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = 'Loading…',
  compact = false,
  className,
}) => (
  <div
    role="status"
    aria-live="polite"
    className={cn(
      'flex items-center justify-center gap-2 text-[12px] text-fg-secondary',
      compact ? 'py-4' : 'py-10',
      className
    )}
  >
    <Spinner size={14} label={label} />
    <span>{label}</span>
  </div>
);

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Retry',
  className,
}) => (
  <div
    role="alert"
    className={cn(
      'flex flex-col items-center justify-center text-center px-6 py-8 gap-2',
      className
    )}
  >
    <AlertCircle size={18} className="text-error-text" />
    <p className="text-[13px] font-medium text-fg">{title}</p>
    <p className="text-[12px] text-fg-secondary max-w-sm leading-relaxed">{message}</p>
    {onRetry && (
      <Button variant="secondary" size="sm" onClick={onRetry} className="mt-1">
        {retryLabel}
      </Button>
    )}
  </div>
);
