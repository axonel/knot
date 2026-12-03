import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import {
  deriveDesktopCommanderHealth,
  deriveAntigravityHealth,
  deriveBridgeHealth,
  deriveGlobalConnectionStatus,
  SystemStatusProvider,
} from '../src/renderer/hooks/useSystemStatus.js';
import { Sidebar } from '../src/renderer/components/Sidebar.js';
import { Header } from '../src/renderer/components/Header.js';
import { AgentStatusCard } from '../src/renderer/components/Antigravity/AgentStatusCard.js';
import { ConnectionStatusCard } from '../src/renderer/components/Bridge/ConnectionStatusCard.js';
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
          <Sidebar currentTab="workspace" onTabChange={vi.fn()} />
          <Header currentTab="workspace" />
        </SystemStatusProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('nav-status-dot-commander')).toHaveClass('bg-[#22C55E]', 'w-1.5', 'h-1.5');
        expect(screen.getByTestId('nav-status-dot-bridge')).toHaveClass('bg-[#71717A]', 'w-1.5', 'h-1.5');
        expect(screen.getByTestId('nav-status-dot-antigravity')).toHaveClass('bg-[#EF4444]', 'w-1.5', 'h-1.5');
        expect(screen.getByTestId('global-connection-badge')).toHaveTextContent('Remote Ready');
        expect(screen.getByTestId('global-connection-badge')).toHaveClass('text-[#22C55E]');
      });

      // Stale static text pills are gone
      expect(screen.queryByText('Agent')).not.toBeInTheDocument();
      expect(screen.queryByText('Live')).not.toBeInTheDocument();
      expect(screen.queryByText('Active')).not.toBeInTheDocument();
    });
  });

  describe('AgentStatusCard & ConnectionStatusCard consistency', () => {
    it('renders single Installed · Idle badge instead of Ready + Stopped side-by-side and uses brand accent for Start Agent', () => {
      render(
        <AgentStatusCard
          status={{
            sessionId: 's-1',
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
              supportedModes: ['default'],
              supportsStreaming: true,
              supportsResumption: true,
              readiness: 'ready',
            },
            currentTurnPending: false,
          }}
          onStart={vi.fn()}
          onStop={vi.fn()}
          onInterrupt={vi.fn()}
          onResume={vi.fn()}
          onModeChange={vi.fn()}
          selectedMode="default"
        />
      );

      expect(screen.getByTestId('antigravity-status-badge')).toHaveTextContent('Installed · Idle');
      expect(screen.queryByText('Ready')).not.toBeInTheDocument();
      expect(screen.queryByText('Stopped')).not.toBeInTheDocument();

      const startBtn = screen.getByRole('button', { name: /Start Agent/i });
      expect(startBtn).toHaveClass('bg-[#FF6E42]');
    });

    it('reconciles ConnectionStatusCard Bridge State tile with badge and uses brand accent for Test Connection CTA', () => {
      render(
        <ConnectionStatusCard
          status={{
            workspaceInitialized: true,
            bridgeRoot: '/tmp/bridge',
            desktopCommanderRunning: true,
            mcpPermissionConfigured: true,
            handshakeState: 'not_configured',
            activeProjectId: 'p-1',
            activeSessionId: 's-1',
            lastInboundMessage: null,
            lastOutboundMessage: null,
          }}
          selectedProjectId="p-1"
          selectedSessionId="s-1"
          onOpenTestModal={vi.fn()}
          onInitWorkspace={vi.fn()}
        />
      );

      // Reconciled: badge and tile both reflect initialized state without showing Not Initialized
      expect(screen.getByTestId('connection-badge')).toHaveTextContent('Ready for Test');
      expect(screen.getByText('Workspace Initialized')).toBeInTheDocument();
      expect(screen.queryByText('Not Initialized')).not.toBeInTheDocument();

      // Non-destructive primary CTA uses Knot Ember brand accent, not crimson
      const testBtn = screen.getByTestId('test-connection-btn');
      expect(testBtn).toHaveClass('bg-[#FF6E42]');
      expect(testBtn).not.toHaveClass('bg-[#E05252]');
    });
  });
});
