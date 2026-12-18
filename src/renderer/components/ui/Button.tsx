import React from 'react';
import { cn } from '@/renderer/utils/cn.js';
import { Spinner } from './States.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-accent-fg border border-transparent hover:bg-accent-hover active:bg-accent/90 font-medium',
  secondary:
    'bg-surface text-fg border border-border hover:bg-hover hover:border-border-strong active:bg-selected font-medium',
  ghost:
    'bg-transparent text-fg-secondary border border-transparent hover:bg-hover hover:text-fg active:bg-selected font-medium',
  danger:
    'bg-destructive text-white border border-transparent hover:bg-destructive-hover active:bg-destructive/90 font-medium',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-7 px-2.5 text-[12px] gap-1.5 rounded-[5px]',
  md: 'h-8 px-3 text-[13px] gap-1.5 rounded-[6px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled = false,
      leftIcon,
      rightIcon,
      className,
      children,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer',
          'disabled:opacity-45 disabled:cursor-not-allowed',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...rest}
      >
        {loading ? <Spinner size={size === 'sm' ? 12 : 14} /> : leftIcon}
        {children}
        {!loading && rightIcon}
      </button>
    );
  }
);
Button.displayName = 'Button';

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string;
  variant?: 'ghost' | 'secondary' | 'danger';
  size?: ButtonSize;
  active?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      label,
      title,
      variant = 'ghost',
      size = 'md',
      active = false,
      className,
      children,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const sizeClass = size === 'sm' ? 'h-7 w-7 rounded-[5px]' : 'h-8 w-8 rounded-[6px]';
    const variantClass =
      variant === 'secondary'
        ? 'bg-surface border border-border text-fg-secondary hover:bg-hover hover:text-fg hover:border-border-strong'
        : variant === 'danger'
        ? 'bg-transparent border border-transparent text-fg-secondary hover:bg-error-bg hover:text-error-text'
        : 'bg-transparent border border-transparent text-fg-secondary hover:bg-hover hover:text-fg';

    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={title ?? label}
        data-active={active || undefined}
        className={cn(
          'inline-flex items-center justify-center shrink-0 cursor-pointer',
          'disabled:opacity-45 disabled:cursor-not-allowed',
          sizeClass,
          variantClass,
          active && 'bg-selected text-fg border-border-strong',
          className
        )}
        {...rest}
      >
        {children}
      </button>
    );
  }
);
IconButton.displayName = 'IconButton';
