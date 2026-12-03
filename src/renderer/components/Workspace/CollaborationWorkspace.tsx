import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Compass,
  Sparkles,
  ShieldCheck,
  Plus,
  RefreshCw,
  FolderGit2,
  BookOpen,
  Clock,
  Wrench,
  ShieldAlert,
  Maximize2,
  Minimize2,
  X,
  Keyboard,
  MoreHorizontal,
  Radio,
} from 'lucide-react';
import type {
  Project,
  Session,
  Task,
  BridgeStatusInfo,
  SessionBridgePaths,
} from '../../../shared/types.js';
import { WorkspaceSidebarTree } from './WorkspaceSidebarTree.js';
import { DirectoryAccessDiagnostic } from './DirectoryAccessDiagnostic.js';
import { SharedConversationPanel } from './SharedConversationPanel.js';
import { ChatGptActivityPanel } from './ChatGptActivityPanel.js';
import { AntigravityExecutionPanel } from './AntigravityExecutionPanel.js';
import { ContextVaultPanel } from './ContextVaultPanel.js';
import { UnifiedTimelinePanel } from './UnifiedTimelinePanel.js';
import { ReliabilityModal } from './ReliabilityModal.js';
import { SecurityModal } from './SecurityModal.js';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal.js';
import { useTaskUndoManager } from '../../hooks/useTaskUndoManager.js';
import { useSystemStatus } from '../../hooks/useSystemStatus.js';
import { UndoNotificationBanner } from '../Safety/UndoNotificationBanner.js';
import { isEditableTarget } from '../../utils/keyboardUtils.js';
import { SessionSelector } from '../ui/SessionSelector.js';
import { CopyableMonoChip } from '../ui/CopyableMonoChip.js';

interface CollaborationWorkspaceProps {
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
  centerView?: 'conversation' | 'context' | 'timeline';
  onCenterViewChange?: (view: 'conversation' | 'context' | 'timeline') => void;
}

export const CollaborationWorkspace: React.FC<CollaborationWorkspaceProps> = ({
  isFocusMode: externalFocusMode,
  onToggleFocusMode: externalToggleFocusMode,
  centerView: externalCenterView,
  onCenterViewChange: externalCenterViewChange,
}) => {
  const { setBridgeStatus: setGlobalBridgeStatus, setTrackedSessionId } = useSystemStatus({
    passive: true,
  });

  const [projects, setProjects] = useState<Project[]>([]);
  const [sessionsByProject, setSessionsByProject] = useState<Map<string, Session[]>>(new Map());
  const [tasksBySession, setTasksBySession] = useState<Map<string, Task[]>>(new Map());
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [sessionPaths, setSessionPaths] = useState<SessionBridgePaths | null>(null);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatusInfo | null>(null);

  // Synchronous refs to prevent stale closure loops across async IPC events
  const selectedProjectRef = useRef<Project | null>(null);
  const selectedSessionRef = useRef<Session | null>(null);
  const hasAutoSelectedRef = useRef<boolean>(false);
  const isFetchingWorkspaceRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Window size tracking for responsive desktop tiling (e.g. ~960px half-screen on 1080p)
  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1400
  );

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isCompact = windowWidth < 1280;

  // Focus mode state
  const [internalFocusMode, setInternalFocusMode] = useState(false);
  const isFocusMode = externalFocusMode !== undefined ? externalFocusMode : internalFocusMode;
  const toggleFocusMode = () => {
    if (externalToggleFocusMode) {
      externalToggleFocusMode();
    } else {
      setInternalFocusMode((prev) => !prev);
    }
  };

  // Panel display toggles
  const [showProjectTree, setShowProjectTree] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 1280 : true;
  });
  const [showLeftActivity, setShowLeftActivity] = useState(true);
  const [showRightExecution, setShowRightExecution] = useState(true);
  const [showDiagnostic, setShowDiagnostic] = useState(false);
  const [showUtilitiesMenu, setShowUtilitiesMenu] = useState(false);

  // Compact drawer state ('none' | 'projects' | 'activity' | 'execution')
  const [compactDrawer, setCompactDrawer] = useState<
    'none' | 'projects' | 'activity' | 'execution'
  >('none');

  // View state: conversation vs context vault vs unified timeline
  const [internalCenterView, setInternalCenterView] = useState<
    'conversation' | 'context' | 'timeline'
  >('conversation');
  const centerView = externalCenterView !== undefined ? externalCenterView : internalCenterView;
  const setCenterView = useCallback(
    (view: 'conversation' | 'context' | 'timeline') => {
      if (externalCenterViewChange) {
        externalCenterViewChange(view);
      } else {
        setInternalCenterView(view);
      }
    },
    [externalCenterViewChange]
  );

  const [selectedTimelineTaskId, setSelectedTimelineTaskId] = useState<string | null>(null);
  const [unresolvedConflictsCount, setUnresolvedConflictsCount] = useState(0);

  // Modals
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showNewSessionModal, setShowNewSessionModal] = useState(false);
  const [showReliabilityModal, setShowReliabilityModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [modalProjectName, setModalProjectName] = useState('');
  const [modalRepoPath, setModalRepoPath] = useState('');
  const [modalSessionTitle, setModalSessionTitle] = useState('');
  const [targetProjectForSession, setTargetProjectForSession] = useState<Project | null>(null);

  // Task selection & approval refs/state for Ctrl+Enter
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isApprovingTask, setIsApprovingTask] = useState(false);
  const executionApproveHandlerRef = useRef<((taskId: string) => Promise<void>) | null>(null);

  // Focus restoration refs
  const activityToggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const executionToggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const projectsToggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const utilitiesBtnRef = useRef<HTMLButtonElement | null>(null);
  const utilitiesMenuRef = useRef<HTMLDivElement | null>(null);

  const updateSelectedProject = (p: Project | null) => {
    selectedProjectRef.current = p;
    setSelectedProject(p);
  };

  const updateSelectedSession = (s: Session | null) => {
    selectedSessionRef.current = s;
    setSelectedSession(s);
    setTrackedSessionId(s?.id ?? null);
  };

  const selectSession = async (project: Project, session: Session) => {
    if (!window.knotApi) return;

    const isAlreadyActive =
      selectedProjectRef.current?.id === project.id &&
      selectedSessionRef.current?.id === session.id &&
      sessionPaths !== null;

    updateSelectedProject(project);
    updateSelectedSession(session);

    if (isAlreadyActive) {
      return;
    }

    try {
      const paths = await window.knotApi.bridge.initSessionBridge(project.id, session.id);
      setSessionPaths(paths);
      const status = await window.knotApi.bridge.getStatus(session.id);
      setBridgeStatus(status);
      setGlobalBridgeStatus(status);
    } catch (err) {
      console.error('[CollaborationWorkspace] Error initializing session bridge:', err);
    }
  };

  const handleSelectSession = (project: Project, session: Session) => {
    selectSession(project, session);
    if (isCompact || isFocusMode) {
      setCompactDrawer('none');
    }
  };

  const handleProjectDropdownChange = (projectId: string) => {
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;
    const projectSessions = sessionsByProject.get(project.id) || [];
    if (projectSessions.length > 0) {
      handleSelectSession(project, projectSessions[0]);
    } else {
      updateSelectedProject(project);
      updateSelectedSession(null);
      setSessionPaths(null);
    }
  };

  const handleSessionDropdownChange = (sessionId: string) => {
    if (!selectedProject) return;
    const projectSessions = sessionsByProject.get(selectedProject.id) || [];
    const session = projectSessions.find((s) => s.id === sessionId);
    if (session) {
      handleSelectSession(selectedProject, session);
    }
  };

  // Close utilities menu on outside click
  useEffect(() => {
    if (!showUtilitiesMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        utilitiesMenuRef.current &&
        !utilitiesMenuRef.current.contains(e.target as Node)
      ) {
        setShowUtilitiesMenu(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [showUtilitiesMenu]);

  // Load all workspace projects, sessions, tasks, and conflicts
  const loadWorkspaceData = useCallback(async () => {
    if (!window.knotApi || isFetchingWorkspaceRef.current) return;

    isFetchingWorkspaceRef.current = true;
    try {
      const projectList = await window.knotApi.projects.list();
      setProjects(projectList);

      const sessionMap = new Map<string, Session[]>();
      const taskMap = new Map<string, Task[]>();

      for (const p of projectList) {
        const sList = await window.knotApi.sessions.list(p.id);
        sessionMap.set(p.id, sList);

        for (const s of sList) {
          const tList = await window.knotApi.orchestration.listTasks(s.id);
          taskMap.set(s.id, tList);
        }
      }

      setSessionsByProject(sessionMap);
      setTasksBySession(taskMap);

      if (!hasAutoSelectedRef.current) {
        let firstS: { p: Project; s: Session } | null = null;
        for (const p of projectList) {
          const sList = sessionMap.get(p.id) || [];
          if (sList.length > 0) {
            firstS = { p, s: sList[0] };
            break;
          }
        }

        if (firstS) {
          hasAutoSelectedRef.current = true;
          selectSession(firstS.p, firstS.s);
        }
      }

      if (selectedSessionRef.current) {
        try {
          const conflicts = await window.knotApi.context.listConflicts(
            selectedSessionRef.current.id
          );
          const unresolved = conflicts.filter((c) => !c.resolvedAt);
          setUnresolvedConflictsCount(unresolved.length);
        } catch {
          // Context API optional fallback
        }
      }
    } catch (err) {
      console.error('[CollaborationWorkspace] Failed to load workspace data:', err);
    } finally {
      isFetchingWorkspaceRef.current = false;
    }
  }, []);

  const triggerDebouncedLoad = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      loadWorkspaceData();
    }, 150);
  }, [loadWorkspaceData]);

  useEffect(() => {
    loadWorkspaceData();

    if (!window.knotApi) return;

    const unlistenBridge = window.knotApi.bridge.onEvent((evt) => {
      if (
        evt.type === 'message-received' ||
        evt.type === 'message-published' ||
        evt.type === 'message-rejected' ||
        evt.type === 'activity-received' ||
        evt.type === 'task-assignment-received' ||
        evt.type === 'workspace-index-updated' ||
        evt.type === 'context-updated'
      ) {
        triggerDebouncedLoad();
      }
    });

    const unlistenStatus = window.knotApi.onStatusChange((_newStatus) => {
      if (selectedSessionRef.current) {
        window.knotApi!.bridge
          .getStatus(selectedSessionRef.current.id)
          .then((st) => {
            setBridgeStatus(st);
            setGlobalBridgeStatus(st);
          })
          .catch(() => {});
      }
    });

    return () => {
      unlistenBridge();
      unlistenStatus();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [loadWorkspaceData, triggerDebouncedLoad, setGlobalBridgeStatus]);

  // Active session tasks and current effective task selection
  const activeSessionTasks = selectedSession ? tasksBySession.get(selectedSession.id) || [] : [];
  const effectiveSelectedTaskId =
    selectedTaskId && activeSessionTasks.some((t) => t.id === selectedTaskId)
      ? selectedTaskId
      : activeSessionTasks.find((t) => t.status === 'awaiting_approval')?.id ||
        activeSessionTasks.find((t) => t.status === 'running')?.id ||
        activeSessionTasks[0]?.id ||
        null;

  // 3-second undo manager for task cancellation and rejection
  const {
    pendingActions,
    scheduleAction,
    undoAction,
    isTaskPending,
    getPendingAction,
  } = useTaskUndoManager(async (taskId, actionType) => {
    if (!window.knotApi) return;
    try {
      const currentTask = activeSessionTasks.find((t) => t.id === taskId);
      if (currentTask && ['succeeded', 'failed', 'cancelled'].includes(currentTask.status)) {
        return;
      }

      if (actionType === 'cancel') {
        await window.knotApi.orchestration.cancelTask(taskId, 'Cancelled by user');
      } else {
        await window.knotApi.orchestration.rejectTask(taskId, 'Rejected by user');
      }
      await loadWorkspaceData();
    } catch (err) {
      console.error(
        `[CollaborationWorkspace] Failed executing deferred ${actionType} for ${taskId}:`,
        err
      );
    }
  });

  // Task approval handler for Ctrl+Enter
  const handleApproveSelectedTask = useCallback(async () => {
    if (isApprovingTask || !effectiveSelectedTaskId) return;

    const pending = getPendingAction(effectiveSelectedTaskId);
    if (pending && pending.actionType === 'reject') {
      return;
    }

    const targetTask = activeSessionTasks.find((t) => t.id === effectiveSelectedTaskId);
    if (!targetTask || targetTask.status !== 'awaiting_approval') {
      return;
    }

    setIsApprovingTask(true);
    try {
      if (executionApproveHandlerRef.current) {
        await executionApproveHandlerRef.current(targetTask.id);
      } else if (window.knotApi) {
        await window.knotApi.orchestration.approveTask(targetTask.id);
        await loadWorkspaceData();
      }
    } catch (err) {
      console.error('[CollaborationWorkspace] Error approving task via keyboard shortcut:', err);
    } finally {
      setIsApprovingTask(false);
    }
  }, [
    isApprovingTask,
    effectiveSelectedTaskId,
    activeSessionTasks,
    loadWorkspaceData,
    getPendingAction,
  ]);

  // Global Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.key === 'Escape') {
        if (showShortcutsModal) {
          e.preventDefault();
          setShowShortcutsModal(false);
          utilitiesBtnRef.current?.focus();
          return;
        }
        if (showNewSessionModal) {
          e.preventDefault();
          setShowNewSessionModal(false);
          return;
        }
        if (showNewProjectModal) {
          e.preventDefault();
          setShowNewProjectModal(false);
          return;
        }
        if (showReliabilityModal) {
          e.preventDefault();
          setShowReliabilityModal(false);
          utilitiesBtnRef.current?.focus();
          return;
        }
        if (showSecurityModal) {
          e.preventDefault();
          setShowSecurityModal(false);
          utilitiesBtnRef.current?.focus();
          return;
        }
        if (showUtilitiesMenu) {
          e.preventDefault();
          setShowUtilitiesMenu(false);
          utilitiesBtnRef.current?.focus();
          return;
        }
        if (compactDrawer !== 'none') {
          e.preventDefault();
          const prevDrawer = compactDrawer;
          setCompactDrawer('none');
          if (prevDrawer === 'projects') projectsToggleBtnRef.current?.focus();
          else if (prevDrawer === 'activity') activityToggleBtnRef.current?.focus();
          else if (prevDrawer === 'execution') executionToggleBtnRef.current?.focus();
          return;
        }
        return;
      }

      if (isEditableTarget(e.target)) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleApproveSelectedTask();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        if (isCompact || isFocusMode) {
          setCompactDrawer((prev) => {
            const next = prev === 'activity' ? 'none' : 'activity';
            if (next === 'none') activityToggleBtnRef.current?.focus();
            return next;
          });
        } else {
          setShowLeftActivity((prev) => !prev);
        }
        return;
      }

      if (e.ctrlKey || e.altKey || e.metaKey) {
        return;
      }

      if (e.key === '1') {
        e.preventDefault();
        setCenterView('conversation');
        return;
      }

      if (e.key === '2') {
        e.preventDefault();
        setCenterView('context');
        return;
      }

      if (e.key === '3') {
        e.preventDefault();
        setCenterView('timeline');
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShowShortcutsModal((prev) => !prev);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isCompact,
    isFocusMode,
    showShortcutsModal,
    showNewSessionModal,
    showNewProjectModal,
    showReliabilityModal,
    showSecurityModal,
    showUtilitiesMenu,
    compactDrawer,
    handleApproveSelectedTask,
    setCenterView,
  ]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.knotApi || !modalProjectName.trim()) return;

    try {
      const p = await window.knotApi.projects.create({
        name: modalProjectName.trim(),
        repositoryPath: modalRepoPath.trim() || undefined,
      });

      setModalProjectName('');
      setModalRepoPath('');
      setShowNewProjectModal(false);

      const s = await window.knotApi.sessions.create({
        projectId: p.id,
        title: 'Initial Session',
      });

      await loadWorkspaceData();
      selectSession(p, s);
    } catch (err) {
      console.error('[CollaborationWorkspace] Failed to create project:', err);
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.knotApi || !targetProjectForSession || !modalSessionTitle.trim()) return;

    try {
      const s = await window.knotApi.sessions.create({
        projectId: targetProjectForSession.id,
        title: modalSessionTitle.trim(),
      });

      setModalSessionTitle('');
      setTargetProjectForSession(null);
      setShowNewSessionModal(false);

      await loadWorkspaceData();
      selectSession(targetProjectForSession, s);
    } catch (err) {
      console.error('[CollaborationWorkspace] Failed to create session:', err);
    }
  };

  const handleSelectDirectory = async () => {
    if (!window.knotApi) return;
    try {
      const dir = await window.knotApi.projects.selectDirectory();
      if (dir) {
        setModalRepoPath(dir);
      }
    } catch (err) {
      console.error('[CollaborationWorkspace] Failed to select directory:', err);
    }
  };

  const activeProjectSessions = selectedProject
    ? sessionsByProject.get(selectedProject.id) || []
    : [];

  return (
    <div className="flex h-[calc(100vh-44px)] w-full overflow-hidden bg-[#09090B] relative">
      {/* Workspace Project Tree: Inline in Wide Mode, Slide-Over Drawer in Compact or Focus Mode */}
      <div
        aria-hidden={isCompact || isFocusMode ? compactDrawer !== 'projects' : !showProjectTree}
        inert={
          (isCompact || isFocusMode ? compactDrawer !== 'projects' : !showProjectTree)
            ? true
            : undefined
        }
        className={
          isCompact || isFocusMode
            ? `absolute inset-y-0 left-0 z-40 w-72 max-w-[85vw] bg-[#111113] border-r border-white/[0.06] shadow-2xl flex flex-col transition-transform duration-200 ease-out ${
                compactDrawer === 'projects'
                  ? 'translate-x-0'
                  : '-translate-x-full pointer-events-none'
              }`
            : `shrink-0 h-full transition-all duration-200 overflow-hidden ${
                showProjectTree
                  ? 'w-56 xl:w-60 opacity-100 border-r border-white/[0.06]'
                  : 'w-0 opacity-0 pointer-events-none'
              }`
        }
      >
        {(isCompact || isFocusMode) && (
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] bg-[#111113]">
            <div className="flex items-center gap-2">
              <FolderGit2 size={14} className="text-[#FF6E42]" />
              <span className="text-xs font-mono font-semibold text-[#F4F4F5]">
                Projects &amp; Sessions
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCompactDrawer('none')}
              className="p-1 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] text-xs cursor-pointer"
              title="Close Drawer"
            >
              <X size={14} />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-hidden h-full">
          <WorkspaceSidebarTree
            projects={projects}
            sessionsByProject={sessionsByProject}
            tasksBySession={tasksBySession}
            selectedProjectId={selectedProject?.id || null}
            selectedSessionId={selectedSession?.id || null}
            onSelectSession={handleSelectSession}
            onCreateProject={() => setShowNewProjectModal(true)}
            onCreateSession={(p) => {
              setTargetProjectForSession(p);
              setShowNewSessionModal(true);
            }}
            onCollapse={!isCompact && !isFocusMode ? () => setShowProjectTree(false) : undefined}
          />
        </div>
      </div>

      {/* Main Workspace Panels Area */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative">
        {/* Decluttered Workspace Sub-Header */}
        <div className="px-4 py-1.5 min-h-11 bg-[#111113] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5 shrink-0 select-none">
          <span className="sr-only">Multi-Agent Workspace</span>

          {/* Left Cluster: Tree Toggle, SessionSelector & Compact Bridge Path Chip */}
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <button
              type="button"
              ref={projectsToggleBtnRef}
              onClick={() => {
                if (isCompact || isFocusMode) {
                  setCompactDrawer((prev) => (prev === 'projects' ? 'none' : 'projects'));
                } else {
                  setShowProjectTree((prev) => !prev);
                }
              }}
              title={
                isCompact || isFocusMode
                  ? 'Open Projects Drawer'
                  : showProjectTree
                  ? 'Collapse Projects Panel'
                  : 'Expand Projects Panel'
              }
              aria-label="Projects and Sessions"
              className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] ${
                (isCompact || isFocusMode ? compactDrawer === 'projects' : showProjectTree)
                  ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.11]'
                  : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5] hover:bg-[#1E1E24]'
              }`}
            >
              <FolderGit2 size={13} className="text-[#A1A1AA] shrink-0" />
              <span className="hidden xl:inline text-[11px]">Tree</span>
              <span className="text-[10px] font-mono px-1 rounded bg-[#111113] text-[#71717A] tabular-nums">
                {projects.length}
              </span>
            </button>

            <SessionSelector
              projects={projects}
              sessions={activeProjectSessions}
              selectedProjectId={selectedProject?.id ?? null}
              selectedSessionId={selectedSession?.id ?? null}
              onSelectProject={handleProjectDropdownChange}
              onSelectSession={handleSessionDropdownChange}
              compact={true}
            />

            {sessionPaths?.sessionDir && selectedSession && (
              <CopyableMonoChip
                value={sessionPaths.sessionDir}
                displayValue={`.../sessions/${selectedSession.id.slice(0, 8)}`}
                label="Bridge"
                maxWidthClass="max-w-[200px]"
                className="hidden lg:inline-flex"
              />
            )}
          </div>

          {/* Center Cluster: Segmented Control (Conversation | Vault | Timeline) */}
          <div className="flex items-center bg-[#16161A] p-0.5 rounded-md border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setCenterView('conversation')}
              title="Conversation View (Shortcut: 1)"
              aria-label="Conversation View (1)"
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] ${
                centerView === 'conversation'
                  ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <span>Conversation</span>
            </button>
            <button
              type="button"
              onClick={() => setCenterView('context')}
              title="Context Vault (Shortcut: 2)"
              aria-label="Context Vault (2)"
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] ${
                centerView === 'context'
                  ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <BookOpen size={12} />
              <span>Vault</span>
              {unresolvedConflictsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#F59E0B]/[0.16] text-[#F59E0B] font-semibold tabular-nums">
                  {unresolvedConflictsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCenterView('timeline')}
              title="Unified Timeline (Shortcut: 3)"
              aria-label="Unified Timeline (3)"
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] ${
                centerView === 'timeline'
                  ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <Clock size={12} className={centerView === 'timeline' ? 'text-[#FF6E42]' : ''} />
              <span>Timeline</span>
            </button>
          </div>

          {/* Right Cluster: Pane Toggles, Focus, and Single Overflow Utilities Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              ref={activityToggleBtnRef}
              onClick={() => {
                if (isCompact || isFocusMode) {
                  setCompactDrawer((prev) => (prev === 'activity' ? 'none' : 'activity'));
                } else {
                  setShowLeftActivity((prev) => !prev);
                }
              }}
              title="Toggle ChatGPT Planner / Activity"
              aria-label="Toggle ChatGPT Planner / Activity (Ctrl+B)"
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] ${
                (isCompact || isFocusMode ? compactDrawer === 'activity' : showLeftActivity)
                  ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.11]'
                  : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5] hover:bg-[#1E1E24]'
              }`}
            >
              <Compass size={12} />
              <span className="hidden sm:inline">Activity</span>
            </button>

            <button
              type="button"
              ref={executionToggleBtnRef}
              onClick={() => {
                if (isCompact || isFocusMode) {
                  setCompactDrawer((prev) => (prev === 'execution' ? 'none' : 'execution'));
                } else {
                  setShowRightExecution((prev) => !prev);
                }
              }}
              title="Toggle Antigravity Worker / Execution"
              aria-label="Toggle Antigravity Worker / Execution"
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] ${
                (isCompact || isFocusMode ? compactDrawer === 'execution' : showRightExecution)
                  ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.11]'
                  : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5] hover:bg-[#1E1E24]'
              }`}
            >
              <Sparkles size={12} />
              <span className="hidden sm:inline">Execution</span>
            </button>

            <button
              type="button"
              onClick={toggleFocusMode}
              title={isFocusMode ? 'Exit Focus Mode' : 'Focus Mode: Maximize Central Workspace'}
              aria-label="Toggle Focus Mode"
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] ${
                isFocusMode
                  ? 'bg-[#FF6E42] text-[#09090B] border-[#FF6E42] font-semibold'
                  : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5] hover:bg-[#1E1E24]'
              }`}
            >
              {isFocusMode ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
              <span className="hidden md:inline">{isFocusMode ? 'Focus Active' : 'Focus'}</span>
            </button>

            {/* Single Consolidated Overflow / Utilities Menu */}
            <div className="relative" ref={utilitiesMenuRef}>
              <button
                type="button"
                ref={utilitiesBtnRef}
                onClick={() => setShowUtilitiesMenu((prev) => !prev)}
                data-testid="workspace-utilities-btn"
                title="Workspace Utilities (Diagnostic, Bridge Info, Refresh)"
                aria-label="Workspace Utilities"
                aria-expanded={showUtilitiesMenu}
                className={`p-1.5 rounded-md text-xs font-medium flex items-center gap-1 transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] cursor-pointer ${
                  showUtilitiesMenu || showDiagnostic
                    ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.11]'
                    : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5] hover:bg-[#1E1E24]'
                }`}
              >
                <MoreHorizontal size={14} />
              </button>

              {showUtilitiesMenu && (
                <div
                  role="menu"
                  data-testid="workspace-utilities-menu"
                  className="absolute right-0 mt-1.5 w-60 rounded-lg bg-[#16161A] border border-white/[0.11] shadow-xl py-1 z-50 text-xs"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowDiagnostic((v) => !v);
                      setShowUtilitiesMenu(false);
                    }}
                    title="Toggle Directory Access Diagnostic"
                    className="w-full px-3 py-2 text-left text-[#F4F4F5] hover:bg-[#1E1E24] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck size={13} className="text-[#A1A1AA]" />
                      <span>Diagnostic</span>
                    </span>
                    {showDiagnostic && (
                      <span className="text-[10px] font-mono text-[#22C55E]">On</span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowDiagnostic(true);
                      setShowUtilitiesMenu(false);
                    }}
                    className="w-full px-3 py-2 text-left text-[#F4F4F5] hover:bg-[#1E1E24] flex items-center gap-2 cursor-pointer"
                  >
                    <Radio size={13} className="text-[#A1A1AA]" />
                    <span>Bridge Info</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowReliabilityModal(true);
                      setShowUtilitiesMenu(false);
                    }}
                    title="Runtime Reliability & Recovery Diagnostics"
                    className="w-full px-3 py-2 text-left text-[#F4F4F5] hover:bg-[#1E1E24] flex items-center gap-2 cursor-pointer"
                  >
                    <Wrench size={13} className="text-[#A1A1AA]" />
                    <span>Runtime Reliability</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowSecurityModal(true);
                      setShowUtilitiesMenu(false);
                    }}
                    title="Security Boundaries & Threat Policy"
                    className="w-full px-3 py-2 text-left text-[#F4F4F5] hover:bg-[#1E1E24] flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldAlert size={13} className="text-[#A1A1AA]" />
                    <span>Security Policy</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowShortcutsModal(true);
                      setShowUtilitiesMenu(false);
                    }}
                    title="Keyboard Shortcuts Reference (?)"
                    className="w-full px-3 py-2 text-left text-[#F4F4F5] hover:bg-[#1E1E24] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Keyboard size={13} className="text-[#A1A1AA]" />
                      <span>Keyboard Shortcuts</span>
                    </span>
                    <kbd className="text-[10px] font-mono text-[#71717A]">?</kbd>
                  </button>

                  <div className="my-1 border-t border-white/[0.06]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      loadWorkspaceData();
                      setShowUtilitiesMenu(false);
                    }}
                    title="Refresh Workspace Data"
                    className="w-full px-3 py-2 text-left text-[#F4F4F5] hover:bg-[#1E1E24] flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw size={13} className="text-[#A1A1AA]" />
                    <span>Refresh</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Diagnostic Banner if active or warning */}
        {(showDiagnostic || (selectedProject && !selectedProject.repositoryPath)) && (
          <div className="p-3 border-b border-white/[0.06] bg-[#111113] shrink-0 overflow-x-auto">
            <DirectoryAccessDiagnostic project={selectedProject} bridgeStatus={bridgeStatus} />
          </div>
        )}

        {/* Focus Mode Banner */}
        {isFocusMode && (
          <div className="px-4 py-1.5 bg-[#16161A] border-b border-white/[0.06] flex items-center justify-between text-xs text-[#F4F4F5] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#FF6E42] shrink-0" />
              <span className="font-semibold text-xs text-[#F4F4F5] shrink-0">
                Focus Mode Active
              </span>
              <span className="text-[#A1A1AA] truncate hidden sm:inline">
                — 100% workspace prioritized for{' '}
                {centerView === 'conversation'
                  ? 'Conversation'
                  : centerView === 'context'
                  ? 'Context Vault'
                  : 'Timeline'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setCompactDrawer(compactDrawer === 'projects' ? 'none' : 'projects')
                }
                className="px-2 py-0.5 rounded text-[11px] bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] flex items-center gap-1 cursor-pointer border border-white/[0.06]"
              >
                <FolderGit2 size={11} className="text-[#A1A1AA]" />
                <span>Projects</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setCompactDrawer(compactDrawer === 'activity' ? 'none' : 'activity')
                }
                className="px-2 py-0.5 rounded text-[11px] bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] flex items-center gap-1 cursor-pointer border border-white/[0.06]"
              >
                <Compass size={11} />
                <span>Activity</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setCompactDrawer(compactDrawer === 'execution' ? 'none' : 'execution')
                }
                className="px-2 py-0.5 rounded text-[11px] bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] flex items-center gap-1 cursor-pointer border border-white/[0.06]"
              >
                <Sparkles size={11} />
                <span>Execution</span>
              </button>
              <button
                type="button"
                onClick={toggleFocusMode}
                className="px-2.5 py-0.5 rounded text-[11px] bg-[#FF6E42] text-[#09090B] font-semibold hover:bg-[#ff825c] flex items-center gap-1 ml-1 cursor-pointer"
              >
                <Minimize2 size={11} />
                <span>Exit</span>
              </button>
            </div>
          </div>
        )}

        {/* Full-Bleed 3-Pane Split Layout Separated by 1px Hairline Dividers */}
        <div className="flex-1 flex overflow-hidden p-0 gap-0 relative">
          {(isCompact || isFocusMode) && compactDrawer !== 'none' && (
            <div
              className="absolute inset-0 z-30 bg-[#09090B]/70 backdrop-blur-xs transition-opacity duration-150"
              onClick={() => setCompactDrawer('none')}
            />
          )}

          {/* Left Rail: ChatGPT Planner & Activity */}
          <div
            aria-hidden={isCompact || isFocusMode ? compactDrawer !== 'activity' : !showLeftActivity}
            inert={
              (isCompact || isFocusMode ? compactDrawer !== 'activity' : !showLeftActivity)
                ? true
                : undefined
            }
            className={
              isCompact || isFocusMode
                ? `absolute inset-y-0 left-0 z-40 w-80 max-w-[85vw] bg-[#111113] border-r border-white/[0.06] shadow-2xl flex flex-col transition-transform duration-200 ease-out ${
                    compactDrawer === 'activity'
                      ? 'translate-x-0'
                      : '-translate-x-full pointer-events-none'
                  }`
                : `shrink-0 h-full transition-all duration-200 overflow-hidden ${
                    showLeftActivity
                      ? 'w-72 2xl:w-80 opacity-100 border-r border-white/[0.06]'
                      : 'w-0 opacity-0 pointer-events-none'
                  }`
            }
          >
            {(isCompact || isFocusMode) && (
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] bg-[#111113]">
                <div className="flex items-center gap-2">
                  <Compass size={14} className="text-[#A1A1AA]" />
                  <span className="text-xs font-mono font-semibold text-[#F4F4F5]">
                    ChatGPT Planner / Activity
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCompactDrawer('none')}
                  className="p-1 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] text-xs cursor-pointer"
                  title="Close Drawer"
                >
                  <X size={14} />
                </button>
              </div>
            )}
            <div className="flex-1 overflow-hidden h-full">
              <ChatGptActivityPanel session={selectedSession} onRefresh={loadWorkspaceData} />
            </div>
          </div>

          {/* Center Pane: Canonical Shared Conversation / Vault / Unified Timeline */}
          <div className="flex-1 h-full min-w-0 flex flex-col overflow-hidden bg-[#09090B]">
            {centerView === 'conversation' ? (
              <SharedConversationPanel
                project={selectedProject}
                session={selectedSession}
                sessionPaths={sessionPaths}
                onRefresh={loadWorkspaceData}
              />
            ) : centerView === 'context' ? (
              <ContextVaultPanel
                project={selectedProject}
                session={selectedSession}
                onRefresh={loadWorkspaceData}
              />
            ) : (
              <UnifiedTimelinePanel
                project={selectedProject}
                session={selectedSession}
                initialTaskId={selectedTimelineTaskId}
                onRefresh={loadWorkspaceData}
                onNavigateToTask={(taskId) => {
                  setSelectedTimelineTaskId(taskId);
                  setCenterView('timeline');
                }}
                onNavigateToContext={() => setCenterView('context')}
                onNavigateToConversation={() => setCenterView('conversation')}
              />
            )}
          </div>

          {/* Right Rail: Antigravity Execution Worker */}
          <div
            aria-hidden={
              isCompact || isFocusMode ? compactDrawer !== 'execution' : !showRightExecution
            }
            inert={
              (isCompact || isFocusMode ? compactDrawer !== 'execution' : !showRightExecution)
                ? true
                : undefined
            }
            className={
              isCompact || isFocusMode
                ? `absolute inset-y-0 right-0 z-40 w-84 max-w-[90vw] bg-[#111113] border-l border-white/[0.06] shadow-2xl flex flex-col transition-transform duration-200 ease-out ${
                    compactDrawer === 'execution'
                      ? 'translate-x-0'
                      : 'translate-x-full pointer-events-none'
                  }`
                : `shrink-0 h-full transition-all duration-200 overflow-hidden ${
                    showRightExecution
                      ? 'w-72 2xl:w-80 opacity-100 border-l border-white/[0.06]'
                      : 'w-0 opacity-0 pointer-events-none'
                  }`
            }
          >
            {(isCompact || isFocusMode) && (
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] bg-[#111113]">
                <div className="flex items-center gap-2">
                  <Sparkles size={14} className="text-[#FF6E42]" />
                  <span className="text-xs font-mono font-semibold text-[#F4F4F5]">
                    Antigravity Worker / Execution
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCompactDrawer('none')}
                  className="p-1 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] text-xs cursor-pointer"
                  title="Close Drawer"
                >
                  <X size={14} />
                </button>
              </div>
            )}
            <div className="flex-1 overflow-hidden h-full">
              <AntigravityExecutionPanel
                session={selectedSession}
                onRefresh={loadWorkspaceData}
                selectedTaskId={effectiveSelectedTaskId}
                onSelectTaskId={setSelectedTaskId}
                onRegisterApproveHandler={(handler) => {
                  executionApproveHandlerRef.current = handler;
                }}
                scheduleUndoAction={scheduleAction}
                undoAction={undoAction}
                isTaskPending={isTaskPending}
                getPendingAction={getPendingAction}
              />
            </div>
          </div>
        </div>
      </div>

      {/* New Project Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-md bg-[#111113] border border-white/[0.11] rounded-xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2">
              <FolderGit2 size={18} className="text-[#FF6E42]" />
              <h3 className="text-sm font-semibold text-[#F4F4F5]">Create New Project</h3>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">
                Project Name
              </label>
              <input
                type="text"
                required
                value={modalProjectName}
                onChange={(e) => setModalProjectName(e.target.value)}
                placeholder="e.g. My Next.js Web App"
                className="w-full bg-[#16161A] border border-white/[0.11] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6E42]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">
                Repository Path
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={modalRepoPath}
                  onChange={(e) => setModalRepoPath(e.target.value)}
                  placeholder="/home/user/projects/my-app"
                  className="flex-1 bg-[#16161A] border border-white/[0.11] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6E42]"
                />
                <button
                  type="button"
                  onClick={handleSelectDirectory}
                  className="px-3 py-2 bg-[#16161A] hover:bg-[#1E1E24] text-[#F4F4F5] border border-white/[0.11] rounded-lg text-xs cursor-pointer"
                >
                  Browse
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                className="px-3 py-1.5 rounded-lg bg-[#16161A] text-[#A1A1AA] hover:text-[#F4F4F5] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#FF6E42] hover:bg-[#ff825c] text-[#09090B] font-semibold text-xs cursor-pointer"
              >
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Session Modal */}
      {showNewSessionModal && targetProjectForSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateSession}
            className="w-full max-w-md bg-[#111113] border border-white/[0.11] rounded-xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2">
              <Plus size={18} className="text-[#FF6E42]" />
              <h3 className="text-sm font-semibold text-[#F4F4F5]">
                New Session in {targetProjectForSession.name}
              </h3>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">
                Session Title
              </label>
              <input
                type="text"
                required
                value={modalSessionTitle}
                onChange={(e) => setModalSessionTitle(e.target.value)}
                placeholder="e.g. Implement user auth flow"
                className="w-full bg-[#16161A] border border-white/[0.11] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6E42]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewSessionModal(false)}
                className="px-3 py-1.5 rounded-lg bg-[#16161A] text-[#A1A1AA] hover:text-[#F4F4F5] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#FF6E42] hover:bg-[#ff825c] text-[#09090B] font-semibold text-xs cursor-pointer"
              >
                Create Session
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reliability Diagnostics Modal */}
      <ReliabilityModal
        isOpen={showReliabilityModal}
        onClose={() => {
          setShowReliabilityModal(false);
          utilitiesBtnRef.current?.focus();
        }}
      />

      {/* Security Diagnostics & Trust Policy Modal */}
      <SecurityModal
        isOpen={showSecurityModal}
        onClose={() => {
          setShowSecurityModal(false);
          utilitiesBtnRef.current?.focus();
        }}
        project={selectedProject}
        onProjectUpdated={(updated) => {
          setSelectedProject(updated);
          setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        }}
      />

      {/* Keyboard Shortcuts Reference Modal */}
      <KeyboardShortcutsModal
        isOpen={showShortcutsModal}
        onClose={() => {
          setShowShortcutsModal(false);
          utilitiesBtnRef.current?.focus();
        }}
      />

      {/* Persistent Floating Undo Notification Banner */}
      <UndoNotificationBanner pendingActions={pendingActions} onUndo={undoAction} />
    </div>
  );
};
