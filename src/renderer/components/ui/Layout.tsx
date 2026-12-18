import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export interface ToolbarProps {
  children: React.ReactNode;
  className?: string;
}

export const Toolbar: React.FC<ToolbarProps> = ({ children, className }) => (
  <div
    className={cn(
      'flex items-center justify-between gap-2 min-h-10 px-3 py-1.5 bg-sidebar border-b border-border-subtle shrink-0',
      className
    )}
  >
    {children}
  </div>
);

export interface PanelHeaderProps {
  title: string;
  subtitle?: string;
  status?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const PanelHeader: React.FC<PanelHeaderProps> = ({
  title,
  subtitle,
  status,
  actions,
  className,
}) => (
  <div
    className={cn(
      'flex items-center justify-between gap-2 px-3 py-2 border-b border-border-subtle bg-sidebar shrink-0',
      className
    )}
  >
    <div className="min-w-0 flex items-center gap-2">
      <div className="min-w-0">
        <h2 className="text-[13px] font-semibold text-fg truncate leading-snug">{title}</h2>
        {subtitle && (
          <p className="text-[11px] text-fg-muted truncate leading-snug">{subtitle}</p>
        )}
      </div>
      {status && <div className="shrink-0">{status}</div>}
    </div>
    {actions && <div className="flex items-center gap-1 shrink-0">{actions}</div>}
  </div>
);
