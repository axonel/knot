import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Play,
  Square,
  RotateCcw,
  RefreshCw,
  Terminal,
  PauseCircle,
} from 'lucide-react';
import type {
  AntigravityExecutionMode,
  AntigravityStatus,
  Project,
  Session,
} from '../../../shared/types.js';
import {
  Button,
  CopyableMonoChip,
  ErrorBanner,
  Select,
  SessionSelector,
  StatusIndicator,
} from '../ui';
import { StopProcessModal } from '../Safety/StopProcessModal.js';
import { deriveAntigravityHealth, useSystemStatus } from '../../hooks/useSystemStatus.js';

export interface AgentsSettingsSectionProps {
  projects: Project[];
  sessionsByProject: Map<string, Session[]>;
  selectedProject: Project | null;
  selectedSession: Session | null;
  confirmBeforeStop: boolean;
  onSelectSession: (project: Project, session: Session) => void;
  onNavigateConnections: () => void;
}

export const AgentsSettingsSection: React.FC<AgentsSettingsSectionProps> = ({
  projects,
  sessionsByProject,
  selectedProject,
  selectedSession,
  confirmBeforeStop,
  onSelectSession,
  onNavigateConnections,
}) => {
  const { antigravity, chatgptBridge, desktopCommander, desktopCommanderRaw } = useSystemStatus();
  const [status, setStatus] = useState<AntigravityStatus | null>(null);
  const [mode, setMode] = useState<AntigravityExecutionMode>('default');
  const [detecting, setDetecting] = useState(false);
  const [acting, setActing] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessions = selectedProject ? sessionsByProject.get(selectedProject.id) || [] : [];

  const loadAgentStatus = useCallback(async () => {
    if (!selectedSession?.id || !window.knotApi?.antigravity?.getStatus) {
      setStatus(null);
      return;
    }
    try {
      const next = await window.knotApi.antigravity.getStatus(selectedSession.id);
      setStatus(next);
      if (next.executionMode) setMode(next.executionMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [selectedSession?.id]);

  useEffect(() => {
    void loadAgentStatus();
    if (!window.knotApi?.antigravity?.onEvent) return;
    return window.knotApi.antigravity.onEvent((ev) => {
      if (ev.sessionId === selectedSession?.id) {
        void loadAgentStatus();
      }
    });
  }, [loadAgentStatus, selectedSession?.id]);

  const handleDetect = async () => {
    if (!window.knotApi?.antigravity?.detect) return;
    setDetecting(true);
    setError(null);
    try {
      await window.knotApi.antigravity.detect();
      await loadAgentStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDetecting(false);
    }
  };

  const handleStart = async () => {
    if (!selectedSession || !window.knotApi?.antigravity?.start) return;
    setActing(true);
    setError(null);
    try {
      await window.knotApi.antigravity.start(selectedSession.id, { mode });
      await loadAgentStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActing(false);
    }
  };

  const executeStop = async () => {
    if (!selectedSession || !window.knotApi?.antigravity?.stop) return;
    setStopping(true);
    setError(null);
    try {
      await window.knotApi.antigravity.stop(selectedSession.id);
      setStopModalOpen(false);
      await loadAgentStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setStopping(false);
    }
  };

  const handleInterrupt = async () => {
    if (!selectedSession || !window.knotApi?.antigravity?.interrupt) return;
    setActing(true);
    try {
      await window.knotApi.antigravity.interrupt(selectedSession.id);
      await loadAgentStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActing(false);
    }
  };

  const handleResume = async () => {
    if (!selectedSession || !window.knotApi?.antigravity?.resume) return;
    setActing(true);
    try {
      await window.knotApi.antigravity.resume(selectedSession.id);
      await loadAgentStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActing(false);
    }
  };

  const agyRunning = Boolean(
    status &&
      ['running', 'ready', 'thinking', 'waiting_for_input', 'starting'].includes(status.state)
  );
  const agyAuthRequired =
    status?.state === 'authentication_required' || status?.capabilities?.readiness === 'auth_required';
  const agyInstalled = status?.capabilities?.installed ?? false;
  const activeAntigravity = status ? deriveAntigravityHealth(status) : antigravity;

  const dcVerified =
    desktopCommanderRaw?.state === 'Running' && Boolean(desktopCommanderRaw?.connectionVerified);
  const bridgeVerified = chatgptBridge.effectiveHandshakeState === 'verified';

  const chatgptSummary =
    dcVerified && bridgeVerified
      ? 'Verified and ready for message exchange.'
      : !dcVerified
      ? 'Desktop Commander is not connected cleanly yet.'
      : 'Waiting for bridge verification in Connections.';

  return (
    <div className="space-y-6" data-testid="settings-section-agents">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-semibold text-fg leading-snug">Agents</h2>
          <p className="text-[13px] text-fg-secondary mt-1">
            Inspect availability, authentication readiness, and runtime mode for each agent.
          </p>
        </div>

        {projects.length > 0 && sessions.length > 0 && (
          <SessionSelector
            projects={projects}
            sessions={sessions}
            selectedProjectId={selectedProject?.id ?? null}
            selectedSessionId={selectedSession?.id ?? null}
            onSelectProject={(pid) => {
              const p = projects.find((x) => x.id === pid);
              const list = p ? sessionsByProject.get(p.id) || [] : [];
              if (p && list[0]) onSelectSession(p, list[0]);
            }}
            onSelectSession={(sid) => {
              const s = sessions.find((x) => x.id === sid);
              if (selectedProject && s) onSelectSession(selectedProject, s);
            }}
          />
        )}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
        {/* Google Antigravity CLI Agent */}
        <div className="py-4 space-y-4" data-testid="agent-row-antigravity">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-3">
                <span className="text-[14px] font-medium text-fg">Antigravity</span>
                <StatusIndicator
                  status={status?.state ?? 'stopped'}
                  tone={
                    activeAntigravity.dotTone === 'healthy'
                      ? 'success'
                      : activeAntigravity.dotTone === 'warning'
                      ? 'warning'
                      : activeAntigravity.dotTone === 'error'
                      ? 'error'
                      : 'neutral'
                  }
                  label={activeAntigravity.label}
                />
              </div>
              <p className="text-[12px] text-fg-secondary">
                {!agyInstalled
                  ? 'Local Google Antigravity CLI (agy) was not detected in PATH.'
                  : agyAuthRequired
                  ? 'Installed, but authentication is needed before running tasks.'
                  : !selectedSession
                  ? 'Select a project and session to start or manage the agent worker.'
                  : agyRunning
                  ? 'Worker process is active in this session repository.'
                  : 'Installed and ready to run in the active project repository.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw size={12} className={detecting ? 'animate-spin' : ''} />}
                onClick={() => void handleDetect()}
                disabled={detecting}
                data-testid="agent-detect-btn"
              >
                Check CLI
              </Button>

              {selectedSession && !agyRunning && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Play size={12} />}
                  onClick={() => void handleStart()}
                  disabled={acting || !agyInstalled}
                  loading={acting}
                  data-testid="agent-start-btn"
                >
                  Start worker
                </Button>
              )}

              {selectedSession && status?.cliConversationId && !agyRunning && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<RotateCcw size={12} />}
                  onClick={() => void handleResume()}
                  disabled={acting}
                >
                  Resume
                </Button>
              )}

              {selectedSession && agyRunning && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<PauseCircle size={12} />}
                    onClick={() => void handleInterrupt()}
                    disabled={acting}
                  >
                    Interrupt
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Square size={12} />}
                    onClick={() => {
                      if (confirmBeforeStop) setStopModalOpen(true);
                      else void executeStop();
                    }}
                    disabled={stopping}
                    data-testid="agent-stop-btn"
                  >
                    Stop agent
                  </Button>
                </>
              )}
            </div>
          </div>

          {agyAuthRequired && (
            <div className="rounded-[6px] border border-warning/35 bg-warning-bg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="flex items-center gap-2 text-warning">
                <Terminal size={13} className="shrink-0" />
                <span>Sign in to Antigravity in your terminal, then click Check CLI:</span>
              </div>
              <CopyableMonoChip value="agy" />
            </div>
          )}

          {/* Execution mode row */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="min-w-0">
              <div className="text-[12.5px] font-medium text-fg">Execution mode</div>
              <p className="text-[12px] text-fg-secondary">
                Controls edit behavior when Antigravity runs approved tasks.
              </p>
            </div>
            <Select
              aria-label="Antigravity execution mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as AntigravityExecutionMode)}
              containerClassName="w-44 shrink-0"
              data-testid="agent-mode-select"
            >
              <option value="default">Default (prompt)</option>
              <option value="plan">Plan only</option>
              <option value="accept-edits">Accept edits</option>
              <option value="auto">Auto (policy-gated)</option>
            </Select>
          </div>

          {/* Collapsible Advanced Telemetry */}
          <div>
            <button
              type="button"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              aria-expanded={advancedOpen}
              className="inline-flex items-center gap-1.5 text-[12px] text-fg-secondary hover:text-fg cursor-pointer"
              data-testid="agent-advanced-toggle"
            >
              {advancedOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>Advanced details</span>
            </button>

            {advancedOpen && (
              <div className="mt-2.5 rounded-[6px] border border-border-subtle bg-sidebar px-3.5 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                <div>
                  <div className="text-fg-muted">CLI binary</div>
                  <div className="font-mono text-fg mt-0.5 truncate">
                    {status?.capabilities?.executablePath || 'Not detected'}
                  </div>
                </div>
                <div>
                  <div className="text-fg-muted">Version</div>
                  <div className="font-mono text-fg mt-0.5 tabular-nums">
                    {status?.capabilities?.version || 'Unavailable'}
                  </div>
                </div>
                <div>
                  <div className="text-fg-muted">Working directory</div>
                  <div className="font-mono text-fg mt-0.5 truncate">
                    {status?.workingDirectory || selectedProject?.repositoryPath || 'None'}
                  </div>
                </div>
                <div>
                  <div className="text-fg-muted">Process PID / Session ID</div>
                  <div className="font-mono text-fg mt-0.5 tabular-nums truncate">
                    {status?.pid ? `PID ${status.pid}` : 'Not running'}
                    {status?.cliConversationId ? ` · ${status.cliConversationId}` : ''}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ChatGPT Orchestrator Agent */}
        <div className="py-4 flex items-center justify-between gap-4" data-testid="agent-row-chatgpt">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-3">
              <span className="text-[14px] font-medium text-fg">ChatGPT</span>
              <StatusIndicator
                status={dcVerified && bridgeVerified ? 'connected' : 'disconnected'}
                tone={
                  dcVerified && bridgeVerified
                    ? 'success'
                    : desktopCommander.dotTone === 'error' || chatgptBridge.dotTone === 'error'
                    ? 'error'
                    : dcVerified || chatgptBridge.isInitialized
                    ? 'warning'
                    : 'neutral'
                }
                label={
                  dcVerified && bridgeVerified
                    ? 'Connected'
                    : !dcVerified
                    ? desktopCommander.label
                    : chatgptBridge.label
                }
              />
            </div>
            <p className="text-[12px] text-fg-secondary">{chatgptSummary}</p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={onNavigateConnections}
            data-testid="agent-manage-connections-btn"
          >
            Manage connection
          </Button>
        </div>
      </div>

      <StopProcessModal
        isOpen={stopModalOpen}
        isStopping={stopping}
        processDetails={{
          name: 'Antigravity Implementation Worker',
          processType: 'antigravity',
          state: status?.state || 'Running',
          pid: status?.pid ?? null,
          activeSessionId: selectedSession?.id ?? null,
        }}
        onConfirmStop={executeStop}
        onCancel={() => setStopModalOpen(false)}
      />
    </div>
  );
};
