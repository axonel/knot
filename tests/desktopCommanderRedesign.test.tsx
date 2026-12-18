import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { ConnectionsSettingsSection } from '../src/renderer/components/Settings/ConnectionsSettingsSection.js';
import { DiagnosticsSettingsSection } from '../src/renderer/components/Settings/DiagnosticsSettingsSection.js';
import { SystemStatusProvider } from '../src/renderer/hooks/useSystemStatus.js';
import { App } from '../src/renderer/App.js';
import type { ProcessStatusInfo, LogEntry } from '../src/shared/types.js';

function createFullMockKnotApi() {
  return {
    startDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    stopDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    getStatus: vi.fn().mockResolvedValue({
      state: 'Stopped' as const,
      connectionState: 'disconnected' as const,
      connectionVerified: false,
      pid: null,
      startedAt: null,
      stoppedAt: null,
      exitCode: null,
      errorMessage: null,
    }),
    getLogs: vi.fn().mockResolvedValue([]),
    clearLogs: vi.fn().mockResolvedValue(undefined),
    onStatusChange: vi.fn().mockReturnValue(vi.fn()),
    onLog: vi.fn().mockReturnValue(vi.fn()),
    projects: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'p-1', trustPolicy: 'approval_required' }),
      update: vi.fn().mockResolvedValue({ id: 'p-1' }),
      updateTrustPolicy: vi.fn().mockResolvedValue({ id: 'p-1' }),
      archive: vi.fn().mockResolvedValue({ id: 'p-1' }),
      unarchive: vi.fn().mockResolvedValue({ id: 'p-1' }),
      selectDirectory: vi.fn().mockResolvedValue('/mock/path'),
    },
    sessions: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 's-1', status: 'active' }),
      updateStatus: vi.fn().mockResolvedValue({ id: 's-1' }),
      updateTitle: vi.fn().mockResolvedValue({ id: 's-1' }),
    },
    messages: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockResolvedValue({ id: 'm-1' }),
    },
    tasks: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 't-1' }),
      updateStatus: vi.fn().mockResolvedValue({ id: 't-1' }),
    },
    events: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockResolvedValue({ id: 'e-1' }),
      getTaskTrace: vi.fn().mockResolvedValue(null),
      exportTaskTrace: vi.fn().mockResolvedValue(''),
    },
    bridge: {
      getStatus: vi.fn().mockResolvedValue({
        workspaceInitialized: false,
        bridgeRoot: '/tmp/bridge',
        exists: true,
        readable: true,
        writable: true,
        watcherActive: false,
        watchedSessionsCount: 0,
        watchedSessionIds: [],
        desktopCommanderRunning: false,
        mcpPermissionConfigured: true,
        handshakeState: 'not_configured',
        activeProjectId: null,
        activeSessionId: null,
        lastInboundMessage: null,
        lastOutboundMessage: null,
        activeChallenge: null,
      }),
      initSessionBridge: vi.fn().mockResolvedValue({}),
      sendMessage: vi.fn().mockResolvedValue({ id: 'msg-out' }),
      startConnectionTest: vi.fn().mockResolvedValue({ challengeId: 'test-challenge' }),
      openDirectory: vi.fn().mockResolvedValue(true),
      getInstructions: vi.fn().mockResolvedValue({
        bridgeRoot: '/tmp/bridge',
        sessionDir: '',
        inboxDir: '',
        outboxDir: '',
        allowedDirectoriesConfig: '{}',
        chatgptPrompt: '',
      }),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    antigravity: {
      detect: vi.fn().mockResolvedValue({
        installed: true,
        executablePath: '/usr/bin/agy',
        version: '1.5.0',
        supportedModes: ['default'],
        supportsStreaming: true,
        supportsResumption: true,
        readiness: 'ready',
      }),
      getStatus: vi.fn().mockResolvedValue({
        state: 'stopped',
        pid: null,
        sessionId: null,
        cliConversationId: null,
        workingDirectory: null,
        executionMode: 'default',
        model: null,
        effort: null,
        lastStartedAt: null,
        lastExitCode: null,
        currentTurnPending: false,
        capabilities: {
          installed: true,
          executablePath: '/usr/bin/agy',
          version: '1.5.0',
          supportedModes: ['default'],
          supportsStreaming: true,
          supportsResumption: true,
          readiness: 'ready',
        },
      }),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
      interrupt: vi.fn().mockResolvedValue(undefined),
      resume: vi.fn().mockResolvedValue(undefined),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      getHistory: vi.fn().mockResolvedValue([]),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    orchestration: {
      approveTask: vi.fn().mockResolvedValue({ id: 't-1', status: 'queued', approvalStatus: 'approved' }),
      rejectTask: vi.fn().mockResolvedValue({ id: 't-1', status: 'cancelled', approvalStatus: 'rejected' }),
      cancelTask: vi.fn().mockResolvedValue({ id: 't-1', status: 'cancelled' }),
      retryTask: vi.fn().mockResolvedValue({ id: 't-1', status: 'queued', retryCount: 1 }),
      listTasks: vi.fn().mockResolvedValue([]),
      listQueued: vi.fn().mockResolvedValue([]),
      getRunningTask: vi.fn().mockResolvedValue(null),
      dispatchNext: vi.fn().mockResolvedValue(null),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    git: {
      getRepoStatus: vi.fn().mockResolvedValue(null),
      getTaskDiff: vi.fn().mockResolvedValue(null),
      getFileDiff: vi.fn().mockResolvedValue(null),
    },
    context: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'doc-1' }),
      update: vi.fn().mockResolvedValue({ id: 'doc-1' }),
      archive: vi.fn().mockResolvedValue(true),
      restore: vi.fn().mockResolvedValue(true),
      getRevisions: vi.fn().mockResolvedValue([]),
      getRevision: vi.fn().mockResolvedValue(null),
      listConflicts: vi.fn().mockResolvedValue([]),
      resolveConflict: vi.fn().mockResolvedValue(undefined),
      getHandoff: vi.fn().mockResolvedValue(null),
      getManifest: vi.fn().mockResolvedValue(null),
    },
    reliability: {
      getDiagnostics: vi.fn().mockResolvedValue({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: { available: true, path: ':memory:', version: 8, walMode: true, busyTimeout: 5000 },
        bridge: { status: 'watching', activeWatchersCount: 0, watchedPaths: [], pendingInboundCount: 0, rejectedCount: 0 },
        orchestration: { activeProcessesCount: 0, runningTasksCount: 0, queuedTasksCount: 0, awaitingApprovalCount: 0, interruptedTasksCount: 0, pendingResultsPublicationCount: 0 },
        reconciliation: { lastReconciliationAt: new Date().toISOString(), lastDurationMs: 2, issuesDetectedTotal: 0, issuesRepairedTotal: 0 },
      }),
      reconcile: vi.fn().mockResolvedValue({
        id: 'r-1',
        reconciledAt: new Date().toISOString(),
        durationMs: 2,
        tasksReconciled: 0,
        bridgeFilesReconciled: 0,
        contextDocsReconciled: 0,
        resultsReconciled: 0,
        issuesDetected: 0,
        issuesRepaired: 0,
        details: {
          interruptedTasksRecovered: [],
          archivedTasksCancelled: [],
          missedBridgeMessagesProcessed: [],
          reMaterializedContextFiles: [],
          contextDriftConflictsDetected: [],
          reMaterializedResultFiles: [],
          errors: [],
        },
      }),
    },
  };
}

describe('Desktop Commander Management in Centralized Settings', () => {
  let mockStatus: ProcessStatusInfo;
  let statusCallback: (status: ProcessStatusInfo) => void;
  let logCallback: (log: LogEntry) => void;

  beforeEach(() => {
    window.localStorage.clear();
    mockStatus = {
      state: 'Stopped',
      connectionState: 'disconnected',
      connectionVerified: false,
      pid: null,
      startedAt: null,
      stoppedAt: null,
      exitCode: null,
      errorMessage: null,
    };

    const baseMock = createFullMockKnotApi();
    window.knotApi = {
      ...baseMock,
      getStatus: vi.fn().mockImplementation(() => Promise.resolve(mockStatus)),
      getLogs: vi.fn().mockResolvedValue([]),
      clearLogs: vi.fn().mockResolvedValue(undefined),
      onStatusChange: vi.fn().mockImplementation((cb) => {
        statusCallback = cb;
        return vi.fn();
      }),
      onLog: vi.fn().mockImplementation((cb) => {
        logCallback = cb;
        return vi.fn();
      }),
    } as any;
  });

  it('renders Desktop Commander row in Connections with accurate Stopped/Unverified/Connected states and Stop confirmation', async () => {
    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <ConnectionsSettingsSection
          projects={[]}
          sessionsByProject={new Map()}
          selectedProject={null}
          selectedSession={null}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onOpenAgents={vi.fn()}
          onOpenDiagnostics={vi.fn()}
        />
      </SystemStatusProvider>
    );

    const commanderRow = await screen.findByTestId('connection-row-commander');
    expect(commanderRow).toHaveTextContent('Desktop Commander');
    expect(commanderRow).toHaveTextContent('Stopped');
    expect(screen.getByTestId('connections-dc-start-btn')).toBeInTheDocument();

    // Running but unverified must NOT claim Connected
    act(() => {
      statusCallback({
        state: 'Running',
        connectionState: 'unverified',
        connectionVerified: false,
        pid: 24680,
        startedAt: new Date().toISOString(),
        stoppedAt: null,
        exitCode: null,
        errorMessage: null,
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('connection-row-commander')).toHaveTextContent('Running — unverified');
    });

    // Verified transition updates to Connected
    act(() => {
      statusCallback({
        state: 'Running',
        connectionState: 'connected',
        connectionVerified: true,
        pid: 24680,
        startedAt: new Date().toISOString(),
        stoppedAt: null,
        exitCode: null,
        errorMessage: null,
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('connection-row-commander')).toHaveTextContent('Connected');
      expect(screen.getByTestId('connections-dc-stop-btn')).toBeInTheDocument();
    });

    // Expand advanced diagnostics to verify PID display
    fireEvent.click(screen.getByTestId('connections-advanced-toggle'));
    expect(screen.getByTestId('connections-advanced-panel')).toHaveTextContent('24680');

    // Stop confirmation modal still guards stopping Desktop Commander
    fireEvent.click(screen.getByTestId('connections-dc-stop-btn'));

    await waitFor(() => {
      expect(screen.getByText('Confirm process stop')).toBeInTheDocument();
      expect(screen.getByTestId('confirm-stop-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('confirm-stop-btn'));

    await waitFor(() => {
      expect(window.knotApi?.stopDesktopCommander).toHaveBeenCalledTimes(1);
    });
  });

  it('does NOT expose static decorative architecture cards in Connections settings', async () => {
    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <ConnectionsSettingsSection
          projects={[]}
          sessionsByProject={new Map()}
          selectedProject={null}
          selectedSession={null}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onOpenAgents={vi.fn()}
          onOpenDiagnostics={vi.fn()}
        />
      </SystemStatusProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 2, name: 'Connections' })).toBeInTheDocument();
    });

    expect(screen.queryByText('Multi-Agent Architecture')).not.toBeInTheDocument();
    expect(screen.queryByText('Process Isolation')).not.toBeInTheDocument();
    expect(screen.queryByText('Log Sanitization')).not.toBeInTheDocument();
  });

  it('streams sanitized logs with level filters and Clear in Diagnostics settings', async () => {
    render(<DiagnosticsSettingsSection />);

    await waitFor(() => {
      expect(screen.getByTestId('diagnostics-log-viewer')).toBeInTheDocument();
      expect(screen.getByText('No matching log entries.')).toBeInTheDocument();
    });

    act(() => {
      logCallback({
        id: 'log-1',
        timestamp: new Date().toISOString(),
        level: 'stdout',
        message: 'Desktop Commander Remote listening on port 8080',
      });
      logCallback({
        id: 'log-2',
        timestamp: new Date().toISOString(),
        level: 'stderr',
        message: 'Experimental warning: feature enabled',
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Desktop Commander Remote listening on port 8080')).toBeInTheDocument();
      expect(screen.getByText('Experimental warning: feature enabled')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Errors' }));
    await waitFor(() => {
      expect(screen.queryByText('Desktop Commander Remote listening on port 8080')).not.toBeInTheDocument();
      expect(screen.getByText('Experimental warning: feature enabled')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Output' }));
    await waitFor(() => {
      expect(screen.getByText('Desktop Commander Remote listening on port 8080')).toBeInTheDocument();
      expect(screen.queryByText('Experimental warning: feature enabled')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'All' }));
    await waitFor(() => {
      expect(screen.getByText('Desktop Commander Remote listening on port 8080')).toBeInTheDocument();
      expect(screen.getByText('Experimental warning: feature enabled')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await waitFor(() => {
      expect(window.knotApi?.clearLogs).toHaveBeenCalledTimes(1);
    });
  });

  it('navigates from App sidebar Settings into Connections without legacy architecture cards', async () => {
    render(<App />);

    const settingsBtn = await screen.findByTestId('sidebar-settings-btn');
    fireEvent.click(settingsBtn);

    const connNavBtn = await screen.findByTestId('settings-nav-connections');
    fireEvent.click(connNavBtn);

    await waitFor(() => {
      expect(screen.getByTestId('settings-view')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'Connections' })).toBeInTheDocument();
      expect(screen.getByTestId('connection-row-commander')).toBeInTheDocument();
      expect(screen.queryByText('Multi-Agent Architecture')).not.toBeInTheDocument();
    });
  });
});
