import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import type {
  AntigravityStatus,
  BridgeStatusInfo,
  HandshakeState,
  ProcessStatusInfo,
  Project,
} from '@/shared/types.js';
import type { StatusBadgeVariant } from '@/renderer/components/ui/StatusBadge.js';

export type SubsystemDotTone = 'healthy' | 'warning' | 'error' | 'neutral';

export interface SubsystemHealth {
  dotTone: SubsystemDotTone;
  badgeVariant: StatusBadgeVariant;
  label: string;
  pulse: boolean;
}

export interface BridgeHealth extends SubsystemHealth {
  isInitialized: boolean;
  effectiveHandshakeState: HandshakeState;
  tileLabel: string;
}

export interface GlobalConnectionHealth {
  badgeVariant: StatusBadgeVariant;
  label: string;
  pulse: boolean;
}

export interface SystemStatusSnapshot {
  desktopCommanderRaw: ProcessStatusInfo | null;
  antigravityRaw: AntigravityStatus | null;
  bridgeRaw: BridgeStatusInfo | null;
  desktopCommander: SubsystemHealth;
  antigravity: SubsystemHealth;
  chatgptBridge: BridgeHealth;
  workspace: SubsystemHealth;
  globalConnection: GlobalConnectionHealth;
  trackedSessionId: string | null;
  activeRepoLabel: string | null;
}

export interface SystemStatusContextValue extends SystemStatusSnapshot {
  setTrackedSessionId: (sessionId: string | null) => void;
  setActiveRepoLabel: (label: string | null) => void;
  setDesktopCommanderStatus: (status: ProcessStatusInfo | null) => void;
  setAntigravityStatus: (status: AntigravityStatus | null) => void;
  setBridgeStatus: (status: BridgeStatusInfo | null) => void;
  refreshAll: () => Promise<void>;
}

export function formatProjectRepoLabel(project: Project | null | undefined): string | null {
  if (!project) return null;
  const remote = project.repositoryRemote?.trim();
  if (remote) {
    const sshMatch = remote.match(/[:/]([^/:]+\/[^/]+?)(?:\.git)?$/);
    if (sshMatch && sshMatch[1]) {
      return sshMatch[1];
    }
    return remote;
  }
  const repoPath = project.repositoryPath?.trim();
  if (repoPath) {
    const normalized = repoPath.replace(/[\\/]+$/, '');
    const segments = normalized.split(/[\\/]/).filter(Boolean);
    if (segments.length > 0) {
      return segments[segments.length - 1];
    }
  }
  return project.name || null;
}

export function deriveDesktopCommanderHealth(
  status: ProcessStatusInfo | null
): SubsystemHealth {
  if (!status || status.state === 'Stopped') {
    return {
      dotTone: 'neutral',
      badgeVariant: 'stopped',
      label: 'Stopped',
      pulse: false,
    };
  }

  if (status.state === 'Error') {
    return {
      dotTone: 'error',
      badgeVariant: 'error',
      label: 'Error',
      pulse: false,
    };
  }

  if (status.state === 'Starting' || status.state === 'Stopping') {
    return {
      dotTone: 'warning',
      badgeVariant: 'idle',
      label: status.state,
      pulse: true,
    };
  }

  if (status.state === 'Running') {
    if (status.connectionState === 'pairing_required' && !status.connectionVerified) {
      return {
        dotTone: 'warning',
        badgeVariant: 'warning',
        label: 'Pairing Required',
        pulse: true,
      };
    }

    if (!status.connectionVerified) {
      return {
        dotTone: 'warning',
        badgeVariant: 'idle',
        label: 'Unverified',
        pulse: false,
      };
    }

    return {
      dotTone: 'healthy',
      badgeVariant: 'live',
      label: 'Running',
      pulse: true,
    };
  }

  return {
    dotTone: 'neutral',
    badgeVariant: 'stopped',
    label: 'Stopped',
    pulse: false,
  };
}

export function deriveAntigravityHealth(
  status: AntigravityStatus | null
): SubsystemHealth {
  if (!status) {
    return {
      dotTone: 'neutral',
      badgeVariant: 'stopped',
      label: 'Idle',
      pulse: false,
    };
  }

  const capabilities = status.capabilities;
  const processState = status.state;

  if (
    capabilities?.readiness === 'not_installed' ||
    (capabilities && !capabilities.installed)
  ) {
    return {
      dotTone: 'error',
      badgeVariant: 'error',
      label: 'Not Installed',
      pulse: false,
    };
  }

  if (
    processState === 'error' ||
    processState === 'failed' ||
    capabilities?.readiness === 'error'
  ) {
    return {
      dotTone: 'error',
      badgeVariant: 'error',
      label: 'Error',
      pulse: false,
    };
  }

  if (
    processState === 'authentication_required' ||
    capabilities?.readiness === 'auth_required'
  ) {
    return {
      dotTone: 'warning',
      badgeVariant: 'warning',
      label: 'Auth Required',
      pulse: false,
    };
  }

  if (processState === 'thinking') {
    return {
      dotTone: 'healthy',
      badgeVariant: 'live',
      label: 'Running · Thinking',
      pulse: true,
    };
  }

  if (
    processState === 'running' ||
    processState === 'ready' ||
    processState === 'waiting_for_input'
  ) {
    return {
      dotTone: 'healthy',
      badgeVariant: 'live',
      label: 'Running',
      pulse: true,
    };
  }

  if (processState === 'starting') {
    return {
      dotTone: 'warning',
      badgeVariant: 'idle',
      label: 'Starting',
      pulse: true,
    };
  }

  if (processState === 'stopping') {
    return {
      dotTone: 'warning',
      badgeVariant: 'idle',
      label: 'Stopping',
      pulse: true,
    };
  }

  if (processState === 'needs_attention' || processState === 'interrupted') {
    return {
      dotTone: 'warning',
      badgeVariant: 'warning',
      label: processState === 'interrupted' ? 'Interrupted' : 'Needs Attention',
      pulse: false,
    };
  }

  return {
    dotTone: 'neutral',
    badgeVariant: 'stopped',
    label: capabilities?.installed ? 'Installed · Idle' : 'Stopped',
    pulse: false,
  };
}

export function deriveBridgeHealth(status: BridgeStatusInfo | null): BridgeHealth {
  const isInitialized = Boolean(
    status &&
      (status.workspaceInitialized ||
        status.sessionPaths ||
        (status.handshakeState && status.handshakeState !== 'not_configured'))
  );

  const rawHandshake: HandshakeState = status?.handshakeState ?? 'not_configured';
  const effectiveHandshakeState: HandshakeState =
    rawHandshake === 'not_configured' && isInitialized
      ? 'workspace_ready'
      : rawHandshake;

  switch (effectiveHandshakeState) {
    case 'verified':
      return {
        isInitialized: true,
        effectiveHandshakeState,
        dotTone: 'healthy',
        badgeVariant: 'live',
        label: 'Verified & Active',
        tileLabel: 'Workspace Initialized',
        pulse: true,
      };
    case 'awaiting_response':
      return {
        isInitialized: true,
        effectiveHandshakeState,
        dotTone: 'warning',
        badgeVariant: 'warning',
        label: 'Awaiting Response...',
        tileLabel: 'Workspace Initialized',
        pulse: true,
      };
    case 'error':
      return {
        isInitialized,
        effectiveHandshakeState,
        dotTone: 'error',
        badgeVariant: 'error',
        label: 'Verification Failed',
        tileLabel: isInitialized ? 'Verification Failed' : 'Not Initialized',
        pulse: false,
      };
    case 'workspace_ready':
      return {
        isInitialized: true,
        effectiveHandshakeState,
        dotTone: status?.watcherActive ? 'healthy' : 'warning',
        badgeVariant: 'ready',
        label: 'Ready for Test',
        tileLabel: 'Workspace Initialized',
        pulse: false,
      };
    case 'not_configured':
    default:
      return {
        isInitialized: false,
        effectiveHandshakeState: 'not_configured',
        dotTone: 'neutral',
        badgeVariant: 'stopped',
        label: 'Not Initialized',
        tileLabel: 'Not Initialized',
        pulse: false,
      };
  }
}

export function deriveWorkspaceHealth(
  antigravity: SubsystemHealth,
  desktopCommander: SubsystemHealth,
  chatgptBridge: BridgeHealth
): SubsystemHealth {
  if (
    antigravity.dotTone === 'error' ||
    desktopCommander.dotTone === 'error' ||
    chatgptBridge.dotTone === 'error'
  ) {
    return {
      dotTone: 'error',
      badgeVariant: 'error',
      label: 'Attention Required',
      pulse: false,
    };
  }

  if (
    antigravity.dotTone === 'healthy' ||
    desktopCommander.dotTone === 'healthy' ||
    chatgptBridge.dotTone === 'healthy'
  ) {
    return {
      dotTone: 'healthy',
      badgeVariant: 'live',
      label: 'Active',
      pulse: true,
    };
  }

  if (
    antigravity.dotTone === 'warning' ||
    desktopCommander.dotTone === 'warning' ||
    chatgptBridge.dotTone === 'warning'
  ) {
    return {
      dotTone: 'warning',
      badgeVariant: 'idle',
      label: 'Idle',
      pulse: false,
    };
  }

  return {
    dotTone: 'neutral',
    badgeVariant: 'stopped',
    label: 'Offline',
    pulse: false,
  };
}

export function deriveGlobalConnectionStatus(
  desktopCommander: SubsystemHealth,
  bridge: BridgeHealth,
  dcRaw: ProcessStatusInfo | null,
  bridgeRaw: BridgeStatusInfo | null
): GlobalConnectionHealth {
  if (desktopCommander.dotTone === 'error' || bridge.dotTone === 'error') {
    return {
      badgeVariant: 'error',
      label: 'Connection Error',
      pulse: false,
    };
  }

  const isRemoteVerified =
    dcRaw?.state === 'Running' && Boolean(dcRaw.connectionVerified);
  const isBridgeVerified = bridge.effectiveHandshakeState === 'verified';

  if (isRemoteVerified || isBridgeVerified) {
    return {
      badgeVariant: 'ready',
      label: 'Remote Ready',
      pulse: true,
    };
  }

  const isPartiallyInitialized =
    dcRaw?.state === 'Running' ||
    dcRaw?.state === 'Starting' ||
    bridge.isInitialized ||
    Boolean(bridgeRaw?.watcherActive);

  if (isPartiallyInitialized) {
    return {
      badgeVariant: 'idle',
      label: 'Partially Initialized',
      pulse:
        dcRaw?.state === 'Starting' ||
        bridge.effectiveHandshakeState === 'awaiting_response',
    };
  }

  return {
    badgeVariant: 'stopped',
    label: 'Offline',
    pulse: false,
  };
}

export const SystemStatusContext = createContext<SystemStatusContextValue | null>(null);

function useSystemStatusStore(enabled = true, discoverInitialSession = true): SystemStatusContextValue {
  const [desktopCommanderRaw, setDesktopCommanderRaw] =
    useState<ProcessStatusInfo | null>(null);
  const [antigravityRaw, setAntigravityRaw] =
    useState<AntigravityStatus | null>(null);
  const [bridgeRaw, setBridgeRaw] = useState<BridgeStatusInfo | null>(null);
  const [trackedSessionId, setTrackedSessionId] = useState<string | null>(null);
  const [activeRepoLabel, setActiveRepoLabel] = useState<string | null>(null);
  const trackedSessionRef = useRef<string | null>(null);
  trackedSessionRef.current = trackedSessionId;
  const activeRepoLabelRef = useRef<string | null>(null);
  activeRepoLabelRef.current = activeRepoLabel;

  const refreshAll = useCallback(async () => {
    const api = typeof window !== 'undefined' ? window.knotApi : undefined;
    if (!api) return;

    let resolvedSessionId = trackedSessionRef.current;

    if (discoverInitialSession && !resolvedSessionId && api.projects?.list && api.sessions?.list) {
      try {
        const projects = await api.projects.list(false);
        if (Array.isArray(projects) && projects.length > 0) {
          if (!activeRepoLabelRef.current) {
            setActiveRepoLabel(formatProjectRepoLabel(projects[0]));
          }
          const sessions = await api.sessions.list(projects[0].id);
          if (Array.isArray(sessions) && sessions.length > 0) {
            resolvedSessionId = sessions[0].id;
            setTrackedSessionId(resolvedSessionId);
          }
        }
      } catch {
        // Ignore initialization lookup errors when mocked partially
      }
    }

    if (typeof api.getStatus === 'function') {
      try {
        const dc = await api.getStatus();
        if (dc) setDesktopCommanderRaw(dc);
      } catch {
        // Ignore transient status read errors
      }
    }

    if (api.bridge && typeof api.bridge.getStatus === 'function') {
      try {
        const br = await api.bridge.getStatus(resolvedSessionId ?? undefined);
        if (br) setBridgeRaw(br);
      } catch {
        // Ignore transient bridge status errors
      }
    }

    if (
      resolvedSessionId &&
      api.antigravity &&
      typeof api.antigravity.getStatus === 'function'
    ) {
      try {
        const agy = await api.antigravity.getStatus(resolvedSessionId);
        if (agy) setAntigravityRaw(agy);
      } catch {
        // Ignore transient antigravity status errors
      }
    }
  }, [discoverInitialSession]);

  useEffect(() => {
    if (!enabled) return;

    void refreshAll();

    const api = typeof window !== 'undefined' ? window.knotApi : undefined;
    if (!api) return;

    const unsubDc =
      typeof api.onStatusChange === 'function'
        ? api.onStatusChange((nextStatus) => {
            setDesktopCommanderRaw(nextStatus);
          })
        : undefined;

    const unsubBridge =
      api.bridge && typeof api.bridge.onEvent === 'function'
        ? api.bridge.onEvent((ev) => {
            const evtSessionId = ev?.data?.sessionId as string | undefined;
            if (
              evtSessionId &&
              trackedSessionRef.current &&
              evtSessionId !== trackedSessionRef.current
            ) {
              return;
            }
            if (typeof api.bridge.getStatus === 'function') {
              void api.bridge
                .getStatus(trackedSessionRef.current ?? undefined)
                .then((s) => {
                  if (s) setBridgeRaw(s);
                })
                .catch(() => {});
            }
          })
        : undefined;

    const unsubAgy =
      api.antigravity && typeof api.antigravity.onEvent === 'function'
        ? api.antigravity.onEvent((ev) => {
            if (!trackedSessionRef.current) return;
            if (ev.sessionId && ev.sessionId !== trackedSessionRef.current) {
              return;
            }
            const targetSessionId = trackedSessionRef.current;
            if (typeof api.antigravity.getStatus === 'function') {
              void api.antigravity
                .getStatus(targetSessionId)
                .then((s) => {
                  if (s && trackedSessionRef.current === targetSessionId) {
                    setAntigravityRaw(s);
                  }
                })
                .catch(() => {});
            }
          })
        : undefined;

    return () => {
      unsubDc?.();
      unsubBridge?.();
      unsubAgy?.();
    };
  }, [enabled, refreshAll]);

  useEffect(() => {
    if (!enabled) return;
    const api = typeof window !== 'undefined' ? window.knotApi : undefined;
    if (!api) return;

    const targetSessionId = trackedSessionId;
    if (api.bridge && typeof api.bridge.getStatus === 'function') {
      void api.bridge
        .getStatus(targetSessionId ?? undefined)
        .then((s) => {
          if (s && trackedSessionRef.current === targetSessionId) {
            setBridgeRaw(s);
          }
        })
        .catch(() => {});
    }

    if (
      targetSessionId &&
      api.antigravity &&
      typeof api.antigravity.getStatus === 'function'
    ) {
      void api.antigravity
        .getStatus(targetSessionId)
        .then((s) => {
          if (s && trackedSessionRef.current === targetSessionId) {
            setAntigravityRaw(s);
          }
        })
        .catch(() => {});
    } else if (!targetSessionId) {
      setAntigravityRaw(null);
    }
  }, [enabled, trackedSessionId]);

  const value = useMemo<SystemStatusContextValue>(() => {
    const desktopCommander = deriveDesktopCommanderHealth(desktopCommanderRaw);
    const antigravity = deriveAntigravityHealth(antigravityRaw);
    const chatgptBridge = deriveBridgeHealth(bridgeRaw);
    const workspace = deriveWorkspaceHealth(
      antigravity,
      desktopCommander,
      chatgptBridge
    );
    const globalConnection = deriveGlobalConnectionStatus(
      desktopCommander,
      chatgptBridge,
      desktopCommanderRaw,
      bridgeRaw
    );

    return {
      desktopCommanderRaw,
      antigravityRaw,
      bridgeRaw,
      desktopCommander,
      antigravity,
      chatgptBridge,
      workspace,
      globalConnection,
      trackedSessionId,
      activeRepoLabel,
      setTrackedSessionId,
      setActiveRepoLabel,
      setDesktopCommanderStatus: setDesktopCommanderRaw,
      setAntigravityStatus: setAntigravityRaw,
      setBridgeStatus: setBridgeRaw,
      refreshAll,
    };
  }, [desktopCommanderRaw, antigravityRaw, bridgeRaw, trackedSessionId, activeRepoLabel, refreshAll]);

  return value;
}

export const SystemStatusProvider: React.FC<{
  children: React.ReactNode;
  discoverInitialSession?: boolean;
}> = ({
  children,
  discoverInitialSession = true,
}) => {
  const store = useSystemStatusStore(true, discoverInitialSession);
  return (
    <SystemStatusContext.Provider value={store}>
      {children}
    </SystemStatusContext.Provider>
  );
};

export function useSystemStatus(options?: { passive?: boolean }): SystemStatusContextValue {
  const ctx = useContext(SystemStatusContext);
  const fallback = useSystemStatusStore(ctx === null && !options?.passive);
  return ctx ?? fallback;
}
