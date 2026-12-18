import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KnotLogo } from '../src/renderer/components/KnotLogo.js';
import { App } from '../src/renderer/App.js';
import { CollaborationWorkspace } from '../src/renderer/components/Workspace/CollaborationWorkspace.js';
import { AntigravityExecutionPanel } from '../src/renderer/components/Workspace/AntigravityExecutionPanel.js';
import { ConversationStream } from '../src/renderer/components/Workspace/ConversationStream.js';
import {
  ConfirmActionModal,
  EditProjectModal,
  NewProjectModal,
  RenameSessionModal,
} from '../src/renderer/components/Workspace/WorkspaceModals.js';
import { AboutSettingsSection } from '../src/renderer/components/Settings/AboutSettingsSection.js';
import { AgentsSettingsSection } from '../src/renderer/components/Settings/AgentsSettingsSection.js';
import { ConnectionsSettingsSection } from '../src/renderer/components/Settings/ConnectionsSettingsSection.js';
import { SystemStatusProvider } from '../src/renderer/hooks/useSystemStatus.js';
import type { Project, Session, Message } from '../src/shared/types.js';

function createMockKnotApi() {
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
      create: vi.fn().mockImplementation((d) =>
        Promise.resolve({
          id: 'p-1',
          trustPolicy: 'approval_required',
          ...d,
          createdAt: '',
          updatedAt: '',
          archivedAt: null,
          sessionCount: 0,
        })
      ),
      update: vi.fn().mockImplementation((id, d) =>
        Promise.resolve({
          id,
          trustPolicy: 'approval_required',
          ...d,
          createdAt: '',
          updatedAt: '',
          archivedAt: null,
          sessionCount: 0,
        })
      ),
      updateTrustPolicy: vi.fn().mockImplementation((id, trustPolicy) =>
        Promise.resolve({
          id,
          name: 'P',
          trustPolicy,
          repositoryPath: null,
          repositoryRemote: null,
          createdAt: '',
          updatedAt: '',
          archivedAt: null,
          sessionCount: 0,
        })
      ),
      archive: vi.fn().mockImplementation((id) =>
        Promise.resolve({
          id,
          name: 'Archived',
          trustPolicy: 'approval_required',
          repositoryPath: null,
          repositoryRemote: null,
          createdAt: '',
          updatedAt: '',
          archivedAt: new Date().toISOString(),
          sessionCount: 0,
        })
      ),
      unarchive: vi.fn().mockImplementation((id) =>
        Promise.resolve({
          id,
          name: 'Active',
          trustPolicy: 'approval_required',
          repositoryPath: null,
          repositoryRemote: null,
          createdAt: '',
          updatedAt: '',
          archivedAt: null,
          sessionCount: 0,
        })
      ),
      selectDirectory: vi.fn().mockResolvedValue('/mock/path'),
    },
    sessions: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation((d) =>
        Promise.resolve({
          id: 's-1',
          ...d,
          status: 'active',
          createdAt: '',
          updatedAt: '',
          lastActivityAt: '',
          startedAt: '',
          endedAt: null,
          metadata: null,
        })
      ),
      updateStatus: vi.fn().mockImplementation((id, status) =>
        Promise.resolve({
          id,
          projectId: 'p-1',
          title: 'S',
          status,
          createdAt: '',
          updatedAt: '',
          lastActivityAt: '',
          startedAt: '',
          endedAt: null,
          metadata: null,
        })
      ),
      updateTitle: vi.fn().mockImplementation((id, title) =>
        Promise.resolve({
          id,
          projectId: 'p-1',
          title,
          status: 'active',
          createdAt: '',
          updatedAt: '',
          lastActivityAt: '',
          startedAt: '',
          endedAt: null,
          metadata: null,
        })
      ),
    },
    messages: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockImplementation((d) => Promise.resolve({ id: 'm-1', ...d, sequence: 1, createdAt: '' })),
    },
    tasks: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation((d) =>
        Promise.resolve({
          id: 't-1',
          ...d,
          status: 'pending',
          createdAt: '',
          updatedAt: '',
          startedAt: null,
          completedAt: null,
          payload: null,
        })
      ),
      updateStatus: vi.fn().mockImplementation((id, status) =>
        Promise.resolve({
          id,
          sessionId: 's-1',
          title: 'T',
          status,
          createdAt: '',
          updatedAt: '',
          startedAt: null,
          completedAt: null,
          payload: null,
        })
      ),
    },
    events: {
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockImplementation((d) => Promise.resolve({ id: 'e-1', ...d, createdAt: '' })),
      getTaskTrace: vi.fn().mockResolvedValue({
        task: {
          id: 't-1',
          sessionId: 's-1',
          title: 'Task 1',
          status: 'succeeded',
          createdAt: '',
          updatedAt: '',
          startedAt: null,
          completedAt: null,
          payload: null,
        },
        events: [],
        stages: [],
        summary: {
          taskId: 't-1',
          taskTitle: 'Task 1',
          status: 'succeeded',
          priority: 'normal',
          executionMode: 'default',
          assignedAt: '',
          dispatchedAt: null,
          completedAt: null,
          totalDurationMs: null,
          queueDurationMs: null,
          executionDurationMs: null,
          isApproved: true,
          approver: null,
          hasGitVerification: false,
          verifiedCommit: null,
          hasChatGptVerification: false,
          chatGptVerificationSummary: null,
        },
      }),
      exportTaskTrace: vi.fn().mockResolvedValue('# Task Execution Trace'),
    },
    bridge: {
      getStatus: vi.fn().mockResolvedValue({
        workspaceInitialized: true,
        bridgeRoot: '/mock/bridge/v1',
        exists: true,
        readable: true,
        writable: true,
        watcherActive: true,
        watchedSessionsCount: 1,
        watchedSessionIds: ['s-1'],
        desktopCommanderRunning: true,
        mcpPermissionConfigured: true,
        handshakeState: 'workspace_ready',
        activeProjectId: null,
        activeSessionId: null,
        lastInboundMessage: null,
        lastOutboundMessage: null,
      }),
      initSessionBridge: vi.fn().mockResolvedValue({
        projectDir: '/mock/bridge/v1/projects/p-1',
        sessionDir: '/mock/bridge/v1/projects/p-1/sessions/s-1',
        inboxDir: '/mock/bridge/v1/projects/p-1/sessions/s-1/inbox/chatgpt',
        processedDir: '/mock/bridge/v1/projects/p-1/sessions/s-1/processed/chatgpt',
        rejectedDir: '/mock/bridge/v1/projects/p-1/sessions/s-1/rejected/chatgpt',
        outboxDir: '/mock/bridge/v1/projects/p-1/sessions/s-1/outbox/knot',
        conversationFile: '/mock/bridge/v1/projects/p-1/sessions/s-1/conversation.md',
      }),
      sendMessage: vi.fn().mockImplementation((_p, s, c) =>
        Promise.resolve({
          id: 'm-out-1',
          sessionId: s,
          sequence: 1,
          sender: 'knot',
          recipient: 'chatgpt',
          messageType: 'text',
          contentMarkdown: c,
          correlationId: null,
          createdAt: new Date().toISOString(),
        })
      ),
      startConnectionTest: vi.fn().mockResolvedValue({
        id: 'chal-1',
        challengeId: 'knot-challenge-1234',
        projectId: 'p-1',
        sessionId: 's-1',
        outboxFilePath: '/mock/outbox/handshake.md',
        inboxExpectedFilePath: '/mock/inbox/handshake.md',
        instructions: 'Test instructions',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
        status: 'pending',
      }),
      openDirectory: vi.fn().mockResolvedValue(true),
      getInstructions: vi.fn().mockResolvedValue({
        bridgeRoot: '/mock/bridge/v1',
        sessionDir: '/mock/bridge/v1/projects/p-1/sessions/s-1',
        inboxDir: '/mock/inbox',
        outboxDir: '/mock/outbox',
        allowedDirectoriesConfig: '{\n  "allowedDirectories": ["/mock/bridge/v1"]\n}',
        chatgptPrompt: 'ChatGPT prompt snippet',
      }),
      onEvent: vi.fn().mockReturnValue(() => {}),
    },
    antigravity: {
      detect: vi.fn().mockResolvedValue({
        installed: true,
        executablePath: '/usr/bin/agy',
        version: '1.5.14',
        supportedModes: ['default', 'accept-edits', 'auto', 'plan'],
        supportsStreaming: true,
        supportsResumption: true,
        readiness: 'ready',
      }),
      getStatus: vi.fn().mockResolvedValue({
        sessionId: 's-1',
        state: 'ready',
        pid: 12345,
        cliConversationId: 'agy-conv-1',
        workingDirectory: '/home/user/project',
        executionMode: 'default',
        model: null,
        effort: null,
        lastStartedAt: new Date().toISOString(),
        lastExitCode: null,
        capabilities: {
          installed: true,
          executablePath: '/usr/bin/agy',
          version: '1.5.14',
          supportedModes: ['default', 'accept-edits', 'auto', 'plan'],
          supportsStreaming: true,
          supportsResumption: true,
          readiness: 'ready',
        },
        currentTurnPending: false,
        lastResult: null,
      }),
      start: vi.fn().mockResolvedValue(undefined),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
      interrupt: vi.fn().mockResolvedValue(undefined),
      resume: vi.fn().mockResolvedValue(undefined),
      getHistory: vi.fn().mockResolvedValue([]),
      onEvent: vi.fn().mockReturnValue(() => {}),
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
      onEvent: vi.fn().mockReturnValue(() => {}),
    },
    git: {
      getTaskDiff: vi.fn().mockResolvedValue(null),
      getFileDiff: vi.fn().mockResolvedValue(null),
      getRepoStatus: vi.fn().mockResolvedValue(null),
    },
    context: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation((d) =>
        Promise.resolve({
          id: 'ctx-1',
          ...d,
          currentRevision: 1,
          isArchived: false,
          requiresVerification: false,
          contentHash: 'hash',
          createdAt: '',
          updatedAt: '',
          archivedAt: null,
        })
      ),
      update: vi.fn().mockImplementation((id, d) =>
        Promise.resolve({
          id,
          ...d,
          currentRevision: 2,
          isArchived: false,
          requiresVerification: false,
          contentHash: 'hash2',
          createdAt: '',
          updatedAt: '',
          archivedAt: null,
        })
      ),
      archive: vi.fn().mockImplementation((id) =>
        Promise.resolve({
          id,
          isArchived: true,
          currentRevision: 1,
          requiresVerification: false,
          contentHash: 'hash',
          createdAt: '',
          updatedAt: '',
          archivedAt: new Date().toISOString(),
        })
      ),
      restore: vi.fn().mockImplementation((id) =>
        Promise.resolve({
          id,
          isArchived: false,
          currentRevision: 1,
          requiresVerification: false,
          contentHash: 'hash',
          createdAt: '',
          updatedAt: '',
          archivedAt: null,
        })
      ),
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
        bridge: { status: 'watching', activeWatchersCount: 1, watchedPaths: [], pendingInboundCount: 0, rejectedCount: 0 },
        orchestration: {
          activeProcessesCount: 0,
          runningTasksCount: 0,
          queuedTasksCount: 0,
          awaitingApprovalCount: 0,
          interruptedTasksCount: 0,
          pendingResultsPublicationCount: 0,
        },
        reconciliation: {
          lastReconciliationAt: new Date().toISOString(),
          lastDurationMs: 5,
          issuesDetectedTotal: 0,
          issuesRepairedTotal: 0,
        },
      }),
      reconcile: vi.fn().mockResolvedValue({
        id: 'mock-reconciliation',
        reconciledAt: new Date().toISOString(),
        durationMs: 5,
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
    security: {
      getDiagnostics: vi.fn().mockResolvedValue({
        status: 'enforced',
        timestamp: new Date().toISOString(),
        bridgeTrust: {
          mode: 'unauthenticated_filesystem',
          description: 'Bridge inbox files are unauthenticated local files.',
          senderIdentityGuaranteed: false,
        },
        projectTrust: {
          projectId: 'p-1',
          projectName: 'Mock Project',
          trustPolicy: 'approval_required',
          trustedProjectsCount: 0,
          approvalRequiredProjectsCount: 1,
        },
        taskAuthorization: {
          pendingApprovalsCount: 0,
          sensitivePolicy: 'Sensitive tasks require approval',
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

describe('UI and Branding Components', () => {
  beforeEach(() => {
    window.localStorage.clear();
    (window as any).knotApi = createMockKnotApi();
  });

  describe('KnotLogo', () => {
    it('renders the scalable SVG geometric mark', () => {
      render(<KnotLogo />);
      expect(screen.getByLabelText('Knot logo')).toBeInTheDocument();
    });

    it('renders text and tagline when requested', () => {
      render(<KnotLogo showText={true} subtitle={true} />);
      expect(screen.getByText('Knot')).toBeInTheDocument();
      expect(screen.getByText('Where AI agents work together.')).toBeInTheDocument();
    });
  });

  describe('App Shell', () => {
    it('renders the complete Knot unified application workspace', () => {
      render(<App />);

      expect(screen.getAllByText('Knot').length).toBeGreaterThan(0);
      expect(screen.getByTestId('unified-app-shell')).toBeInTheDocument();
      expect(screen.getByTestId('app-topbar')).toHaveTextContent('No active session');
      expect(screen.getByTestId('unified-sidebar')).toBeInTheDocument();
      expect(screen.getByTestId('app-statusbar')).toBeInTheDocument();
      expect(screen.getByTestId('sidebar-settings-btn')).toBeInTheDocument();
    });
  });

  describe('Secondary Dialogs & Settings Sections', () => {
    it('renders NewProjectModal, EditProjectModal, RenameSessionModal, and ConfirmActionModal', () => {
      const dummyProj: Project = {
        id: 'p-modal',
        name: 'Alpha',
        repositoryPath: '/repo/alpha',
        repositoryRemote: null,
        trustPolicy: 'approval_required',
        createdAt: '',
        updatedAt: '',
        archivedAt: null,
      };
      const dummySess: Session = {
        id: 's-modal',
        projectId: 'p-modal',
        title: 'Sprint 2',
        status: 'active',
        createdAt: '',
        updatedAt: '',
        lastActivityAt: '',
        startedAt: '',
        endedAt: null,
        metadata: null,
      };
      const onSaveEdit = vi.fn().mockResolvedValue(undefined);
      const { rerender } = render(
        <NewProjectModal
          isOpen={true}
          name="Alpha"
          repoPath="/repo/alpha"
          error={null}
          onNameChange={vi.fn()}
          onRepoPathChange={vi.fn()}
          onSelectDirectory={vi.fn()}
          onSubmit={vi.fn()}
          onCancel={vi.fn()}
        />
      );
      expect(screen.getByTestId('new-project-dialog')).toBeInTheDocument();

      rerender(
        <EditProjectModal
          isOpen={true}
          project={dummyProj}
          error={null}
          onSave={onSaveEdit}
          onClose={vi.fn()}
          onSelectDirectory={vi.fn().mockResolvedValue(null)}
        />
      );
      expect(screen.getByTestId('edit-project-dialog')).toBeInTheDocument();
      expect(screen.getByTestId('edit-project-name-input')).toHaveValue('Alpha');

      rerender(
        <RenameSessionModal
          isOpen={true}
          session={dummySess}
          error={null}
          onSave={vi.fn().mockResolvedValue(undefined)}
          onClose={vi.fn()}
        />
      );
      expect(screen.getByTestId('rename-session-dialog')).toBeInTheDocument();
      expect(screen.getByTestId('rename-session-input')).toHaveValue('Sprint 2');

      const onConfirm = vi.fn();
      rerender(
        <ConfirmActionModal
          isOpen={true}
          title="Archive project?"
          description="History stays saved."
          confirmLabel="Archive"
          loading={false}
          onConfirm={onConfirm}
          onCancel={vi.fn()}
        />
      );
      expect(screen.getByTestId('confirm-action-dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('confirm-action-btn'));
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('renders authentication command guidance in AgentsSettingsSection when auth is required', async () => {
      window.knotApi!.antigravity.getStatus = vi.fn().mockResolvedValue({
        sessionId: 'sess-1',
        state: 'authentication_required',
        pid: null,
        cliConversationId: null,
        workingDirectory: '/repo',
        executionMode: 'default',
        model: null,
        effort: null,
        lastStartedAt: null,
        lastExitCode: null,
        capabilities: {
          installed: true,
          executablePath: '/usr/local/bin/agy',
          version: '1.5.14',
          supportedModes: ['default'],
          supportsStreaming: true,
          supportsResumption: true,
          readiness: 'auth_required',
        },
        currentTurnPending: false,
      });

      const dummyProj: Project = {
        id: 'p-1',
        name: 'Alpha',
        repositoryPath: '/repo',
        repositoryRemote: null,
        trustPolicy: 'approval_required',
        createdAt: '',
        updatedAt: '',
        archivedAt: null,
      };
      const dummySess: Session = {
        id: 'sess-1',
        projectId: 'p-1',
        title: 'Session 1',
        status: 'active',
        createdAt: '',
        updatedAt: '',
        lastActivityAt: '',
        startedAt: '',
        endedAt: null,
        metadata: null,
      };

      render(
        <SystemStatusProvider discoverInitialSession={false}>
          <AgentsSettingsSection
            projects={[dummyProj]}
            sessionsByProject={new Map([['p-1', [dummySess]]])}
            selectedProject={dummyProj}
            selectedSession={dummySess}
            confirmBeforeStop={true}
            onSelectSession={vi.fn()}
            onNavigateConnections={vi.fn()}
          />
        </SystemStatusProvider>
      );

      await waitFor(() => {
        expect(screen.getByText(/Sign in to Antigravity/i)).toBeInTheDocument();
        expect(screen.getByText('agy')).toBeInTheDocument();
      });
    });

    it('renders Desktop Commander errors cleanly inside ConnectionsSettingsSection', async () => {
      window.knotApi!.getStatus = vi.fn().mockResolvedValue({
        state: 'Error',
        connectionState: 'disconnected',
        connectionVerified: false,
        pid: null,
        startedAt: null,
        stoppedAt: new Date().toISOString(),
        exitCode: 1,
        errorMessage: 'Child process exited prematurely with code 1',
      });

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
        expect(screen.getByText('Child process exited prematurely with code 1')).toBeInTheDocument();
      });
    });

    it('renders real runtime info inside AboutSettingsSection without fabricated fields', async () => {
      (window.knotApi as any).app = {
        getInfo: vi.fn().mockResolvedValue({
          name: 'Knot',
          version: '1.0.0',
          electronVersion: '40.0.0',
          nodeVersion: '22.0.0',
          chromeVersion: '134.0.0',
          platform: 'linux',
          arch: 'x64',
          license: 'MIT',
          repositoryUrl: 'https://github.com/axonel/knot',
        }),
      };

      render(<AboutSettingsSection />);

      await waitFor(() => {
        const about = screen.getByTestId('settings-section-about');
        expect(about).toHaveTextContent('Knot');
        expect(about).toHaveTextContent('v1.0.0');
        expect(about).toHaveTextContent('MIT');
        expect(about).toHaveTextContent('Electron 40.0.0');
      });
    });
  });

  describe('Prompt 07 Multi-Project Collaboration Workspace', () => {
    const dummyProject: Project = {
      id: 'p-orch-1',
      name: 'Alpha Project',
      repositoryPath: '/mock/repos/alpha',
      repositoryRemote: 'git@github.com:axonel/knot.git',
      trustPolicy: 'approval_required',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      archivedAt: null,
    };

    const dummySession: Session = {
      id: 's-orch-1',
      projectId: 'p-orch-1',
      title: 'Auth Orchestration',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
      endedAt: null,
      metadata: null,
    };

    describe('ConversationStream', () => {
      it('renders conversation messages and inline activity events chronologically', () => {
        const messages: Message[] = [
          {
            id: 'm-1',
            sessionId: dummySession.id,
            sequence: 1,
            sender: 'chatgpt',
            recipient: 'knot',
            messageType: 'text',
            contentMarkdown: 'Let us plan the auth migration.',
            correlationId: null,
            createdAt: '2026-01-01T10:00:00Z',
          },
          {
            id: 'm-2',
            sessionId: dummySession.id,
            sequence: 2,
            sender: 'antigravity',
            recipient: 'chatgpt',
            messageType: 'text',
            contentMarkdown: 'Executed migration tasks successfully.',
            correlationId: null,
            createdAt: '2026-01-01T10:02:00Z',
          },
        ];

        const events = [
          {
            id: 'e-1',
            sessionId: dummySession.id,
            projectId: dummyProject.id,
            taskId: null,
            correlationId: null,
            eventType: 'chatgpt_activity',
            actor: 'chatgpt',
            source: 'bridge',
            provenance: 'chatgpt_reported' as const,
            title: 'ChatGPT activity reported',
            severity: 'info' as const,
            data: {
              category: 'repo_inspection',
              reference: 'src/main/auth.ts',
              summary: 'Inspected token validation logic',
            },
            timestamp: '2026-01-01T10:01:00Z',
            createdAt: '2026-01-01T10:01:00Z',
          },
        ];

        render(
          <ConversationStream
            project={dummyProject}
            session={dummySession}
            messages={messages}
            events={events}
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

        expect(screen.getByText('Auth Orchestration')).toBeInTheDocument();
        expect(screen.getByText(/Let us plan the auth migration/)).toBeInTheDocument();
        expect(screen.getByText(/Executed migration tasks successfully/)).toBeInTheDocument();
        expect(screen.getByText('ChatGPT')).toBeInTheDocument();
        expect(screen.getByText('Antigravity')).toBeInTheDocument();
        expect(screen.getByText('Inspected token validation logic')).toBeInTheDocument();
        expect(screen.getByText('src/main/auth.ts')).toBeInTheDocument();
      });
    });

    describe('AntigravityExecutionPanel', () => {
      it('renders worker status, active task card, and queue', async () => {
        window.knotApi!.orchestration.listTasks = vi.fn().mockResolvedValue([
          {
            id: 't-1',
            sessionId: dummySession.id,
            title: 'Deploy Production Release',
            status: 'awaiting_approval',
            approvalStatus: 'awaiting_approval',
            priority: 'urgent',
            acceptanceCriteria: ['All tests pass'],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ]);

        render(<AntigravityExecutionPanel session={dummySession} />);

        await waitFor(() => {
          expect(screen.getByText('Antigravity Execution')).toBeInTheDocument();
          expect(screen.getByText('Requires Approval')).toBeInTheDocument();
          expect(screen.getAllByText('Deploy Production Release')[0]).toBeInTheDocument();
          expect(screen.getByText('Approve & Dispatch')).toBeInTheDocument();
          expect(screen.getByText('Reject')).toBeInTheDocument();
        });
      });
    });

    describe('CollaborationWorkspace', () => {
      it('renders the unified Phase 5 workspace layout with collapsible inspector', async () => {
        window.knotApi!.projects.list = vi.fn().mockResolvedValue([dummyProject]);
        window.knotApi!.sessions.list = vi.fn().mockResolvedValue([dummySession]);

        render(<CollaborationWorkspace />);

        await waitFor(() => {
          expect(screen.getByTestId('unified-app-shell')).toBeInTheDocument();
          expect(screen.getAllByText('Alpha Project').length).toBeGreaterThan(0);
          expect(screen.getByTestId('conversation-stream')).toBeInTheDocument();
          expect(screen.getByTestId('unified-composer')).toBeInTheDocument();
          expect(screen.getByTestId('toggle-inspector-btn')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByTestId('toggle-inspector-btn'));
        expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();
        expect(screen.getByTestId('inspector-tab-tasks')).toBeInTheDocument();
        expect(screen.getByTestId('inspector-tab-changes')).toBeInTheDocument();
        expect(screen.getByTestId('inspector-tab-context')).toBeInTheDocument();
        expect(screen.getByTestId('inspector-tab-activity')).toBeInTheDocument();
      });
    });
  });
});
