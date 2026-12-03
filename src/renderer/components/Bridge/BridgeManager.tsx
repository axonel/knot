import React, { useState, useEffect, useCallback } from 'react';
import type {
  Project,
  Session,
  Message,
  BridgeStatusInfo,
  HandshakeChallenge,
  BridgeEvent,
} from '../../../shared/types.js';
import { ConnectionStatusCard } from './ConnectionStatusCard.js';
import { BridgeMessagesPanel } from './BridgeMessagesPanel.js';
import { HandshakeModal } from './HandshakeModal.js';
import { StatusBadge, PageShell, SessionSelector } from '../ui';
import { deriveBridgeHealth, useSystemStatus } from '../../hooks/useSystemStatus.js';
import { FolderGit2, RefreshCw } from 'lucide-react';

export const BridgeManager: React.FC = () => {
  const { setBridgeStatus, setTrackedSessionId } = useSystemStatus({ passive: true });
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const [status, setStatus] = useState<BridgeStatusInfo | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [recentEvents, setRecentEvents] = useState<BridgeEvent[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);

  // Load Projects on mount
  const loadProjects = useCallback(async () => {
    try {
      setIsLoading(true);
      const list = await window.knotApi?.projects.list(true);
      setProjects(list || []);

      if (list && list.length > 0) {
        const initialProjectId = list[0].id;
        setSelectedProjectId((prev) => prev || initialProjectId);
        const sessList = await window.knotApi?.sessions.list(initialProjectId);
        setSessions(sessList || []);
        if (sessList && sessList.length > 0) {
          setSelectedSessionId((prev) => prev || sessList[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Load Sessions when selectedProjectId changes
  const loadSessions = useCallback(async () => {
    if (!selectedProjectId) {
      setSessions([]);
      setSelectedSessionId(null);
      return;
    }
    try {
      const list = await window.knotApi?.sessions.list(selectedProjectId);
      setSessions(list || []);

      if (list && list.length > 0) {
        setSelectedSessionId(list[0].id);
      } else {
        setSelectedSessionId(null);
      }
    } catch (err) {
      console.error('Failed to load sessions for project:', err);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    setTrackedSessionId(selectedSessionId);
  }, [selectedSessionId, setTrackedSessionId]);

  // Load Bridge Status & Messages when session is selected
  const refreshBridgeData = useCallback(async () => {
    if (!selectedProjectId || !selectedSessionId) {
      if (window.knotApi?.bridge?.getStatus) {
        const s = await window.knotApi.bridge.getStatus();
        setStatus(s);
        setBridgeStatus(s);
      }
      setMessages([]);
      return;
    }

    try {
      setIsSyncing(true);
      if (window.knotApi?.bridge?.getStatus) {
        const s = await window.knotApi.bridge.getStatus(selectedSessionId);
        setStatus(s);
        setBridgeStatus(s);
      }

      if (window.knotApi?.messages?.list) {
        const msgList = await window.knotApi.messages.list(selectedSessionId);
        setMessages(msgList);
      }
    } catch (err) {
      console.error('Failed to refresh bridge data:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [selectedProjectId, selectedSessionId, setBridgeStatus]);

  useEffect(() => {
    refreshBridgeData();
  }, [refreshBridgeData]);

  // Subscribe to live bridge events
  useEffect(() => {
    if (!window.knotApi?.bridge?.onEvent) return;

    const unsubscribe = window.knotApi.bridge.onEvent((event: BridgeEvent) => {
      setRecentEvents((prev) => [event, ...prev.slice(0, 49)]);

      const evtSessionId = event.data?.sessionId as string | undefined;
      if (
        !evtSessionId ||
        evtSessionId === selectedSessionId ||
        event.type === 'connection-verified' ||
        event.type === 'message-received' ||
        event.type === 'message-published' ||
        event.type === 'error'
      ) {
        refreshBridgeData();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [selectedSessionId, refreshBridgeData]);

  // Initialize Session Workspace
  const handleInitWorkspace = async () => {
    if (!selectedProjectId || !selectedSessionId) return;
    try {
      setIsInitializing(true);
      if (window.knotApi?.bridge?.initSessionBridge) {
        await window.knotApi.bridge.initSessionBridge(selectedProjectId, selectedSessionId);
        await refreshBridgeData();
      }
    } catch (err) {
      console.error('Failed to init session workspace:', err);
    } finally {
      setIsInitializing(false);
    }
  };

  // Start Connection Test Handshake
  const handleStartConnectionTest = async (): Promise<HandshakeChallenge | null> => {
    if (!selectedProjectId || !selectedSessionId) return null;
    try {
      if (window.knotApi?.bridge?.startConnectionTest) {
        const chal = await window.knotApi.bridge.startConnectionTest(
          selectedProjectId,
          selectedSessionId
        );
        await refreshBridgeData();
        return chal;
      }
    } catch (err) {
      console.error('Failed to start connection test:', err);
    }
    return null;
  };

  const bridgeHealth = deriveBridgeHealth(status);

  const getHeaderStatusBadge = () => (
    <StatusBadge
      status={bridgeHealth.badgeVariant}
      label={bridgeHealth.label}
      pulse={bridgeHealth.pulse}
      data-testid="header-status-badge"
    />
  );

  if (isLoading) {
    return (
      <PageShell
        title="ChatGPT Bridge"
        subtitle="Manage the local filesystem bridge and exchange messages with ChatGPT."
      >
        <div className="py-20 text-center text-xs font-mono text-[#71717A] rounded-xl border border-white/[0.06] bg-[#111113] animate-pulse">
          Loading bridge environment...
        </div>
      </PageShell>
    );
  }

  if (projects.length === 0) {
    return (
      <PageShell
        title="ChatGPT Bridge"
        subtitle="Manage the local filesystem bridge and exchange messages with ChatGPT."
      >
        <div className="p-10 rounded-xl bg-[#111113] border border-dashed border-white/[0.11] text-center space-y-4">
          <div className="w-11 h-11 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-center justify-center mx-auto text-[#A1A1AA]">
            <FolderGit2 size={20} />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">No Projects Found</h2>
            <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
              The ChatGPT Bridge operates within project and session sandboxes. Please create a project and session in the &quot;Projects &amp; Sessions&quot; tab first.
            </p>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      title="ChatGPT Bridge"
      subtitle="Manage the local filesystem bridge and exchange messages with ChatGPT."
      status={getHeaderStatusBadge()}
      actions={
        <div
          data-testid="bridge-context-toolbar"
          className="flex flex-wrap items-center gap-2 select-none"
        >
          <SessionSelector
            compact
            projects={projects}
            sessions={sessions}
            selectedProjectId={selectedProjectId}
            selectedSessionId={selectedSessionId}
            onSelectProject={setSelectedProjectId}
            onSelectSession={setSelectedSessionId}
          />

          <button
            type="button"
            onClick={refreshBridgeData}
            disabled={isSyncing}
            data-testid="sync-bridge-btn"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16161A] hover:bg-[#1E1E24] border border-white/[0.11] text-[#F4F4F5] font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={isSyncing ? 'animate-spin text-[#FF6E42]' : 'text-[#A1A1AA]'} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Bridge'}</span>
          </button>
        </div>
      }
    >
      {/* Main Connection & Diagnostics Overview Card */}
      <ConnectionStatusCard
        status={status}
        selectedProjectId={selectedProjectId}
        selectedSessionId={selectedSessionId}
        onOpenTestModal={() => setIsTestModalOpen(true)}
        onInitWorkspace={handleInitWorkspace}
        isInitializing={isInitializing}
      />

      {/* Messages Stream Panel */}
      {selectedProjectId && selectedSessionId && (
        <BridgeMessagesPanel
          projectId={selectedProjectId}
          sessionId={selectedSessionId}
          messages={messages}
          onRefresh={refreshBridgeData}
          recentBridgeEvents={recentEvents}
        />
      )}

      {/* Handshake Verification Modal */}
      {selectedProjectId && selectedSessionId && (
        <HandshakeModal
          isOpen={isTestModalOpen}
          onClose={() => setIsTestModalOpen(false)}
          projectId={selectedProjectId}
          sessionId={selectedSessionId}
          activeChallenge={status?.activeChallenge || null}
          handshakeState={status?.handshakeState || 'not_configured'}
          onStartTest={handleStartConnectionTest}
        />
      )}
    </PageShell>
  );
};
