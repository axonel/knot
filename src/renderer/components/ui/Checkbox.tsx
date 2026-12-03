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
        'inline-flex items-start gap-2.5 select-none',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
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
            'flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors',
            'bg-[#16161A] border-white/[0.20]',
            'peer-hover:border-white/[0.32]',
            'peer-checked:bg-[#FF6E42] peer-checked:border-[#FF6E42]',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-[#FF6E42] peer-focus-visible:ring-offset-1 peer-focus-visible:ring-offset-[#09090B]'
          )}
        >
          {checked && <Check size={11} strokeWidth={3} className="text-[#09090B]" />}
        </span>
      </span>

      {(label || description) && (
        <span className="flex flex-col min-w-0">
          {label && (
            <span className="text-[13px] font-medium text-[#F4F4F5] leading-snug">
              {label}
            </span>
          )}
          {description && (
            <span className="text-[12px] text-[#A1A1AA] leading-normal mt-0.5">
              {description}
            </span>
          )}
        </span>
      )}
    </label>
  );
};
