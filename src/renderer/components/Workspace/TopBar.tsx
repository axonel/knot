import React from 'react';
import { PanelLeft, PanelRight, ArrowLeft } from 'lucide-react';
import { KnotLogo } from '../KnotLogo.js';
import { IconButton } from '../ui';
import { cn } from '@/renderer/utils/cn.js';

export interface TopBarProps {
  breadcrumbProject?: string | null;
  breadcrumbSession?: string | null;
  isSettingsView?: boolean;
  settingsSectionLabel?: string;
  isSidebarCollapsed: boolean;
  isInspectorOpen: boolean;
  pendingApprovalCount?: number;
  onToggleSidebar: () => void;
  onToggleInspector: () => void;
  onNavigateHome: () => void;
}

/**
 * Single compact 44px application header: Knot brand, active project/session, and inspector toggle.
 */
export const TopBar: React.FC<TopBarProps> = ({
  breadcrumbProject,
  breadcrumbSession,
  isSettingsView = false,
  settingsSectionLabel,
  isSidebarCollapsed,
  isInspectorOpen,
  pendingApprovalCount = 0,
  onToggleSidebar,
  onToggleInspector,
  onNavigateHome,
}) => {
  return (
    <header
      data-testid="app-topbar"
      className="h-11 bg-sidebar border-b border-border-subtle px-3 flex items-center justify-between gap-3 select-none shrink-0 z-20"
    >
      {/* Left: Brand + Sidebar toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <IconButton
          label={isSidebarCollapsed ? 'Show sidebar (Ctrl+B)' : 'Hide sidebar (Ctrl+B)'}
          size="sm"
          onClick={onToggleSidebar}
          active={!isSidebarCollapsed}
          data-testid="toggle-sidebar-btn"
        >
          <PanelLeft size={15} />
        </IconButton>

        <button
          type="button"
          onClick={onNavigateHome}
          aria-label="Return to workspace"
          className="flex items-center gap-2 rounded-[5px] px-1.5 py-1 hover:bg-hover cursor-pointer"
        >
          <KnotLogo showText={false} size={20} />
          <span className="text-[14px] font-semibold text-fg tracking-tight">Knot</span>
        </button>
      </div>

      {/* Center: Quiet breadcrumb */}
      <div
        data-testid="topbar-breadcrumb"
        className="flex items-center gap-1.5 min-w-0 text-[13px] text-fg-secondary truncate"
      >
        {isSettingsView ? (
          <>
            <button
              type="button"
              data-testid="settings-return-btn"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1 text-fg-muted hover:text-fg cursor-pointer shrink-0"
            >
              <ArrowLeft size={12} />
              <span>Workspace</span>
            </button>
            <span className="text-fg-muted shrink-0" aria-hidden="true">
              /
            </span>
            <span className="text-fg truncate">
              Settings{settingsSectionLabel ? ` — ${settingsSectionLabel}` : ''}
            </span>
          </>
        ) : breadcrumbProject || breadcrumbSession ? (
          <>
            <span className="truncate max-w-[180px] text-fg-muted">
              {breadcrumbProject || 'Project'}
            </span>
            {breadcrumbSession && (
              <>
                <span className="text-fg-muted shrink-0" aria-hidden="true">
                  /
                </span>
                <span className="truncate max-w-[260px] text-fg-secondary">
                  {breadcrumbSession}
                </span>
              </>
            )}
          </>
        ) : (
          <span className="text-fg-muted">No active session</span>
        )}
      </div>

      {/* Right: Optional Execution Inspector toggle */}
      <div className="flex items-center gap-1.5 shrink-0">
        {!isSettingsView && (
          <div className="relative">
            <IconButton
              label={
                isInspectorOpen
                  ? 'Hide inspector (Ctrl+I)'
                  : 'Show inspector (Ctrl+I)'
              }
              size="sm"
              onClick={onToggleInspector}
              active={isInspectorOpen}
              data-testid="toggle-inspector-btn"
              className={cn(isInspectorOpen && 'text-fg')}
            >
              <PanelRight size={15} />
            </IconButton>
            {!isInspectorOpen && pendingApprovalCount > 0 && (
              <span
                aria-label={`${pendingApprovalCount} approval pending`}
                className="pointer-events-none absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-warning"
              />
            )}
          </div>
        )}
      </div>
    </header>
  );
};
