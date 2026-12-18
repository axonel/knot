import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';
import { TONE_DOT_CLASS, type CanonicalStatusTone } from './StatusIndicator.js';
import { IconButton } from './Button.js';

export interface ToastProps {
  message: string;
  description?: string;
  tone?: CanonicalStatusTone;
  onDismiss?: () => void;
  action?: React.ReactNode;
  className?: string;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  description,
  tone = 'neutral',
  onDismiss,
  action,
  className,
}) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    aria-live={tone === 'error' ? 'assertive' : 'polite'}
    className={cn(
      'flex items-start gap-2.5 px-3 py-2.5 bg-surface border border-border rounded-[6px] max-w-sm',
      className
    )}
  >
    <span
      aria-hidden="true"
      className={cn('h-2 w-2 rounded-full mt-1.5 shrink-0', TONE_DOT_CLASS[tone])}
    />
    <div className="flex-1 min-w-0">
      <p className="text-[13px] font-medium text-fg leading-snug">{message}</p>
      {description && (
        <p className="text-[12px] text-fg-secondary mt-0.5 leading-normal">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
    {onDismiss && (
      <IconButton label="Dismiss notification" size="sm" onClick={onDismiss} className="-mr-1 -mt-1">
        <X size={13} />
      </IconButton>
    )}
  </div>
);
