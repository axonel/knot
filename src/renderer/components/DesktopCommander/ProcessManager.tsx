import React, { useState, useEffect, useCallback } from 'react';
import { LogEntry, ProcessStatusInfo } from '../../../shared/types.js';
import { DesktopCommanderLogo } from '../DesktopCommanderLogo.js';
import { StatusBadge } from './StatusBadge.js';
import { StatusBadge as SemanticStatusBadge } from '../ui/StatusBadge.js';
import { DiagnosticLogs } from './DiagnosticLogs.js';
import { StopProcessModal } from '../Safety/StopProcessModal.js';
import { useSystemStatus } from '../../hooks/useSystemStatus.js';
import { PageShell } from '../ui';
import { Play, Square, Loader2, AlertCircle, Key } from 'lucide-react';

export const ProcessManager: React.FC = () => {
  const { setDesktopCommanderStatus } = useSystemStatus({ passive: true });
  const [status, setStatus] = useState<ProcessStatusInfo>({
    state: 'Stopped',
    connectionState: 'disconnected',
    connectionVerified: false,
    pid: null,
    startedAt: null,
    stoppedAt: null,
    exitCode: null,
    errorMessage: null,
  });

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [actionPending, setActionPending] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);
  const [showStopModal, setShowStopModal] = useState(false);

  // Initialize status and register IPC listeners
  useEffect(() => {
    if (!window.knotApi) {
      setUiError('Desktop Commander API unavailable in this environment');
      return;
    }

    // Fetch initial status and logs
    window.knotApi
      .getStatus()
      .then((initialStatus) => {
        setStatus(initialStatus);
        setDesktopCommanderStatus(initialStatus);
      })
      .catch((err) => {
        setUiError(err instanceof Error ? err.message : String(err));
      });

    window.knotApi.getLogs().then(setLogs).catch(() => {});

    // Listen for live status changes
    const unsubStatus = window.knotApi.onStatusChange((newStatus) => {
      setStatus(newStatus);
      setDesktopCommanderStatus(newStatus);
      setActionPending(false);
      if (newStatus.state !== 'Error') {
        setUiError(null);
      }
    });

    // Listen for incoming logs
    const unsubLogs = window.knotApi.onLog((newLog) => {
      setLogs((prev) => [...prev, newLog]);
    });

    return () => {
      unsubStatus();
      unsubLogs();
    };
  }, [setDesktopCommanderStatus]);

  const handleStart = useCallback(async () => {
    if (!window.knotApi || actionPending) return;
    setActionPending(true);
    setUiError(null);

    try {
      const res = await window.knotApi.startDesktopCommander();
      if (!res.success) {
        setUiError(res.message || 'Failed to start process');
        setActionPending(false);
      }
    } catch (err) {
      setUiError(err instanceof Error ? err.message : String(err));
      setActionPending(false);
    }
  }, [actionPending]);

  const handleStop = useCallback(async () => {
    if (!window.knotApi || actionPending) return;
    setActionPending(true);
    setUiError(null);

    try {
      const res = await window.knotApi.stopDesktopCommander();
      if (!res.success) {
        setUiError(res.message || 'Failed to stop process');
        setActionPending(false);
      }
    } catch (err) {
      setUiError(err instanceof Error ? err.message : String(err));
      setActionPending(false);
    }
  }, [actionPending]);

  const handleClearLogs = useCallback(async () => {
    if (!window.knotApi) return;
    await window.knotApi.clearLogs();
    setLogs([]);
  }, []);

  const isTransitioning = status.state === 'Starting' || status.state === 'Stopping' || actionPending;
  const isRunning = status.state === 'Running';

  const formatTimestamp = (iso: string | null) => {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return iso;
    }
  };

  return (
    <PageShell
      title="Desktop Commander"
      subtitle="Manage the local Desktop Commander Remote connection and inspect its runtime activity."
      status={
        <div className="flex items-center gap-2">
          <StatusBadge state={status.state} />
          {isRunning && (
            <SemanticStatusBadge
              status={
                status.connectionVerified
                  ? 'ready'
                  : status.connectionState === 'pairing_required'
                  ? 'warning'
                  : 'idle'
              }
              label={
                status.connectionVerified
                  ? 'Remote Verified'
                  : status.connectionState === 'pairing_required'
                  ? 'Pairing Required'
                  : 'Awaiting Connection'
              }
              data-testid="connection-badge"
            />
          )}
        </div>
      }
    >
      {/* Desktop Commander Remote Process Control Bar */}
      <div className="rounded-xl border border-white/[0.06] bg-[#111113] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <DesktopCommanderLogo size={34} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-[#F4F4F5] tracking-tight">
                  Desktop Commander Remote
                </h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#16161A] border border-white/[0.06] text-[#A1A1AA]">
                  Local Process
                </span>
              </div>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Local child-process bridge for AI tool execution (
                <code className="text-[#F4F4F5] font-mono text-[11px]">
                  npx @wonderwhy-er/desktop-commander@latest remote
                </code>
                )
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {isRunning ? (
              <button
                type="button"
                onClick={() => setShowStopModal(true)}
                disabled={isTransitioning}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#EF4444]/[0.14] border border-[#EF4444]/30 text-[#EF4444] text-xs font-semibold hover:bg-[#EF4444]/25 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
                data-testid="stop-btn"
                aria-label="Stop Desktop Commander Remote process"
              >
                {isTransitioning ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Square size={13} fill="currentColor" />
                )}
                <span>Stop Remote</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStart}
                disabled={isTransitioning}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#FF6E42] text-[#09090B] text-xs font-semibold hover:bg-[#ff825c] disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42]"
                data-testid="start-btn"
                aria-label="Start Desktop Commander Remote process"
              >
                {isTransitioning ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Play size={13} fill="currentColor" />
                )}
                <span>Start Remote</span>
              </button>
            )}
          </div>
        </div>

        {/* Sleek Inline Process Telemetry Strip */}
        <div
          className="pt-3 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 text-xs"
          data-testid="process-telemetry-strip"
        >
          <div className="flex items-center justify-between sm:justify-start sm:gap-2 min-w-0">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#71717A] shrink-0">
              Process ID
            </span>
            <span className="font-mono font-medium text-[#F4F4F5] truncate tabular-nums">
              {status.pid ? status.pid : '—'}
            </span>
          </div>

          <div className="flex items-center justify-between sm:justify-start sm:gap-2 min-w-0">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#71717A] shrink-0">
              State
            </span>
            <span className="font-medium text-[#F4F4F5] truncate">{status.state}</span>
          </div>

          <div className="flex items-center justify-between sm:justify-start sm:gap-2 min-w-0">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#71717A] shrink-0">
              Last Started
            </span>
            <span className="font-mono text-[#F4F4F5] truncate tabular-nums">
              {formatTimestamp(status.startedAt)}
            </span>
          </div>

          <div className="flex items-center justify-between sm:justify-start sm:gap-2 min-w-0">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#71717A] shrink-0">
              Last Stopped
            </span>
            <span className="font-mono text-[#F4F4F5] truncate tabular-nums">
              {formatTimestamp(status.stoppedAt)}
              {status.exitCode !== null && (
                <span className="ml-1 text-[10px] text-[#71717A]">({status.exitCode})</span>
              )}
            </span>
          </div>
        </div>

        {/* Pairing Guidance Notice */}
        {isRunning && status.connectionState === 'pairing_required' && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F59E0B]/[0.10] border border-[#F59E0B]/25 text-[#F59E0B] text-xs">
            <Key size={15} className="shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-semibold block">Device Pairing Required</span>
              <span className="text-[#F4F4F5]/80 text-[11px]">
                Desktop Commander Remote requires initial authentication. Check the diagnostic logs below for the authorization URL.
              </span>
            </div>
          </div>
        )}

        {/* Error Banner when state is Error or UI error exists */}
        {(status.errorMessage || uiError) && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#EF4444]/[0.12] border border-[#EF4444]/30 text-[#EF4444] text-xs">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-semibold block">Process Error</span>
              <span className="text-[#F4F4F5]/80 text-[11px]">{status.errorMessage || uiError}</span>
            </div>
          </div>
        )}
      </div>

      {/* Diagnostic Logs Primary Workspace */}
      <DiagnosticLogs logs={logs} onClear={handleClearLogs} defaultExpanded={true} />

      {/* Stop Process Confirmation Modal */}
      <StopProcessModal
        isOpen={showStopModal}
        isStopping={actionPending || status.state === 'Stopping'}
        processDetails={{
          name: 'Desktop Commander Remote',
          processType: 'desktop_commander',
          state: status.state,
          pid: status.pid,
        }}
        onConfirmStop={async () => {
          await handleStop();
          setShowStopModal(false);
        }}
        onCancel={() => setShowStopModal(false)}
      />
    </PageShell>
  );
};
