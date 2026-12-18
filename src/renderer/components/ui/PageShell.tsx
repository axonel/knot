import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export interface PageShellProps {
  title: string;
  subtitle?: string;
  status?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const PageShell: React.FC<PageShellProps> = ({
  title,
  subtitle,
  status,
  actions,
  children,
  className,
}) => (
  <div className={cn('max-w-5xl w-full mx-auto px-8 py-6', className)}>
    <header className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-6 border-b border-border-subtle">
      <div className="min-w-[260px] flex-1">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-[18px] font-semibold text-fg tracking-tight leading-snug">
            {title}
          </h1>
          {status && <div className="flex items-center gap-2 shrink-0">{status}</div>}
        </div>
        {subtitle && (
          <p className="text-[13px] text-fg-secondary mt-1 leading-relaxed max-w-2xl">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          {actions}
        </div>
      )}
    </header>

    <div className="space-y-6">{children}</div>
  </div>
);
