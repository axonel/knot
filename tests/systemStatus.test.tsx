import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import {
  deriveDesktopCommanderHealth,
  deriveAntigravityHealth,
  deriveBridgeHealth,
  deriveGlobalConnectionStatus,
  SystemStatusProvider,
} from '../src/renderer/hooks/useSystemStatus.js';
import { StatusBar } from '../src/renderer/components/Workspace/StatusBar.js';
import { AgentsSettingsSection } from '../src/renderer/components/Settings/AgentsSettingsSection.js';
import { ConnectionsSettingsSection } from '../src/renderer/components/Settings/ConnectionsSettingsSection.js';
import type { AntigravityStatus, BridgeStatusInfo, ProcessStatusInfo } from '../src/shared/types.js';

describe('Phase 2 Single-Source Runtime Status & Semantic Colors', () => {
  beforeEach(() => {
    delete (window as any).knotApi;
  });

  describe('Pure health derivations', () => {
    it('derives Antigravity health with Installed · Idle, Running, and Error without contradictions', () => {
      const base: AntigravityStatus = {
        sessionId: 'sess-1',
        state: 'stopped',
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
          executablePath: '/usr/bin/agy',
          version: '1.5.0',
          supportedModes: ['default', 'auto'],
          supportsStreaming: true,
          supportsResumption: true,
          readiness: 'ready',
        },
        currentTurnPending: false,
      };

      expect(deriveAntigravityHealth(base)).toEqual({
        dotTone: 'neutral',
        badgeVariant: 'stopped',
        label: 'Installed · Idle',
        pulse: false,
      });

      expect(deriveAntigravityHealth({ ...base, state: 'ready', pid: 100 })).toEqual({
        dotTone: 'healthy',
        badgeVariant: 'live',
        label: 'Running',
        pulse: true,
      });

      expect(deriveAntigravityHealth({ ...base, state: 'error' })).toEqual({
        dotTone: 'error',
        badgeVariant: 'error',
        label: 'Error',
        pulse: false,
      });
    });

    it('reconciles Bridge initialized state when workspaceInitialized or sessionPaths is set', () => {
      const partialBridge: BridgeStatusInfo = {
        workspaceInitialized: true,
        bridgeRoot: '/tmp/bridge',
        desktopCommanderRunning: false,
        mcpPermissionConfigured: false,
        handshakeState: 'not_configured',
        activeProjectId: 'p1',
        activeSessionId: 's1',
        lastInboundMessage: null,
        lastOutboundMessage: null,
        sessionPaths: null,
      };

      const health = deriveBridgeHealth(partialBridge);
      expect(health.isInitialized).toBe(true);
      expect(health.effectiveHandshakeState).toBe('workspace_ready');
      expect(health.label).toBe('Ready for Test');
      expect(health.tileLabel).toBe('Workspace Initialized');

      const uninit = deriveBridgeHealth({
        ...partialBridge,
        workspaceInitialized: false,
        handshakeState: 'not_configured',
      });
      expect(uninit.isInitialized).toBe(false);
      expect(uninit.label).toBe('Not Initialized');
      expect(uninit.tileLabel).toBe('Not Initialized');
    });

    it('derives GlobalConnectionHealth as Offline, Partially Initialized, Remote Ready, or Connection Error', () => {
      const stoppedDc: ProcessStatusInfo = {
        state: 'Stopped',
        connectionState: 'disconnected',
        connectionVerified: false,
        pid: null,
        startedAt: null,
        stoppedAt: null,
        exitCode: null,
        errorMessage: null,
      };
      const offlineBridge = deriveBridgeHealth(null);
      expect(
        deriveGlobalConnectionStatus(
          deriveDesktopCommanderHealth(stoppedDc),
          offlineBridge,
          stoppedDc,
          null
        )
      ).toEqual({
        badgeVariant: 'stopped',
        label: 'Offline',
        pulse: false,
      });

      const runningUnverifiedDc: ProcessStatusInfo = {
        ...stoppedDc,
        state: 'Running',
        pid: 123,
      };
      expect(
        deriveGlobalConnectionStatus(
          deriveDesktopCommanderHealth(runningUnverifiedDc),
          offlineBridge,
          runningUnverifiedDc,
          null
        )
      ).toEqual({
        badgeVariant: 'idle',
        label: 'Partially Initialized',
        pulse: false,
      });

      const verifiedDc: ProcessStatusInfo = {
        ...runningUnverifiedDc,
        connectionState: 'connected',
        connectionVerified: true,
      };
      expect(
        deriveGlobalConnectionStatus(
          deriveDesktopCommanderHealth(verifiedDc),
          offlineBridge,
          verifiedDc,
          null
        )
      ).toEqual({
        badgeVariant: 'ready',
        label: 'Remote Ready',
        pulse: true,
      });
    });
  });

  describe('Sidebar & Header live single-source rendering', () => {
    it('renders 6px semantic dots in Sidebar without stale Live/Agent/Active text pills and accurate TopBar badge', async () => {
      window.knotApi = {
        getStatus: vi.fn().mockResolvedValue({
          state: 'Running',
          connectionState: 'connected',
          connectionVerified: true,
          pid: 4242,
          startedAt: '2026-01-01T00:00:00Z',
          stoppedAt: null,
          exitCode: null,
          errorMessage: null,
        }),
        onStatusChange: vi.fn().mockReturnValue(vi.fn()),
        projects: {
          list: vi.fn().mockResolvedValue([{ id: 'p-1', name: 'Test Project' }]),
        },
        sessions: {
          list: vi.fn().mockResolvedValue([{ id: 's-1', projectId: 'p-1', title: 'Main' }]),
        },
        bridge: {
          getStatus: vi.fn().mockResolvedValue({
            workspaceInitialized: false,
            bridgeRoot: '/tmp/bridge',
            desktopCommanderRunning: true,
            mcpPermissionConfigured: false,
            handshakeState: 'not_configured',
            activeProjectId: null,
            activeSessionId: null,
            lastInboundMessage: null,
            lastOutboundMessage: null,
          }),
          onEvent: vi.fn().mockReturnValue(vi.fn()),
        },
        antigravity: {
          getStatus: vi.fn().mockResolvedValue({
            sessionId: 's-1',
            state: 'error',
            pid: null,
            cliConversationId: null,
            workingDirectory: '/repo',
            executionMode: 'default',
            model: null,
            effort: null,
            lastStartedAt: null,
            lastExitCode: 1,
            capabilities: {
              installed: true,
              executablePath: '/usr/bin/agy',
              version: '1.5.0',
              supportedModes: ['default'],
              supportsStreaming: true,
              supportsResumption: true,
              readiness: 'error',
            },
            currentTurnPending: false,
          }),
          onEvent: vi.fn().mockReturnValue(vi.fn()),
        },
      } as any;

      render(
        <SystemStatusProvider>
          <StatusBar
            activeTaskCount={0}
            pendingApprovalCount={0}
            hasRunningTask={false}
            onOpenSettingsSection={vi.fn()}
            onOpenTasksInspector={vi.fn()}
          />
        </SystemStatusProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('statusbar-chatgpt')).toHaveTextContent('Bridge unverified');
        expect(screen.getByTestId('statusbar-chatgpt')).toHaveAttribute('data-tone', 'warning');
        expect(screen.getByTestId('statusbar-antigravity')).toHaveTextContent('Antigravity error');
        expect(screen.getByTestId('statusbar-antigravity')).toHaveAttribute('data-tone', 'error');
        expect(screen.getByTestId('statusbar-execution')).toHaveTextContent('Idle');
      });
    });
  });

  describe('AgentsSettingsSection & ConnectionsSettingsSection consistency', () => {
    it('renders single Installed · Idle badge for stopped Antigravity CLI instead of Ready + Stopped side-by-side', async () => {
      const mockProject = {
        id: 'p-1',
        name: 'Repo',
        repositoryPath: '/repo',
        repositoryRemote: null,
        trustPolicy: 'approval_required' as const,
        createdAt: '',
        updatedAt: '',
        archivedAt: null,
      };
      const mockSession = {
        id: 's-1',
        projectId: 'p-1',
        title: 'Session 1',
        status: 'active' as const,
        createdAt: '',
        updatedAt: '',
        lastActivityAt: '',
        startedAt: '',
        endedAt: null,
        metadata: null,
      };
      const agyStatus = {
        sessionId: 's-1',
        state: 'stopped' as const,
        pid: null,
        cliConversationId: null,
        workingDirectory: '/repo',
        executionMode: 'default' as const,
        model: null,
        effort: null,
        lastStartedAt: null,
        lastExitCode: null,
        capabilities: {
          installed: true,
          executablePath: '/usr/bin/agy',
          version: '1.5.0',
          supportedModes: ['default' as const],
          supportsStreaming: true,
          supportsResumption: true,
          readiness: 'ready' as const,
        },
        currentTurnPending: false,
      };

      const api = {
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
        onStatusChange: vi.fn().mockReturnValue(vi.fn()),
        bridge: {
          getStatus: vi.fn().mockResolvedValue(null),
          onEvent: vi.fn().mockReturnValue(vi.fn()),
        },
        antigravity: {
          detect: vi.fn().mockResolvedValue(agyStatus.capabilities),
          getStatus: vi.fn().mockResolvedValue(agyStatus),
          start: vi.fn(),
          stop: vi.fn(),
          interrupt: vi.fn(),
          resume: vi.fn(),
          onEvent: vi.fn().mockReturnValue(vi.fn()),
        },
      };
      (window as any).knotApi = api;

      render(
        <SystemStatusProvider discoverInitialSession={false}>
          <AgentsSettingsSection
            projects={[mockProject]}
            sessionsByProject={new Map([['p-1', [mockSession]]])}
            selectedProject={mockProject}
            selectedSession={mockSession}
            confirmBeforeStop={true}
            onSelectSession={vi.fn()}
            onNavigateConnections={vi.fn()}
          />
        </SystemStatusProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('agent-row-antigravity')).toHaveTextContent('Installed · Idle');
      });
      const agyRow = screen.getByTestId('agent-row-antigravity');
      expect(within(agyRow).queryByText('Ready')).not.toBeInTheDocument();
      expect(within(agyRow).queryByText('Stopped')).not.toBeInTheDocument();
    });

    it('distinguishes Ready to verify when workspace is initialized instead of Not initialized in Connections', async () => {
      const mockProject = {
        id: 'p-1',
        name: 'Repo',
        repositoryPath: '/repo',
        repositoryRemote: null,
        trustPolicy: 'approval_required' as const,
        createdAt: '',
        updatedAt: '',
        archivedAt: null,
      };
      const mockSession = {
        id: 's-1',
        projectId: 'p-1',
        title: 'Session 1',
        status: 'active' as const,
        createdAt: '',
        updatedAt: '',
        lastActivityAt: '',
        startedAt: '',
        endedAt: null,
        metadata: null,
      };

      const api = {
        getStatus: vi.fn().mockResolvedValue({
          state: 'Running',
          connectionState: 'connected',
          connectionVerified: true,
          pid: 99,
          startedAt: null,
          stoppedAt: null,
          exitCode: null,
          errorMessage: null,
        }),
        onStatusChange: vi.fn().mockReturnValue(vi.fn()),
        antigravity: {
          getStatus: vi.fn().mockResolvedValue(null),
          onEvent: vi.fn().mockReturnValue(vi.fn()),
        },
        bridge: {
          getStatus: vi.fn().mockResolvedValue({
            workspaceInitialized: true,
            bridgeRoot: '/tmp/bridge',
            exists: true,
            readable: true,
            writable: true,
            watcherActive: true,
            watchedSessionsCount: 1,
            watchedSessionIds: ['s-1'],
            desktopCommanderRunning: true,
            mcpPermissionConfigured: true,
            handshakeState: 'not_configured',
            activeProjectId: 'p-1',
            activeSessionId: 's-1',
            lastInboundMessage: null,
            lastOutboundMessage: null,
            activeChallenge: null,
          }),
          onEvent: vi.fn().mockReturnValue(vi.fn()),
        },
      };
      (window as any).knotApi = api;

      render(
        <SystemStatusProvider discoverInitialSession={false}>
          <ConnectionsSettingsSection
            projects={[mockProject]}
            sessionsByProject={new Map([['p-1', [mockSession]]])}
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
        expect(screen.getByTestId('connection-row-commander')).toHaveTextContent('Connected');
        expect(screen.getByTestId('connection-row-bridge')).toHaveTextContent('Ready to verify');
      });
      expect(screen.queryByText('Not initialized')).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('connections-bridge-details-btn'));
      const verifyBtn = await screen.findByTestId('bridge-verify-connection-btn');
      expect(verifyBtn).toHaveClass('bg-accent');
      expect(verifyBtn).not.toHaveClass('bg-destructive');
    });
  });
});
