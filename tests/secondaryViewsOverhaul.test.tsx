import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProjectsSettingsSection } from '../src/renderer/components/Settings/ProjectsSettingsSection.js';
import { AgentsSettingsSection } from '../src/renderer/components/Settings/AgentsSettingsSection.js';
import { ConnectionsSettingsSection } from '../src/renderer/components/Settings/ConnectionsSettingsSection.js';
import { DiagnosticsSettingsSection } from '../src/renderer/components/Settings/DiagnosticsSettingsSection.js';
import { SystemStatusProvider } from '../src/renderer/hooks/useSystemStatus.js';
import type { Project, Session, AntigravityStatus, BridgeStatusInfo } from '../src/shared/types.js';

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
    title: 'UI Overhaul Phase 6',
    status: 'active',
    createdAt: '2026-01-02T00:00:00Z',
    updatedAt: '2026-01-02T01:00:00Z',
    lastActivityAt: '2026-01-02T01:00:00Z',
    startedAt: '2026-01-02T00:00:00Z',
    endedAt: null,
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
      list: vi.fn().mockResolvedValue([]),
      append: vi.fn().mockResolvedValue({ id: 'm-1' }),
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
      getHistory: vi.fn().mockResolvedValue([]),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    bridge: {
      getStatus: vi.fn().mockResolvedValue(mockBridgeStatus),
      initSessionBridge: vi.fn().mockResolvedValue({}),
      sendMessage: vi.fn().mockResolvedValue({ id: 'm-out' }),
      startConnectionTest: vi.fn().mockResolvedValue({ challengeId: 'c-1' }),
      openDirectory: vi.fn().mockResolvedValue(true),
      getInstructions: vi.fn().mockResolvedValue({}),
      onEvent: vi.fn().mockReturnValue(vi.fn()),
    },
    reliability: {
      getDiagnostics: vi.fn().mockResolvedValue({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: { available: true, path: ':memory:', version: 8, walMode: true, busyTimeout: 5000 },
        bridge: { status: 'watching', activeWatchersCount: 1, watchedPaths: [], pendingInboundCount: 0, rejectedCount: 0 },
        orchestration: { activeProcessesCount: 0, runningTasksCount: 0, queuedTasksCount: 0, awaitingApprovalCount: 0, interruptedTasksCount: 0, pendingResultsPublicationCount: 0 },
        reconciliation: { lastReconciliationAt: null, lastDurationMs: null, issuesDetectedTotal: 0, issuesRepairedTotal: 0 },
      }),
      reconcile: vi.fn().mockResolvedValue({}),
    },
  };
}

describe('Phase 6: Secondary Views Consistency & Design System Restraint', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupMockApi();
  });

  it('ProjectsSettingsSection uses dark Checkbox primitive, project list rows, and clean archive trigger', async () => {
    render(
      <ProjectsSettingsSection
        selectedProjectId="proj-1"
        selectedSessionId="sess-12345678"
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
      expect(screen.getByRole('heading', { name: 'Projects & Sessions' })).toBeInTheDocument();
      expect(screen.getByText('Knot Repo')).toBeInTheDocument();
    });

    const checkbox = screen.getByRole('checkbox', { name: 'Show archived' });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    expect(screen.getByTestId('archive-project-btn-proj-1')).toBeVisible();
  });

  it('AgentsSettingsSection places technical worker telemetry behind collapsible Advanced details', async () => {
    render(
      <SystemStatusProvider discoverInitialSession={false}>
        <AgentsSettingsSection
          projects={mockProjects}
          sessionsByProject={new Map([['proj-1', mockSessions]])}
          selectedProject={mockProjects[0]}
          selectedSession={mockSessions[0]}
          confirmBeforeStop={true}
          onSelectSession={vi.fn()}
          onNavigateConnections={vi.fn()}
        />
      </SystemStatusProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Agents' })).toBeInTheDocument();
      expect(screen.getByTestId('agent-detect-btn')).toBeInTheDocument();
    });

    // Technical details hidden by default
    expect(screen.queryByText('conv-uuid-987654321')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('agent-advanced-toggle'));

    await waitFor(() => {
      expect(screen.getByText('/usr/local/bin/agy')).toBeInTheDocument();
      expect(screen.getByText(/conv-uuid-987654321/)).toBeInTheDocument();
    });
  });

  it('ConnectionsSettingsSection renders divided rows and DiagnosticsSettingsSection renders segmented log tabs', async () => {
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

    await waitFor(() => {
      expect(screen.getByTestId('connection-row-commander')).toBeInTheDocument();
      expect(screen.getByTestId('connection-row-bridge')).toBeInTheDocument();
      expect(screen.getByTestId('connection-row-antigravity')).toBeInTheDocument();
    });

    render(<DiagnosticsSettingsSection />);
    await waitFor(() => {
      expect(screen.getByTestId('diagnostics-log-viewer')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'All' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Output' })).toBeInTheDocument();
    });
  });
});
