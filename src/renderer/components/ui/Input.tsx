import React from 'react';
import { Search, ChevronDown, X } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';
import { KeyboardShortcut } from './KeyboardShortcut.js';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

const CONTROL_BASE =
  'w-full bg-canvas text-fg placeholder:text-fg-muted border border-border rounded-[6px] text-[13px] hover:border-border-strong focus:outline-none focus:border-accent disabled:opacity-45 disabled:cursor-not-allowed';

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ error = false, className, ...rest }, ref) => (
    <input
      ref={ref}
      aria-invalid={error || undefined}
      className={cn(
        CONTROL_BASE,
        'h-8 px-2.5',
        error && 'border-error focus:border-error',
        className
      )}
      {...rest}
    />
  )
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ error = false, className, ...rest }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={error || undefined}
      className={cn(
        CONTROL_BASE,
        'px-3 py-2 leading-relaxed',
        error && 'border-error focus:border-error',
        className
      )}
      {...rest}
    />
  )
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
  containerClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ error = false, className, containerClassName, children, ...rest }, ref) => (
    <div className={cn('relative inline-flex items-center w-full', containerClassName)}>
      <select
        ref={ref}
        aria-invalid={error || undefined}
        className={cn(
          CONTROL_BASE,
          'h-8 pl-2.5 pr-7 appearance-none cursor-pointer bg-surface',
          error && 'border-error focus:border-error',
          className
        )}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        size={14}
        aria-hidden="true"
        className="pointer-events-none absolute right-2 text-fg-muted"
      />
    </div>
  )
);
Select.displayName = 'Select';

export interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  shortcut?: string;
  onClear?: () => void;
  containerClassName?: string;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ shortcut, onClear, value, className, containerClassName, ...rest }, ref) => {
    const hasValue = typeof value === 'string' ? value.length > 0 : Boolean(value);

    return (
      <div className={cn('relative flex items-center w-full', containerClassName)}>
        <Search
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 text-fg-muted"
        />
        <input
          ref={ref}
          type="search"
          value={value}
          className={cn(
            CONTROL_BASE,
            'h-8 pl-8',
            shortcut || (hasValue && onClear) ? 'pr-14' : 'pr-2.5',
            className
          )}
          {...rest}
        />
        <div className="absolute right-2 flex items-center gap-1">
          {hasValue && onClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear search"
              className="p-0.5 rounded-[4px] text-fg-muted hover:text-fg hover:bg-hover cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
          {!hasValue && shortcut && <KeyboardShortcut keys={shortcut} />}
        </div>
      </div>
    );
  }
);
SearchInput.displayName = 'SearchInput';
