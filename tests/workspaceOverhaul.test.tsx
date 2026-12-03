import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CollaborationWorkspace } from '../src/renderer/components/Workspace/CollaborationWorkspace.js';
import { AntigravityExecutionPanel } from '../src/renderer/components/Workspace/AntigravityExecutionPanel.js';
import { TaskApprovalPreview } from '../src/renderer/components/Workspace/TaskApprovalPreview.js';
import { ChatGptActivityPanel } from '../src/renderer/components/Workspace/ChatGptActivityPanel.js';
import { SharedConversationPanel } from '../src/renderer/components/Workspace/SharedConversationPanel.js';
import type { Project, Session, Task, Message, EventItem } from '../src/shared/types.js';

const mockProject: Project = {
  id: 'proj-overhaul-1',
  name: 'Knot Core',
  repositoryPath: '/home/user/knot',
  repositoryRemote: 'https://github.com/axonel/knot',
  trustPolicy: 'approval_required',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  archivedAt: null,
};

const mockSession: Session = {
  id: '12345678-90ab-cdef-1234-567890abcdef',
  projectId: mockProject.id,
  title: 'Live Handoff Test',
  status: 'active',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  lastActivityAt: '2026-01-01T00:00:00Z',
  startedAt: null,
  endedAt: null,
};

function setupMockApi(tasks: Task[] = [], messages: Message[] = [], events: EventItem[] = []) {
  const api = {
    getStatus: vi.fn().mockResolvedValue({
      state: 'Running',
      connectionState: 'connected',
      connectionVerified: true,
      pid: 1001,
      startedAt: '2026-01-01T00:00:00Z',
      stoppedAt: null,
      exitCode: null,
      errorMessage: null,
    }),
    onStatusChange: vi.fn().mockReturnValue(vi.fn()),
    projects: {
      list: vi.fn().mockResolvedValue([mockProject]),
      create: vi.fn(),
      selectDirectory: vi.fn(),
    },
    sessions: {
      list: vi.fn().mockResolvedValue([mockSession]),
      create: vi.fn(),
    },
    messages: {
      list: vi.fn().mockResolvedValue(messages),
    },
    events: {
      list: vi.fn().mockResolvedValue(events),
    },
    orchestration: {
      listTasks: vi.fn().mockResolvedValue(tasks),
      getRunningTask: vi.fn().mockResolvedValue(
        tasks.find((t) => t.status === 'running') ?? null
      ),
      approveTask: vi.fn().mockResolvedValue({}),
      rejectTask: vi.fn().mockResolvedValue({}),
      cancelTask: vi.fn().mockResolvedValue({}),
      retryTask: vi.fn().mockResolvedValue({}),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    antigravity: {
      getStatus: vi.fn().mockResolvedValue({
        sessionId: mockSession.id,
        state: 'stopped',
        pid: null,
        cliConversationId: null,
        workingDirectory: '/home/user/knot',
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
    bridge: {
      initSessionBridge: vi.fn().mockResolvedValue({
        projectDir: `/home/user/.config/knot/bridge/v1/projects/${mockProject.id}`,
        sessionDir: `/home/user/.config/knot/bridge/v1/projects/${mockProject.id}/sessions/${mockSession.id}`,
        inboxDir: '/tmp/inbox',
        processedDir: '/tmp/processed',
        rejectedDir: '/tmp/rejected',
        outboxDir: '/tmp/outbox',
        conversationFile: `/home/user/.config/knot/bridge/v1/projects/${mockProject.id}/sessions/${mockSession.id}/conversation.md`,
      }),
      getStatus: vi.fn().mockResolvedValue({
        workspaceInitialized: true,
        bridgeRoot: '/home/user/.config/knot/bridge/v1',
        desktopCommanderRunning: true,
        mcpPermissionConfigured: true,
        handshakeState: 'verified',
        activeProjectId: mockProject.id,
        activeSessionId: mockSession.id,
        lastInboundMessage: null,
        lastOutboundMessage: null,
      }),
      openDirectory: vi.fn().mockResolvedValue(true),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    context: {
      list: vi.fn().mockResolvedValue([]),
      listConflicts: vi.fn().mockResolvedValue([]),
    },
    reliability: {
      getDiagnostics: vi.fn().mockResolvedValue(null),
    },
    security: {
      getDiagnostics: vi.fn().mockResolvedValue(null),
    },
  };

  (window as any).knotApi = api;
  return api;
}

describe('Phase 3 Workspace Overhaul', () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it('does NOT duplicate cancelled or completed tasks in the ACTIVE TASK hero block', async () => {
    const cancelledTask: Task = {
      id: 'task-cancelled-1',
      sessionId: mockSession.id,
      title: 'Aborted Refactoring Task',
      description: 'Was cancelled by user',
      createdBy: 'chatgpt',
      assignedTo: 'antigravity',
      status: 'cancelled',
      approvalStatus: 'rejected',
      priority: 'normal',
      createdAt: '2026-01-01T10:00:00Z',
      updatedAt: '2026-01-01T10:01:00Z',
      startedAt: null,
      completedAt: '2026-01-01T10:01:00Z',
    };

    const succeededTask: Task = {
      id: 'task-succeeded-1',
      sessionId: mockSession.id,
      title: 'Completed Lint Fix',
      description: 'Succeeded',
      createdBy: 'chatgpt',
      assignedTo: 'antigravity',
      status: 'succeeded',
      approvalStatus: 'approved',
      priority: 'normal',
      createdAt: '2026-01-01T09:00:00Z',
      updatedAt: '2026-01-01T09:05:00Z',
      startedAt: '2026-01-01T09:01:00Z',
      completedAt: '2026-01-01T09:05:00Z',
    };

    setupMockApi([cancelledTask, succeededTask]);

    render(
      <AntigravityExecutionPanel
        session={mockSession}
        selectedTaskId={cancelledTask.id}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId(`task-history-item-${cancelledTask.id}`)).toBeInTheDocument();
      expect(screen.getByTestId(`task-history-item-${succeededTask.id}`)).toBeInTheDocument();
    });

    // Neither cancelled nor succeeded task may render in the ACTIVE TASK hero card
    expect(screen.queryByTestId(`highlighted-task-card-${cancelledTask.id}`)).not.toBeInTheDocument();
    expect(screen.queryByTestId(`highlighted-task-card-${succeededTask.id}`)).not.toBeInTheDocument();
    expect(screen.queryByText('Active Task')).not.toBeInTheDocument();

    // Appears strictly once in Task Queue with Inspect Changes + Retry
    expect(screen.getAllByText('Aborted Refactoring Task')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
  });

  it('renders SAFE policy badge using emerald StatusBadge (never crimson)', () => {
    const safeTask: Task = {
      id: 'task-safe-1',
      sessionId: mockSession.id,
      title: 'Run Unit Tests',
      description: 'Read-only test run',
      createdBy: 'chatgpt',
      assignedTo: 'antigravity',
      status: 'queued',
      approvalStatus: 'approved',
      priority: 'normal',
      payload: { policyCategory: 'safe', commands: ['npm test'] },
      createdAt: '2026-01-01T10:00:00Z',
      updatedAt: '2026-01-01T10:00:00Z',
      startedAt: null,
      completedAt: null,
    };

    render(<TaskApprovalPreview task={safeTask} defaultExpanded={true} />);

    const badge = screen.getByTestId('approval-policy-badge');
    expect(badge).toHaveTextContent('SAFE');
    expect(badge).toHaveClass('text-[#22C55E]');
    expect(badge).not.toHaveClass('text-[#E05252]');
  });

  it('renders ChatGptActivityPanel with compact dropdown filter, Markdown body, and dedicated timestamp header row', async () => {
    const activities: EventItem[] = [
      {
        id: 'evt-1',
        sessionId: mockSession.id,
        taskId: null,
        eventType: 'chatgpt_activity',
        actor: 'chatgpt',
        source: 'bridge',
        provenance: 'chatgpt_reported',
        title: 'Verification Activity',
        severity: 'info',
        data: {
          category: 'verification',
          reference: 'src/renderer/components/Workspace/CollaborationWorkspace.tsx',
          summary: '## Verified\n\nChecked `StatusBadge` rendering and **zero** raw tokens.',
        },
        timestamp: '2026-01-01T10:15:00Z',
        createdAt: '2026-01-01T10:15:00Z',
      },
    ];

    setupMockApi([], [], activities);

    render(<ChatGptActivityPanel session={mockSession} />);

    await waitFor(() => {
      expect(screen.getByTestId('activity-category-filter')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'Verified' })).toBeInTheDocument();
    });

    expect(screen.getByText('zero').tagName).toBe('STRONG');
    expect(screen.getByText('StatusBadge').tagName).toBe('CODE');
  });

  it('renders SharedConversationPanel with MarkdownContent inside 74ch measure and compact path chip', async () => {
    const messages: Message[] = [
      {
        id: 'msg-1',
        sessionId: mockSession.id,
        sequence: 2,
        sender: 'knot',
        recipient: 'chatgpt',
        messageType: 'text',
        contentMarkdown: '### Handoff\n\nPlease review `useSystemStatus` and **approve**.',
        correlationId: null,
        createdAt: '2026-01-01T10:20:00Z',
      },
    ];

    setupMockApi([], messages, []);

    const { container } = render(
      <SharedConversationPanel
        project={mockProject}
        session={mockSession}
        sessionPaths={{
          projectDir: `/home/user/.config/knot/bridge/v1/projects/${mockProject.id}`,
          sessionDir: `/home/user/.config/knot/bridge/v1/projects/${mockProject.id}/sessions/${mockSession.id}`,
          inboxDir: '/tmp/inbox',
          processedDir: '/tmp/processed',
          rejectedDir: '/tmp/rejected',
          outboxDir: '/tmp/outbox',
          conversationFile: `/home/user/.config/knot/bridge/v1/projects/${mockProject.id}/sessions/${mockSession.id}/conversation.md`,
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 3, name: 'Handoff' })).toBeInTheDocument();
    });

    expect(screen.getByText('approve').tagName).toBe('STRONG');
    expect(screen.getByText('#2')).toBeInTheDocument();
    expect(container.querySelector('.max-w-\\[74ch\\]')).toBeInTheDocument();
    // Full raw path is tucked into tooltip, not visible as raw text in header
    expect(screen.getByText('conversation.md')).toBeInTheDocument();
  });

  it.each([1280, 1440, 1920])(
    'renders decluttered Workspace sub-header and full-bleed 3-pane split cleanly at %ipx width',
    async (width) => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: width,
      });

      setupMockApi([], [], []);

      render(<CollaborationWorkspace />);

      await waitFor(() => {
        expect(screen.getByTestId('project-selector')).toBeInTheDocument();
        expect(screen.getByTestId('session-selector')).toBeInTheDocument();
        expect(screen.getByText('Conversation')).toBeInTheDocument();
        expect(screen.getByText('Vault')).toBeInTheDocument();
        expect(screen.getByText('Timeline')).toBeInTheDocument();
        expect(screen.getByTestId('workspace-utilities-btn')).toBeInTheDocument();
      });

      // Full UUID path string is never dumped as raw visible text in sub-header
      expect(
        screen.queryByText(`/home/user/.config/knot/bridge/v1/projects/${mockProject.id}/sessions/${mockSession.id}`)
      ).not.toBeInTheDocument();

      // Open consolidated overflow menu
      fireEvent.click(screen.getByTestId('workspace-utilities-btn'));
      expect(screen.getByTestId('workspace-utilities-menu')).toBeInTheDocument();
      expect(screen.getByText('Diagnostic')).toBeInTheDocument();
      expect(screen.getByText('Bridge Info')).toBeInTheDocument();
      expect(screen.getByText('Refresh')).toBeInTheDocument();
    }
  );
});
