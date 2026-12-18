import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { CollaborationWorkspace } from '../src/renderer/components/Workspace/CollaborationWorkspace.js';
import { isEditableTarget } from '../src/renderer/utils/keyboardUtils.js';
import type { Project, Session, Task } from '../src/shared/types.js';

function createMockKnotApi(tasksOverride: Task[] = []) {
  const dummyProject: Project = {
    id: 'p-keyboard-1',
    name: 'Keyboard Test Project',
    repositoryPath: '/mock/repos/keyboard-test',
    repositoryRemote: 'git@github.com:axonel/knot.git',
    trustPolicy: 'approval_required',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    archivedAt: null,
  };

  const dummySession: Session = {
    id: 's-keyboard-1',
    projectId: 'p-keyboard-1',
    title: 'Shortcuts Session',
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastActivityAt: new Date().toISOString(),
    startedAt: new Date().toISOString(),
    endedAt: null,
    metadata: null,
  };

  const defaultTasks: Task[] = tasksOverride.length > 0 ? tasksOverride : [
    {
      id: 'task-awaiting-1',
      sessionId: dummySession.id,
      title: 'Awaiting User Approval Task',
      description: 'Run migrations and update models',
      createdBy: 'user',
      assignedTo: 'antigravity',
      status: 'awaiting_approval',
      priority: 'high',
      approvalStatus: 'awaiting_approval',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      acceptanceCriteria: ['Database tables created'],
    },
    {
      id: 'task-running-2',
      sessionId: dummySession.id,
      title: 'Currently Running Task',
      description: 'Linting codebase',
      createdBy: 'user',
      assignedTo: 'antigravity',
      status: 'running',
      priority: 'medium',
      approvalStatus: 'approved',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
      completedAt: null,
      acceptanceCriteria: [],
    },
  ];

  return {
    startDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    stopDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    getStatus: vi.fn().mockResolvedValue({
      state: 'Running' as const,
      connectionState: 'connected' as const,
      connectionVerified: true,
      pid: 1234,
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
      list: vi.fn().mockResolvedValue([dummyProject]),
      get: vi.fn().mockResolvedValue(dummyProject),
      create: vi.fn().mockImplementation((d) => Promise.resolve({ id: 'p-new', ...d, trustPolicy: 'approval_required', createdAt: '', updatedAt: '', archivedAt: null })),
      update: vi.fn(),
      updateTrustPolicy: vi.fn(),
      archive: vi.fn(),
      unarchive: vi.fn(),
      selectDirectory: vi.fn().mockResolvedValue('/mock/selected'),
    },
    sessions: {
      list: vi.fn().mockResolvedValue([dummySession]),
      get: vi.fn().mockResolvedValue(dummySession),
      create: vi.fn().mockImplementation((d) => Promise.resolve({ id: 's-new', ...d, status: 'active', createdAt: '', updatedAt: '', lastActivityAt: '', startedAt: '', endedAt: null, metadata: null })),
      updateStatus: vi.fn(),
      updateTitle: vi.fn(),
    },
    messages: {
      list: vi.fn().mockResolvedValue([
        {
          id: 'm-1',
          sessionId: dummySession.id,
          sequence: 1,
          sender: 'chatgpt',
          recipient: 'knot',
          messageType: 'text',
          contentMarkdown: 'Testing desktop shortcuts.',
          createdAt: new Date().toISOString(),
        },
      ]),
      send: vi.fn(),
    },
    tasks: {
      list: vi.fn().mockResolvedValue(defaultTasks),
      create: vi.fn(),
      updateStatus: vi.fn(),
    },
    events: {
      list: vi.fn().mockResolvedValue([
        {
          id: 'e-1',
          sessionId: dummySession.id,
          taskId: null,
          eventType: 'chatgpt_activity',
          actor: 'chatgpt',
          data: {
            category: 'architecture_decision',
            reference: 'src/renderer/App.tsx',
            summary: 'Reviewed Hyprland 960px split screen layout',
          },
          createdAt: new Date().toISOString(),
        },
      ]),
      append: vi.fn(),
    },
    bridge: {
      initSessionBridge: vi.fn().mockResolvedValue({
        projectDir: '/p',
        sessionDir: '/s',
        inboxDir: '/in',
        processedDir: '/proc',
        rejectedDir: '/rej',
        outboxDir: '/out',
        conversationFile: '/conv.md',
      }),
      getStatus: vi.fn().mockResolvedValue({
        workspaceInitialized: true,
        bridgeRoot: '/mock/bridge/v1',
        desktopCommanderRunning: true,
        mcpPermissionConfigured: true,
        handshakeState: 'verified',
        activeProjectId: dummyProject.id,
        activeSessionId: dummySession.id,
        lastInboundMessage: null,
        lastOutboundMessage: null,
      }),
      startHandshakeTest: vi.fn(),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
      getInstructions: vi.fn().mockResolvedValue('Instructions'),
    },
    orchestration: {
      listTasks: vi.fn().mockResolvedValue(defaultTasks),
      getRunningTask: vi.fn().mockImplementation(() => Promise.resolve(defaultTasks.find((t) => t.status === 'running') || null)),
      approveTask: vi.fn().mockResolvedValue({ ...defaultTasks[0], status: 'approved', approvalStatus: 'approved' }),
      approveAndDispatch: vi.fn(),
      rejectTask: vi.fn().mockResolvedValue(undefined),
      cancelTask: vi.fn().mockResolvedValue(undefined),
      retryTask: vi.fn(),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    antigravity: {
      getStatus: vi.fn().mockResolvedValue({
        state: 'ready',
        installed: true,
        authenticated: true,
        activeSessionId: dummySession.id,
        activeTurnId: null,
        pid: 5678,
      }),
      startTurn: vi.fn(),
      interrupt: vi.fn(),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
      onUiEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    context: {
      list: vi.fn().mockResolvedValue([]),
      listConflicts: vi.fn().mockResolvedValue([]),
      getManifest: vi.fn().mockResolvedValue({ documents: [] }),
      resolveConflict: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      archive: vi.fn(),
      getRevisions: vi.fn().mockResolvedValue([]),
      getRevision: vi.fn(),
    },
    git: {
      getRepoStatus: vi.fn().mockResolvedValue(null),
      getTaskDiff: vi.fn().mockResolvedValue(null),
      getFileDiff: vi.fn().mockResolvedValue(null),
    },
    reliability: {
      getDiagnostics: vi.fn().mockResolvedValue({}),
      reconcile: vi.fn().mockResolvedValue({}),
    },
    security: {
      getDiagnostics: vi.fn().mockResolvedValue({}),
    },
  };
}

describe('P1 Desktop Workspace Keyboard Ergonomics', () => {
  let mockApi: ReturnType<typeof createMockKnotApi>;

  beforeEach(() => {
    window.localStorage.clear();
    mockApi = createMockKnotApi();
    (window as any).knotApi = mockApi;
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1440 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 900 });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('1. Switches Execution Inspector tabs via Ctrl+1 (Tasks), Ctrl+2 (Changes), Ctrl+3 (Context), and Ctrl+4 (Activity)', async () => {
    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('conversation-stream')).toBeInTheDocument();
      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });

    // Press Ctrl+3 to open Context Vault tab in Inspector
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', ctrlKey: true, bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Search documents...')).toBeInTheDocument();
    });

    // Press Ctrl+4 to switch to Activity / Timeline tab
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '4', ctrlKey: true, bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search events, tools, commits...')).toBeInTheDocument();
    });

    // Press Ctrl+2 to switch to Changes tab
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', ctrlKey: true, bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('git-changes-inspector')).toBeInTheDocument();
    });

    // Press Ctrl+1 to switch to Tasks tab
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', ctrlKey: true, bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.getByText('Antigravity Execution')).toBeInTheDocument();
    });
  });

  it('2. Toggles sidebar via Ctrl+B and inspector via Ctrl+I', async () => {
    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('unified-sidebar')).toBeInTheDocument();
      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });

    // Press Ctrl+B to collapse Sidebar
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true }));
    });
    expect(screen.queryByTestId('unified-sidebar')).not.toBeInTheDocument();

    // Press Ctrl+B again to restore Sidebar
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'B', ctrlKey: true, bubbles: true }));
    });
    expect(screen.getByTestId('unified-sidebar')).toBeInTheDocument();

    // Press Ctrl+I to open Execution Inspector
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', ctrlKey: true, bubbles: true }));
    });
    expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();
  });

  it('3. Respects hierarchical Esc dismissal priority (modals before inspector)', async () => {
    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('toggle-inspector-btn')).toBeInTheDocument();
    });

    // Open Execution Inspector
    fireEvent.click(screen.getByTestId('toggle-inspector-btn'));
    expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();

    // Open Keyboard Shortcuts modal via ? while Inspector is open
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Keyboard Shortcuts Reference')).toBeInTheDocument();
    });

    // First Esc must close the modal, NOT the Inspector
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();

    // Second Esc closes the open Inspector
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
  });

  it('4. Suppresses shortcuts when typing inside input or textarea elements', async () => {
    render(<CollaborationWorkspace />);

    const composerInput = await screen.findByTestId('composer-input');
    composerInput.focus();

    // Verify isEditableTarget helper
    expect(isEditableTarget(composerInput)).toBe(true);

    // Pressing Ctrl+3 inside editable input should NOT open Inspector Context Vault
    act(() => {
      composerInput.dispatchEvent(new KeyboardEvent('keydown', { key: '3', ctrlKey: true, bubbles: true }));
    });
    expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();

    // Ctrl+Enter inside input should NOT trigger task approval
    act(() => {
      composerInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    });

    expect(mockApi.orchestration.approveTask).not.toHaveBeenCalled();
  });

  it('5. Opens Keyboard Shortcuts Reference modal via ? and closes via Esc', async () => {
    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('unified-app-shell')).toBeInTheDocument();
    });

    // Press '?' to open modal
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Keyboard Shortcuts Reference')).toBeInTheDocument();
      expect(screen.getByText(/Approve & dispatch selected task/i)).toBeInTheDocument();
      expect(screen.getByText(/Toggle Execution Inspector/i)).toBeInTheDocument();
    });

    // Press 'Escape' to close modal
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('6. Only approves tasks with status === awaiting_approval via Ctrl+Enter', async () => {
    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('inline-approval-task-awaiting-1')).toBeInTheDocument();
    });

    // Press Ctrl+Enter
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    });

    expect(mockApi.orchestration.approveTask).toHaveBeenCalledWith('task-awaiting-1');
  });

  it('7. Does NOT approve tasks that are already approved or running', async () => {
    const runningOnlyTasks: Task[] = [
      {
        id: 'task-running-only',
        sessionId: 's-keyboard-1',
        title: 'Safe Running Task',
        description: 'Executing without approval needed',
        createdBy: 'user',
        assignedTo: 'antigravity',
        status: 'running',
        priority: 'medium',
        approvalStatus: 'approved',
        retryCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        startedAt: new Date().toISOString(),
        completedAt: null,
        acceptanceCriteria: [],
      },
    ];

    const customApi = createMockKnotApi(runningOnlyTasks);
    (window as any).knotApi = customApi;

    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('statusbar-execution')).toHaveTextContent('1 active task');
    });

    // Press Ctrl+Enter
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    });

    // Strict safety invariant: approveTask MUST NOT be called!
    expect(customApi.orchestration.approveTask).not.toHaveBeenCalled();
  });

  it('8. Suppresses key-repeat events (e.repeat) from triggering duplicate operations', async () => {
    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('inline-approval-task-awaiting-1')).toBeInTheDocument();
    });

    // Fire keydown with repeat: true
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, repeat: true, bubbles: true }));
    });

    expect(mockApi.orchestration.approveTask).not.toHaveBeenCalled();
  });

  it('9. Restores focus to the triggering element after closing modal overlay', async () => {
    render(<CollaborationWorkspace />);

    const inspectorBtn = await screen.findByTestId('toggle-inspector-btn');
    inspectorBtn.focus();
    expect(document.activeElement).toBe(inspectorBtn);

    // Open Keyboard Shortcuts modal via ?
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    });

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    // Close via close button in modal
    const closeBtn = screen.getByTitle('Close (Esc)');
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Focus restored to triggering button
    expect(document.activeElement).toBe(inspectorBtn);
  });

  it('10. Preserves all mouse clicking interactions alongside keyboard navigation', async () => {
    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('conversation-stream')).toBeInTheDocument();
    });

    // Click Inspector toggle with mouse
    fireEvent.click(screen.getByTestId('toggle-inspector-btn'));

    // Click Context tab with mouse
    fireEvent.click(await screen.findByTestId('inspector-tab-context'));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search documents...')).toBeInTheDocument();
    });

    // Click Activity tab with mouse
    fireEvent.click(screen.getByTestId('inspector-tab-activity'));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search events, tools, commits...')).toBeInTheDocument();
    });

    // Click inline Approve button in conversation stream with mouse
    const approveBtn = screen.getByTestId('inline-approve-btn-task-awaiting-1');
    await act(async () => {
      fireEvent.click(approveBtn);
    });

    expect(mockApi.orchestration.approveTask).toHaveBeenCalledWith('task-awaiting-1');
  });
});
