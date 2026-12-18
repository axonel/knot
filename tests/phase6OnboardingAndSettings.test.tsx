import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { CollaborationWorkspace } from '../src/renderer/components/Workspace/CollaborationWorkspace.js';
import { PREF_STORAGE_KEYS } from '../src/renderer/hooks/useAppPreferences.js';
import type { Project, Session } from '../src/shared/types.js';

function createStatefulPhase6MockApi(initialProjects: Project[] = [], initialSessions: Session[] = []) {
  let projects = [...initialProjects];
  let sessions = [...initialSessions];
  let projectSeq = 1;
  let sessionSeq = 1;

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
    getLogs: vi.fn().mockResolvedValue([
      {
        id: 'l-1',
        timestamp: new Date().toISOString(),
        level: 'stdout' as const,
        message: 'Connected with token [REDACTED]',
      },
    ]),
    clearLogs: vi.fn().mockResolvedValue(undefined),
    onStatusChange: vi.fn().mockReturnValue(vi.fn()),
    onLog: vi.fn().mockReturnValue(vi.fn()),
    app: {
      getInfo: vi.fn().mockResolvedValue({
        name: 'Knot',
        version: '1.0.0',
        electronVersion: '40.0.0',
        chromeVersion: '134.0.0',
        nodeVersion: '22.0.0',
        sqliteVersion: '3.47.0',
        platform: 'linux',
        arch: 'x64',
        repositoryUrl: 'https://github.com/axonel/knot',
        license: 'MIT',
      }),
    },
    environment: {
      check: vi.fn().mockResolvedValue({
        checkedAt: new Date().toISOString(),
        platform: 'linux',
        arch: 'x64',
        items: [
          {
            id: 'os',
            label: 'Operating system',
            required: true,
            status: 'ready' as const,
            detail: 'linux (x64)',
          },
          {
            id: 'filesystem',
            label: 'Workspace folder permissions',
            required: true,
            status: 'ready' as const,
            detail: 'Bridge workspace folder is readable and writable.',
          },
          {
            id: 'git',
            label: 'Git CLI',
            required: false,
            status: 'ready' as const,
            detail: 'git version 2.48.0',
          },
        ],
      }),
    },
    projects: {
      list: vi.fn().mockImplementation((includeArchived?: boolean) =>
        Promise.resolve(includeArchived ? [...projects] : projects.filter((p) => !p.archivedAt))
      ),
      get: vi.fn().mockImplementation((id: string) => Promise.resolve(projects.find((p) => p.id === id) || null)),
      create: vi.fn().mockImplementation((input: { name: string; repositoryPath?: string }) => {
        const created: Project = {
          id: `proj-onboard-${projectSeq++}`,
          name: input.name,
          repositoryPath: input.repositoryPath || null,
          repositoryRemote: null,
          trustPolicy: 'approval_required',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          archivedAt: null,
        };
        projects = [created, ...projects];
        return Promise.resolve(created);
      }),
      update: vi.fn().mockImplementation((id: string, input: { name?: string; repositoryPath?: string }) => {
        projects = projects.map((p) =>
          p.id === id
            ? {
                ...p,
                name: input.name ?? p.name,
                repositoryPath: input.repositoryPath !== undefined ? input.repositoryPath : p.repositoryPath,
                updatedAt: new Date().toISOString(),
              }
            : p
        );
        return Promise.resolve(projects.find((p) => p.id === id)!);
      }),
      updateTrustPolicy: vi.fn().mockImplementation((id: string, trustPolicy: 'approval_required' | 'trusted') => {
        projects = projects.map((p) => (p.id === id ? { ...p, trustPolicy } : p));
        return Promise.resolve(projects.find((p) => p.id === id)!);
      }),
      archive: vi.fn().mockImplementation((id: string) => {
        projects = projects.map((p) => (p.id === id ? { ...p, archivedAt: new Date().toISOString() } : p));
        return Promise.resolve(projects.find((p) => p.id === id)!);
      }),
      unarchive: vi.fn().mockImplementation((id: string) => {
        projects = projects.map((p) => (p.id === id ? { ...p, archivedAt: null } : p));
        return Promise.resolve(projects.find((p) => p.id === id)!);
      }),
      selectDirectory: vi.fn().mockResolvedValue('/tmp/sample-repo'),
      validateDirectory: vi.fn().mockImplementation((dirPath: string) => {
        if (dirPath.includes('missing')) {
          return Promise.resolve({
            valid: false,
            exists: false,
            isDirectory: false,
            readable: false,
            isGitRepo: false,
            error: `Directory does not exist: ${dirPath}`,
          });
        }
        return Promise.resolve({
          valid: true,
          exists: true,
          isDirectory: true,
          readable: true,
          isGitRepo: true,
          branch: 'main',
          remoteUrl: null,
          warning: null,
        });
      }),
    },
    sessions: {
      list: vi.fn().mockImplementation((projectId: string, includeArchived?: boolean) =>
        Promise.resolve(
          sessions.filter(
            (s) => s.projectId === projectId && (includeArchived ? true : s.status !== 'archived')
          )
        )
      ),
      get: vi.fn().mockImplementation((id: string) => Promise.resolve(sessions.find((s) => s.id === id) || null)),
      create: vi.fn().mockImplementation((input: { projectId: string; title: string }) => {
        const created: Session = {
          id: `sess-onboard-${sessionSeq++}`,
          projectId: input.projectId,
          title: input.title,
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastActivityAt: new Date().toISOString(),
          startedAt: new Date().toISOString(),
          endedAt: null,
          metadata: null,
        };
        sessions = [created, ...sessions];
        return Promise.resolve(created);
      }),
      updateStatus: vi.fn().mockImplementation((id: string, status: Session['status']) => {
        sessions = sessions.map((s) => (s.id === id ? { ...s, status } : s));
        return Promise.resolve(sessions.find((s) => s.id === id)!);
      }),
      updateTitle: vi.fn().mockImplementation((id: string, title: string) => {
        sessions = sessions.map((s) => (s.id === id ? { ...s, title } : s));
        return Promise.resolve(sessions.find((s) => s.id === id)!);
      }),
    },
    messages: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockResolvedValue({ id: 'm-new' }),
    },
    tasks: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 't-new' }),
      updateStatus: vi.fn().mockResolvedValue({ id: 't-new' }),
    },
    events: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockResolvedValue({ id: 'e-new' }),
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
      }),
      initSessionBridge: vi.fn().mockResolvedValue({
        projectDir: '/tmp/bridge/p',
        sessionDir: '/tmp/bridge/s',
        inboxDir: '/tmp/bridge/s/inbox',
        processedDir: '/tmp/bridge/s/processed',
        rejectedDir: '/tmp/bridge/s/rejected',
        outboxDir: '/tmp/bridge/s/outbox',
        conversationFile: '/tmp/bridge/s/conversation.md',
      }),
      sendMessage: vi.fn().mockResolvedValue({ id: 'msg-1' }),
      startConnectionTest: vi.fn().mockResolvedValue({ challengeId: 'c-1' }),
      openDirectory: vi.fn().mockResolvedValue(true),
      getInstructions: vi.fn().mockResolvedValue({
        bridgeRoot: '/tmp/bridge',
        sessionDir: '/tmp/bridge/s',
        inboxDir: '/tmp/bridge/s/inbox',
        outboxDir: '/tmp/bridge/s/outbox',
        allowedDirectoriesConfig: '{}',
        chatgptPrompt: 'Prompt',
      }),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    antigravity: {
      detect: vi.fn().mockResolvedValue({
        installed: true,
        executablePath: '/usr/bin/agy',
        version: '1.5.14',
        supportedModes: ['default', 'plan'],
        supportsStreaming: true,
        supportsResumption: true,
        readiness: 'ready',
      }),
      getStatus: vi.fn().mockResolvedValue({
        sessionId: null,
        state: 'stopped',
        pid: null,
        cliConversationId: null,
        workingDirectory: null,
        executionMode: 'default',
        model: null,
        effort: null,
        lastStartedAt: null,
        lastExitCode: null,
        capabilities: {
          installed: true,
          executablePath: '/usr/bin/agy',
          version: '1.5.14',
          supportedModes: ['default', 'plan'],
          supportsStreaming: true,
          supportsResumption: true,
          readiness: 'ready',
        },
        currentTurnPending: false,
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
      approveTask: vi.fn().mockResolvedValue({}),
      rejectTask: vi.fn().mockResolvedValue({}),
      cancelTask: vi.fn().mockResolvedValue({}),
      retryTask: vi.fn().mockResolvedValue({}),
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
    reliability: {
      getDiagnostics: vi.fn().mockResolvedValue({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: { available: true, path: ':memory:', version: 8, walMode: true, busyTimeout: 5000 },
        bridge: { status: 'watching', activeWatchersCount: 0, watchedPaths: [], pendingInboundCount: 0, rejectedCount: 0 },
        orchestration: { activeProcessesCount: 0, runningTasksCount: 0, queuedTasksCount: 0, awaitingApprovalCount: 0, interruptedTasksCount: 0, pendingResultsPublicationCount: 0 },
        reconciliation: { lastReconciliationAt: new Date().toISOString(), lastDurationMs: 4, issuesDetectedTotal: 0, issuesRepairedTotal: 0 },
      }),
      reconcile: vi.fn().mockResolvedValue({
        id: 'rec-1',
        reconciledAt: new Date().toISOString(),
        durationMs: 4,
        tasksReconciled: 0,
        bridgeFilesReconciled: 0,
        contextDocsReconciled: 0,
        resultsReconciled: 0,
        issuesDetected: 1,
        issuesRepaired: 1,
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
    security: {
      getDiagnostics: vi.fn().mockResolvedValue({
        status: 'enforced',
        timestamp: new Date().toISOString(),
        bridgeTrust: {
          mode: 'unauthenticated_filesystem',
          description: 'Local files only',
          senderIdentityGuaranteed: false,
        },
        projectTrust: {
          projectId: 'proj-ret-1',
          projectName: 'Returning Project',
          trustPolicy: 'approval_required',
          trustedProjectsCount: 0,
          approvalRequiredProjectsCount: 1,
        },
        taskAuthorization: {
          pendingApprovalsCount: 0,
          sensitivePolicy: 'Approval required',
          contentHashIntegrityEnforced: true,
        },
        antigravityPermissions: {
          mode: 'native_interactive_permissions',
          dangerouslySkipPermissions: false,
          alwaysProceed: false,
          sandboxActive: true,
          nativePermissionsPreserved: true,
        },
        filesystemScope: {
          enforceRepositoryBoundaries: true,
          rejectSymlinkEscapes: true,
          maxMessageSizeBytes: 262144,
        },
        desktopCommander: {
          running: false,
          isolatedConfig: true,
          independentAccessControl: true,
        },
      }),
    },
  };
}

describe('Phase 6: Onboarding, Centralized Settings & Secondary Interactions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-density');
    document.documentElement.removeAttribute('data-font-scale');
    document.documentElement.classList.remove('reduce-motion');
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('1. auto-launches first-run onboarding with 0 projects, validates directories, creates project & session, and enters workspace', async () => {
    const api = createStatefulPhase6MockApi();
    (window as any).knotApi = api;

    render(<CollaborationWorkspace />);

    // Auto-opens on Step 0 (Welcome)
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-flow')).toBeInTheDocument();
      expect(screen.getByTestId('onboarding-step-welcome')).toBeInTheDocument();
    });

    // Step 0 -> Step 1 (Environment check)
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-step-environment')).toBeInTheDocument();
      expect(api.environment.check).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Operating system')).toBeInTheDocument();
    });

    // Step 1 -> Step 2 (Connect agents)
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-step-agents')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('onboarding-detect-agy-btn'));
    await waitFor(() => {
      expect(api.antigravity.detect).toHaveBeenCalled();
    });

    // Step 2 -> Step 3 (Open a project with real invalid vs valid validation feedback)
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-step-project')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByTestId('onboarding-project-name'), {
      target: { value: 'Knot Sample' },
    });
    fireEvent.change(screen.getByTestId('onboarding-project-path'), {
      target: { value: '/tmp/missing-folder' },
    });
    fireEvent.click(screen.getByTestId('onboarding-create-project-btn'));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('/tmp/missing-folder');
    });
    expect(api.projects.create).not.toHaveBeenCalled();

    // Valid directory via Browse
    fireEvent.click(screen.getByTestId('onboarding-browse-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-project-path')).toHaveValue('/tmp/sample-repo');
      expect(screen.getByText(/Git repository verified \(branch main\)/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('onboarding-create-project-btn'));

    // Step 4 (Start session) -> Open workspace
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-step-session')).toBeInTheDocument();
      expect(api.projects.create).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(screen.getByTestId('onboarding-session-title'), {
      target: { value: 'First Collaboration' },
    });
    fireEvent.click(screen.getByTestId('onboarding-finish-btn'));

    await waitFor(() => {
      expect(api.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'First Collaboration' })
      );
      expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument();
      expect(screen.getByTestId('conversation-stream')).toHaveTextContent('First Collaboration');
    });
  });

  it('2. persists interrupted onboarding step across remount, supports Skip setup, and replays via Settings -> General', async () => {
    const api = createStatefulPhase6MockApi();
    (window as any).knotApi = api;

    const firstMount = render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('onboarding-step-welcome')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-step-environment')).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(PREF_STORAGE_KEYS.onboardingStep)).toBe('1');
    firstMount.unmount();

    // Remount resumes directly on Step 1
    const secondMount = render(<CollaborationWorkspace />);
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-step-environment')).toBeInTheDocument();
    });

    // Skip setup marks onboarding completed and closes cleanly
    fireEvent.click(screen.getByTestId('onboarding-skip-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument();
      expect(screen.getByTestId('unified-app-shell')).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(PREF_STORAGE_KEYS.onboardingCompleted)).toBe('true');
    secondMount.unmount();

    // Third mount stays in workspace and allows replay from Settings -> General
    render(<CollaborationWorkspace />);
    await waitFor(() => {
      expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('sidebar-settings-btn'));
    fireEvent.click(await screen.findByTestId('replay-onboarding-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('onboarding-flow')).toBeInTheDocument();
      expect(screen.getByTestId('onboarding-step-welcome')).toBeInTheDocument();
    });
  });

  it('3. returning users with existing projects bypass onboarding and persist Appearance/General preferences', async () => {
    const existingProject: Project = {
      id: 'proj-ret-1',
      name: 'Returning Project',
      repositoryPath: '/tmp/ret-repo',
      repositoryRemote: null,
      trustPolicy: 'approval_required',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      archivedAt: null,
    };
    const existingSession: Session = {
      id: 'sess-ret-1',
      projectId: 'proj-ret-1',
      title: 'Saved Session',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
      endedAt: null,
      metadata: null,
    };

    const api = createStatefulPhase6MockApi([existingProject], [existingSession]);
    (window as any).knotApi = api;

    const first = render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('unified-app-shell')).toBeInTheDocument();
      expect(screen.getByTestId('conversation-stream')).toHaveTextContent('Saved Session');
    });
    expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument();

    // Open Settings with Ctrl+, keyboard shortcut
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ',', ctrlKey: true, bubbles: true }));
    });
    await waitFor(() => {
      expect(screen.getByTestId('settings-view')).toBeInTheDocument();
    });

    // Change General default recipient & confirm stop
    fireEvent.change(screen.getByTestId('pref-default-recipient'), {
      target: { value: 'antigravity' },
    });
    fireEvent.click(screen.getByTestId('pref-confirm-stop'));

    // Change Appearance density, font scale, and reduced motion
    fireEvent.click(screen.getByTestId('settings-nav-appearance'));
    fireEvent.click(screen.getByTestId('pref-density-compact'));
    fireEvent.change(screen.getByTestId('pref-font-scale'), { target: { value: 'large' } });
    fireEvent.change(screen.getByTestId('pref-reduced-motion'), { target: { value: 'reduce' } });

    expect(document.documentElement.getAttribute('data-density')).toBe('compact');
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('large');
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);

    // Esc returns cleanly to workspace
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await waitFor(() => {
      expect(screen.queryByTestId('settings-view')).not.toBeInTheDocument();
    });
    first.unmount();

    // Remount preserves all stored preferences
    render(<CollaborationWorkspace />);
    await waitFor(() => {
      expect(screen.getByTestId('unified-composer')).toHaveTextContent('Antigravity');
      expect(document.documentElement.getAttribute('data-density')).toBe('compact');
      expect(document.documentElement.getAttribute('data-font-scale')).toBe('large');
      expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);
    });
  });

  it('4. manages Projects, Sessions, Security trust confirmation, Diagnostics reconcile, and Archive/Restore flows', async () => {
    const proj: Project = {
      id: 'proj-ret-1',
      name: 'Returning Project',
      repositoryPath: '/tmp/ret-repo',
      repositoryRemote: null,
      trustPolicy: 'approval_required',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      archivedAt: null,
    };
    const sess: Session = {
      id: 'sess-ret-1',
      projectId: 'proj-ret-1',
      title: 'Saved Session',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
      endedAt: null,
      metadata: null,
    };

    const api = createStatefulPhase6MockApi([proj], [sess]);
    (window as any).knotApi = api;

    render(<CollaborationWorkspace />);

    await waitFor(() => {
      expect(screen.getByTestId('sidebar-session-menu-sess-ret-1')).toBeInTheDocument();
    });

    // Rename session from UnifiedSidebar menu
    fireEvent.click(screen.getByTestId('sidebar-session-menu-sess-ret-1'));
    fireEvent.click(screen.getByText('Rename session'));
    await waitFor(() => {
      expect(screen.getByTestId('rename-session-dialog')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByTestId('rename-session-input'), {
      target: { value: 'Renamed Worktree Session' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save title' }));
    await waitFor(() => {
      expect(api.sessions.updateTitle).toHaveBeenCalledWith('sess-ret-1', 'Renamed Worktree Session');
      expect(screen.queryByTestId('rename-session-dialog')).not.toBeInTheDocument();
    });

    // Edit & Archive/Restore project in Settings -> Projects
    fireEvent.click(screen.getByTestId('sidebar-settings-btn'));
    fireEvent.click(await screen.findByTestId('settings-nav-projects'));

    await waitFor(() => {
      expect(screen.getByTestId('edit-project-btn-proj-ret-1')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('edit-project-btn-proj-ret-1'));
    await waitFor(() => {
      expect(screen.getByTestId('edit-project-dialog')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByTestId('edit-project-name-input'), {
      target: { value: 'Edited Repo Name' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => {
      expect(api.projects.update).toHaveBeenCalledWith('proj-ret-1', {
        name: 'Edited Repo Name',
        repositoryPath: '/tmp/ret-repo',
      });
    });

    // Archive via ConfirmActionModal then Restore with Show archived
    fireEvent.click(screen.getByTestId('archive-project-btn-proj-ret-1'));
    await waitFor(() => {
      expect(screen.getByTestId('confirm-action-dialog')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('confirm-action-btn'));
    await waitFor(() => {
      expect(api.projects.archive).toHaveBeenCalledWith('proj-ret-1');
    });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Show archived' }));
    fireEvent.click(await screen.findByTestId('restore-project-btn-proj-ret-1'));
    await waitFor(() => {
      expect(api.projects.unarchive).toHaveBeenCalledWith('proj-ret-1');
    });

    // Security policy switching requires confirmation to switch to Trusted
    fireEvent.click(screen.getByTestId('settings-nav-security'));
    await waitFor(() => {
      expect(screen.getByTestId('toggle-trust-policy-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('toggle-trust-policy-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('confirm-trust-policy-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('confirm-trust-policy-btn'));
    await waitFor(() => {
      expect(api.projects.updateTrustPolicy).toHaveBeenCalledWith('proj-ret-1', 'trusted');
    });

    // Diagnostics section: reconcile and copy bundle
    fireEvent.click(screen.getByTestId('settings-nav-diagnostics'));
    await waitFor(() => {
      expect(screen.getByTestId('diagnostics-reconcile-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('diagnostics-reconcile-btn'));
    await waitFor(() => {
      expect(api.reliability.reconcile).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/repaired 1 of 1/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('copy-diagnostics-bundle-btn'));
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });
});
