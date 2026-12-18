import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from '../src/renderer/App.js';
import type { Project, Session, Task, Message, EventItem } from '../src/shared/types.js';

const project: Project = {
  id: 'p-5',
  name: 'Knot',
  repositoryPath: '/tmp/knot',
  repositoryRemote: 'https://github.com/axonel/knot.git',
  trustPolicy: 'approval_required',
  createdAt: '2026-12-17T10:00:00.000Z',
  updatedAt: '2026-12-17T10:00:00.000Z',
  archivedAt: null,
  sessionCount: 2,
};

const session1: Session = {
  id: 's-dev',
  projectId: 'p-5',
  title: 'Development',
  status: 'active',
  createdAt: '2026-12-17T10:00:00.000Z',
  updatedAt: '2026-12-17T10:05:00.000Z',
  lastActivityAt: '2026-12-17T10:05:00.000Z',
  startedAt: '2026-12-17T10:00:00.000Z',
  endedAt: null,
  metadata: null,
};

const session2: Session = {
  ...session1,
  id: 's-bugs',
  title: 'Bug fixes',
};

const messages: Message[] = [
  {
    id: 'm-1',
    sessionId: 's-dev',
    sequence: 1,
    sender: 'user',
    recipient: 'chatgpt',
    contentMarkdown: 'Inspect and fix the authentication flow.',
    messageType: 'user_message',
    correlationId: null,
    createdAt: '2026-12-17T10:01:00.000Z',
  },
  {
    id: 'm-2',
    sessionId: 's-dev',
    sequence: 2,
    sender: 'chatgpt',
    recipient: 'antigravity',
    contentMarkdown: 'I will delegate the implementation and verify the changes.',
    messageType: 'task_assignment',
    correlationId: null,
    createdAt: '2026-12-17T10:02:00.000Z',
  },
];

const events: EventItem[] = [
  {
    id: 'e-1',
    projectId: 'p-5',
    sessionId: 's-dev',
    taskId: 't-approve',
    actor: 'antigravity',
    source: 'antigravity',
    provenance: 'antigravity_reported',
    eventType: 'tool_completed',
    severity: 'info',
    title: 'Inspected authentication service',
    data: { file: 'src/auth.ts' },
    timestamp: '2026-12-17T10:03:00.000Z',
    createdAt: '2026-12-17T10:03:00.000Z',
  },
];

const pendingTask: Task = {
  id: 't-approve',
  sessionId: 's-dev',
  title: 'Update token refresh logic',
  description: 'Modify refresh handler safely',
  createdBy: 'chatgpt',
  assignedTo: 'antigravity',
  status: 'awaiting_approval',
  approvalStatus: 'awaiting_approval',
  priority: 'high',
  payload: { commands: ['npm test'], policyCategory: 'sensitive', policyReason: 'Auth change' },
  createdAt: '2026-12-17T10:04:00.000Z',
  updatedAt: '2026-12-17T10:04:00.000Z',
  startedAt: null,
  completedAt: null,
};

function setupMockApi(overrides?: { dcVerified?: boolean; handshakeState?: string; sendReject?: boolean }) {
  const sendBridge = overrides?.sendReject
    ? vi.fn().mockRejectedValue(new Error('Bridge disk full'))
    : vi.fn().mockResolvedValue({ ok: true });

  const approveTask = vi.fn().mockResolvedValue({ ...pendingTask, status: 'queued' });
  const sendAgy = vi.fn().mockResolvedValue({ success: true });
  const appendMessage = vi.fn().mockResolvedValue({ id: 'm-new' });
  const initSessionBridge = vi.fn().mockResolvedValue({
    projectDir: '/tmp/p',
    sessionDir: '/tmp/s',
    inboxDir: '/tmp/in',
    processedDir: '/tmp/proc',
    rejectedDir: '/tmp/rej',
    outboxDir: '/tmp/out',
    conversationFile: '/tmp/conv.md',
  });

  window.knotApi = {
    startDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    stopDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    getStatus: vi.fn().mockResolvedValue({
      state: 'Running',
      connectionState: overrides?.dcVerified ? 'connected' : 'unverified',
      connectionVerified: Boolean(overrides?.dcVerified),
      pid: 42,
      startedAt: '2026-12-17T10:00:00.000Z',
      stoppedAt: null,
      exitCode: null,
      errorMessage: null,
    }),
    getLogs: vi.fn().mockResolvedValue([]),
    clearLogs: vi.fn().mockResolvedValue(undefined),
    onStatusChange: vi.fn().mockReturnValue(vi.fn()),
    onLog: vi.fn().mockReturnValue(vi.fn()),
    projects: {
      list: vi.fn().mockResolvedValue([project]),
      get: vi.fn().mockResolvedValue(project),
      create: vi.fn(),
      update: vi.fn(),
      updateTrustPolicy: vi.fn(),
      archive: vi.fn().mockResolvedValue(project),
      unarchive: vi.fn(),
      selectDirectory: vi.fn().mockResolvedValue(null),
    },
    sessions: {
      list: vi.fn().mockResolvedValue([session1, session2]),
      get: vi.fn().mockResolvedValue(session1),
      create: vi.fn(),
      updateStatus: vi.fn(),
      updateTitle: vi.fn(),
    },
    messages: {
      list: vi.fn().mockResolvedValue(messages),
      append: appendMessage,
    },
    tasks: {
      list: vi.fn().mockResolvedValue([pendingTask]),
      get: vi.fn().mockResolvedValue(pendingTask),
      create: vi.fn(),
      updateStatus: vi.fn(),
    },
    events: {
      list: vi.fn().mockResolvedValue(events),
      append: vi.fn(),
      getTaskTrace: vi.fn(),
      exportTaskTrace: vi.fn(),
    },
    bridge: {
      getStatus: vi.fn().mockResolvedValue({
        workspaceInitialized: true,
        bridgeRoot: '/tmp/bridge',
        desktopCommanderRunning: true,
        mcpPermissionConfigured: true,
        handshakeState: overrides?.handshakeState ?? 'not_configured',
        activeProjectId: project.id,
        activeSessionId: session1.id,
        lastInboundMessage: null,
        lastOutboundMessage: null,
      }),
      initSessionBridge,
      sendMessage: sendBridge,
      startConnectionTest: vi.fn(),
      openDirectory: vi.fn(),
      getInstructions: vi.fn(),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    antigravity: {
      detect: vi.fn().mockResolvedValue({ installed: true, readiness: 'ready', supportedModes: ['default'] }),
      getStatus: vi.fn().mockResolvedValue({
        sessionId: session1.id,
        state: 'ready',
        pid: 100,
        cliConversationId: null,
        workingDirectory: '/tmp/knot',
        executionMode: 'default',
        model: null,
        effort: null,
        lastStartedAt: null,
        lastExitCode: null,
        currentTurnPending: false,
        capabilities: { installed: true, readiness: 'ready', supportedModes: ['default'], supportsStreaming: true, supportsResumption: true },
      }),
      start: vi.fn(),
      sendMessage: sendAgy,
      stop: vi.fn(),
      interrupt: vi.fn(),
      resume: vi.fn(),
      getHistory: vi.fn().mockResolvedValue([]),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    orchestration: {
      approveTask,
      rejectTask: vi.fn(),
      cancelTask: vi.fn(),
      retryTask: vi.fn(),
      listTasks: vi.fn().mockResolvedValue([pendingTask]),
      listQueued: vi.fn().mockResolvedValue([]),
      getRunningTask: vi.fn().mockResolvedValue(null),
      dispatchNext: vi.fn(),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    git: {
      getTaskDiff: vi.fn(),
      getFileDiff: vi.fn(),
      getRepoStatus: vi.fn().mockResolvedValue({
        repositoryPath: '/tmp/knot',
        branch: 'feat/ui-overhaul',
        head: 'abc123',
        isClean: true,
        stagedFiles: [],
        unstagedFiles: [],
        untrackedFiles: [],
      }),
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
      getDiagnostics: vi.fn(),
      reconcile: vi.fn(),
    },
  } as any;

  return { sendBridge, sendAgy, appendMessage, approveTask, initSessionBridge };
}

describe('Phase 5 Unified Conversation-First Workspace', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1280 });
  });

  it('renders single unified shell with inspector hidden by default and inline conversation + activity + approval', async () => {
    setupMockApi({ dcVerified: true, handshakeState: 'verified' });
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('unified-app-shell')).toBeInTheDocument();
      expect(screen.getByTestId('app-topbar')).toBeInTheDocument();
      expect(screen.getByTestId('unified-sidebar')).toBeInTheDocument();
      expect(screen.getByTestId('conversation-stream')).toBeInTheDocument();
      expect(screen.getByTestId('unified-composer')).toBeInTheDocument();
      expect(screen.getByTestId('app-statusbar')).toBeInTheDocument();
      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Inspect and fix the authentication flow.')).toBeInTheDocument();
      expect(screen.getByText('Inspected authentication service')).toBeInTheDocument();
      expect(screen.getByTestId('inline-approval-t-approve')).toBeInTheDocument();
      expect(screen.getByTestId('statusbar-chatgpt')).toHaveTextContent('ChatGPT connected');
      expect(screen.getByTestId('statusbar-antigravity')).toHaveTextContent('Antigravity ready');
      expect(screen.getByTestId('statusbar-execution')).toHaveTextContent('1 approval pending');
    });
  });

  it('never reports ChatGPT connected when Desktop Commander is unverified', async () => {
    setupMockApi({ dcVerified: false, handshakeState: 'verified' });
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('statusbar-chatgpt')).toHaveTextContent('Commander unverified');
      expect(screen.getByTestId('statusbar-chatgpt')).toHaveAttribute('data-tone', 'warning');
    });
  });

  it('supports recipient switching and Enter submit', async () => {
    const { sendAgy } = setupMockApi({ dcVerified: true, handshakeState: 'verified' });
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('composer-input')).toBeEnabled();
    });

    fireEvent.change(screen.getByTestId('composer-recipient'), { target: { value: 'antigravity' } });
    fireEvent.change(screen.getByTestId('composer-input'), { target: { value: 'Run tests' } });
    fireEvent.keyDown(screen.getByTestId('composer-input'), { key: 'Enter' });

    await waitFor(() => {
      expect(sendAgy).toHaveBeenCalledWith('s-dev', 'Run tests');
    });
  });

  it('retains draft and shows inline error when bridge send fails', async () => {
    setupMockApi({ dcVerified: true, handshakeState: 'verified', sendReject: true });
    render(<App />);

    const input = await screen.findByTestId('composer-input');
    fireEvent.change(input, { target: { value: 'Keep this draft' } });
    fireEvent.click(screen.getByTestId('composer-send-btn'));

    await waitFor(() => {
      expect(input).toHaveValue('Keep this draft');
      expect(screen.getByRole('alert')).toHaveTextContent('Bridge disk full');
    });
  });

  it('approves inline security request bound to exact task ID', async () => {
    const { approveTask } = setupMockApi({ dcVerified: true, handshakeState: 'verified' });
    render(<App />);

    const approveBtn = await screen.findByTestId('inline-approve-btn-t-approve');
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(approveTask).toHaveBeenCalledWith('t-approve');
    });
  });

  it('toggles inspector, switches tabs, persists preferences, and supports narrow resize', async () => {
    setupMockApi({ dcVerified: true, handshakeState: 'verified' });
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('toggle-inspector-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('toggle-inspector-btn'));
    expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();
    expect(window.localStorage.getItem('knot.ui.inspectorOpen')).toBe('true');

    fireEvent.click(screen.getByTestId('inspector-tab-changes'));
    expect(window.localStorage.getItem('knot.ui.inspectorTab')).toBe('changes');
    await waitFor(() => {
      expect(screen.getByText('feat/ui-overhaul')).toBeInTheDocument();
    });

    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 960 });
    fireEvent(window, new Event('resize'));
    await waitFor(() => {
      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });
  });

  it('filters and switches sessions in UnifiedSidebar, persists panel preferences across remount, and opens Settings', async () => {
    window.localStorage.setItem('knot.ui.inspectorOpen', 'true');
    window.localStorage.setItem('knot.ui.inspectorTab', 'activity');
    const { initSessionBridge } = setupMockApi({ dcVerified: true, handshakeState: 'verified' });
    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();
      expect(screen.getByTestId('inspector-tab-activity')).toHaveAttribute('aria-selected', 'true');
    });

    // Open sidebar search via Ctrl+K and filter sessions
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true, bubbles: true });
    const searchInput = await screen.findByPlaceholderText('Filter…');
    fireEvent.change(searchInput, { target: { value: 'Bug' } });

    expect(screen.getByTestId('sidebar-session-s-bugs')).toBeInTheDocument();
    expect(screen.queryByTestId('sidebar-session-s-dev')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('sidebar-session-s-bugs'));
    await waitFor(() => {
      expect(initSessionBridge).toHaveBeenCalledWith('p-5', 's-bugs');
    });

    // Switch to Settings via Ctrl+, and back to Conversation
    fireEvent.keyDown(window, { key: ',', ctrlKey: true, bubbles: true });
    expect(await screen.findByTestId('settings-view')).toBeInTheDocument();

    unmount();

    // Verify preferences survive remount
    setupMockApi({ dcVerified: true, handshakeState: 'verified' });
    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();
      expect(screen.getByTestId('inspector-tab-activity')).toHaveAttribute('aria-selected', 'true');
    });
  });

  it('renders live streaming updates, failed task retry/diff actions, and active Stop execution control', async () => {
    const failedTask: Task = {
      id: 't-fail',
      sessionId: 's-dev',
      title: 'Run security suite',
      description: 'Verify auth regression tests',
      createdBy: 'chatgpt',
      assignedTo: 'antigravity',
      status: 'failed',
      approvalStatus: 'approved',
      priority: 'normal',
      retryCount: 0,
      createdAt: '2026-12-17T10:06:00.000Z',
      updatedAt: '2026-12-17T10:07:00.000Z',
      startedAt: '2026-12-17T10:06:10.000Z',
      completedAt: '2026-12-17T10:07:00.000Z',
      acceptanceCriteria: [],
    };
    const runningTask: Task = {
      ...failedTask,
      id: 't-run',
      title: 'Applying migration patch',
      status: 'running',
      completedAt: null,
    };

    setupMockApi({ dcVerified: true, handshakeState: 'verified' });
    (window.knotApi!.orchestration.listTasks as any).mockResolvedValue([failedTask, runningTask]);
    const retrySpy = vi.fn().mockResolvedValue({ ...failedTask, status: 'queued' });
    (window.knotApi!.orchestration as any).retryTask = retrySpy;
    const agyListeners: Array<(ev: any) => void> = [];
    (window.knotApi!.antigravity as any).onEvent = vi.fn((cb: (ev: any) => void) => {
      agyListeners.push(cb);
      return vi.fn();
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('task-notice-t-fail')).toBeInTheDocument();
      expect(screen.getByTestId('composer-cancel-btn')).toBeInTheDocument();
    });

    // Emit live text stream delta for active session
    const { act } = await import('@testing-library/react');
    act(() => {
      for (const cb of agyListeners) {
        cb({
          sessionId: 's-dev',
          type: 'text_delta',
          timestamp: '2026-12-17T10:08:00.000Z',
          data: { text: 'Streaming live implementation diff…' },
        });
      }
    });

    expect(await screen.findByTestId('live-stream-block')).toHaveTextContent(
      'Streaming live implementation diff…'
    );

    fireEvent.click(screen.getByTestId('composer-cancel-btn'));
    expect(await screen.findByText(/Cancellation Scheduled/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(retrySpy).toHaveBeenCalledWith('t-fail');
    });
  });

  it('shows honest empty state and disabled composer when no projects exist', async () => {
    setupMockApi({ dcVerified: false, handshakeState: 'not_configured' });
    (window.knotApi!.projects.list as any).mockResolvedValue([]);
    (window.knotApi!.sessions.list as any).mockResolvedValue([]);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Open a project to start')).toBeInTheDocument();
      expect(screen.getByTestId('composer-input')).toBeDisabled();
    });
  });
});
