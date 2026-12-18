import React from 'react';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';
import { useClipboard } from '@/renderer/hooks/useClipboard.js';

export interface CopyableMonoChipProps {
  value: string;
  displayValue?: string;
  label?: string;
  maxWidthClass?: string;
  className?: string;
  'data-testid'?: string;
}

export const CopyableMonoChip: React.FC<CopyableMonoChipProps> = ({
  value,
  displayValue,
  label,
  maxWidthClass = 'max-w-[240px]',
  className,
  'data-testid': testId,
}) => {
  const { copied, copy } = useClipboard(1600);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void copy(value);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? `Copied: ${value}` : value}
      aria-label={`Copy ${label ?? value}`}
      data-testid={testId}
      className={cn(
        'inline-flex items-center gap-1.5 px-2 h-6 rounded-[4px] bg-surface hover:bg-hover border border-border-subtle hover:border-border text-[11px] font-mono text-fg-secondary hover:text-fg tabular-nums cursor-pointer',
        maxWidthClass,
        className
      )}
    >
      {label && <span className="text-fg-muted font-sans shrink-0">{label}:</span>}
      <span className="truncate">{displayValue ?? value}</span>
      {copied ? (
        <Check size={11} className="text-success shrink-0" />
      ) : (
        <Copy size={11} className="text-fg-muted shrink-0" />
      )}
    </button>
  );
};
