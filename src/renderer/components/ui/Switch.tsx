import React, { useId } from 'react';
import { cn } from '@/renderer/utils/cn.js';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: React.ReactNode;
  description?: string;
  id?: string;
  className?: string;
  'data-testid'?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onCheckedChange,
  disabled = false,
  label,
  description,
  id: providedId,
  className,
  'data-testid': testId,
}) => {
  const generatedId = useId();
  const switchId = providedId ?? generatedId;

  return (
    <div
      className={cn(
        'inline-flex items-start gap-2.5 select-none',
        disabled && 'opacity-45',
        className
      )}
    >
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        data-testid={testId}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border cursor-pointer mt-0.5',
          'disabled:cursor-not-allowed',
          checked
            ? 'bg-accent border-accent'
            : 'bg-surface border-border hover:border-border-strong'
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'inline-block h-3.5 w-3.5 rounded-full transition-transform duration-150',
            checked
              ? 'translate-x-[18px] bg-accent-fg'
              : 'translate-x-[2px] bg-fg-secondary'
          )}
        />
      </button>

      {(label || description) && (
        <label
          htmlFor={switchId}
          className={cn('flex flex-col min-w-0', !disabled && 'cursor-pointer')}
        >
          {label && (
            <span className="text-[13px] font-medium text-fg leading-snug">{label}</span>
          )}
          {description && (
            <span className="text-[12px] text-fg-secondary leading-normal mt-0.5">
              {description}
            </span>
          )}
        </label>
      )}
    </div>
  );
};
