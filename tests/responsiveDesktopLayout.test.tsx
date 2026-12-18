import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { App } from '../src/renderer/App.js';
import { UnifiedSidebar } from '../src/renderer/components/Workspace/UnifiedSidebar.js';
import type { Project, Session } from '../src/shared/types.js';

function createMockKnotApi() {
  const dummyProject: Project = {
    id: 'p-layout-1',
    name: 'Layout Test Project',
    repositoryPath: '/mock/repos/layout-test',
    repositoryRemote: 'git@github.com:axonel/knot.git',
    trustPolicy: 'approval_required',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    archivedAt: null,
  };

  const dummySession: Session = {
    id: 's-layout-1',
    projectId: 'p-layout-1',
    title: 'Hyprland Layout Session',
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastActivityAt: new Date().toISOString(),
    startedAt: new Date().toISOString(),
    endedAt: null,
    metadata: null,
  };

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
      create: vi.fn(),
      update: vi.fn(),
      updateTrustPolicy: vi.fn(),
      archive: vi.fn(),
      unarchive: vi.fn(),
      selectDirectory: vi.fn().mockResolvedValue('/mock/selected'),
    },
    sessions: {
      list: vi.fn().mockResolvedValue([dummySession]),
      get: vi.fn().mockResolvedValue(dummySession),
      create: vi.fn(),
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
          contentMarkdown: 'Testing desktop layout at 960px width.',
          createdAt: new Date().toISOString(),
        },
      ]),
      append: vi.fn(),
    },
    tasks: { list: vi.fn().mockResolvedValue([]), get: vi.fn(), create: vi.fn(), updateStatus: vi.fn() },
    events: { list: vi.fn().mockResolvedValue([]), append: vi.fn(), getTaskTrace: vi.fn(), exportTaskTrace: vi.fn() },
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
      sendMessage: vi.fn(),
      startConnectionTest: vi.fn(),
      openDirectory: vi.fn(),
      getInstructions: vi.fn(),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    antigravity: {
      detect: vi.fn().mockResolvedValue({ installed: true, readiness: 'ready', supportedModes: ['default'] }),
      getStatus: vi.fn().mockResolvedValue({
        sessionId: dummySession.id,
        state: 'ready',
        pid: 100,
        cliConversationId: null,
        workingDirectory: '/mock/repos/layout-test',
        executionMode: 'default',
        model: null,
        effort: null,
        lastStartedAt: null,
        lastExitCode: null,
        currentTurnPending: false,
        capabilities: { installed: true, readiness: 'ready', supportedModes: ['default'], supportsStreaming: true, supportsResumption: true },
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
    git: { getTaskDiff: vi.fn(), getFileDiff: vi.fn(), getRepoStatus: vi.fn().mockResolvedValue({ repositoryPath: '/mock', branch: 'main', head: 'abc', isClean: true, stagedFiles: [], unstagedFiles: [], untrackedFiles: [] }) },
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
    reliability: { getDiagnostics: vi.fn(), reconcile: vi.fn() },
  };
}

describe('Responsive Desktop Layout (Phase 5 Unified Shell)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    (window as unknown as { knotApi: ReturnType<typeof createMockKnotApi> }).knotApi = createMockKnotApi();
  });

  it('renders UnifiedSidebar with project list, search toggle, new project, and Settings button', () => {
    const onOpenSettings = vi.fn();
    render(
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
        onOpenSettings={onOpenSettings}
      />
    );

    expect(screen.getByText('Projects')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar-add-project-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('sidebar-settings-btn'));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('collapses inspector below 1080px and sidebar below 900px cleanly while prioritizing conversation', async () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1920 });
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Testing desktop layout at 960px width.')).toBeInTheDocument();
    });

    // Open inspector on wide viewport
    fireEvent.click(screen.getByTestId('toggle-inspector-btn'));
    expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();

    // Narrow below 1080px -> inspector auto-collapses
    act(() => {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 960 });
      window.dispatchEvent(new Event('resize'));
    });

    await waitFor(() => {
      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
      expect(screen.getByTestId('unified-sidebar')).toBeInTheDocument();
    });

    // Narrow below 900px -> sidebar auto-collapses
    act(() => {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 820 });
      window.dispatchEvent(new Event('resize'));
    });

    await waitFor(() => {
      expect(screen.queryByTestId('unified-sidebar')).not.toBeInTheDocument();
      expect(screen.getByTestId('conversation-stream')).toBeInTheDocument();
    });
  });
});
