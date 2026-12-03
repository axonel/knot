import React, { useState, useEffect, useCallback } from 'react';
import type {
  Project,
  Session,
  Message,
  AntigravityStatus,
  AntigravityExecutionMode,
  AntigravityUiEvent,
} from '../../../shared/types.js';
import { AgentStatusCard } from './AgentStatusCard.js';
import { type ActiveToolEvent } from './ConversationTimeline.js';
import { Composer } from './Composer.js';
import { StopProcessModal } from '../Safety/StopProcessModal.js';
import { RefreshCw, ArrowRight, Activity, Sparkles, User, Bot, Terminal, X } from 'lucide-react';
import { useSystemStatus, deriveAntigravityHealth } from '../../hooks/useSystemStatus.js';
import { PageShell, SessionSelector, StatusBadge } from '../ui';

interface AntigravityWorkspaceProps {
  onOpenWorkspace?: () => void;
}

export const AntigravityWorkspace: React.FC<AntigravityWorkspaceProps> = ({
  onOpenWorkspace,
}) => {
  const { setAntigravityStatus, setTrackedSessionId } = useSystemStatus({ passive: true });
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const [status, setStatus] = useState<AntigravityStatus | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [activeTools, setActiveTools] = useState<ActiveToolEvent[]>([]);
  const [selectedMode, setSelectedMode] = useState<AntigravityExecutionMode>('default');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [showStopModal, setShowStopModal] = useState(false);
  const [isStoppingProcess, setIsStoppingProcess] = useState(false);

  // Load Projects
  const loadProjects = useCallback(async () => {
    try {
      const list = await window.knotApi?.projects.list(true);
      setProjects(list || []);
      if (list && list.length > 0 && !selectedProjectId) {
        setSelectedProjectId(list[0].id);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Load Sessions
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
      console.error('Failed to load sessions:', err);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    setTrackedSessionId(selectedSessionId);
  }, [selectedSessionId, setTrackedSessionId]);

  // Load Status and History for selected session
  const refreshSessionData = useCallback(async () => {
    if (!selectedSessionId || !window.knotApi?.antigravity) return;

    try {
      const s = await window.knotApi.antigravity.getStatus(selectedSessionId);
      setStatus(s);
      setAntigravityStatus(s);
      setSelectedMode(s.executionMode || 'default');

      const history = await window.knotApi.antigravity.getHistory(selectedSessionId);
      setMessages(history || []);
    } catch (err) {
      console.error('Failed to load Antigravity session data:', err);
    }
  }, [selectedSessionId, setAntigravityStatus]);

  useEffect(() => {
    refreshSessionData();
  }, [refreshSessionData]);

  // Subscribe to live Antigravity events
  useEffect(() => {
    if (!window.knotApi?.antigravity?.onEvent) return;

    const unsubscribe = window.knotApi.antigravity.onEvent((ev: AntigravityUiEvent) => {
      if (ev.sessionId !== selectedSessionId) return;

      if (ev.type === 'status_changed') {
        refreshSessionData();
      } else if (ev.type === 'text_delta') {
        const delta = (ev.data.textDelta as string) || '';
        if (delta) {
          setStreamingText((prev) => prev + delta);
        }
      } else if (ev.type === 'tool_started' || ev.type === 'tool_completed' || ev.type === 'tool_denied') {
        const tool = ev.data.tool as ActiveToolEvent['tool'] | undefined;
        const stepIndex = (ev.data.stepIndex as number) || 0;
        if (tool) {
          setActiveTools((prev) => {
            const next = [...prev];
            const existingIdx = next.findIndex((t) => t.stepIndex === stepIndex);
            if (existingIdx !== -1) {
              next[existingIdx] = { tool, stepIndex };
            } else {
              next.push({ tool, stepIndex });
            }
            return next;
          });
        }
      } else if (ev.type === 'turn_completed') {
        setStreamingText('');
        setActiveTools([]);
        refreshSessionData();
      } else if (ev.type === 'error') {
        setErrorBanner((ev.data.error as string) || 'Execution error');
        setStreamingText('');
        refreshSessionData();
      } else if (ev.type === 'auth_required') {
        setErrorBanner('Google Antigravity authentication required');
        refreshSessionData();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [selectedSessionId, refreshSessionData]);

  // Actions
  const handleStart = async (mode?: AntigravityExecutionMode) => {
    if (!selectedSessionId || !window.knotApi?.antigravity) return;
    setErrorBanner(null);
    try {
      await window.knotApi.antigravity.start(selectedSessionId, { mode: mode || selectedMode });
      await refreshSessionData();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  };

  const handleStop = async () => {
    if (!selectedSessionId || !window.knotApi?.antigravity) return;
    try {
      await window.knotApi.antigravity.stop(selectedSessionId);
      setStreamingText('');
      setActiveTools([]);
      await refreshSessionData();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  };

  const handleInterrupt = async () => {
    if (!selectedSessionId || !window.knotApi?.antigravity) return;
    try {
      await window.knotApi.antigravity.interrupt(selectedSessionId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  };

  const handleResume = async () => {
    if (!selectedSessionId || !window.knotApi?.antigravity) return;
    setErrorBanner(null);
    try {
      await window.knotApi.antigravity.resume(selectedSessionId);
      await refreshSessionData();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSendMessage = async (prompt: string) => {
    if (!selectedSessionId || !window.knotApi?.antigravity) return;
    setErrorBanner(null);
    setStreamingText('');
    setActiveTools([]);

    const tempUserMsg: Message = {
      id: `temp-${Date.now()}`,
      sessionId: selectedSessionId,
      sequence: messages.length + 1,
      sender: 'user',
      recipient: 'antigravity',
      messageType: 'text',
      contentMarkdown: prompt,
      correlationId: null,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      await window.knotApi.antigravity.sendMessage(selectedSessionId, prompt);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      await refreshSessionData();
    }
  };

  const currentProject = projects.find((p) => p.id === selectedProjectId);
  const isThinking = status?.state === 'thinking';
  const health = deriveAntigravityHealth(status);
  const recentHandoffs = messages.slice(-5).reverse();

  const renderSenderBadge = (sender: Message['sender']) => {
    switch (sender) {
      case 'user':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F4F4F5]">
            <User size={11} />
            <span>You</span>
          </span>
        );
      case 'antigravity':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FF6E42]">
            <Sparkles size={11} />
            <span>Antigravity</span>
          </span>
        );
      case 'chatgpt':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22C55E]">
            <Bot size={11} />
            <span>ChatGPT</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A1A1AA]">
            <Terminal size={11} />
            <span className="capitalize">{sender}</span>
          </span>
        );
    }
  };

  return (
    <PageShell
      title="Antigravity"
      subtitle="Manage the local Google Antigravity CLI runtime, execution mode, and recent handoffs."
      status={
        <StatusBadge
          status={health.badgeVariant}
          label={health.label}
          pulse={health.pulse}
          data-testid="antigravity-header-badge"
        />
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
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
            onClick={refreshSessionData}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#16161A] border border-white/[0.11] text-xs text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
            title="Refresh session status"
          >
            <RefreshCw size={12} />
            <span>Refresh</span>
          </button>
        </div>
      }
    >
      {errorBanner && (
        <div className="rounded-lg bg-[#EF4444]/[0.12] border border-[#EF4444]/30 p-3 text-xs text-[#EF4444] flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
            aria-label="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Agent Status Card */}
      <AgentStatusCard
        status={status}
        onStart={handleStart}
        onStop={() => setShowStopModal(true)}
        onInterrupt={handleInterrupt}
        onResume={handleResume}
        onModeChange={setSelectedMode}
        selectedMode={selectedMode}
        disabled={!selectedSessionId}
      />

      {/* Compact Recent Handoffs Summary */}
      <div
        className="rounded-xl border border-white/[0.06] bg-[#111113] overflow-hidden"
        data-testid="recent-handoffs-panel"
      >
        <div className="px-4 py-3 border-b border-white/[0.06] bg-[#16161A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity size={14} className="text-[#A1A1AA]" />
            <h2 className="text-xs font-semibold text-[#F4F4F5]">Recent Handoffs</h2>
            <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
              {messages.length} total
            </span>
          </div>

          {onOpenWorkspace && (
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#FF6E42] hover:text-[#ff825c] transition-colors cursor-pointer"
              data-testid="view-in-workspace-btn"
            >
              <span>View in Workspace</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {(isThinking || streamingText.length > 0 || activeTools.length > 0) && (
          <div className="px-4 py-2.5 border-b border-white/[0.06] bg-[#FF6E42]/[0.06] flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles size={13} className="text-[#FF6E42] animate-spin shrink-0" />
              <span className="font-medium text-[#F4F4F5] shrink-0">
                {activeTools.length > 0
                  ? `Running tool: ${activeTools[activeTools.length - 1].tool.name}`
                  : 'Antigravity streaming response...'}
              </span>
              {streamingText && (
                <span className="text-[#A1A1AA] truncate font-mono text-[11px]">
                  {streamingText}
                </span>
              )}
            </div>
            <span className="text-[10px] font-mono text-[#F59E0B] uppercase tracking-wider shrink-0">
              Live
            </span>
          </div>
        )}

        {recentHandoffs.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#71717A]">
            No handoffs recorded in this session yet. Use the prompt below or open Workspace to collaborate.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {recentHandoffs.map((msg) => {
              const preview = msg.contentMarkdown.replace(/\s+/g, ' ').trim();
              return (
                <div
                  key={msg.id}
                  className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#16161A]/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-24 shrink-0">{renderSenderBadge(msg.sender)}</div>
                    <span className="text-xs text-[#A1A1AA] truncate">
                      {preview || '(empty message)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-[#71717A] tabular-nums">
                    <span>#{msg.sequence}</span>
                    <span>{new Date(msg.createdAt).toLocaleTimeString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Prompt Composer */}
      <Composer
        onSendMessage={handleSendMessage}
        onInterrupt={handleInterrupt}
        isThinking={isThinking}
        workingDirectory={currentProject?.repositoryPath}
        disabled={!selectedSessionId}
      />

      {/* Stop Process Confirmation Modal */}
      <StopProcessModal
        isOpen={showStopModal}
        isStopping={isStoppingProcess}
        processDetails={{
          name: 'Antigravity Implementation Worker',
          processType: 'antigravity',
          state: status?.state || 'Running',
          pid: status?.pid ?? null,
          activeSessionId: selectedSessionId,
        }}
        onConfirmStop={async () => {
          setIsStoppingProcess(true);
          try {
            await handleStop();
          } finally {
            setIsStoppingProcess(false);
            setShowStopModal(false);
          }
        }}
        onCancel={() => setShowStopModal(false)}
      />
    </PageShell>
  );
};
