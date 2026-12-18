import React, { useState, useEffect, useRef, useCallback, useContext } from 'react';
import type { EventItem, Message, Project, Session, SessionStatus, Task, AntigravityUiEvent } from '../../../shared/types.js';
import { TopBar } from './TopBar.js';
import { UnifiedSidebar } from './UnifiedSidebar.js';
import { ConversationStream, type StreamEventEntry } from './ConversationStream.js';
import { UnifiedComposer, type ComposerRecipient } from './UnifiedComposer.js';
import { ExecutionInspector, type InspectorTab } from './ExecutionInspector.js';
import { StatusBar } from './StatusBar.js';
import { GitDiffViewer } from './GitDiffViewer.js';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal.js';
import {
  ConfirmActionModal,
  EditProjectModal,
  NewProjectModal,
  NewSessionModal,
  RenameSessionModal,
} from './WorkspaceModals.js';
import { SettingsView, type SettingsSection } from '../Settings/SettingsView.js';
import { OnboardingFlow } from '../Onboarding/OnboardingFlow.js';
import { UndoNotificationBanner } from '../Safety/UndoNotificationBanner.js';
import { ErrorBanner } from '../ui';
import { useTaskUndoManager } from '../../hooks/useTaskUndoManager.js';
import { useWorkspaceData } from '../../hooks/useWorkspaceData.js';
import { useSystemStatus, SystemStatusContext, SystemStatusProvider } from '../../hooks/useSystemStatus.js';
import { hasStoredOnboardingDecision, useAppPreferences } from '../../hooks/useAppPreferences.js';
import { isEditableTarget } from '../../utils/keyboardUtils.js';

const STORAGE_KEYS = {
  sidebarWidth: 'knot.ui.sidebarWidth',
  sidebarCollapsed: 'knot.ui.sidebarCollapsed',
  inspectorOpen: 'knot.ui.inspectorOpen',
  inspectorTab: 'knot.ui.inspectorTab',
  recipient: 'knot.ui.composerRecipient',
} as const;

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function readStringPref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw && (allowed as readonly string[]).includes(raw)) return raw as T;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function readNumberPref(key: string, min: number, max: number, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) return Math.min(max, Math.max(min, parsed));
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function writePref(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

export interface CollaborationWorkspaceProps {
  initialSettingsView?: boolean;
  initialSettingsSection?: SettingsSection;
  initialOnboarding?: boolean;
}

/**
 * Unified Phase 5–6 desktop workspace shell:
 * Onboarding (first run) -> Conversation-first Workspace -> Centralized Settings.
 */
const CollaborationWorkspaceShell: React.FC<CollaborationWorkspaceProps> = ({
  initialSettingsView = false,
  initialSettingsSection = 'general',
  initialOnboarding = false,
}) => {
  const {
    projects,
    sessionsByProject,
    tasksBySession,
    tasksBySessionRef,
    selectedProject,
    selectedSession,
    unresolvedConflictsCount,
    workspaceError,
    hasLoadedProjects,
    setWorkspaceError,
    updateSelectedProject,
    updateSelectedSession,
    clearSessionPaths,
    selectSession,
    loadWorkspaceData,
    applyProjectUpdate,
  } = useWorkspaceData();

  const { desktopCommanderRaw, antigravity, chatgptBridge, activeRepoLabel } = useSystemStatus();
  const { preferences, updatePreference, resetOnboarding } = useAppPreferences();

  // Layout & persistent panel preferences
  const [sidebarWidth, setSidebarWidth] = useState<number>(() =>
    readNumberPref(STORAGE_KEYS.sidebarWidth, 180, 360, 232)
  );
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() =>
    readBoolPref(STORAGE_KEYS.sidebarCollapsed, false)
  );
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(() =>
    readBoolPref(STORAGE_KEYS.inspectorOpen, false)
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(() =>
    readStringPref(STORAGE_KEYS.inspectorTab, ['tasks', 'changes', 'context', 'activity'] as const, 'tasks')
  );
  const [recipient, setRecipient] = useState<ComposerRecipient>(() =>
    readStringPref(STORAGE_KEYS.recipient, ['chatgpt', 'antigravity'] as const, preferences.defaultRecipient)
  );

  // Settings / view routing & onboarding state
  const [isSettingsView, setIsSettingsView] = useState(initialSettingsView);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>(initialSettingsSection);
  const [searchOpen, setSearchOpen] = useState(false);
  const [forceOnboarding, setForceOnboarding] = useState(initialOnboarding);

  // Returning-user safeguard: existing installations skip automatic first-run onboarding silently
  useEffect(() => {
    if (hasLoadedProjects && projects.length > 0 && !preferences.onboardingCompleted && !hasStoredOnboardingDecision()) {
      updatePreference('onboardingCompleted', true);
    }
  }, [hasLoadedProjects, projects.length, preferences.onboardingCompleted, updatePreference]);

  const shouldAutoOnboard = Boolean(
    hasLoadedProjects &&
      projects.length === 0 &&
      !preferences.onboardingCompleted &&
      !hasStoredOnboardingDecision() &&
      typeof window !== 'undefined' &&
      Boolean(window.knotApi?.environment?.check)
  );

  const showOnboarding = !isSettingsView && (forceOnboarding || shouldAutoOnboard);

  // Active conversation data (messages, events, live stream)
  const [messages, setMessages] = useState<Message[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [streamEvents, setStreamEvents] = useState<StreamEventEntry[]>([]);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  // Modals & selection
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedTimelineTaskId] = useState<string | null>(null);
  const [diffModalTaskId, setDiffModalTaskId] = useState<string | null>(null);
  const [isApprovingTask, setIsApprovingTask] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [showNewSessionModal, setShowNewSessionModal] = useState(false);
  const [renamingSession, setRenamingSession] = useState<{ project: Project; session: Session } | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<
    | { kind: 'project'; project: Project }
    | { kind: 'session'; project: Project; session: Session }
    | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [modalProjectName, setModalProjectName] = useState('');
  const [modalRepoPath, setModalRepoPath] = useState('');
  const [modalSessionTitle, setModalSessionTitle] = useState('');
  const [targetProjectForSession, setTargetProjectForSession] = useState<Project | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const executionApproveHandlerRef = useRef<((taskId: string) => Promise<void>) | null>(null);
  const conversationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persist prefs
  useEffect(() => writePref(STORAGE_KEYS.sidebarWidth, String(sidebarWidth)), [sidebarWidth]);
  useEffect(() => writePref(STORAGE_KEYS.sidebarCollapsed, String(isSidebarCollapsed)), [isSidebarCollapsed]);
  useEffect(() => writePref(STORAGE_KEYS.inspectorOpen, String(isInspectorOpen)), [isInspectorOpen]);
  useEffect(() => writePref(STORAGE_KEYS.inspectorTab, inspectorTab), [inspectorTab]);
  useEffect(() => writePref(STORAGE_KEYS.recipient, recipient), [recipient]);

  // Collapse secondary panes cleanly on narrow windows
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1080) {
        setIsInspectorOpen(false);
      }
      if (window.innerWidth < 900) {
        setIsSidebarCollapsed(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadConversation = useCallback(async (sessionId: string) => {
    if (!window.knotApi) return;
    setConversationLoading(true);
    try {
      const [msgList, evtList] = await Promise.all([
        window.knotApi.messages.list(sessionId),
        window.knotApi.events.list(sessionId),
      ]);
      setMessages(msgList || []);
      setEvents(evtList || []);
    } catch (err) {
      setWorkspaceError(`Failed to load conversation: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setConversationLoading(false);
    }
  }, [setWorkspaceError]);

  const scheduleConversationRefresh = useCallback(() => {
    if (!selectedSession?.id) return;
    if (conversationTimerRef.current) clearTimeout(conversationTimerRef.current);
    const sid = selectedSession.id;
    conversationTimerRef.current = setTimeout(() => {
      void loadConversation(sid);
    }, 120);
  }, [selectedSession?.id, loadConversation]);

  // Load messages + events and subscribe cleanly per session
  useEffect(() => {
    setStreamEvents([]);
    setComposerError(null);
    if (!selectedSession?.id) {
      setMessages([]);
      setEvents([]);
      return;
    }

    void loadConversation(selectedSession.id);

    if (!window.knotApi) return;

    const unBridge = window.knotApi.bridge.onEvent(() => {
      scheduleConversationRefresh();
    });
    const unOrch = window.knotApi.orchestration.onEvent(() => {
      scheduleConversationRefresh();
    });
    const unAgy = window.knotApi.antigravity.onEvent((evt: AntigravityUiEvent) => {
      if (evt.sessionId !== selectedSession.id) return;
      if (evt.type === 'turn_completed' || evt.type === 'status_changed') {
        if (evt.type === 'turn_completed') {
          setStreamEvents([]);
        }
        scheduleConversationRefresh();
      } else {
        setStreamEvents((prev) => [
          ...prev.slice(-49),
          { type: evt.type, timestamp: evt.timestamp, data: evt.data },
        ]);
      }
    });

    return () => {
      if (conversationTimerRef.current) clearTimeout(conversationTimerRef.current);
      unBridge();
      unOrch();
      unAgy();
    };
  }, [selectedSession?.id, loadConversation, scheduleConversationRefresh, loadWorkspaceData]);

  // Sidebar drag resizing
  const handleResizeStart = useCallback((startX: number) => {
    const startWidth = sidebarWidth;
    const onMove = (e: MouseEvent) => {
      const next = Math.min(360, Math.max(180, startWidth + (e.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [sidebarWidth]);

  // Active session tasks & safety undo manager
  const activeSessionTasks = selectedSession ? tasksBySession.get(selectedSession.id) || [] : [];
  const pendingApprovalCount = activeSessionTasks.filter((t) => t.status === 'awaiting_approval').length;
  const activeTaskCount = activeSessionTasks.filter((t) =>
    ['queued', 'awaiting_approval', 'approved', 'running'].includes(t.status)
  ).length;
  const runningTask = activeSessionTasks.find((t) => t.status === 'running') || null;
  const effectiveSelectedTaskId =
    selectedTaskId && activeSessionTasks.some((t) => t.id === selectedTaskId)
      ? selectedTaskId
      : activeSessionTasks.find((t) => t.status === 'awaiting_approval')?.id ||
        runningTask?.id ||
        activeSessionTasks[0]?.id ||
        null;

  const { pendingActions, scheduleAction, undoAction, isTaskPending, getPendingAction } =
    useTaskUndoManager(async (taskId, actionType) => {
      if (!window.knotApi) return;
      try {
        let currentTask: Task | undefined;
        for (const list of tasksBySessionRef.current.values()) {
          const match = list.find((t) => t.id === taskId);
          if (match) {
            currentTask = match;
            break;
          }
        }
        if (currentTask && ['succeeded', 'failed', 'cancelled'].includes(currentTask.status)) return;

        if (actionType === 'cancel') {
          await window.knotApi.orchestration.cancelTask(taskId, 'Cancelled by user');
        } else {
          await window.knotApi.orchestration.rejectTask(taskId, 'Rejected by user');
        }
        await loadWorkspaceData();
        if (selectedSession) await loadConversation(selectedSession.id);
      } catch (err) {
        setWorkspaceError(`Failed to ${actionType} task: ${err instanceof Error ? err.message : String(err)}`);
      }
    });

  const handleApproveTask = useCallback(async (taskId: string) => {
    if (isApprovingTask || !window.knotApi) return;
    const pending = getPendingAction(taskId);
    if (pending && pending.actionType === 'reject') return;

    const targetTask = activeSessionTasks.find((t) => t.id === taskId);
    if (!targetTask || targetTask.status !== 'awaiting_approval') return;

    setIsApprovingTask(true);
    setWorkspaceError(null);
    try {
      if (executionApproveHandlerRef.current) {
        await executionApproveHandlerRef.current(taskId);
      } else {
        await window.knotApi.orchestration.approveTask(taskId);
      }
      await loadWorkspaceData();
      if (selectedSession) await loadConversation(selectedSession.id);
    } catch (err) {
      setWorkspaceError(`Failed to approve task: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsApprovingTask(false);
    }
  }, [isApprovingTask, getPendingAction, activeSessionTasks, loadWorkspaceData, selectedSession, loadConversation, setWorkspaceError]);

  const handleRetryTask = useCallback(async (taskId: string) => {
    if (!window.knotApi) return;
    setWorkspaceError(null);
    try {
      await window.knotApi.orchestration.retryTask(taskId);
      await loadWorkspaceData();
      if (selectedSession) await loadConversation(selectedSession.id);
    } catch (err) {
      setWorkspaceError(`Failed to retry task: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, [loadWorkspaceData, selectedSession, loadConversation, setWorkspaceError]);

  const handleCancelActiveExecution = useCallback(async () => {
    if (!window.knotApi || !selectedSession) return;
    try {
      if (runningTask) {
        scheduleAction(runningTask, 'cancel');
      } else if (streamEvents.length > 0) {
        await window.knotApi.antigravity.interrupt(selectedSession.id);
      }
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : String(err));
    }
  }, [selectedSession, runningTask, streamEvents.length, scheduleAction]);

  const handleSendInstruction = useCallback(async (text: string, target: ComposerRecipient): Promise<boolean> => {
    if (!window.knotApi || !selectedProject || !selectedSession) return false;
    setIsSending(true);
    setComposerError(null);
    try {
      if (target === 'chatgpt') {
        await window.knotApi.bridge.sendMessage(selectedProject.id, selectedSession.id, text);
      } else {
        await window.knotApi.messages.append({
          sessionId: selectedSession.id,
          sender: 'user',
          recipient: 'antigravity',
          contentMarkdown: text,
        });
        await window.knotApi.antigravity.sendMessage(selectedSession.id, text);
      }
      await loadConversation(selectedSession.id);
      await loadWorkspaceData();
      return true;
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setIsSending(false);
    }
  }, [selectedProject, selectedSession, loadConversation, loadWorkspaceData]);

  // Project / session modals
  const handleSelectDirectory = async () => {
    if (!window.knotApi?.projects?.selectDirectory) return;
    try {
      const selected = await window.knotApi.projects.selectDirectory();
      if (selected) setModalRepoPath(selected);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.knotApi || !modalProjectName.trim()) {
      setModalError('Project name is required.');
      return;
    }
    try {
      const created = await window.knotApi.projects.create({
        name: modalProjectName.trim(),
        repositoryPath: modalRepoPath.trim() || undefined,
      });
      setShowNewProjectModal(false);
      setModalProjectName('');
      setModalRepoPath('');
      setModalError(null);
      updateSelectedProject(created);
      updateSelectedSession(null);
      clearSessionPaths();
      await loadWorkspaceData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const project = targetProjectForSession || selectedProject;
    if (!window.knotApi || !project || !modalSessionTitle.trim()) {
      setModalError('Session title is required.');
      return;
    }
    try {
      const created = await window.knotApi.sessions.create({
        projectId: project.id,
        title: modalSessionTitle.trim(),
      });
      setShowNewSessionModal(false);
      setModalSessionTitle('');
      setModalError(null);
      setIsSettingsView(false);
      await loadWorkspaceData();
      void selectSession(project, created);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleArchiveProject = async (project: Project) => {
    if (!window.knotApi) return;
    setConfirmLoading(true);
    try {
      await window.knotApi.projects.archive(project.id);
      if (selectedProject?.id === project.id) {
        updateSelectedProject(null);
        updateSelectedSession(null);
        clearSessionPaths();
      }
      setConfirmArchive(null);
      await loadWorkspaceData();
    } catch (err) {
      setWorkspaceError(`Failed to archive project: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleSaveEditedProject = async (projectId: string, name: string, repoPath: string) => {
    if (!window.knotApi) return;
    setModalError(null);
    try {
      const updated = await window.knotApi.projects.update(projectId, {
        name,
        repositoryPath: repoPath || null,
      });
      if (selectedProject?.id === updated.id) {
        applyProjectUpdate(updated);
      }
      setEditingProject(null);
      await loadWorkspaceData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUnarchiveProject = async (project: Project) => {
    if (!window.knotApi) return;
    try {
      const restored = await window.knotApi.projects.unarchive(project.id);
      if (!selectedProject) {
        updateSelectedProject(restored);
      }
      await loadWorkspaceData();
    } catch (err) {
      setWorkspaceError(`Failed to restore project: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleSaveRenamedSession = async (sessionId: string, title: string) => {
    if (!window.knotApi) return;
    setModalError(null);
    try {
      const updated = await window.knotApi.sessions.updateTitle(sessionId, title);
      if (selectedSession?.id === updated.id) {
        updateSelectedSession(updated);
      }
      setRenamingSession(null);
      await loadWorkspaceData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUpdateSessionStatus = async (session: Session, nextStatus: SessionStatus) => {
    if (!window.knotApi) return;
    setConfirmLoading(true);
    try {
      const updated = await window.knotApi.sessions.updateStatus(session.id, nextStatus);
      if (nextStatus === 'archived' && selectedSession?.id === session.id) {
        updateSelectedSession(null);
        clearSessionPaths();
      } else if (selectedSession?.id === updated.id) {
        updateSelectedSession(updated);
      }
      setConfirmArchive(null);
      await loadWorkspaceData();
    } catch (err) {
      setWorkspaceError(`Failed to update session: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setConfirmLoading(false);
    }
  };

  // Global keyboard shortcuts (never interfere with typing; ref avoids listener detach races)
  const keydownHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keydownHandlerRef.current = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const mod = e.ctrlKey || e.metaKey;

    if (e.key === 'Escape') {
      if (showShortcutsModal) { e.preventDefault(); setShowShortcutsModal(false); return; }
      if (confirmArchive) { e.preventDefault(); setConfirmArchive(null); return; }
      if (editingProject) { e.preventDefault(); setEditingProject(null); setModalError(null); return; }
      if (renamingSession) { e.preventDefault(); setRenamingSession(null); setModalError(null); return; }
      if (showNewSessionModal) { e.preventDefault(); setShowNewSessionModal(false); setModalError(null); return; }
      if (showNewProjectModal) { e.preventDefault(); setShowNewProjectModal(false); setModalError(null); return; }
      if (diffModalTaskId) { e.preventDefault(); setDiffModalTaskId(null); return; }
      if (isSettingsView) { e.preventDefault(); setIsSettingsView(false); return; }
      if (isInspectorOpen && !isSettingsView) { e.preventDefault(); setIsInspectorOpen(false); return; }
      return;
    }

    if (mod && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      setIsSidebarCollapsed(false);
      setSearchOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 20);
      return;
    }

    if (mod && e.key === ',') {
      e.preventDefault();
      setIsSettingsView(true);
      return;
    }

    if (isEditableTarget(e.target)) return;

    if (mod && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      setIsSidebarCollapsed((prev) => !prev);
    } else if (mod && (e.key === 'i' || e.key === 'I' || e.key === 'j' || e.key === 'J')) {
      e.preventDefault();
      setIsSettingsView(false);
      setIsInspectorOpen((prev) => !prev);
    } else if (mod && e.key === 'Enter' && effectiveSelectedTaskId) {
      e.preventDefault();
      void handleApproveTask(effectiveSelectedTaskId);
    } else if (mod && e.key === '1') {
      e.preventDefault();
      setIsSettingsView(false);
      setInspectorTab('tasks');
      setIsInspectorOpen(true);
    } else if (mod && e.key === '2') {
      e.preventDefault();
      setIsSettingsView(false);
      setInspectorTab('changes');
      setIsInspectorOpen(true);
    } else if (mod && e.key === '3') {
      e.preventDefault();
      setIsSettingsView(false);
      setInspectorTab('context');
      setIsInspectorOpen(true);
    } else if (mod && e.key === '4') {
      e.preventDefault();
      setIsSettingsView(false);
      setInspectorTab('activity');
      setIsInspectorOpen(true);
    } else if (e.key === '?') {
      e.preventDefault();
      setShowShortcutsModal((prev) => !prev);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keydownHandlerRef.current(e);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Composer recipient hint grounded strictly in real connection state
  const dcVerified =
    desktopCommanderRaw?.state === 'Running' && Boolean(desktopCommanderRaw?.connectionVerified);
  const bridgeVerified = chatgptBridge.effectiveHandshakeState === 'verified';
  const recipientStatusHint =
    !selectedSession
      ? null
      : recipient === 'chatgpt'
      ? bridgeVerified && dcVerified
        ? null
        : 'Writes to session outbox (ChatGPT not verified yet)'
      : antigravity.label === 'Not Installed'
      ? 'Antigravity CLI not installed'
      : antigravity.label === 'Auth Required'
      ? 'Antigravity authentication required'
      : null;

  if (showOnboarding) {
    return (
      <OnboardingFlow
        initialStep={preferences.onboardingStep}
        existingProjects={projects}
        onStepChange={(s) => updatePreference('onboardingStep', s)}
        onSkip={() => {
          updatePreference('onboardingCompleted', true);
          setForceOnboarding(false);
        }}
        onComplete={(proj, sess) => {
          updatePreference('onboardingCompleted', true);
          updatePreference('onboardingStep', 0);
          setForceOnboarding(false);
          void loadWorkspaceData().then(() => {
            if (proj && sess) {
              void selectSession(proj, sess);
            }
          });
        }}
      />
    );
  }

  return (
    <div
      data-testid="unified-app-shell"
      className="flex flex-col h-screen w-screen overflow-hidden bg-canvas text-fg font-sans"
    >
      {workspaceError && (
        <ErrorBanner
          compact
          message={workspaceError}
          onDismiss={() => setWorkspaceError(null)}
        />
      )}

      {isSettingsView ? (
        <SettingsView
          section={settingsSection}
          onSelectSection={setSettingsSection}
          onClose={() => setIsSettingsView(false)}
          preferences={preferences}
          onUpdatePreference={(key, val) => {
            updatePreference(key, val);
            if (key === 'defaultRecipient') {
              setRecipient(val as ComposerRecipient);
            }
          }}
          onReplayOnboarding={() => {
            resetOnboarding();
            setIsSettingsView(false);
            setForceOnboarding(true);
          }}
          onOpenShortcutsModal={() => setShowShortcutsModal(true)}
          projects={projects}
          sessionsByProject={sessionsByProject}
          selectedProject={selectedProject}
          selectedSession={selectedSession}
          onSelectSession={(p, s) => void selectSession(p, s)}
          onProjectUpdated={applyProjectUpdate}
          onNewProject={() => {
            setModalError(null);
            setShowNewProjectModal(true);
          }}
          onEditProject={(p) => {
            setModalError(null);
            setEditingProject(p);
          }}
          onArchiveProject={(p) => setConfirmArchive({ kind: 'project', project: p })}
          onUnarchiveProject={handleUnarchiveProject}
          onNewSession={(p) => {
            setTargetProjectForSession(p);
            setModalError(null);
            setShowNewSessionModal(true);
          }}
          onRenameSession={(p, s) => {
            setModalError(null);
            setRenamingSession({ project: p, session: s });
          }}
          onUpdateSessionStatus={handleUpdateSessionStatus}
          isSidebarCollapsed={isSidebarCollapsed}
          isInspectorOpen={isInspectorOpen}
          onToggleSidebarDefault={(show) => setIsSidebarCollapsed(!show)}
          onToggleInspectorDefault={(open) => setIsInspectorOpen(open)}
          onResetLayout={() => {
            setSidebarWidth(232);
            setIsSidebarCollapsed(false);
            setIsInspectorOpen(false);
          }}
        />
      ) : (
        <>
          <TopBar
            breadcrumbProject={activeRepoLabel || selectedProject?.name || null}
            breadcrumbSession={selectedSession?.title || null}
            isSettingsView={false}
            isSidebarCollapsed={isSidebarCollapsed}
            isInspectorOpen={isInspectorOpen}
            pendingApprovalCount={pendingApprovalCount}
            onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
            onToggleInspector={() => setIsInspectorOpen((prev) => !prev)}
            onNavigateHome={() => setIsSettingsView(false)}
          />

          <div className="flex flex-1 min-h-0 overflow-hidden">
            {!isSidebarCollapsed && (
              <UnifiedSidebar
                projects={projects}
                sessionsByProject={sessionsByProject}
                tasksBySession={tasksBySession}
                selectedProjectId={selectedProject?.id ?? null}
                selectedSessionId={selectedSession?.id ?? null}
                isSettingsView={false}
                width={sidebarWidth}
                searchOpen={searchOpen}
                searchInputRef={searchInputRef}
                onToggleSearch={setSearchOpen}
                onResizeStart={handleResizeStart}
                onSelectSession={(project, session) => {
                  setIsSettingsView(false);
                  void selectSession(project, session);
                }}
                onCreateProject={() => {
                  setModalError(null);
                  setShowNewProjectModal(true);
                }}
                onEditProject={(p) => {
                  setModalError(null);
                  setEditingProject(p);
                }}
                onCreateSession={(project) => {
                  setTargetProjectForSession(project);
                  setModalError(null);
                  setShowNewSessionModal(true);
                }}
                onRenameSession={(p, s) => {
                  setModalError(null);
                  setRenamingSession({ project: p, session: s });
                }}
                onUpdateSessionStatus={(s, st) => void handleUpdateSessionStatus(s, st)}
                onArchiveSession={(p, s) =>
                  setConfirmArchive({ kind: 'session', project: p, session: s })
                }
                onArchiveProject={(p) => setConfirmArchive({ kind: 'project', project: p })}
                onManageProjects={() => {
                  setSettingsSection('projects');
                  setIsSettingsView(true);
                }}
                onOpenSettings={() => setIsSettingsView(true)}
              />
            )}

            <main className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
            {/* Primary Conversation Column */}
            <section
              aria-label="Conversation"
              className="flex-1 flex flex-col min-w-0 min-h-0 bg-canvas overflow-hidden"
            >
              <ConversationStream
                project={selectedProject}
                session={selectedSession}
                messages={messages}
                events={events}
                tasks={activeSessionTasks}
                streamEvents={streamEvents}
                isLoading={conversationLoading}
                isApprovingTask={isApprovingTask}
                isTaskPending={isTaskPending}
                onApproveTask={(id) => void handleApproveTask(id)}
                onRejectTask={(task) => scheduleAction(task, 'reject')}
                onRetryTask={(id) => void handleRetryTask(id)}
                onInspectChanges={(id) => setDiffModalTaskId(id)}
                onCreateProject={() => {
                  setModalError(null);
                  setShowNewProjectModal(true);
                }}
                onCreateSession={() => {
                  setTargetProjectForSession(selectedProject);
                  setModalError(null);
                  setShowNewSessionModal(true);
                }}
              />

              <UnifiedComposer
                disabled={!selectedSession || !selectedProject}
                disabledReason={
                  !selectedProject
                    ? 'Open a project to start'
                    : 'Create or select a session to send instructions'
                }
                recipient={recipient}
                onRecipientChange={setRecipient}
                recipientStatusHint={recipientStatusHint}
                isSending={isSending}
                hasActiveExecution={Boolean(runningTask) || streamEvents.length > 0}
                error={composerError}
                onDismissError={() => setComposerError(null)}
                onSend={handleSendInstruction}
                onCancelExecution={() => void handleCancelActiveExecution()}
              />
            </section>

            {/* Optional Collapsible Right Execution Inspector */}
            <ExecutionInspector
              open={isInspectorOpen}
              tab={inspectorTab}
              onTabChange={setInspectorTab}
              onClose={() => setIsInspectorOpen(false)}
              project={selectedProject}
              session={selectedSession}
              tasks={activeSessionTasks}
              selectedTaskId={effectiveSelectedTaskId}
              onSelectTaskId={setSelectedTaskId}
              unresolvedConflictsCount={unresolvedConflictsCount}
              selectedTimelineTaskId={selectedTimelineTaskId}
              onRefresh={() => {
                void loadWorkspaceData();
                if (selectedSession) void loadConversation(selectedSession.id);
              }}
              onRegisterApproveHandler={(handler) => {
                executionApproveHandlerRef.current = handler;
              }}
              scheduleUndoAction={scheduleAction}
              undoAction={undoAction}
              isTaskPending={isTaskPending}
              getPendingAction={getPendingAction}
            />
          </main>
        </div>
        </>
      )}

      <StatusBar
        activeTaskCount={activeTaskCount}
        pendingApprovalCount={pendingApprovalCount}
        hasRunningTask={Boolean(runningTask) || streamEvents.length > 0}
        onOpenSettingsSection={(sec) => {
          setSettingsSection(sec);
          setIsSettingsView(true);
        }}
        onOpenTasksInspector={() => {
          setIsSettingsView(false);
          setInspectorTab('tasks');
          setIsInspectorOpen(true);
        }}
      />

      {/* Modals */}
      <NewProjectModal
        isOpen={showNewProjectModal}
        name={modalProjectName}
        repoPath={modalRepoPath}
        error={modalError}
        onNameChange={setModalProjectName}
        onRepoPathChange={setModalRepoPath}
        onSelectDirectory={() => void handleSelectDirectory()}
        onSubmit={handleCreateProject}
        onCancel={() => {
          setModalError(null);
          setShowNewProjectModal(false);
        }}
      />

      <NewSessionModal
        isOpen={showNewSessionModal}
        project={targetProjectForSession}
        title={modalSessionTitle}
        error={modalError}
        onTitleChange={setModalSessionTitle}
        onSubmit={handleCreateSession}
        onCancel={() => {
          setModalError(null);
          setShowNewSessionModal(false);
        }}
      />

      <EditProjectModal
        isOpen={Boolean(editingProject)}
        project={editingProject}
        error={modalError}
        onSave={handleSaveEditedProject}
        onSelectDirectory={async () => (await window.knotApi?.projects?.selectDirectory?.()) || null}
        onClose={() => {
          setModalError(null);
          setEditingProject(null);
        }}
      />

      <RenameSessionModal
        isOpen={Boolean(renamingSession)}
        session={renamingSession?.session ?? null}
        error={modalError}
        onSave={handleSaveRenamedSession}
        onClose={() => {
          setModalError(null);
          setRenamingSession(null);
        }}
      />

      <ConfirmActionModal
        isOpen={Boolean(confirmArchive)}
        title={
          confirmArchive?.kind === 'project'
            ? `Archive "${confirmArchive.project.name}"?`
            : confirmArchive?.kind === 'session'
            ? `Archive session "${confirmArchive.session.title}"?`
            : 'Confirm archive'
        }
        description={
          confirmArchive?.kind === 'project'
            ? 'The project and its sessions will be hidden from the sidebar. All history stays preserved and can be restored anytime from Settings -> Projects.'
            : 'This session will be hidden from the sidebar. Its messages, tasks, and context history will remain saved.'
        }
        confirmLabel={confirmArchive?.kind === 'project' ? 'Archive project' : 'Archive session'}
        loading={confirmLoading}
        onConfirm={() => {
          if (!confirmArchive) return;
          if (confirmArchive.kind === 'project') {
            return handleArchiveProject(confirmArchive.project);
          }
          return handleUpdateSessionStatus(confirmArchive.session, 'archived');
        }}
        onCancel={() => setConfirmArchive(null)}
      />

      {diffModalTaskId && (
        <GitDiffViewer
          taskId={diffModalTaskId}
          onClose={() => setDiffModalTaskId(null)}
        />
      )}

      <KeyboardShortcutsModal
        isOpen={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />

      <UndoNotificationBanner pendingActions={pendingActions} onUndo={undoAction} />
    </div>
  );
};

/**
 * Ensures standalone mounts (such as isolated tests or dialogs) share one single SystemStatusContext
 * without triggering duplicate initial projects.list fetches alongside useWorkspaceData.
 */
export const CollaborationWorkspace: React.FC<CollaborationWorkspaceProps> = (props) => {
  const existingCtx = useContext(SystemStatusContext);
  if (existingCtx !== null) {
    return <CollaborationWorkspaceShell {...props} />;
  }
  return (
    <SystemStatusProvider discoverInitialSession={false}>
      <CollaborationWorkspaceShell {...props} />
    </SystemStatusProvider>
  );
};
