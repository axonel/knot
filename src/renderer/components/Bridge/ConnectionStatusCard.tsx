import React, { useState } from 'react';
import {
  Folder,
  Copy,
  ExternalLink,
  Check,
  CheckCircle2,
  Clock,
  AlertCircle,
  Terminal,
  ShieldCheck,
  Zap,
  Radio,
  Eye,
  X,
} from 'lucide-react';
import type { BridgeStatusInfo } from '../../../shared/types.js';
import { StatusBadge } from '../ui/StatusBadge.js';
import { deriveBridgeHealth } from '../../hooks/useSystemStatus.js';

interface ConnectionStatusCardProps {
  status: BridgeStatusInfo | null;
  selectedProjectId: string | null;
  selectedSessionId: string | null;
  onOpenTestModal: () => void;
  onInitWorkspace: () => void;
  isInitializing?: boolean;
}

export const ConnectionStatusCard: React.FC<ConnectionStatusCardProps> = ({
  status,
  selectedProjectId,
  selectedSessionId,
  onOpenTestModal,
  onInitWorkspace,
  isInitializing = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const handleCopyPath = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy bridge path:', err);
    }
  };

  const handleOpenFolder = async (path: string) => {
    if (window.knotApi?.bridge?.openDirectory) {
      await window.knotApi.bridge.openDirectory(path);
    }
  };

  const bridgeRoot = status?.bridgeRoot || 'Detecting...';
  const isDCActive = status?.desktopCommanderRunning ?? false;
  const hasSession = Boolean(selectedProjectId && selectedSessionId);
  const bridgeHealth = deriveBridgeHealth(status);
  const isWorkspaceReady = bridgeHealth.isInitialized;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#111113] p-4.5 space-y-4 select-none">
      {/* Top Overview Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-center justify-center text-[#FF6E42] shrink-0">
            <Radio size={16} />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">ChatGPT Filesystem Bridge</h3>
              <StatusBadge
                status={bridgeHealth.badgeVariant}
                label={bridgeHealth.label}
                pulse={bridgeHealth.pulse}
                data-testid="connection-badge"
              />
            </div>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Bidirectional local filesystem synchronization with Desktop Commander MCP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasSession && !isWorkspaceReady && (
            <button
              type="button"
              onClick={onInitWorkspace}
              disabled={isInitializing}
              data-testid="init-workspace-btn"
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] transition-colors border border-white/[0.11] cursor-pointer disabled:opacity-50"
            >
              {isInitializing ? 'Initializing...' : 'Initialize Session Workspace'}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenTestModal}
            disabled={!hasSession || !isWorkspaceReady}
            data-testid="test-connection-btn"
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              hasSession && isWorkspaceReady
                ? 'bg-[#FF6E42] hover:bg-[#ff825c] text-[#09090B] cursor-pointer'
                : 'bg-[#16161A] text-[#71717A] border border-white/[0.06] cursor-not-allowed'
            }`}
            title={!hasSession ? 'Select a project and session first' : undefined}
          >
            <Zap size={14} />
            <span>Test Connection</span>
          </button>
        </div>
      </div>

      {/* Restrained 4-Column Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Bridge Status */}
        <div className="p-3 rounded-lg bg-[#16161A] border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
          <div>
            <div className="text-[10px] text-[#A1A1AA] font-mono uppercase tracking-wider">
              Bridge State
            </div>
            <div className="text-xs font-semibold text-[#F4F4F5] mt-1 flex items-center gap-1.5">
              {bridgeHealth.effectiveHandshakeState === 'error' ? (
                <>
                  <AlertCircle size={13} className="text-[#EF4444]" />
                  <span>{bridgeHealth.tileLabel}</span>
                </>
              ) : isWorkspaceReady ? (
                <>
                  <CheckCircle2 size={13} className="text-[#22C55E]" />
                  <span>{bridgeHealth.tileLabel}</span>
                </>
              ) : (
                <>
                  <Clock size={13} className="text-[#71717A]" />
                  <span>{bridgeHealth.tileLabel}</span>
                </>
              )}
            </div>
          </div>
          <div className="text-[10px] text-[#A1A1AA] font-mono pt-1 border-t border-white/[0.06]">
            Protocol: KNOT_MESSAGE_V1
          </div>
        </div>

        {/* 2. Bridge Root */}
        <div className="p-3 rounded-lg bg-[#16161A] border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[10px] text-[#A1A1AA] font-mono uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <Folder size={11} className="text-[#A1A1AA]" />
                Bridge Root
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleCopyPath(bridgeRoot)}
                  title="Copy Bridge Path"
                  aria-label="Copy Bridge Path"
                  data-testid="copy-bridge-path-btn"
                  className="p-1 text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  {copied ? <Check size={12} className="text-[#22C55E]" /> : <Copy size={12} />}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenFolder(bridgeRoot)}
                  title="Open Bridge Folder"
                  aria-label="Open Bridge Folder"
                  data-testid="open-bridge-folder-btn"
                  className="p-1 text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <ExternalLink size={12} />
                </button>
              </div>
            </div>
            <div
              className="font-mono text-[11px] text-[#F4F4F5] truncate mt-1"
              title={bridgeRoot}
              data-testid="bridge-root-path"
            >
              {bridgeRoot}
            </div>
          </div>
          <div className="text-[10px] text-[#A1A1AA] font-mono pt-1 border-t border-white/[0.06] truncate">
            Strict 256 KB file cap
          </div>
        </div>

        {/* 3. Desktop Commander Remote */}
        <div className="p-3 rounded-lg bg-[#16161A] border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[10px] text-[#A1A1AA] font-mono uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <Terminal size={11} className="text-[#A1A1AA]" />
                Desktop Commander
              </span>
              <span
                className={`w-2 h-2 rounded-full ${
                  isDCActive ? 'bg-[#22C55E]' : 'bg-[#71717A]'
                }`}
              />
            </div>
            <div className="text-xs font-semibold text-[#F4F4F5] mt-1 flex items-center gap-1.5">
              <span>{isDCActive ? 'Process Active' : 'Process Inactive'}</span>
            </div>
          </div>
          <div className="text-[10px] text-[#A1A1AA] font-mono pt-1 border-t border-white/[0.06] truncate">
            {isDCActive ? 'Child process running on stdio' : 'Start from Desktop Commander tab'}
          </div>
        </div>

        {/* 4. MCP Scope */}
        <div className="p-3 rounded-lg bg-[#16161A] border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[10px] text-[#A1A1AA] font-mono uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <ShieldCheck size={11} className="text-[#A1A1AA]" />
                MCP Scope
              </span>
              <span className="text-[10px] font-mono text-[#A1A1AA]">read / write</span>
            </div>
            <div className="text-xs text-[#F4F4F5] mt-1 truncate tabular-nums">
              {status?.lastVerifiedAt ? (
                <span>Verified: {new Date(status.lastVerifiedAt).toLocaleTimeString()}</span>
              ) : (
                <span className="text-[#A1A1AA]">Never verified</span>
              )}
            </div>
          </div>
          <div className="text-[10px] text-[#A1A1AA] font-mono pt-1 border-t border-white/[0.06] truncate">
            UUID validated, isolated sandbox
          </div>
        </div>
      </div>

      {/* Watcher and Outbox Diagnostics Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-lg bg-[#16161A] border border-white/[0.06] text-[11px] font-mono text-[#A1A1AA]">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              status?.watcherActive ? 'bg-[#22C55E]' : 'bg-[#71717A]'
            }`}
          />
          <span>
            Watcher:{' '}
            <strong className="text-[#F4F4F5]">
              {status?.watcherActive
                ? `${status.watchedSessionsCount ?? 1} session inbox(es) active`
                : 'Offline'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {status?.antigravityRunning && (
            <span className="text-[#22C55E] font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
              Antigravity Executing
            </span>
          )}

          {typeof status?.unreadResultsCount === 'number' && status.unreadResultsCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-[#1E1E24] text-[#F4F4F5] border border-white/[0.06]">
              {status.unreadResultsCount} unread outbox result(s)
            </span>
          )}

          {status?.latestDispatchedTask && (
            <div className="flex items-center gap-1.5 text-[#A1A1AA]">
              <span>Dispatched:</span>
              <span
                className="text-[#F4F4F5] truncate max-w-[200px] sm:max-w-[320px]"
                title={status.latestDispatchedTask.title}
              >
                {status.latestDispatchedTask.title}
              </span>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(true)}
                title="Inspect Full Dispatched Summary"
                aria-label="Inspect Full Dispatched Summary"
                className="p-0.5 hover:text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <Eye size={12} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Dispatched Task Detail Dialog */}
      {isDetailModalOpen && status?.latestDispatchedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/80 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[#111113] border border-white/[0.11] rounded-xl p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
              <h4 className="text-sm font-semibold text-[#F4F4F5]">Latest Dispatched Task</h4>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="p-1 text-[#71717A] hover:text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2 font-mono text-xs text-[#F4F4F5]">
              <div>
                <span className="text-[#A1A1AA]">Task ID:</span> {status.latestDispatchedTask.taskId}
              </div>
              <div>
                <span className="text-[#A1A1AA]">Dispatched At:</span>{' '}
                {new Date(status.latestDispatchedTask.timestamp).toLocaleString()}
              </div>
              <div className="pt-2 border-t border-white/[0.06]">
                <div className="text-[#A1A1AA] mb-1.5 font-sans">Full Task Summary:</div>
                <div className="p-3 bg-[#16161A] border border-white/[0.06] rounded-lg max-h-60 overflow-y-auto whitespace-pre-wrap leading-relaxed text-[#F4F4F5]">
                  {status.latestDispatchedTask.title}
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#16161A] border border-white/[0.11] hover:bg-[#1E1E24] text-[#F4F4F5] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
