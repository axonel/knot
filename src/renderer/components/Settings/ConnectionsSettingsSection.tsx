import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  FolderOpen,
  RefreshCw,
} from 'lucide-react';
import type {
  BridgeInstructions,
  HandshakeChallenge,
  Project,
  Session,
} from '../../../shared/types.js';
import {
  Button,
  CopyableMonoChip,
  Dialog,
  ErrorBanner,
  SessionSelector,
  StatusIndicator,
} from '../ui';
import { StopProcessModal } from '../Safety/StopProcessModal.js';
import { useSystemStatus } from '../../hooks/useSystemStatus.js';
import { useClipboard } from '../../hooks/useClipboard.js';

export interface ConnectionsSettingsSectionProps {
  projects: Project[];
  sessionsByProject: Map<string, Session[]>;
  selectedProject: Project | null;
  selectedSession: Session | null;
  confirmBeforeStop: boolean;
  onSelectSession: (project: Project, session: Session) => void;
  onOpenAgents: () => void;
  onOpenDiagnostics: () => void;
}

export const ConnectionsSettingsSection: React.FC<ConnectionsSettingsSectionProps> = ({
  projects,
  sessionsByProject,
  selectedProject,
  selectedSession,
  confirmBeforeStop,
  onSelectSession,
  onOpenAgents,
  onOpenDiagnostics,
}) => {
  const {
    desktopCommanderRaw,
    bridgeRaw,
    chatgptBridge,
    antigravity,
    refreshAll,
  } = useSystemStatus();

  const [dcBusy, setDcBusy] = useState(false);
  const [dcStopping, setDcStopping] = useState(false);
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [instructions, setInstructions] = useState<BridgeInstructions | null>(null);
  const [challenge, setChallenge] = useState<HandshakeChallenge | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const { copiedKey, copy } = useClipboard(2000);
  const sessions = selectedProject ? sessionsByProject.get(selectedProject.id) || [] : [];

  const loadBridgeDetails = useCallback(async () => {
    if (!selectedProject || !selectedSession || !window.knotApi?.bridge?.getInstructions) return;
    try {
      const data = await window.knotApi.bridge.getInstructions(
        selectedProject.id,
        selectedSession.id
      );
      setInstructions(data);
    } catch {
      // Optional in degraded/mock contexts
    }
  }, [selectedProject, selectedSession]);

  useEffect(() => {
    if (verifyDialogOpen || advancedOpen) {
      void loadBridgeDetails();
    }
  }, [verifyDialogOpen, advancedOpen, loadBridgeDetails]);

  useEffect(() => {
    if (bridgeRaw?.activeChallenge) {
      setChallenge(bridgeRaw.activeChallenge);
    }
  }, [bridgeRaw?.activeChallenge]);

  const dcRunning =
    desktopCommanderRaw?.state === 'Running' || desktopCommanderRaw?.state === 'Starting';

  const handleStartDc = async () => {
    if (!window.knotApi?.startDesktopCommander) return;
    setDcBusy(true);
    setError(null);
    try {
      const res = await window.knotApi.startDesktopCommander();
      if (!res.success && res.message) setError(res.message);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDcBusy(false);
    }
  };

  const executeStopDc = async () => {
    if (!window.knotApi?.stopDesktopCommander) return;
    setDcStopping(true);
    setError(null);
    try {
      const res = await window.knotApi.stopDesktopCommander();
      if (!res.success && res.message) setError(res.message);
      setStopModalOpen(false);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDcStopping(false);
    }
  };

  const handleStartVerifyTest = async (forceNew = false) => {
    if (!selectedProject || !selectedSession || !window.knotApi?.bridge?.startConnectionTest) return;
    setVerifying(true);
    setError(null);
    setDialogError(null);
    try {
      await window.knotApi.bridge.initSessionBridge(selectedProject.id, selectedSession.id);
      const nextChallenge = forceNew
        ? await window.knotApi.bridge.startConnectionTest(
            selectedProject.id,
            selectedSession.id,
            { forceNew: true }
          )
        : await window.knotApi.bridge.startConnectionTest(
            selectedProject.id,
            selectedSession.id
          );
      setChallenge(nextChallenge);
      await loadBridgeDetails();
      await refreshAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setDialogError(msg);
    } finally {
      setVerifying(false);
    }
  };

  const dcStatusLabel = !desktopCommanderRaw
    ? 'Stopped'
    : desktopCommanderRaw.state === 'Error'
    ? 'Failed'
    : desktopCommanderRaw.state === 'Starting'
    ? 'Starting'
    : desktopCommanderRaw.state === 'Stopping'
    ? 'Stopping'
    : desktopCommanderRaw.state === 'Stopped'
    ? 'Stopped'
    : desktopCommanderRaw.connectionVerified
    ? 'Connected'
    : desktopCommanderRaw.connectionState === 'pairing_required'
    ? 'Pairing required'
    : 'Running — unverified';

  const dcNextStep =
    dcStatusLabel === 'Connected'
      ? 'MCP link is active and accepting workspace requests.'
      : dcStatusLabel === 'Pairing required'
      ? 'Device pairing is needed in Desktop Commander before ChatGPT can connect.'
      : dcStatusLabel === 'Running — unverified'
      ? 'Process started; waiting for remote connection confirmation.'
      : dcStatusLabel === 'Failed'
      ? desktopCommanderRaw?.errorMessage || 'Start failed. Check Diagnostics logs for details.'
      : 'Start Desktop Commander to allow ChatGPT to read and write files.';

  const bridgeLabel =
    chatgptBridge.effectiveHandshakeState === 'verified'
      ? 'Verified'
      : chatgptBridge.effectiveHandshakeState === 'awaiting_response'
      ? 'Awaiting reply'
      : chatgptBridge.effectiveHandshakeState === 'workspace_ready'
      ? 'Ready to verify'
      : chatgptBridge.effectiveHandshakeState === 'error'
      ? 'Verification failed'
      : 'Not initialized';

  const bridgeSummary =
    bridgeLabel === 'Verified'
      ? 'ChatGPT bridge directory is active and verified for the current session.'
      : !selectedSession
      ? 'Select or create a session to prepare the ChatGPT bridge.'
      : bridgeLabel === 'Awaiting reply'
      ? 'Verification message sent. Paste the verification prompt in ChatGPT.'
      : 'Run a quick verification check so ChatGPT can find your active session.';

  const agyTone =
    antigravity.dotTone === 'healthy'
      ? 'success'
      : antigravity.dotTone === 'warning'
      ? 'warning'
      : antigravity.dotTone === 'error'
      ? 'error'
      : 'neutral';

  const verifyPrompt = challenge
    ? challenge.instructions ||
      `Verify the Knot connection in "${challenge.outboxFilePath}" by writing a matching response into "${challenge.inboxExpectedFilePath}".`
    : instructions?.chatgptPrompt || '';

  return (
    <div className="space-y-6" data-testid="settings-section-connections">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-semibold text-fg leading-snug">Connections</h2>
          <p className="text-[13px] text-fg-secondary mt-1">
            Manage connections between Knot and your agents.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={<RefreshCw size={12} />}
          onClick={() => void refreshAll()}
        >
          Refresh
        </Button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Flat divided list matching reference design */}
      <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
        {/* 1. Desktop Commander */}
        <div className="py-4 flex items-center justify-between gap-4" data-testid="connection-row-commander">
          <div className="min-w-0 space-y-1">
            <div className="text-[14px] font-medium text-fg">Desktop Commander</div>
            <StatusIndicator
              status={
                dcStatusLabel === 'Connected'
                  ? 'connected'
                  : dcStatusLabel === 'Failed'
                  ? 'error'
                  : dcStatusLabel === 'Stopped'
                  ? 'stopped'
                  : 'starting'
              }
              tone={
                dcStatusLabel === 'Connected'
                  ? 'success'
                  : dcStatusLabel === 'Failed'
                  ? 'error'
                  : dcStatusLabel === 'Stopped'
                  ? 'neutral'
                  : 'warning'
              }
              label={dcStatusLabel}
            />
            <p className="text-[12px] text-fg-secondary">{dcNextStep}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {dcStatusLabel === 'Pairing required' && (
              <Button variant="secondary" size="sm" onClick={onOpenDiagnostics}>
                View pairing output
              </Button>
            )}
            {dcRunning ? (
              <Button
                key="dc-stop"
                variant="secondary"
                size="sm"
                loading={dcStopping}
                onClick={() => {
                  if (confirmBeforeStop) setStopModalOpen(true);
                  else void executeStopDc();
                }}
                data-testid="connections-dc-stop-btn"
              >
                Stop
              </Button>
            ) : (
              <Button
                key="dc-start"
                variant="secondary"
                size="sm"
                loading={dcBusy}
                onClick={() => void handleStartDc()}
                data-testid="connections-dc-start-btn"
              >
                Start
              </Button>
            )}
          </div>
        </div>

        {/* 2. ChatGPT Bridge */}
        <div className="py-4 flex items-center justify-between gap-4" data-testid="connection-row-bridge">
          <div className="min-w-0 space-y-1">
            <div className="text-[14px] font-medium text-fg">ChatGPT Bridge</div>
            <StatusIndicator
              status={
                bridgeLabel === 'Verified'
                  ? 'connected'
                  : bridgeLabel === 'Verification failed'
                  ? 'error'
                  : bridgeLabel === 'Not initialized'
                  ? 'stopped'
                  : 'idle'
              }
              tone={
                bridgeLabel === 'Verified'
                  ? 'success'
                  : bridgeLabel === 'Verification failed'
                  ? 'error'
                  : bridgeLabel === 'Not initialized'
                  ? 'neutral'
                  : 'warning'
              }
              label={bridgeLabel}
            />
            <p className="text-[12px] text-fg-secondary">{bridgeSummary}</p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setDialogError(null);
              setVerifyDialogOpen(true);
            }}
            data-testid="connections-bridge-details-btn"
          >
            Details
          </Button>
        </div>

        {/* 3. Antigravity */}
        <div className="py-4 flex items-center justify-between gap-4" data-testid="connection-row-antigravity">
          <div className="min-w-0 space-y-1">
            <div className="text-[14px] font-medium text-fg">Antigravity</div>
            <StatusIndicator status={agyTone === 'success' ? 'ready' : agyTone === 'error' ? 'error' : agyTone === 'warning' ? 'idle' : 'stopped'} tone={agyTone} label={antigravity.label} />
            <p className="text-[12px] text-fg-secondary">
              Local CLI worker for executing coding and verification tasks.
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenAgents}
            data-testid="connections-antigravity-configure-btn"
          >
            Configure
          </Button>
        </div>
      </div>

      {/* Collapsible Advanced Connection Diagnostics */}
      <div>
        <button
          type="button"
          onClick={() => setAdvancedOpen((prev) => !prev)}
          aria-expanded={advancedOpen}
          className="inline-flex items-center gap-1.5 text-[12.5px] text-fg-secondary hover:text-fg cursor-pointer"
          data-testid="connections-advanced-toggle"
        >
          {advancedOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span>Advanced connection diagnostics</span>
        </button>

        {advancedOpen && (
          <div
            className="mt-3 rounded-[6px] border border-border-subtle bg-sidebar p-4 space-y-3 text-[12px]"
            data-testid="connections-advanced-panel"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-fg-secondary">Bridge root directory</span>
              <div className="flex items-center gap-2">
                {bridgeRaw?.bridgeRoot ? (
                  <CopyableMonoChip value={bridgeRaw.bridgeRoot} maxWidthClass="max-w-[300px]" />
                ) : (
                  <span className="text-fg-muted">Unavailable</span>
                )}
                {bridgeRaw?.bridgeRoot && window.knotApi?.bridge?.openDirectory && (
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<FolderOpen size={12} />}
                    onClick={() => void window.knotApi!.bridge.openDirectory(bridgeRaw.bridgeRoot)}
                  >
                    Open folder
                  </Button>
                )}
              </div>
            </div>

            {instructions?.allowedDirectoriesConfig && (
              <div className="space-y-1.5 pt-2 border-t border-border-subtle">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fg-secondary">Desktop Commander allowedDirectories</span>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={copiedKey === 'allowed' ? <Check size={12} /> : <Copy size={12} />}
                    onClick={() => void copy(instructions.allowedDirectoriesConfig, 'allowed')}
                    data-testid="copy-allowed-dirs-btn"
                  >
                    {copiedKey === 'allowed' ? 'Copied' : 'Copy JSON'}
                  </Button>
                </div>
                <pre className="p-2.5 rounded-[4px] bg-canvas border border-border-subtle font-mono text-[11px] text-fg-secondary overflow-x-auto">
                  {instructions.allowedDirectoriesConfig}
                </pre>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-subtle text-fg-secondary">
              <span className="tabular-nums">
                Watched sessions: {bridgeRaw?.watchedSessionsCount ?? 0} · Desktop Commander PID:{' '}
                {desktopCommanderRaw?.pid ?? 'none'}
              </span>
              <Button variant="ghost" size="sm" onClick={onOpenDiagnostics}>
                Open diagnostic logs
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Bridge Details & Verification Dialog */}
      <Dialog
        open={verifyDialogOpen}
        onClose={() => {
          setDialogError(null);
          setVerifyDialogOpen(false);
        }}
        title="ChatGPT Bridge Connection"
        description="Verify that ChatGPT can read and write to your selected session workspace."
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setDialogError(null);
                setVerifyDialogOpen(false);
              }}
            >
              Close
            </Button>
            {selectedProject && selectedSession && (bridgeLabel === 'Awaiting reply' || bridgeLabel === 'Verified') && (
              <Button
                variant="secondary"
                disabled={verifying}
                onClick={() => void handleStartVerifyTest(true)}
                data-testid="bridge-new-challenge-btn"
              >
                New challenge
              </Button>
            )}
            {selectedProject && selectedSession && (
              <Button
                variant="primary"
                loading={verifying}
                onClick={() => void handleStartVerifyTest(false)}
                data-testid="bridge-verify-connection-btn"
              >
                {bridgeLabel === 'Awaiting reply' ? 'Check response' : 'Verify connection'}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-4 text-[13px]">
          {dialogError && (
            <ErrorBanner message={dialogError} onDismiss={() => setDialogError(null)} />
          )}
          {projects.length > 0 && sessions.length > 0 ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-fg-secondary">Active session</span>
              <SessionSelector
                projects={projects}
                sessions={sessions}
                selectedProjectId={selectedProject?.id ?? null}
                selectedSessionId={selectedSession?.id ?? null}
                onSelectProject={(pid) => {
                  const p = projects.find((x) => x.id === pid);
                  const list = p ? sessionsByProject.get(p.id) || [] : [];
                  if (p && list[0]) {
                    setChallenge(null);
                    setDialogError(null);
                    onSelectSession(p, list[0]);
                  }
                }}
                onSelectSession={(sid) => {
                  const s = sessions.find((x) => x.id === sid);
                  if (selectedProject && s) {
                    setChallenge(null);
                    setDialogError(null);
                    onSelectSession(selectedProject, s);
                  }
                }}
              />
            </div>
          ) : (
            <p className="text-[12px] text-fg-muted">
              Open or create a project session first to test ChatGPT bridge delivery.
            </p>
          )}

          <div className="rounded-[6px] border border-border-subtle bg-sidebar p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-fg-secondary">Current status</span>
              <StatusIndicator
                status={
                  bridgeLabel === 'Verified'
                    ? 'connected'
                    : bridgeLabel === 'Verification failed'
                    ? 'error'
                    : bridgeLabel === 'Not initialized'
                    ? 'stopped'
                    : 'idle'
                }
                tone={
                  bridgeLabel === 'Verified'
                    ? 'success'
                    : bridgeLabel === 'Verification failed'
                    ? 'error'
                    : bridgeLabel === 'Not initialized'
                    ? 'neutral'
                    : 'warning'
                }
                label={bridgeLabel}
              />
            </div>
            {bridgeRaw?.lastVerifiedAt && (
              <div className="flex items-center justify-between text-[12px] text-fg-muted">
                <span>Last verified</span>
                <span className="tabular-nums">
                  {new Date(bridgeRaw.lastVerifiedAt).toLocaleString()}
                </span>
              </div>
            )}
          </div>

          {verifyPrompt && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-fg">Prompt to paste into ChatGPT</span>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={copiedKey === 'prompt' ? <Check size={12} /> : <Copy size={12} />}
                  onClick={() => void copy(verifyPrompt, 'prompt')}
                >
                  {copiedKey === 'prompt' ? 'Copied' : 'Copy prompt'}
                </Button>
              </div>
              <pre className="p-3 rounded-[6px] bg-canvas border border-border-subtle font-mono text-[11px] text-fg-secondary whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                {verifyPrompt}
              </pre>
            </div>
          )}
        </div>
      </Dialog>

      <StopProcessModal
        isOpen={stopModalOpen}
        isStopping={dcStopping}
        processDetails={{
          name: 'Desktop Commander Remote',
          processType: 'desktop_commander',
          state: desktopCommanderRaw?.state || 'Running',
          pid: desktopCommanderRaw?.pid ?? null,
        }}
        onConfirmStop={executeStopDc}
        onCancel={() => setStopModalOpen(false)}
      />
    </div>
  );
};
