import React, { useState } from 'react';
import type { AntigravityStatus, AntigravityExecutionMode } from '../../../shared/types.js';
import { StatusBadge } from '../ui/StatusBadge.js';
import { deriveAntigravityHealth } from '../../hooks/useSystemStatus.js';
import {
  Sparkles,
  Play,
  Square,
  AlertTriangle,
  Copy,
  Check,
  Folder,
  Hash,
  Activity,
  Cpu,
  Terminal,
} from 'lucide-react';
import { CopyableMonoChip } from '../ui';

interface AgentStatusCardProps {
  status: AntigravityStatus | null;
  onStart: (mode?: AntigravityExecutionMode) => void;
  onStop: () => void;
  onInterrupt: () => void;
  onResume: () => void;
  onModeChange: (mode: AntigravityExecutionMode) => void;
  selectedMode: AntigravityExecutionMode;
  disabled?: boolean;
}

export const AgentStatusCard: React.FC<AgentStatusCardProps> = ({
  status,
  onStart,
  onStop,
  onInterrupt,
  onResume,
  onModeChange,
  selectedMode,
  disabled = false,
}) => {
  const [copiedAuth, setCopiedAuth] = useState(false);

  const capabilities = status?.capabilities;
  const isInstalled = capabilities?.installed ?? false;
  const readiness = capabilities?.readiness ?? 'not_installed';
  const processState = status?.state ?? 'unavailable';
  const isThinking = processState === 'thinking';
  const isRunning =
    processState === 'ready' ||
    processState === 'running' ||
    processState === 'waiting_for_input' ||
    isThinking ||
    processState === 'starting';

  const health = deriveAntigravityHealth(status);

  const copyAuthCommand = () => {
    navigator.clipboard.writeText('agy');
    setCopiedAuth(true);
    setTimeout(() => setCopiedAuth(false), 2000);
  };

  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#111113] p-5 space-y-4">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-center justify-center text-[#FF6E42]">
            <Sparkles size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-sm font-semibold text-[#F4F4F5]">Google Antigravity Agent</h2>
              <StatusBadge
                status={health.badgeVariant}
                label={health.label}
                pulse={health.pulse}
                data-testid="antigravity-status-badge"
              />
            </div>
            <div className="text-xs text-[#A1A1AA] mt-0.5">
              {isInstalled ? (
                <span>Local Google Antigravity CLI runtime</span>
              ) : (
                <span className="font-mono text-[#EF4444]">CLI binary &apos;agy&apos; not detected</span>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Mode Selector */}
          <div className="flex items-center gap-1.5 bg-[#16161A] border border-white/[0.11] rounded-lg px-2.5 py-1.5">
            <Cpu size={14} className="text-[#A1A1AA]" />
            <span className="text-[11px] text-[#A1A1AA]">Mode:</span>
            <select
              value={selectedMode}
              onChange={(e) => onModeChange(e.target.value as AntigravityExecutionMode)}
              disabled={isRunning || disabled}
              className="bg-transparent text-xs text-[#F4F4F5] font-mono focus:outline-none cursor-pointer disabled:cursor-not-allowed"
            >
              <option value="default" className="bg-[#16161A] text-[#F4F4F5]">default</option>
              <option value="accept-edits" className="bg-[#16161A] text-[#F4F4F5]">accept-edits</option>
              <option value="auto" className="bg-[#16161A] text-[#F4F4F5]">auto</option>
              <option value="plan" className="bg-[#16161A] text-[#F4F4F5]">plan</option>
            </select>
          </div>

          {!isRunning ? (
            <button
              type="button"
              onClick={() => onStart(selectedMode)}
              disabled={!isInstalled || disabled}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF6E42] text-[#09090B] text-xs font-semibold hover:bg-[#ff825c] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Play size={13} />
              <span>Start Agent</span>
            </button>
          ) : (
            <>
              {isThinking && (
                <button
                  type="button"
                  onClick={onInterrupt}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F59E0B]/[0.12] border border-[#F59E0B]/25 text-[#F59E0B] text-xs font-medium hover:bg-[#F59E0B]/20 transition-colors cursor-pointer"
                  title="Interrupt current turn (SIGINT)"
                >
                  <AlertTriangle size={13} />
                  <span>Interrupt</span>
                </button>
              )}
              <button
                type="button"
                onClick={onStop}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444]/[0.12] border border-[#EF4444]/25 text-[#EF4444] text-xs font-medium hover:bg-[#EF4444]/20 transition-colors cursor-pointer"
                title="Stop persistent process"
              >
                <Square size={13} />
                <span>Stop</span>
              </button>
            </>
          )}

          {status?.cliConversationId && !isRunning && (
            <button
              type="button"
              onClick={onResume}
              disabled={!isInstalled || disabled}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] text-xs font-medium hover:bg-[#1E1E24] transition-colors cursor-pointer disabled:opacity-40"
              title="Resume previous conversation"
            >
              <span>Resume Session</span>
            </button>
          )}
        </div>
      </div>

      {/* Auth Banner if required */}
      {readiness === 'auth_required' && (
        <div className="rounded-lg bg-[#F59E0B]/[0.10] border border-[#F59E0B]/25 p-3 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#F59E0B]">
            <AlertTriangle size={16} className="shrink-0" />
            <span>
              Google Antigravity authentication is required. Run the command in your terminal to log in:
            </span>
          </div>
          <button
            type="button"
            onClick={copyAuthCommand}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#16161A] border border-white/[0.11] font-mono text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors shrink-0 cursor-pointer"
          >
            {copiedAuth ? <Check size={12} className="text-[#22C55E]" /> : <Copy size={12} />}
            <span>agy</span>
          </button>
        </div>
      )}

      {/* Compact 4-column Runtime Metadata Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-white/[0.06] text-xs">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
            <Terminal size={11} className="shrink-0" />
            <span>Binary / Version</span>
          </div>
          {isInstalled ? (
            <div className="flex items-center gap-1.5 min-w-0 font-mono text-[#F4F4F5]">
              <span className="shrink-0">
                agy {capabilities?.version ? `v${capabilities.version}` : ''}
              </span>
              {capabilities?.executablePath && (
                <CopyableMonoChip value={capabilities.executablePath} maxWidthClass="max-w-[140px]" />
              )}
            </div>
          ) : (
            <span className="text-[11px] font-mono text-[#EF4444]">Not detected</span>
          )}
        </div>

        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
            <Folder size={11} className="shrink-0" />
            <span>CWD</span>
          </div>
          {status?.workingDirectory ? (
            <CopyableMonoChip value={status.workingDirectory} maxWidthClass="max-w-full" />
          ) : (
            <span className="text-[11px] font-mono text-[#71717A]">No project directory</span>
          )}
        </div>

        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
            <Hash size={11} className="shrink-0" />
            <span>Conversation ID</span>
          </div>
          {status?.cliConversationId ? (
            <CopyableMonoChip value={status.cliConversationId} maxWidthClass="max-w-full" />
          ) : (
            <span className="text-[11px] font-mono text-[#71717A]">None (New turn)</span>
          )}
        </div>

        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
            <Activity size={11} className="shrink-0" />
            <span>PID / Exit</span>
          </div>
          <span className="block font-mono text-[11px] text-[#F4F4F5] tabular-nums truncate">
            {status?.pid
              ? `PID: ${status.pid}`
              : status?.lastExitCode !== null && status?.lastExitCode !== undefined
              ? `Exit code: ${status.lastExitCode}`
              : 'Not Running'}
          </span>
        </div>
      </div>
    </div>
  );
};
