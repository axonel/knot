import React, { useId } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  onCheckedChange?: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  checked = false,
  onChange,
  onCheckedChange,
  disabled = false,
  label,
  description,
  id: providedId,
  className,
  ...rest
}) => {
  const generatedId = useId();
  const inputId = providedId ?? generatedId;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange?.(e);
    onCheckedChange?.(e.target.checked);
  };

  return (
    <label
      htmlFor={inputId}
      className={cn(
        'inline-flex items-start gap-2 select-none',
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    >
      <span className="relative inline-flex items-center justify-center shrink-0 mt-0.5">
        <input
          {...rest}
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={handleChange}
          className="sr-only peer"
        />
        <span
          aria-hidden="true"
          className={cn(
            'flex h-4 w-4 items-center justify-center rounded-[4px] border',
            'bg-surface border-border-strong',
            'peer-hover:border-fg-muted',
            'peer-checked:bg-accent peer-checked:border-accent',
            'peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2'
          )}
        >
          {checked && <Check size={11} strokeWidth={3} className="text-accent-fg" />}
        </span>
      </span>

      {(label || description) && (
        <span className="flex flex-col min-w-0">
          {label && (
            <span className="text-[13px] font-medium text-fg leading-snug">{label}</span>
          )}
          {description && (
            <span className="text-[12px] text-fg-secondary leading-normal mt-0.5">
              {description}
            </span>
          )}
        </span>
      )}
    </label>
  );
};
