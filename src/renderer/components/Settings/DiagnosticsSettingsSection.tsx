import React, { useState, useEffect, useCallback } from 'react';
import { Copy, Check, RefreshCw, Trash2, Wrench } from 'lucide-react';
import type {
  LogEntry,
  ReconciliationReport,
  ReliabilityDiagnostics,
} from '../../../shared/types.js';
import { Button, ErrorBanner, StatusIndicator, Tabs } from '../ui';
import { useClipboard } from '../../hooks/useClipboard.js';

export const DiagnosticsSettingsSection: React.FC = () => {
  const [reliability, setReliability] = useState<ReliabilityDiagnostics | null>(null);
  const [lastReport, setLastReport] = useState<ReconciliationReport | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logFilter, setLogFilter] = useState<'all' | 'stdout' | 'stderr' | 'system'>('all');
  const [loading, setLoading] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawOpen, setRawOpen] = useState(false);
  const { copiedKey, copy } = useClipboard(2000);

  const loadDiagnostics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rel, dcLogs] = await Promise.all([
        window.knotApi?.reliability?.getDiagnostics?.() ?? Promise.resolve(null),
        window.knotApi?.getLogs?.() ?? Promise.resolve([]),
      ]);
      if (rel) setReliability(rel);
      setLogs(Array.isArray(dcLogs) ? dcLogs : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDiagnostics();
    if (!window.knotApi?.onLog) return;
    return window.knotApi.onLog((entry) => {
      setLogs((prev) => [...prev.slice(-499), entry]);
    });
  }, [loadDiagnostics]);

  const handleReconcile = async () => {
    if (!window.knotApi?.reliability?.reconcile) return;
    setReconciling(true);
    setError(null);
    try {
      const report = await window.knotApi.reliability.reconcile();
      setLastReport(report);
      await loadDiagnostics();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setReconciling(false);
    }
  };

  const handleClearLogs = async () => {
    if (!window.knotApi?.clearLogs) return;
    try {
      await window.knotApi.clearLogs();
      setLogs([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const filteredLogs = logs.filter((l) => logFilter === 'all' || l.level === logFilter);

  const summaryText = JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      reliability: reliability
        ? {
            status: reliability.status,
            databaseAvailable: reliability.database.available,
            databaseVersion: reliability.database.version,
            walMode: reliability.database.walMode,
            bridgeStatus: reliability.bridge.status,
            watchedSessions: reliability.bridge.activeWatchersCount,
            runningTasks: reliability.orchestration.runningTasksCount,
            interruptedTasks: reliability.orchestration.interruptedTasksCount,
          }
        : null,
      recentLogs: logs.slice(-25).map((l) => `${l.timestamp} [${l.level}] ${l.message}`),
    },
    null,
    2
  );

  return (
    <div className="space-y-6" data-testid="settings-section-diagnostics">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] font-semibold text-fg leading-snug">Diagnostics</h2>
          <p className="text-[13px] text-fg-secondary mt-1">
            Inspect system health, run state recovery, and copy redacted logs.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={copiedKey === 'bundle' ? <Check size={12} /> : <Copy size={12} />}
            onClick={() => void copy(summaryText, 'bundle')}
            data-testid="copy-diagnostics-bundle-btn"
          >
            {copiedKey === 'bundle' ? 'Copied summary' : 'Copy diagnostics'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw size={12} className={loading ? 'animate-spin' : ''} />}
            onClick={() => void loadDiagnostics()}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
        {/* Runtime Health */}
        <div className="py-4 flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-[14px] font-medium text-fg">Runtime state &amp; database</div>
            <StatusIndicator
              status={
                reliability?.status === 'healthy'
                  ? 'connected'
                  : reliability?.status === 'degraded'
                  ? 'idle'
                  : reliability?.status === 'failed'
                  ? 'error'
                  : 'stopped'
              }
              tone={
                reliability?.status === 'healthy'
                  ? 'success'
                  : reliability?.status === 'degraded'
                  ? 'warning'
                  : reliability?.status === 'failed'
                  ? 'error'
                  : 'neutral'
              }
              label={
                reliability
                  ? reliability.status === 'healthy'
                    ? 'Healthy'
                    : reliability.status === 'degraded'
                    ? 'Degraded'
                    : 'Error'
                  : 'Checking'
              }
            />
            {reliability && (
              <p className="text-[12px] text-fg-secondary tabular-nums">
                SQLite v{reliability.database.version} ({reliability.database.walMode ? 'WAL' : 'journal'}) ·{' '}
                {reliability.orchestration.runningTasksCount} running ·{' '}
                {reliability.orchestration.interruptedTasksCount} interrupted ·{' '}
                {reliability.bridge.activeWatchersCount} active watchers
              </p>
            )}
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Wrench size={12} />}
            loading={reconciling}
            onClick={() => void handleReconcile()}
            data-testid="diagnostics-reconcile-btn"
          >
            Run recovery check
          </Button>
        </div>

        {lastReport && (
          <div className="py-3 text-[12px] text-fg-secondary tabular-nums">
            Last recovery check repaired {lastReport.issuesRepaired} of {lastReport.issuesDetected} detected item(s) in {lastReport.durationMs}ms.
          </div>
        )}

        {/* Sanitized Process Logs */}
        <div className="py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-medium text-fg">Desktop Commander logs</div>
              <p className="text-[12px] text-fg-secondary">
                Tokens and sensitive credentials are automatically redacted.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Tabs<'all' | 'stdout' | 'stderr' | 'system'>
                variant="segmented"
                aria-label="Filter logs"
                value={logFilter}
                onChange={setLogFilter}
                items={[
                  { id: 'all', label: 'All' },
                  { id: 'stdout', label: 'Output' },
                  { id: 'stderr', label: 'Errors' },
                  { id: 'system', label: 'System' },
                ]}
              />
              <Button
                variant="ghost"
                size="sm"
                leftIcon={copiedKey === 'logs' ? <Check size={12} /> : <Copy size={12} />}
                onClick={() =>
                  void copy(filteredLogs.map((l) => `${l.timestamp} [${l.level}] ${l.message}`).join('\n'), 'logs')
                }
              >
                {copiedKey === 'logs' ? 'Copied' : 'Copy'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<Trash2 size={12} />}
                onClick={() => void handleClearLogs()}
                disabled={logs.length === 0}
              >
                Clear
              </Button>
            </div>
          </div>

          <div
            data-testid="diagnostics-log-viewer"
            className="rounded-[6px] border border-border-subtle bg-sidebar p-3 font-mono text-[11.5px] max-h-60 overflow-y-auto space-y-1"
          >
            {filteredLogs.length === 0 ? (
              <div className="text-fg-muted py-4 text-center">No matching log entries.</div>
            ) : (
              filteredLogs.map((entry) => (
                <div key={entry.id} className="flex items-start gap-2 leading-relaxed">
                  <span className="text-fg-muted shrink-0 tabular-nums">
                    {new Date(entry.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hour12: false,
                    })}
                  </span>
                  <span
                    className={
                      entry.level === 'stderr'
                        ? 'text-error-text shrink-0'
                        : entry.level === 'system'
                        ? 'text-accent shrink-0'
                        : 'text-fg-secondary shrink-0'
                    }
                  >
                    [{entry.level}]
                  </span>
                  <span className="text-fg break-all">{entry.message}</span>
                </div>
              ))
            )}
          </div>

          {reliability && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setRawOpen((p) => !p)}
                className="text-[12px] text-fg-secondary hover:text-fg cursor-pointer"
              >
                {rawOpen ? 'Hide raw reliability report' : 'Show raw reliability report'}
              </button>
              {rawOpen && (
                <pre className="mt-2 p-3 rounded-[6px] bg-sidebar border border-border-subtle font-mono text-[11px] text-fg-secondary overflow-x-auto max-h-48">
                  {JSON.stringify(reliability, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
