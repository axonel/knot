import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { App } from '../src/renderer/App.js';
import { ConnectionsSettingsSection } from '../src/renderer/components/Settings/ConnectionsSettingsSection.js';
import { UnifiedSidebar } from '../src/renderer/components/Workspace/UnifiedSidebar.js';
import { UnifiedComposer } from '../src/renderer/components/Workspace/UnifiedComposer.js';
import { SystemStatusProvider } from '../src/renderer/hooks/useSystemStatus.js';
import type { BridgeStatusInfo, Project, Session } from '../src/shared/types.js';

const mockProjects: Project[] = [
  {
    id: 'proj-1',
    name: 'Knot Workstation Core',
    repositoryPath: '/home/user/projects/knot',
    repositoryRemote: null,
    trustPolicy: 'approval_required',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    archivedAt: null,
  },
];

const mockSessions: Session[] = [
  {
    id: 'sess-1',
    projectId: 'proj-1',
    title: 'Main Planning Session',
    status: 'active',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    lastActivityAt: '2026-01-01T00:00:00Z',
    startedAt: '2026-01-01T00:00:00Z',
    endedAt: null,
    metadata: null,
  },
  {
    id: 'sess-2',
    projectId: 'proj-1',
    title: 'Secondary Session',
    status: 'completed',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    lastActivityAt: '2026-01-01T00:00:00Z',
    startedAt: '2026-01-01T00:00:00Z',
    endedAt: null,
    metadata: null,
  },
];

function createFullMockKnotApi() {
  const mockStatus: BridgeStatusInfo = {
    workspaceInitialized: true,
    bridgeRoot: '/home/user/.local/share/knot/bridge',
    exists: true,
    readable: true,
    writable: true,
    watcherActive: true,
    watchedSessionsCount: 2,
    watchedSessionIds: ['sess-1', 'sess-2'],
    desktopCommanderRunning: true,
    mcpPermissionConfigured: true,
    handshakeState: 'verified',
    activeProjectId: 'proj-1',
    activeSessionId: 'sess-1',
    lastInboundMessage: null,
    lastOutboundMessage: null,
    unreadResultsCount: 1,
    lastVerifiedAt: new Date().toISOString(),
    activeChallenge: null,
  };

  return {
    startDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    stopDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    getStatus: vi.fn().mockResolvedValue({
      state: 'Running' as const,
      connectionState: 'connected' as const,
      connectionVerified: true,
      pid: 4120,
      startedAt: new Date().toISOString(),
      stoppedAt: null,
      exitCode: null,
      errorMessage: null,
    }),
    getLogs: vi.fn().mockResolvedValue([]),
    clearLogs: vi.fn().mockResolvedValue(undefined),
    onStatusChange: vi.fn().mockReturnValue(vi.fn()),
    onLog: vi.fn().mockReturnValue(vi.fn()),
    projects: {
      list: vi.fn().mockResolvedValue(mockProjects),
      get: vi.fn().mockResolvedValue(mockProjects[0]),
      create: vi.fn().mockResolvedValue(mockProjects[0]),
      update: vi.fn().mockResolvedValue(mockProjects[0]),
      updateTrustPolicy: vi.fn().mockResolvedValue(mockProjects[0]),
      archive: vi.fn().mockResolvedValue(mockProjects[0]),
      unarchive: vi.fn().mockResolvedValue(mockProjects[0]),
      selectDirectory: vi.fn().mockResolvedValue('/mock/path'),
    },
    sessions: {
      list: vi.fn().mockResolvedValue(mockSessions),
      get: vi.fn().mockResolvedValue(mockSessions[0]),
      create: vi.fn().mockResolvedValue(mockSessions[0]),
      updateStatus: vi.fn().mockResolvedValue(mockSessions[0]),
      updateTitle: vi.fn().mockResolvedValue(mockSessions[0]),
    },
    messages: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockResolvedValue({ id: 'msg-4' }),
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
    },
    bridge: {
      getStatus: vi.fn().mockResolvedValue(mockStatus),
      initSessionBridge: vi.fn().mockResolvedValue({
        projectDir: '/home/user/.local/share/knot/bridge/projects/proj-1',
        sessionDir: '/home/user/.local/share/knot/bridge/sessions/sess-1',
        inboxDir: '/home/user/.local/share/knot/bridge/sessions/sess-1/inbox',
        processedDir: '/home/user/.local/share/knot/bridge/sessions/sess-1/processed',
        rejectedDir: '/home/user/.local/share/knot/bridge/sessions/sess-1/rejected',
        outboxDir: '/home/user/.local/share/knot/bridge/sessions/sess-1/outbox',
        conversationFile: '/home/user/.local/share/knot/bridge/sessions/sess-1/conversation.md',
      }),
      sendMessage: vi.fn().mockResolvedValue({
        id: 'msg-out-new',
        sessionId: 'sess-1',
        sender: 'user',
        recipient: 'chatgpt',
        messageType: 'message',
        contentMarkdown: 'Prompt',
        sequence: 4,
        correlationId: null,
        createdAt: new Date().toISOString(),
      }),
      startConnectionTest: vi.fn().mockResolvedValue({
        challengeId: 'chal-999-abc',
        instructions: 'Test handshake prompt for ChatGPT',
        outboxFilePath: '/mock/outbox/handshake_chal.json',
        inboxExpectedFilePath: '/mock/inbox/handshake_resp.json',
        expiresAt: new Date(Date.now() + 300000).toISOString(),
      }),
      openDirectory: vi.fn().mockResolvedValue(true),
      getInstructions: vi.fn().mockResolvedValue({
        bridgeRoot: '/home/user/.local/share/knot/bridge',
        sessionDir: '/home/user/.local/share/knot/bridge/sessions/sess-1',
        inboxDir: '/home/user/.local/share/knot/bridge/sessions/sess-1/inbox',
        outboxDir: '/home/user/.local/share/knot/bridge/sessions/sess-1/outbox',
        allowedDirectoriesConfig: '{"allowedDirectories":["/home/user/.local/share/knot/bridge"]}',
        chatgptPrompt: 'Prompt',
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
        sessionId: 'sess-1',
        state: 'ready',
        pid: null,
        cliConversationId: null,
        workingDirectory: '/home/user/projects/knot',
        executionMode: 'default',
        model: null,
        effort: null,
        lastStartedAt: null,
        lastExitCode: null,
        capabilities: {
          installed: true,
          executablePath: '/usr/bin/agy',
          version: '1.5.0',
          supportedModes: ['default'],
          supportsStreaming: true,
          supportsResumption: true,
          readiness: 'ready',
        },
        currentTurnPending: false,
      }),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    orchestration: {
      approveTask: vi.fn().mockResolvedValue({ success: true }),
      rejectTask: vi.fn().mockResolvedValue({ success: true }),
      cancelTask: vi.fn().mockResolvedValue({ success: true }),
      retryTask: vi.fn().mockResolvedValue({ success: true }),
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
      listConflicts: vi.fn().mockResolvedValue([]),
    },
  };
}

describe('ChatGPT Bridge Management in Phase 6 Settings & Workspace', () => {
  let mockApi: ReturnType<typeof createFullMockKnotApi>;

  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mockApi = createFullMockKnotApi();
    (window as unknown as { knotApi: typeof mockApi }).knotApi = mockApi;
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it('1. renders unified sidebar at requested width with Settings entry', () => {
    const { container } = render(
      <UnifiedSidebar
        projects={[]}
        sessionsByProject={new Map()}
        tasksBySession={new Map()}
        selectedProjectId={null}
        selectedSessionId={null}
        isSettingsView={false}
        width={232}
        searchOpen={false}
        onToggleSearch={vi.fn()}
        onResizeStart={vi.fn()}
        onSelectSession={vi.fn()}
        onCreateProject={vi.fn()}
        onCreateSession={vi.fn()}
        onArchiveProject={vi.fn()}
        onManageProjects={vi.fn()}
        onOpenSettings={vi.fn()}
      />
    );

    const aside = container.querySelector('aside');
    expect(aside).toHaveStyle({ width: '232px' });
    expect(screen.getByText('Projects')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar-settings-btn')).toHaveTextContent('Settings');
  });

  it('2. opens centralized Settings when clicking Settings in sidebar', () => {
    const onOpenSettings = vi.fn();
    render(
      <UnifiedSidebar
        projects={[]}
        sessionsByProject={new Map()}
        tasksBySession={new Map()}
        selectedProjectId={null}
        selectedSessionId={null}
        isSettingsView={true}
        width={232}
        searchOpen={false}
        onToggleSearch={vi.fn()}
        onResizeStart={vi.fn()}
        onSelectSession={vi.fn()}
        onCreateProject={vi.fn()}
        onCreateSession={vi.fn()}
        onArchiveProject={vi.fn()}
        onManageProjects={vi.fn()}
        onOpenSettings={onOpenSettings}
      />
    );
    fireEvent.click(screen.getByTestId('sidebar-settings-btn'));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('3. renders ChatGPT Bridge row in Connections settings with Verified status and Details action', async () => {
    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <ConnectionsSettingsSection
          projects={mockProjects}
          sessionsByProject={new Map([['proj-1', mockSessions]])}
          selectedProject={mockProjects[0]}
          selectedSession={mockSessions[0]}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onOpenAgents={vi.fn()}
          onOpenDiagnostics={vi.fn()}
        />
      </SystemStatusProvider>
    );

    const row = await screen.findByTestId('connection-row-bridge');
    expect(row).toHaveTextContent('ChatGPT Bridge');
    await waitFor(() => {
      expect(row).toHaveTextContent('Verified');
    });
    expect(screen.getByTestId('connections-bridge-details-btn')).toBeInTheDocument();
  });

  it('4. expands Advanced connection diagnostics with Bridge root, Open folder, and Copy allowedDirectories', async () => {
    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <ConnectionsSettingsSection
          projects={mockProjects}
          sessionsByProject={new Map([['proj-1', mockSessions]])}
          selectedProject={mockProjects[0]}
          selectedSession={mockSessions[0]}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onOpenAgents={vi.fn()}
          onOpenDiagnostics={vi.fn()}
        />
      </SystemStatusProvider>
    );

    fireEvent.click(await screen.findByTestId('connections-advanced-toggle'));

    await waitFor(() => {
      const panel = screen.getByTestId('connections-advanced-panel');
      expect(panel).toHaveTextContent('/home/user/.local/share/knot/bridge');
      expect(panel).toHaveTextContent('Watched sessions: 2');
      expect(panel).toHaveTextContent('Desktop Commander PID: 4120');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Open folder' }));
    expect(mockApi.bridge.openDirectory).toHaveBeenCalledWith('/home/user/.local/share/knot/bridge');

    fireEvent.click(screen.getByTestId('copy-allowed-dirs-btn'));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      '{"allowedDirectories":["/home/user/.local/share/knot/bridge"]}'
    );
  });

  it('5. opens ChatGPT Bridge verification dialog, runs challenge test, and copies prompt', async () => {
    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <ConnectionsSettingsSection
          projects={mockProjects}
          sessionsByProject={new Map([['proj-1', mockSessions]])}
          selectedProject={mockProjects[0]}
          selectedSession={mockSessions[0]}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onOpenAgents={vi.fn()}
          onOpenDiagnostics={vi.fn()}
        />
      </SystemStatusProvider>
    );

    fireEvent.click(await screen.findByTestId('connections-bridge-details-btn'));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('ChatGPT Bridge Connection')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('bridge-verify-connection-btn'));

    await waitFor(() => {
      expect(mockApi.bridge.initSessionBridge).toHaveBeenCalledWith('proj-1', 'sess-1');
      expect(mockApi.bridge.startConnectionTest).toHaveBeenCalledWith('proj-1', 'sess-1');
      expect(screen.getByText('Test handshake prompt for ChatGPT')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Copy prompt' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Test handshake prompt for ChatGPT');
  });

  it('6. handles outbound instruction submission via UnifiedComposer without duplicate loss', async () => {
    const onSend = vi.fn().mockResolvedValue(true);
    render(
      <UnifiedComposer
        recipient="chatgpt"
        onRecipientChange={vi.fn()}
        onSend={onSend}
        onCancelExecution={vi.fn()}
        isSending={false}
        hasActiveExecution={false}
      />
    );

    const input = screen.getByTestId('composer-input');
    const sendBtn = screen.getByTestId('composer-send-btn');
    expect(sendBtn).toBeDisabled();

    fireEvent.change(input, { target: { value: 'New prompt for ChatGPT to analyze tests' } });
    expect(sendBtn).toBeEnabled();

    await act(async () => {
      fireEvent.click(sendBtn);
    });

    expect(onSend).toHaveBeenCalledWith('New prompt for ChatGPT to analyze tests', 'chatgpt');
  });

  it('7. navigates cleanly to Connections from App shell Settings entry', async () => {
    render(<App />);

    fireEvent.click(await screen.findByTestId('sidebar-settings-btn'));
    fireEvent.click(await screen.findByTestId('settings-nav-connections'));

    await waitFor(() => {
      expect(screen.getByTestId('settings-view')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'Connections' })).toBeInTheDocument();
      expect(screen.getByTestId('connection-row-bridge')).toBeInTheDocument();
    });
  });

  it('8. checks existing challenge via Check response and allows explicit New challenge when awaiting reply', async () => {
    const baseBridgeStatus = await mockApi.bridge.getStatus();
    mockApi.bridge.getStatus.mockResolvedValue({
      ...baseBridgeStatus,
      handshakeState: 'awaiting_response',
      activeChallenge: {
        id: 'ch-id-1',
        challengeId: 'knot-challenge-11111111',
        projectId: 'proj-1',
        sessionId: 'sess-1',
        outboxFilePath: '/mock/outbox/handshake-knot-challenge-11111111.md',
        inboxExpectedFilePath: '/mock/inbox/handshake-knot-challenge-11111111.md',
        instructions: 'Existing challenge prompt',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
        status: 'pending',
      },
    });

    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <ConnectionsSettingsSection
          projects={mockProjects}
          sessionsByProject={new Map([['proj-1', mockSessions]])}
          selectedProject={mockProjects[0]}
          selectedSession={mockSessions[0]}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onOpenAgents={vi.fn()}
          onOpenDiagnostics={vi.fn()}
        />
      </SystemStatusProvider>
    );

    fireEvent.click(await screen.findByTestId('connections-bridge-details-btn'));

    const checkBtn = await screen.findByTestId('bridge-verify-connection-btn');
    expect(checkBtn).toHaveTextContent('Check response');

    const newChallengeBtn = screen.getByTestId('bridge-new-challenge-btn');
    expect(newChallengeBtn).toHaveTextContent('New challenge');

    fireEvent.click(checkBtn);
    await waitFor(() => {
      expect(mockApi.bridge.startConnectionTest).toHaveBeenCalledWith('proj-1', 'sess-1');
    });

    fireEvent.click(newChallengeBtn);
    await waitFor(() => {
      expect(mockApi.bridge.startConnectionTest).toHaveBeenCalledWith('proj-1', 'sess-1', {
        forceNew: true,
      });
    });
  });
});
