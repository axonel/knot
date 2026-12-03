import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  AlertOctagon,
  Wrench,
  Database,
  Cpu,
  FolderGit2,
  Clock,
  FileCheck,
  ShieldAlert,
} from 'lucide-react';
import type { ReliabilityDiagnostics, ReconciliationReport } from '../../../shared/types.js';

interface ReliabilityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReliabilityModal: React.FC<ReliabilityModalProps> = ({ isOpen, onClose }) => {
  const [diagnostics, setDiagnostics] = useState<ReliabilityDiagnostics | null>(null);
  const [loading, setLoading] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRunReport, setLastRunReport] = useState<ReconciliationReport | null>(null);

  const fetchDiagnostics = useCallback(async () => {
    if (!window.knotApi?.reliability) return;
    setLoading(true);
    setError(null);
    try {
      const data = await window.knotApi.reliability.getDiagnostics();
      setDiagnostics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const handleReconcile = async () => {
    if (!window.knotApi?.reliability) return;
    setReconciling(true);
    setError(null);
    try {
      const report = await window.knotApi.reliability.reconcile();
      setLastRunReport(report);
      await fetchDiagnostics();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setReconciling(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchDiagnostics();
    }
  }, [isOpen, fetchDiagnostics]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentReport = lastRunReport || diagnostics?.reconciliation.lastReport;

  const getStatusBadge = () => {
    const status = diagnostics?.status || 'unknown';
    if (status === 'healthy') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold uppercase tracking-wider bg-[#22C55E]/[0.12] text-[#22C55E] border border-[#22C55E]/25">
          <CheckCircle size={13} />
          System Healthy
        </span>
      );
    }
    if (status === 'degraded') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold uppercase tracking-wider bg-[#F59E0B]/[0.12] text-[#F59E0B] border border-[#F59E0B]/30">
          <AlertTriangle size={13} />
          State Degraded
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold uppercase tracking-wider bg-[#EF4444]/[0.14] text-[#EF4444] border border-[#EF4444]/35">
        <AlertOctagon size={13} />
        Critical Failure
      </span>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reliability-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-xl bg-[#111113] border border-white/[0.11] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#16161A] border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#1E1E24] border border-white/[0.06] text-[#FF6E42]">
              <Wrench size={18} />
            </div>
            <div>
              <h2 id="reliability-modal-title" className="text-sm font-semibold text-[#F4F4F5] tracking-tight">
                Runtime Reliability &amp; State Reconciliation
              </h2>
              <p className="text-xs text-[#A1A1AA] font-mono mt-0.5">
                Atomic state coordination, in-flight recovery, and mailbox integrity
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {diagnostics && getStatusBadge()}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
              aria-label="Close dialog"
              title="Close dialog"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Modal Action Bar */}
        <div className="px-6 py-3 bg-[#111113] border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <div className="text-xs text-[#A1A1AA] font-mono tabular-nums">
            Last Checked: {diagnostics ? new Date(diagnostics.timestamp).toLocaleTimeString() : 'Never'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchDiagnostics}
              disabled={loading || reconciling}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#F4F4F5] bg-[#16161A] border border-white/[0.11] hover:bg-[#1E1E24] flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleReconcile}
              disabled={reconciling || loading}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[#09090B] bg-[#FF6E42] hover:bg-[#ff825c] flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Wrench size={13} className={reconciling ? 'animate-spin' : ''} />
              <span>{reconciling ? 'Reconciling...' : 'Run State Reconciliation'}</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-lg bg-[#EF4444]/[0.12] border border-[#EF4444]/30 text-[#EF4444] text-xs flex items-center gap-2.5">
              <AlertTriangle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Subsystems Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Database Card */}
            <div className="p-4 rounded-xl bg-[#16161A] border border-white/[0.06] flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-[#A1A1AA] uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <Database size={13} className="text-[#A1A1AA]" /> SQLite Storage
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase font-mono border ${
                    diagnostics?.database.available
                      ? 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/25'
                      : 'bg-[#EF4444]/[0.12] text-[#EF4444] border-[#EF4444]/30'
                  }`}
                >
                  {diagnostics?.database.available ? 'Connected' : 'Unavailable'}
                </span>
              </div>
              <div className="space-y-1 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">Schema Version:</span>
                  <span>v{diagnostics?.database.version || 7}</span>
                </div>
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">WAL Mode:</span>
                  <span>{diagnostics?.database.walMode ? 'Active' : 'Disabled'}</span>
                </div>
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">Busy Timeout:</span>
                  <span>{diagnostics?.database.busyTimeout || 5000}ms</span>
                </div>
              </div>
            </div>

            {/* Bridge Lifecycle Card */}
            <div className="p-4 rounded-xl bg-[#16161A] border border-white/[0.06] flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-[#A1A1AA] uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <FolderGit2 size={13} className="text-[#A1A1AA]" /> Bridge Filesystem
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase font-mono border ${
                    diagnostics?.bridge.status === 'watching'
                      ? 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/25'
                      : diagnostics?.bridge.status === 'degraded'
                      ? 'bg-[#F59E0B]/[0.12] text-[#F59E0B] border-[#F59E0B]/25'
                      : 'bg-[#71717A]/[0.14] text-[#71717A] border-[#71717A]/25'
                  }`}
                >
                  {diagnostics?.bridge.status || 'unknown'}
                </span>
              </div>
              <div className="space-y-1 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">Watchers Active:</span>
                  <span>{diagnostics?.bridge.activeWatchersCount ?? 0}</span>
                </div>
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">Pending Inbound:</span>
                  <span
                    className={
                      (diagnostics?.bridge.pendingInboundCount ?? 0) > 0 ? 'text-[#F59E0B] font-semibold' : ''
                    }
                  >
                    {diagnostics?.bridge.pendingInboundCount ?? 0}
                  </span>
                </div>
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">Rejected Archived:</span>
                  <span>{diagnostics?.bridge.rejectedCount ?? 0}</span>
                </div>
              </div>
            </div>

            {/* Orchestration & Execution Card */}
            <div className="p-4 rounded-xl bg-[#16161A] border border-white/[0.06] flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-[#A1A1AA] uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <Cpu size={13} className="text-[#A1A1AA]" /> Task Execution
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase font-mono border ${
                    diagnostics?.orchestration.activeProcessesCount
                      ? 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/25'
                      : 'bg-[#71717A]/[0.14] text-[#A1A1AA] border-[#71717A]/25'
                  }`}
                >
                  {diagnostics?.orchestration.activeProcessesCount ? 'Active Turn' : 'Idle'}
                </span>
              </div>
              <div className="space-y-1 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">Running / Queued:</span>
                  <span>
                    {diagnostics?.orchestration.runningTasksCount ?? 0} /{' '}
                    {diagnostics?.orchestration.queuedTasksCount ?? 0}
                  </span>
                </div>
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">Awaiting Approval:</span>
                  <span>{diagnostics?.orchestration.awaitingApprovalCount ?? 0}</span>
                </div>
                <div className="flex justify-between text-[#F4F4F5]">
                  <span className="text-[#71717A]">Interrupted (Restart):</span>
                  <span
                    className={
                      (diagnostics?.orchestration.interruptedTasksCount ?? 0) > 0
                        ? 'text-[#EF4444] font-semibold'
                        : ''
                    }
                  >
                    {diagnostics?.orchestration.interruptedTasksCount ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Reconciliation History Section */}
          <div className="rounded-xl bg-[#16161A] border border-white/[0.06] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-[#A1A1AA]" />
                <h3 className="text-xs font-semibold text-[#F4F4F5] uppercase tracking-wider font-mono">
                  Latest State Reconciliation Report
                </h3>
              </div>
              {currentReport && (
                <span className="text-xs text-[#71717A] font-mono tabular-nums">
                  Duration: {currentReport.durationMs}ms
                </span>
              )}
            </div>

            {currentReport ? (
              <div className="space-y-4">
                {/* Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                  <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06]">
                    <span className="text-[#71717A] block">Tasks Inspected</span>
                    <span className="text-[#F4F4F5] font-semibold text-sm mt-0.5 block">
                      {currentReport.tasksReconciled}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06]">
                    <span className="text-[#71717A] block">Context Docs</span>
                    <span className="text-[#F4F4F5] font-semibold text-sm mt-0.5 block">
                      {currentReport.contextDocsReconciled}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06]">
                    <span className="text-[#71717A] block">Issues Detected</span>
                    <span
                      className={`font-semibold text-sm mt-0.5 block ${
                        currentReport.issuesDetected > 0 ? 'text-[#F59E0B]' : 'text-[#F4F4F5]'
                      }`}
                    >
                      {currentReport.issuesDetected}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06]">
                    <span className="text-[#71717A] block">Issues Repaired</span>
                    <span className="text-[#22C55E] font-semibold text-sm mt-0.5 block">
                      {currentReport.issuesRepaired}
                    </span>
                  </div>
                </div>

                {/* Granular Report Details */}
                <div className="space-y-3 pt-2 text-xs font-mono">
                  {currentReport.details.interruptedTasksRecovered.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#F59E0B]/[0.10] border border-[#F59E0B]/25 space-y-1">
                      <span className="font-semibold text-[#F59E0B] flex items-center gap-1.5">
                        <ShieldAlert size={14} /> Interrupted Tasks Recovered (Marked for Manual Retry):
                      </span>
                      <ul className="list-disc list-inside text-[#A1A1AA] pl-2 space-y-0.5">
                        {currentReport.details.interruptedTasksRecovered.map((tid) => (
                          <li key={tid}>Task ID: {tid}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {currentReport.details.contextDriftConflictsDetected.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#F59E0B]/[0.10] border border-[#F59E0B]/25 space-y-1">
                      <span className="font-semibold text-[#F59E0B] flex items-center gap-1.5">
                        <AlertTriangle size={14} /> On-Disk Context Drift Detected (Preserved SQLite Canonical State):
                      </span>
                      <ul className="list-disc list-inside text-[#A1A1AA] pl-2 space-y-0.5">
                        {currentReport.details.contextDriftConflictsDetected.map((drift, i) => (
                          <li key={i}>{drift}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {currentReport.details.reMaterializedContextFiles.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06] space-y-1">
                      <span className="font-semibold text-[#F4F4F5] flex items-center gap-1.5">
                        <FileCheck size={14} className="text-[#22C55E]" /> Re-Materialized Missing Context Documents:
                      </span>
                      <ul className="list-disc list-inside text-[#A1A1AA] pl-2 space-y-0.5">
                        {currentReport.details.reMaterializedContextFiles.map((cid) => (
                          <li key={cid}>Context ID: {cid}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {currentReport.details.reMaterializedResultFiles.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06] space-y-1">
                      <span className="font-semibold text-[#F4F4F5] flex items-center gap-1.5">
                        <FileCheck size={14} className="text-[#22C55E]" /> Re-Materialized Outbox Task Result Files:
                      </span>
                      <ul className="list-disc list-inside text-[#A1A1AA] pl-2 space-y-0.5">
                        {currentReport.details.reMaterializedResultFiles.map((rid) => (
                          <li key={rid}>Task ID: {rid}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {currentReport.details.missedBridgeMessagesProcessed.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06] space-y-1">
                      <span className="font-semibold text-[#F4F4F5] flex items-center gap-1.5">
                        <CheckCircle size={14} className="text-[#22C55E]" /> Processed Inbound Mailbox Files:
                      </span>
                      <ul className="list-disc list-inside text-[#A1A1AA] pl-2 space-y-0.5">
                        {currentReport.details.missedBridgeMessagesProcessed.map((file, i) => (
                          <li key={i} className="truncate">
                            {file}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {currentReport.details.errors.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#EF4444]/[0.10] border border-[#EF4444]/30 space-y-1">
                      <span className="font-semibold text-[#EF4444] flex items-center gap-1.5">
                        <AlertTriangle size={14} /> Warnings / Reconciliation Diagnostics:
                      </span>
                      <ul className="list-disc list-inside text-[#A1A1AA] pl-2 space-y-0.5">
                        {currentReport.details.errors.map((warn, i) => (
                          <li key={i}>{warn}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {currentReport.issuesDetected === 0 && (
                    <div className="p-3 rounded-lg bg-[#22C55E]/[0.10] border border-[#22C55E]/25 text-xs text-[#22C55E] flex items-center gap-2">
                      <CheckCircle size={15} className="shrink-0" />
                      <span>All database records, filesystem mailboxes, and context documents are perfectly aligned. No issues detected.</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-[#71717A] font-mono">
                No reconciliation has been executed yet. Click &quot;Run State Reconciliation&quot; above to perform a full system scan.
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-[#16161A] border-t border-white/[0.06] flex items-center justify-between shrink-0">
          <span className="text-[11px] text-[#71717A] font-mono">
            Knot Runtime v1.0.0 &bull; SQLite Canonical State Authority &bull; Display: Wayland / Hyprland
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-[#F4F4F5] bg-[#1E1E24] hover:bg-[#27272F] border border-white/[0.11] transition-colors cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};
