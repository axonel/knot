import React from 'react';
import { KnotLogo } from './KnotLogo.js';
import {
  FolderGit2,
  Terminal,
  Radio,
  Sparkles,
  Layers,
  ChevronLeft,
} from 'lucide-react';
import {
  useSystemStatus,
  type SubsystemDotTone,
  type SubsystemHealth,
} from '@/renderer/hooks/useSystemStatus.js';

interface SidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isFocusMode?: boolean;
}

const DOT_COLOR_CLASSES: Record<SubsystemDotTone, string> = {
  healthy: 'bg-[#22C55E]',
  warning: 'bg-[#F59E0B]',
  error: 'bg-[#EF4444]',
  neutral: 'bg-[#71717A]',
};

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onTabChange,
  isCollapsed = false,
  onToggleCollapse,
  isFocusMode = false,
}) => {
  const { workspace, antigravity, desktopCommander, chatgptBridge } =
    useSystemStatus();

  if (isFocusMode) {
    return null;
  }

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    health?: SubsystemHealth;
  }> = [
    {
      id: 'workspace',
      label: 'Workspace',
      icon: Layers,
      health: workspace,
    },
    {
      id: 'projects',
      label: 'Projects & Sessions',
      icon: FolderGit2,
    },
    {
      id: 'antigravity',
      label: 'Antigravity',
      icon: Sparkles,
      health: antigravity,
    },
    {
      id: 'commander',
      label: 'Desktop Commander',
      icon: Terminal,
      health: desktopCommander,
    },
    {
      id: 'bridge',
      label: 'ChatGPT Bridge',
      icon: Radio,
      health: chatgptBridge,
    },
  ];

  return (
    <aside
      className={`${
        isCollapsed ? 'w-14' : 'w-56'
      } bg-[#111113] border-r border-white/[0.06] flex flex-col py-3.5 select-none shrink-0 transition-all duration-200 z-20`}
    >
      {/* Top Brand & Nav Section */}
      <div className={isCollapsed ? 'px-1.5' : 'px-3'}>
        {/* Brand Header with Single Collapse/Expand Toggle */}
        <div
          className={`pb-3 mb-3 border-b border-white/[0.06] flex items-center ${
            isCollapsed ? 'justify-center' : 'justify-between px-1'
          }`}
        >
          {isCollapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand Sidebar"
              aria-label="Expand Sidebar"
              className="cursor-pointer hover:opacity-85 transition-opacity p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42]"
            >
              <KnotLogo showText={false} size={28} />
            </button>
          ) : (
            <>
              <KnotLogo showText={true} subtitle={true} size={32} />
              {onToggleCollapse && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  title="Collapse Sidebar"
                  aria-label="Collapse Sidebar"
                  className="p-1 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42]"
                >
                  <ChevronLeft size={16} />
                </button>
              )}
            </>
          )}
        </div>

        {/* Navigation list */}
        <nav className="space-y-1">
          {!isCollapsed && (
            <div className="px-2 pb-1.5 text-[11px] font-mono uppercase tracking-wider text-[#71717A] font-semibold">
              Workstation
            </div>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            const dotClass = item.health
              ? DOT_COLOR_CLASSES[item.health.dotTone]
              : null;

            return (
              <button
                type="button"
                key={item.id}
                data-testid={`nav-item-${item.id}`}
                onClick={() => onTabChange(item.id)}
                title={
                  isCollapsed
                    ? `${item.label}${item.health ? ` (${item.health.label})` : ''}`
                    : undefined
                }
                className={`w-full flex items-center ${
                  isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
                } rounded-lg text-[13px] font-medium transition-colors cursor-pointer relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] ${
                  isActive
                    ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold border-l-2 border-[#FF6E42]'
                    : 'text-[#A1A1AA] hover:bg-[#16161A] hover:text-[#F4F4F5]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    size={16}
                    className={`shrink-0 ${isActive ? 'text-[#FF6E42]' : 'text-current'}`}
                  />
                  {!isCollapsed && (
                    <span className="whitespace-nowrap font-medium text-left">
                      {item.label}
                    </span>
                  )}
                </div>

                {/* Minimal 6px semantic status dot */}
                {item.health && dotClass && (
                  <span
                    data-testid={`nav-status-dot-${item.id}`}
                    data-status-tone={item.health.dotTone}
                    title={item.health.label}
                    aria-label={`${item.label} status: ${item.health.label}`}
                    className={
                      isCollapsed
                        ? `absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${dotClass}`
                        : `w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`
                    }
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};
