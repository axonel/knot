import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';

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
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable in restricted environment
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? `Copied: ${value}` : value}
      aria-label={`Copy ${label ?? value}`}
      data-testid={testId}
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#16161A] hover:bg-[#1E1E24] border border-white/[0.06] hover:border-white/[0.11] text-[11px] font-mono text-[#A1A1AA] hover:text-[#F4F4F5] tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42]',
        maxWidthClass,
        className
      )}
    >
      {label && (
        <span className="text-[#71717A] shrink-0">{label}:</span>
      )}
      <span className="truncate">{displayValue ?? value}</span>
      {copied ? (
        <Check size={11} className="text-[#22C55E] shrink-0" />
      ) : (
        <Copy size={11} className="text-[#71717A] shrink-0" />
      )}
    </button>
  );
};
