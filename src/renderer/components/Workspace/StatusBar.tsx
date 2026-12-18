import React from 'react';
import { cn } from '@/renderer/utils/cn.js';
import { useSystemStatus } from '@/renderer/hooks/useSystemStatus.js';
import { TONE_DOT_CLASS, type CanonicalStatusTone } from '../ui';
import type { SettingsSection } from '../Settings/SettingsView.js';

export interface StatusBarProps {
  activeTaskCount: number;
  pendingApprovalCount: number;
  hasRunningTask: boolean;
  onOpenSettingsSection: (section: SettingsSection) => void;
  onOpenTasksInspector: () => void;
}

function mapDotTone(tone: 'healthy' | 'warning' | 'error' | 'neutral'): CanonicalStatusTone {
  return tone === 'healthy' ? 'success' : tone;
}

/**
 * Single compact 28px bottom status bar backed strictly by live verified runtime state.
 * Never reports ChatGPT connected unless both Desktop Commander connection and bridge handshake are verified.
 */
export const StatusBar: React.FC<StatusBarProps> = ({
  activeTaskCount,
  pendingApprovalCount,
  hasRunningTask,
  onOpenSettingsSection,
  onOpenTasksInspector,
}) => {
  const { desktopCommander, desktopCommanderRaw, antigravity, chatgptBridge } =
    useSystemStatus();

  const dcVerified =
    desktopCommanderRaw?.state === 'Running' &&
    Boolean(desktopCommanderRaw?.connectionVerified);
  const dcPairing =
    desktopCommanderRaw?.state === 'Running' &&
    desktopCommanderRaw?.connectionState === 'pairing_required' &&
    !desktopCommanderRaw?.connectionVerified;
  const bridgeVerified = chatgptBridge.effectiveHandshakeState === 'verified';

  let chatgptLabel = 'ChatGPT disconnected';
  let chatgptTone: CanonicalStatusTone = 'neutral';
  if (desktopCommanderRaw?.state === 'Error') {
    chatgptLabel = 'ChatGPT connection error';
    chatgptTone = 'error';
  } else if (dcVerified && bridgeVerified) {
    chatgptLabel = 'ChatGPT connected';
    chatgptTone = 'success';
  } else if (dcPairing) {
    chatgptLabel = 'Pairing required';
    chatgptTone = 'warning';
  } else if (dcVerified && !bridgeVerified) {
    chatgptLabel = 'Bridge unverified';
    chatgptTone = 'warning';
  } else if (desktopCommanderRaw?.state === 'Running') {
    chatgptLabel = 'Commander unverified';
    chatgptTone = 'warning';
  }

  const agyLabel =
    antigravity.label === 'Running · Thinking'
      ? 'Antigravity thinking'
      : antigravity.label === 'Running'
      ? 'Antigravity ready'
      : antigravity.label === 'Installed · Idle'
      ? 'Antigravity idle'
      : antigravity.label === 'Auth Required'
      ? 'Antigravity auth required'
      : antigravity.label === 'Not Installed'
      ? 'Antigravity missing'
      : antigravity.label === 'Error'
      ? 'Antigravity error'
      : `Antigravity ${antigravity.label.toLowerCase()}`;
  const agyTone = mapDotTone(antigravity.dotTone);

  const executionSummary =
    pendingApprovalCount > 0
      ? `${pendingApprovalCount} approval${pendingApprovalCount === 1 ? '' : 's'} pending`
      : activeTaskCount > 0
      ? `${activeTaskCount} active task${activeTaskCount === 1 ? '' : 's'}`
      : hasRunningTask
      ? 'Running'
      : 'Idle';

  const executionTargetSection: SettingsSection = 'connections';

  return (
    <footer
      data-testid="app-statusbar"
      className="h-7 bg-sidebar border-t border-border-subtle px-3 flex items-center justify-between gap-4 text-[12px] text-fg-secondary select-none shrink-0 z-20"
    >
      <div className="flex items-center gap-4 min-w-0">
        <button
          type="button"
          data-testid="statusbar-chatgpt"
          data-tone={chatgptTone}
          onClick={() => onOpenSettingsSection(executionTargetSection)}
          title={`Desktop Commander: ${desktopCommander.label} · Bridge: ${chatgptBridge.label}`}
          className="inline-flex items-center gap-1.5 hover:text-fg cursor-pointer whitespace-nowrap truncate"
        >
          <span
            aria-hidden="true"
            className={cn('h-1.5 w-1.5 rounded-full shrink-0', TONE_DOT_CLASS[chatgptTone])}
          />
          <span>{chatgptLabel}</span>
        </button>

        <button
          type="button"
          data-testid="statusbar-antigravity"
          data-tone={agyTone}
          onClick={() => onOpenSettingsSection('agents')}
          title={`Antigravity CLI: ${antigravity.label}`}
          className="inline-flex items-center gap-1.5 hover:text-fg cursor-pointer whitespace-nowrap truncate"
        >
          <span
            aria-hidden="true"
            className={cn('h-1.5 w-1.5 rounded-full shrink-0', TONE_DOT_CLASS[agyTone])}
          />
          <span>{agyLabel}</span>
        </button>
      </div>

      <button
        type="button"
        data-testid="statusbar-execution"
        onClick={onOpenTasksInspector}
        className={cn(
          'tabular-nums whitespace-nowrap shrink-0 cursor-pointer hover:text-fg',
          pendingApprovalCount > 0 ? 'text-warning font-medium' : 'text-fg-secondary'
        )}
      >
        {executionSummary}
      </button>
    </footer>
  );
};
