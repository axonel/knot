import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProjectList } from '../src/renderer/components/ProjectManager/ProjectList.js';
import { AntigravityWorkspace } from '../src/renderer/components/Antigravity/AntigravityWorkspace.js';
import { ProcessManager } from '../src/renderer/components/DesktopCommander/ProcessManager.js';
import { BridgeManager } from '../src/renderer/components/Bridge/BridgeManager.js';
import type { Project, Session, Message, AntigravityStatus, BridgeStatusInfo } from '../src/shared/types.js';

const mockProjects: Project[] = [
  {
    id: 'proj-1',
    name: 'Knot Repo',
    repositoryPath: '/home/user/projects/knot',
    repositoryRemote: 'https://github.com/axonel/knot',
    trustPolicy: 'approval_required',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
    archivedAt: null,
    sessionCount: 2,
  },
];

const mockSessions: Session[] = [
  {
    id: 'sess-12345678',
    projectId: 'proj-1',
    title: 'UI Overhaul Phase 4',
    status: 'active',
    createdAt: '2026-01-02T00:00:00Z',
    updatedAt: '2026-01-02T01:00:00Z',
    lastActivityAt: '2026-01-02T01:00:00Z',
    startedAt: '2026-01-02T00:00:00Z',
    endedAt: null,
  },
];

const mockMessages: Message[] = [
  {
    id: 'msg-1',
    sessionId: 'sess-12345678',
    sequence: 1,
    sender: 'chatgpt',
    recipient: 'knot',
    messageType: 'message',
    contentMarkdown: '## Architecture Review\n\nUse `PageShell` across all secondary tabs.',
    correlationId: 'corr-abc-123',
    createdAt: '2026-01-02T01:00:00Z',
  },
];

const mockAgStatus: AntigravityStatus = {
  state: 'ready',
  pid: null,
  sessionId: 'sess-12345678',
  cliConversationId: 'conv-uuid-987654321',
  workingDirectory: '/home/user/projects/knot',
  executionMode: 'default',
  model: null,
  effort: null,
  lastStartedAt: null,
  lastExitCode: 0,
  currentTurnPending: false,
  capabilities: {
    installed: true,
    executablePath: '/usr/local/bin/agy',
    version: '1.5.14',
    supportedModes: ['default', 'accept-edits', 'auto', 'plan'],
    supportsStreaming: true,
    supportsResumption: true,
    readiness: 'ready',
  },
};

const mockBridgeStatus: BridgeStatusInfo = {
  workspaceInitialized: true,
  bridgeRoot: '/home/user/.knot/bridge/proj-1',
  exists: true,
  readable: true,
  writable: true,
  watcherActive: true,
  watchedSessionsCount: 1,
  watchedSessionIds: ['sess-12345678'],
  desktopCommanderRunning: true,
  mcpPermissionConfigured: true,
  handshakeState: 'verified',
  activeProjectId: 'proj-1',
  activeSessionId: 'sess-12345678',
  lastInboundMessage: null,
  lastOutboundMessage: null,
  activeChallenge: null,
  sessionPaths: {
    projectDir: '/home/user/.knot/bridge/proj-1',
    sessionDir: '/home/user/.knot/bridge/proj-1/sessions/sess-12345678',
    inboxDir: '/home/user/.knot/bridge/proj-1/sessions/sess-12345678/inbox',
    processedDir: '/home/user/.knot/bridge/proj-1/sessions/sess-12345678/processed',
    rejectedDir: '/home/user/.knot/bridge/proj-1/sessions/sess-12345678/rejected',
    outboxDir: '/home/user/.knot/bridge/proj-1/sessions/sess-12345678/outbox',
    conversationFile: '/home/user/.knot/bridge/proj-1/sessions/sess-12345678/conversation.md',
  },
};

function setupMockApi() {
  (window as any).knotApi = {
    startDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    stopDesktopCommander: vi.fn().mockResolvedValue({ success: true }),
    getStatus: vi.fn().mockResolvedValue({
      state: 'Stopped',
      connectionState: 'disconnected',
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
      list: vi.fn().mockResolvedValue(mockProjects),
      get: vi.fn().mockResolvedValue(mockProjects[0]),
      create: vi.fn().mockResolvedValue(mockProjects[0]),
      update: vi.fn().mockResolvedValue(mockProjects[0]),
      updateTrustPolicy: vi.fn().mockResolvedValue(mockProjects[0]),
      archive: vi.fn().mockResolvedValue(mockProjects[0]),
      unarchive: vi.fn().mockResolvedValue(mockProjects[0]),
      selectDirectory: vi.fn().mockResolvedValue('/home/user/projects/knot'),
    },
    sessions: {
      list: vi.fn().mockResolvedValue(mockSessions),
      get: vi.fn().mockResolvedValue(mockSessions[0]),
      create: vi.fn().mockResolvedValue(mockSessions[0]),
      updateStatus: vi.fn().mockResolvedValue(mockSessions[0]),
      updateTitle: vi.fn().mockResolvedValue(mockSessions[0]),
    },
    messages: {
      list: vi.fn().mockResolvedValue(mockMessages),
      append: vi.fn().mockResolvedValue(mockMessages[0]),
    },
    tasks: {
      list: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 't-1' }),
      updateStatus: vi.fn().mockResolvedValue({ id: 't-1' }),
    },
    events: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockResolvedValue({ id: 'e-1' }),
    },
    antigravity: {
      detect: vi.fn().mockResolvedValue(mockAgStatus.capabilities),
      getStatus: vi.fn().mockResolvedValue(mockAgStatus),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
      interrupt: vi.fn().mockResolvedValue(undefined),
      resume: vi.fn().mockResolvedValue(undefined),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      getHistory: vi.fn().mockResolvedValue(mockMessages),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    bridge: {
      getStatus: vi.fn().mockResolvedValue(mockBridgeStatus),
      initSessionBridge: vi.fn().mockResolvedValue(mockBridgeStatus.sessionPaths),
      sendMessage: vi.fn().mockResolvedValue(mockMessages[0]),
      startConnectionTest: vi.fn().mockResolvedValue({ challengeId: 'c-1' }),
      openDirectory: vi.fn().mockResolvedValue(true),
      getInstructions: vi.fn().mockResolvedValue({}),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
  };
}

describe('Phase 4: Secondary Views Consistency & PageShell Standard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupMockApi();
  });

  it('ProjectList uses PageShell, dark Checkbox primitive, and hover-revealed Archive action', () => {
    const { container } = render(
      <ProjectList
        projects={mockProjects}
        isLoading={false}
        onSelectProject={vi.fn()}
        onRefresh={vi.fn()}
      />
    );

    expect(container.querySelector('.max-w-5xl.w-full.mx-auto.px-8.py-6')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Projects & Sessions' })).toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox', { name: 'Show archived' });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    const archiveBtn = screen.getByRole('button', { name: 'Archive Project' });
    expect(archiveBtn.className).toContain('opacity-0');
    expect(archiveBtn.className).toContain('group-hover:opacity-100');
    expect(screen.getByText('2 sessions')).toBeInTheDocument();
  });

  it('AntigravityWorkspace uses PageShell, SessionSelector, 4-col strip, and Recent Handoffs without full timeline', async () => {
    const onOpenWorkspace = vi.fn();
    const { container } = render(
      <AntigravityWorkspace onOpenWorkspace={onOpenWorkspace} />
    );

    expect(container.querySelector('.max-w-5xl.w-full.mx-auto.px-8.py-6')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Antigravity' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('project-selector')).toBeInTheDocument();
      expect(screen.getByTestId('session-selector')).toBeInTheDocument();
      expect(screen.getByText('Binary / Version')).toBeInTheDocument();
      expect(screen.getByText('CWD')).toBeInTheDocument();
      expect(screen.getByText('Conversation ID')).toBeInTheDocument();
      expect(screen.getByText('PID / Exit')).toBeInTheDocument();
      expect(screen.getByTestId('recent-handoffs-panel')).toBeInTheDocument();
    });

    expect(screen.queryByText('Session Conversation Timeline')).not.toBeInTheDocument();

    const workspaceBtn = screen.getByTestId('view-in-workspace-btn');
    fireEvent.click(workspaceBtn);
    expect(onOpenWorkspace).toHaveBeenCalledTimes(1);
  });

  it('ProcessManager uses PageShell, inline telemetry strip, and segmented log filter', async () => {
    const { container } = render(<ProcessManager />);

    expect(container.querySelector('.max-w-5xl.w-full.mx-auto.px-8.py-6')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Desktop Commander' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('process-telemetry-strip')).toBeInTheDocument();
      expect(screen.getByTestId('log-filter-segmented')).toBeInTheDocument();
    });
  });

  it('BridgeManager uses PageShell, SessionSelector, and renders BridgeMessagesPanel with MarkdownContent', async () => {
    const { container } = render(<BridgeManager />);

    await waitFor(() => {
      expect(container.querySelector('.max-w-5xl.w-full.mx-auto.px-8.py-6')).not.toBeNull();
      expect(screen.getByRole('heading', { name: 'ChatGPT Bridge' })).toBeInTheDocument();
      expect(screen.getByTestId('project-selector')).toBeInTheDocument();
      expect(screen.getByTestId('session-selector')).toBeInTheDocument();
      expect(screen.getByTestId('message-item-msg-1')).toBeInTheDocument();
    });

    expect(screen.getByText('Architecture Review').tagName.toLowerCase()).toBe('h2');

    fireEvent.click(screen.getByTestId('filter-canonical-btn'));
    expect(screen.queryByText(/### \[1\]/)).not.toBeInTheDocument();
    expect(screen.getByText('Architecture Review')).toBeInTheDocument();
  });
});
