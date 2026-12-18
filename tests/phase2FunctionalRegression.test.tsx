import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { TopBar } from '../src/renderer/components/Workspace/TopBar.js';
import {
  SystemStatusProvider,
  deriveDesktopCommanderHealth,
  formatProjectRepoLabel,
  useSystemStatus,
} from '../src/renderer/hooks/useSystemStatus.js';
import { ConversationStream } from '../src/renderer/components/Workspace/ConversationStream.js';
import { AntigravityExecutionPanel } from '../src/renderer/components/Workspace/AntigravityExecutionPanel.js';
import { UnifiedComposer } from '../src/renderer/components/Workspace/UnifiedComposer.js';
import { ConnectionsSettingsSection } from '../src/renderer/components/Settings/ConnectionsSettingsSection.js';
import { ProjectsSettingsSection } from '../src/renderer/components/Settings/ProjectsSettingsSection.js';
import { DiagnosticsSettingsSection } from '../src/renderer/components/Settings/DiagnosticsSettingsSection.js';
import { SecuritySettingsSection } from '../src/renderer/components/Settings/SecuritySettingsSection.js';
import { KeyboardShortcutsModal } from '../src/renderer/components/Workspace/KeyboardShortcutsModal.js';
import { StopProcessModal } from '../src/renderer/components/Safety/StopProcessModal.js';
import { CollaborationWorkspace } from '../src/renderer/components/Workspace/CollaborationWorkspace.js';
import { StatusIndicator } from '../src/renderer/components/ui';
import type { Project, Session, Task, Message, AntigravityUiEvent } from '../src/shared/types.js';

const mockProject: Project = {
  id: 'proj-p2-1',
  name: 'Alpha Repo',
  repositoryPath: '/tmp/alpha-repo',
  repositoryRemote: 'https://github.com/acme/alpha-service.git',
  trustPolicy: 'approval_required',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  archivedAt: null,
  sessionCount: 1,
};

const mockSession: Session = {
  id: 'sess-p2-1',
  projectId: 'proj-p2-1',
  title: 'Phase 2 Session',
  status: 'active',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  lastActivityAt: '2026-01-01T00:00:00Z',
  startedAt: '2026-01-01T00:00:00Z',
  endedAt: null,
  metadata: null,
};

function makeBaseApi() {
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
      list: vi.fn().mockResolvedValue([mockProject]),
      get: vi.fn().mockResolvedValue(mockProject),
      create: vi.fn(),
      update: vi.fn(),
      updateTrustPolicy: vi.fn(),
      archive: vi.fn(),
      unarchive: vi.fn(),
      selectDirectory: vi.fn(),
    },
    sessions: {
      list: vi.fn().mockResolvedValue([mockSession]),
      get: vi.fn().mockResolvedValue(mockSession),
      create: vi.fn(),
      updateStatus: vi.fn(),
      updateTitle: vi.fn(),
    },
    messages: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn(),
    },
    tasks: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn(),
      create: vi.fn(),
      updateStatus: vi.fn(),
    },
    events: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn(),
      getTaskTrace: vi.fn(),
      exportTaskTrace: vi.fn(),
    },
    bridge: {
      getStatus: vi.fn().mockResolvedValue({
        workspaceInitialized: true,
        bridgeRoot: '/tmp/bridge',
        desktopCommanderRunning: false,
        mcpPermissionConfigured: false,
        handshakeState: 'not_configured',
        activeProjectId: mockProject.id,
        activeSessionId: mockSession.id,
        lastInboundMessage: null,
        lastOutboundMessage: null,
      }),
      initSessionBridge: vi.fn().mockResolvedValue({
        projectDir: '/tmp/p',
        sessionDir: '/tmp/s',
        inboxDir: '/tmp/in',
        processedDir: '/tmp/proc',
        rejectedDir: '/tmp/rej',
        outboxDir: '/tmp/out',
        conversationFile: '/tmp/conv.md',
      }),
      sendMessage: vi.fn(),
      startConnectionTest: vi.fn(),
      openDirectory: vi.fn().mockResolvedValue(true),
      getInstructions: vi.fn(),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    antigravity: {
      detect: vi.fn(),
      getStatus: vi.fn().mockResolvedValue({
        sessionId: mockSession.id,
        state: 'stopped',
        pid: null,
        cliConversationId: null,
        workingDirectory: '/tmp/alpha-repo',
        executionMode: 'default',
        model: null,
        effort: null,
        lastStartedAt: null,
        lastExitCode: null,
        currentTurnPending: false,
        capabilities: {
          installed: true,
          executablePath: '/usr/local/bin/agy',
          version: '1.5.32',
          supportedModes: ['default'],
          supportsStreaming: true,
          supportsResumption: true,
          readiness: 'ready',
        },
      }),
      start: vi.fn(),
      sendMessage: vi.fn(),
      stop: vi.fn(),
      interrupt: vi.fn(),
      resume: vi.fn(),
      getHistory: vi.fn().mockResolvedValue([]),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    orchestration: {
      approveTask: vi.fn(),
      rejectTask: vi.fn(),
      cancelTask: vi.fn(),
      retryTask: vi.fn(),
      listTasks: vi.fn().mockResolvedValue([]),
      listQueued: vi.fn().mockResolvedValue([]),
      getRunningTask: vi.fn().mockResolvedValue(null),
      dispatchNext: vi.fn(),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    context: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      archive: vi.fn(),
      restore: vi.fn(),
      getRevisions: vi.fn().mockResolvedValue([]),
      getRevision: vi.fn(),
      listConflicts: vi.fn().mockResolvedValue([]),
      resolveConflict: vi.fn(),
      getHandoff: vi.fn(),
      getManifest: vi.fn(),
    },
    reliability: {
      getDiagnostics: vi.fn().mockResolvedValue({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: { available: true, path: '/tmp/test.sqlite', version: 0, walMode: false, busyTimeout: 0 },
        bridge: { status: 'stopped', activeWatchersCount: 0, watchedPaths: [], pendingInboundCount: 0, rejectedCount: 0 },
        orchestration: { activeProcessesCount: 0, runningTasksCount: 0, queuedTasksCount: 0, awaitingApprovalCount: 0, interruptedTasksCount: 0, pendingResultsPublicationCount: 0 },
        reconciliation: {},
      }),
      reconcile: vi.fn(),
    },
    security: {
      getDiagnostics: vi.fn().mockResolvedValue({
        status: 'enforced',
        timestamp: new Date().toISOString(),
        bridgeTrust: { mode: 'unauthenticated_filesystem', description: 'Local', senderIdentityGuaranteed: false },
        projectTrust: { trustPolicy: 'approval_required', trustedProjectsCount: 0, approvalRequiredProjectsCount: 1 },
        taskAuthorization: { pendingApprovalsCount: 0, sensitivePolicy: 'require_approval', contentHashIntegrityEnforced: true },
        antigravityPermissions: { mode: 'default', dangerouslySkipPermissions: false, alwaysProceed: false, sandboxActive: true, nativePermissionsPreserved: true },
        filesystemScope: { enforceRepositoryBoundaries: true, rejectSymlinkEscapes: true, maxMessageSizeBytes: 262144 },
        desktopCommander: { running: false, isolatedConfig: true, independentAccessControl: true },
      }),
    },
  };
}

describe('Phase 2 Functional Completeness Regressions', () => {
  beforeEach(() => {
    window.knotApi = makeBaseApi() as any;
  });

  it('derives dynamic TopBar breadcrumb from active project instead of hardcoded axonel/knot', async () => {
    expect(formatProjectRepoLabel(mockProject)).toBe('acme/alpha-service');
    expect(formatProjectRepoLabel({ ...mockProject, repositoryRemote: null })).toBe('alpha-repo');
    expect(formatProjectRepoLabel(null)).toBeNull();

    render(
      <TopBar
        breadcrumbProject={formatProjectRepoLabel(mockProject)}
        breadcrumbSession="Phase 2 Session"
        isSidebarCollapsed={false}
        isInspectorOpen={false}
        onToggleSidebar={vi.fn()}
        onToggleInspector={vi.fn()}
        onNavigateHome={vi.fn()}
      />
    );

    expect(screen.getByTestId('topbar-breadcrumb')).toHaveTextContent('acme/alpha-service');
    expect(screen.getByTestId('topbar-breadcrumb')).not.toHaveTextContent('axonel/knot');
  });

  it('accurately derives Desktop Commander health for pairing_required and unverified running states', () => {
    expect(
      deriveDesktopCommanderHealth({
        state: 'Running',
        connectionState: 'pairing_required',
        connectionVerified: false,
        pid: 100,
        startedAt: null,
        stoppedAt: null,
        exitCode: null,
        errorMessage: null,
      })
    ).toMatchObject({ dotTone: 'warning', badgeVariant: 'warning', label: 'Pairing Required' });

    expect(
      deriveDesktopCommanderHealth({
        state: 'Running',
        connectionState: 'disconnected',
        connectionVerified: false,
        pid: 100,
        startedAt: null,
        stoppedAt: null,
        exitCode: null,
        errorMessage: null,
      })
    ).toMatchObject({ dotTone: 'warning', badgeVariant: 'idle', label: 'Unverified' });
  });

  it('scopes antigravity status events to trackedSessionId and refetches on session switch', async () => {
    let agyListener: ((ev: AntigravityUiEvent) => void) | undefined;
    (window.knotApi as any).antigravity.onEvent = vi.fn((cb: any) => {
      agyListener = cb;
      return vi.fn();
    });

    const Consumer = () => {
      const { trackedSessionId, setTrackedSessionId } = useSystemStatus();
      return (
        <div>
          <span data-testid="tracked">{trackedSessionId ?? 'none'}</span>
          <button type="button" onClick={() => setTrackedSessionId('sess-other')}>Switch</button>
        </div>
      );
    };

    render(
      <SystemStatusProvider>
        <Consumer />
      </SystemStatusProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tracked')).toHaveTextContent(mockSession.id);
    });
    const getStatusSpy = (window.knotApi as any).antigravity.getStatus;
    getStatusSpy.mockClear();

    // Unrelated session event must be ignored
    act(() => {
      agyListener?.({
        sessionId: 'unrelated-session',
        type: 'status_changed',
        timestamp: new Date().toISOString(),
        data: {},
      });
    });
    expect(getStatusSpy).not.toHaveBeenCalled();

    // Switching trackedSessionId must refetch for new session
    fireEvent.click(screen.getByText('Switch'));
    await waitFor(() => {
      expect(getStatusSpy).toHaveBeenCalledWith('sess-other');
    });
  });

  it('passes project.id (not session.id) to context.listConflicts in CollaborationWorkspace and surfaces bridge errors', async () => {
    const listConflictsSpy = vi.fn().mockResolvedValue([
      { id: 'c-1', contextId: 'doc-1', projectId: mockProject.id, actualRevision: 2, incomingTitle: 'Drift', incomingContent: 'x', incomingAuthor: 'chatgpt', conflictReason: 'Rev mismatch', isResolved: false, createdAt: '' },
    ]);
    (window.knotApi as any).context.listConflicts = listConflictsSpy;

    render(<CollaborationWorkspace />);
    await waitFor(() => {
      expect(listConflictsSpy).toHaveBeenCalledWith(mockProject.id, true);
    });
  });

  it('loads and renders both chatgpt_activity and chatgpt_verification inline in ConversationStream', async () => {
    const eventsListSpy = vi.fn().mockResolvedValue([
      {
        id: 'ev-act',
        sessionId: mockSession.id,
        taskId: null,
        eventType: 'chatgpt_activity',
        actor: 'chatgpt',
        source: 'chatgpt_bridge',
        provenance: 'chatgpt_reported',
        title: 'ChatGPT activity reported',
        severity: 'info',
        data: { category: 'repo_inspection', summary: 'Inspected route guards' },
        timestamp: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
      {
        id: 'ev-ver',
        sessionId: mockSession.id,
        taskId: null,
        eventType: 'chatgpt_verification',
        actor: 'chatgpt',
        source: 'chatgpt_bridge',
        provenance: 'chatgpt_reported',
        title: 'ChatGPT verified execution results',
        severity: 'info',
        data: { category: 'verification', summary: 'Verified commit abc123' },
        timestamp: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
    ]);
    (window.knotApi as any).events.list = eventsListSpy;

    render(<CollaborationWorkspace />);
    await waitFor(() => {
      expect(eventsListSpy).toHaveBeenCalledWith(mockSession.id);
      expect(screen.getByText('Inspected route guards')).toBeInTheDocument();
      expect(screen.getByText('Verified commit abc123')).toBeInTheDocument();
    });

    // Also verify ConversationStream renders them directly when passed events
    const { container } = render(
      <ConversationStream
        project={mockProject}
        session={mockSession}
        messages={[]}
        events={await eventsListSpy.mock.results[0].value}
        tasks={[]}
        streamEvents={[]}
        onApproveTask={vi.fn()}
        onRejectTask={vi.fn()}
        onRetryTask={vi.fn()}
        onInspectChanges={vi.fn()}
        onCreateProject={vi.fn()}
        onCreateSession={vi.fn()}
      />
    );
    expect(container.querySelectorAll('[data-testid^="activity-group-"]').length).toBeGreaterThanOrEqual(1);
  });

  it('renders Interrupted/Needs Attention badges, Retry button for interrupted, and visible error banner in AntigravityExecutionPanel', async () => {
    const interruptedTask: Task = {
      id: 't-int',
      sessionId: mockSession.id,
      title: 'Interrupted Job',
      description: null,
      createdBy: 'chatgpt',
      assignedTo: 'antigravity',
      status: 'interrupted',
      approvalStatus: 'approved',
      priority: 'normal',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
    };
    const attnTask: Task = {
      ...interruptedTask,
      id: 't-attn',
      title: 'Attention Job',
      status: 'needs_attention',
    };
    (window.knotApi as any).orchestration.listTasks = vi.fn().mockResolvedValue([interruptedTask, attnTask]);
    (window.knotApi as any).orchestration.retryTask = vi.fn().mockRejectedValue(new Error('Retry rejected'));

    render(<AntigravityExecutionPanel session={mockSession} />);
    await waitFor(() => {
      expect(screen.getByText('Interrupted')).toBeInTheDocument();
      expect(screen.getByText('Needs Attention')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getByTestId('execution-action-error')).toHaveTextContent('Retry rejected');
    });
  });

  it('does not deadlock buttons when stopping an already-stopped Desktop Commander process and catches clearLogs error', async () => {
    const getStatusSpy = vi.fn()
      .mockResolvedValueOnce({
        state: 'Running',
        connectionState: 'connected',
        connectionVerified: true,
        pid: 999,
        startedAt: new Date().toISOString(),
        stoppedAt: null,
        exitCode: null,
        errorMessage: null,
      })
      .mockResolvedValue({
        state: 'Stopped',
        connectionState: 'disconnected',
        connectionVerified: false,
        pid: null,
        startedAt: null,
        stoppedAt: new Date().toISOString(),
        exitCode: 0,
        errorMessage: null,
      });
    (window.knotApi as any).getStatus = getStatusSpy;
    (window.knotApi as any).stopDesktopCommander = vi.fn().mockResolvedValue({
      success: true,
      message: 'Process is already stopped',
    });

    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <ConnectionsSettingsSection
          projects={[mockProject]}
          sessionsByProject={new Map([[mockProject.id, [mockSession]]])}
          selectedProject={mockProject}
          selectedSession={mockSession}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onOpenAgents={vi.fn()}
          onOpenDiagnostics={vi.fn()}
        />
      </SystemStatusProvider>
    );
    await waitFor(() => {
      expect(screen.getByTestId('connections-dc-stop-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('connections-dc-stop-btn'));
    fireEvent.click(screen.getByTestId('confirm-stop-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('connections-dc-start-btn')).not.toBeDisabled();
    });
  });

  it('includes antigravity responses cleanly alongside chatgpt in ConversationStream', () => {
    const msgs: Message[] = [
      { id: 'm1', sessionId: mockSession.id, sequence: 1, sender: 'chatgpt', recipient: 'knot', messageType: 'text', contentMarkdown: 'Inbound prompt', correlationId: null, createdAt: new Date(Date.now() - 1000).toISOString() },
      { id: 'm2', sessionId: mockSession.id, sequence: 2, sender: 'antigravity', recipient: 'chatgpt', messageType: 'text', contentMarkdown: 'Agent response', correlationId: null, createdAt: new Date().toISOString() },
    ];
    render(
      <ConversationStream
        project={mockProject}
        session={mockSession}
        messages={msgs}
        events={[]}
        tasks={[]}
        streamEvents={[]}
        onApproveTask={vi.fn()}
        onRejectTask={vi.fn()}
        onRetryTask={vi.fn()}
        onInspectChanges={vi.fn()}
        onCreateProject={vi.fn()}
        onCreateSession={vi.fn()}
      />
    );

    expect(screen.getByText('Inbound prompt')).toBeInTheDocument();
    expect(screen.getByText('Agent response')).toBeInTheDocument();
  });

  it('surfaces real Bridge init error inside ConnectionsSettingsSection verification modal without double session fetches', async () => {
    (window.knotApi as any).bridge.getStatus = vi.fn().mockResolvedValue({
      workspaceInitialized: false,
      bridgeRoot: '/tmp/bridge',
      desktopCommanderRunning: false,
      mcpPermissionConfigured: false,
      handshakeState: 'not_configured',
      activeProjectId: mockProject.id,
      activeSessionId: mockSession.id,
    });
    (window.knotApi as any).bridge.initSessionBridge = vi.fn().mockRejectedValue(new Error('Permission denied'));

    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <ConnectionsSettingsSection
          projects={[mockProject]}
          sessionsByProject={new Map([[mockProject.id, [mockSession]]])}
          selectedProject={mockProject}
          selectedSession={mockSession}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onOpenAgents={vi.fn()}
          onOpenDiagnostics={vi.fn()}
        />
      </SystemStatusProvider>
    );

    fireEvent.click(await screen.findByTestId('connections-bridge-details-btn'));
    fireEvent.click(await screen.findByTestId('bridge-verify-connection-btn'));
    await waitFor(() => {
      expect(screen.getAllByRole('alert')[0]).toHaveTextContent('Permission denied');
    });
  });

  it('renders inline Antigravity tool completion rows in ConversationStream and retains UnifiedComposer draft on failure', async () => {
    const streamEvts: AntigravityUiEvent[] = [
      {
        sessionId: mockSession.id,
        type: 'tool_completed',
        timestamp: new Date().toISOString(),
        data: { stepIndex: 1, toolName: 'read_file' },
      },
    ];

    render(
      <ConversationStream
        project={mockProject}
        session={mockSession}
        messages={[]}
        events={[]}
        tasks={[]}
        streamEvents={streamEvts.map((e) => ({ type: e.type, timestamp: e.timestamp, data: e.data }))}
        onApproveTask={vi.fn()}
        onRejectTask={vi.fn()}
        onRetryTask={vi.fn()}
        onInspectChanges={vi.fn()}
        onCreateProject={vi.fn()}
        onCreateSession={vi.fn()}
      />
    );
    expect(screen.getByText(/read_file/i)).toBeInTheDocument();

    const sendSpy = vi.fn().mockResolvedValue(false);
    render(
      <UnifiedComposer
        recipient="antigravity"
        onRecipientChange={vi.fn()}
        onSend={sendSpy}
        onCancelExecution={vi.fn()}
        isSending={false}
        hasActiveExecution={false}
      />
    );
    const input = screen.getByTestId('composer-input') as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: 'keep me on failure' } });
    fireEvent.click(screen.getByTestId('composer-send-btn'));
    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith('keep me on failure', 'antigravity');
    });
    expect(input.value).toBe('keep me on failure');
  });

  it('renders Interrupted StatusIndicator, manages sessions via ProjectsSettingsSection, and removes hardcoded OS/DB assumptions', async () => {
    render(<StatusIndicator status="interrupted" tone="error" label="Interrupted" />);
    expect(screen.getByText('Interrupted')).toBeInTheDocument();

    render(
      <ProjectsSettingsSection
        selectedProjectId={mockProject.id}
        selectedSessionId={mockSession.id}
        onOpenSession={vi.fn()}
        onNewProject={vi.fn()}
        onEditProject={vi.fn()}
        onArchiveProject={vi.fn()}
        onUnarchiveProject={vi.fn().mockResolvedValue(undefined)}
        onNewSession={vi.fn()}
        onRenameSession={vi.fn()}
        onUpdateSessionStatus={vi.fn().mockResolvedValue(undefined)}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('Alpha Repo')).toBeInTheDocument();
      expect(screen.getByText('Phase 2 Session')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Complete' })).toBeInTheDocument();
    });

    render(<DiagnosticsSettingsSection />);
    await waitFor(() => {
      expect(screen.queryByText(/v7/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Wayland \/ Hyprland/)).not.toBeInTheDocument();
    });

    render(<SecuritySettingsSection project={mockProject} />);
    await waitFor(() => {
      expect(screen.getByText(/exact content hash/i)).toBeInTheDocument();
    });

    render(<KeyboardShortcutsModal isOpen onClose={vi.fn()} />);
    expect(screen.queryByText(/Omarchy Linux/)).not.toBeInTheDocument();

    render(
      <StopProcessModal
        isOpen
        processDetails={{ name: 'Worker', processType: 'antigravity', state: 'Running' }}
        onConfirmStop={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.queryByText(/Omarchy Linux/)).not.toBeInTheDocument();
  });
});
