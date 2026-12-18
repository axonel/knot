import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  disabled?: boolean;
  testId?: string;
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'underline' | 'segmented';
  className?: string;
  'aria-label'?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  variant = 'underline',
  className,
  'aria-label': ariaLabel,
}: TabsProps<T>) {
  if (variant === 'segmented') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          'inline-flex items-center gap-0.5 p-0.5 bg-canvas border border-border-subtle rounded-[6px]',
          className
        )}
      >
        {items.map((item) => {
          const isActive = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={item.disabled}
              data-testid={item.testId}
              onClick={() => onChange(item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 h-6 px-2.5 rounded-[4px] text-[12px] font-medium whitespace-nowrap cursor-pointer',
                'disabled:opacity-45 disabled:cursor-not-allowed',
                isActive
                  ? 'bg-selected text-fg'
                  : 'text-fg-secondary hover:text-fg hover:bg-hover'
              )}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span className="text-[11px] text-fg-muted tabular-nums">{item.count}</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('flex items-center gap-4 border-b border-border-subtle', className)}
    >
      {items.map((item) => {
        const isActive = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={item.disabled}
            data-testid={item.testId}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative inline-flex items-center gap-1.5 h-9 text-[12px] font-medium whitespace-nowrap cursor-pointer -mb-px border-b-2',
              'disabled:opacity-45 disabled:cursor-not-allowed',
              isActive
                ? 'border-accent text-fg'
                : 'border-transparent text-fg-secondary hover:text-fg'
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className="text-[11px] text-fg-muted tabular-nums">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
