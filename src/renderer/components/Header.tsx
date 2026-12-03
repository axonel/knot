import React from 'react';
import { GitBranch } from 'lucide-react';
import { StatusBadge } from './ui/StatusBadge.js';
import { useSystemStatus } from '@/renderer/hooks/useSystemStatus.js';

interface HeaderProps {
  currentTab?: string;
}

export const Header: React.FC<HeaderProps> = ({ currentTab = 'workspace' }) => {
  const { globalConnection } = useSystemStatus();

  const getPageName = () => {
    switch (currentTab) {
      case 'commander':
        return 'Desktop Commander';
      case 'projects':
        return 'Projects & Sessions';
      case 'antigravity':
        return 'Antigravity Workspace';
      case 'bridge':
        return 'ChatGPT Bridge';
      case 'workspace':
      default:
        return 'Workspace Engine';
    }
  };

  return (
    <header className="h-11 border-b border-white/[0.06] bg-[#111113] px-5 flex items-center justify-between select-none shrink-0 z-10">
      <div className="flex items-center gap-2.5">
        <span className="text-[13px] font-semibold text-[#F4F4F5] tracking-wide font-sans">
          Knot
        </span>
        <span className="text-[#71717A] text-xs font-mono">/</span>
        <span className="text-[13px] text-[#A1A1AA] font-mono">{getPageName()}</span>
      </div>

      <div className="flex items-center gap-2.5 text-xs">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#16161A] border border-white/[0.06] text-[#F4F4F5] font-mono text-[11px] select-none">
          <GitBranch size={12} className="text-[#FF6E42]" />
          <span>axonel/knot</span>
        </div>

        <StatusBadge
          status={globalConnection.badgeVariant}
          label={globalConnection.label}
          pulse={globalConnection.pulse}
          data-testid="global-connection-badge"
        />
      </div>
    </header>
  );
};
