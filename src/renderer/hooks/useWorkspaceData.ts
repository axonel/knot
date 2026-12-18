import { useState, useEffect, useRef, useCallback } from 'react';
import type {
  Project,
  Session,
  Task,
  BridgeStatusInfo,
  SessionBridgePaths,
} from '../../shared/types.js';
import { useSystemStatus, formatProjectRepoLabel } from './useSystemStatus.js';

/**
 * Manages CollaborationWorkspace data loading, session selection, bridge events,
 * unresolved conflict counts, and project/session creation actions.
 */
export function useWorkspaceData() {
  const {
    setBridgeStatus: setGlobalBridgeStatus,
    setTrackedSessionId,
    setActiveRepoLabel,
  } = useSystemStatus({ passive: true });

  const [projects, setProjects] = useState<Project[]>([]);
  const [sessionsByProject, setSessionsByProject] = useState<Map<string, Session[]>>(new Map());
  const [tasksBySession, setTasksBySession] = useState<Map<string, Task[]>>(new Map());
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [sessionPaths, setSessionPaths] = useState<SessionBridgePaths | null>(null);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatusInfo | null>(null);
  const [unresolvedConflictsCount, setUnresolvedConflictsCount] = useState(0);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [hasLoadedProjects, setHasLoadedProjects] = useState(false);

  const selectedProjectRef = useRef<Project | null>(null);
  const selectedSessionRef = useRef<Session | null>(null);
  const sessionPathsRef = useRef<SessionBridgePaths | null>(null);
  const tasksBySessionRef = useRef<Map<string, Task[]>>(new Map());
  const hasAutoSelectedRef = useRef<boolean>(false);
  const isFetchingWorkspaceRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateSelectedProject = useCallback(
    (p: Project | null) => {
      selectedProjectRef.current = p;
      setSelectedProject(p);
      setActiveRepoLabel(formatProjectRepoLabel(p));
    },
    [setActiveRepoLabel]
  );

  const updateSelectedSession = useCallback(
    (s: Session | null) => {
      selectedSessionRef.current = s;
      setSelectedSession(s);
      setTrackedSessionId(s?.id ?? null);
    },
    [setTrackedSessionId]
  );

  const selectSession = useCallback(
    async (project: Project, session: Session) => {
      if (!window.knotApi) return;

      const isAlreadyActive =
        selectedProjectRef.current?.id === project.id &&
        selectedSessionRef.current?.id === session.id &&
        sessionPathsRef.current !== null;

      updateSelectedProject(project);
      updateSelectedSession(session);

      if (isAlreadyActive) return;

      try {
        setWorkspaceError(null);
        // Ensure tasks are loaded for the newly selected session in large workspaces (>40 sessions)
        if (!tasksBySessionRef.current.has(session.id) && window.knotApi.orchestration?.listTasks) {
          try {
            const sTasks = await window.knotApi.orchestration.listTasks(session.id);
            const nextMap = new Map(tasksBySessionRef.current);
            nextMap.set(session.id, sTasks);
            tasksBySessionRef.current = nextMap;
            setTasksBySession(nextMap);
          } catch {
            // Task list fallback handled cleanly below
          }
        }
        const paths = await window.knotApi.bridge.initSessionBridge(project.id, session.id);
        sessionPathsRef.current = paths;
        setSessionPaths(paths);
        const status = await window.knotApi.bridge.getStatus(session.id);
        setBridgeStatus(status);
        setGlobalBridgeStatus(status);
        if (window.knotApi.context?.listConflicts) {
          try {
            const conflicts = await window.knotApi.context.listConflicts(project.id, true);
            setUnresolvedConflictsCount(conflicts.length);
          } catch {
            // Context API optional fallback
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setWorkspaceError(`Failed to initialize session bridge: ${msg}`);
        console.error('[useWorkspaceData] Error initializing session bridge:', err);
      }
    },
    [updateSelectedProject, updateSelectedSession, setGlobalBridgeStatus]
  );

  const loadWorkspaceData = useCallback(async () => {
    if (!window.knotApi || isFetchingWorkspaceRef.current) return;

    isFetchingWorkspaceRef.current = true;
    try {
      const projectList = await window.knotApi.projects.list();
      setProjects(projectList);

      const sessionMap = new Map<string, Session[]>();
      const taskMap = new Map<string, Task[]>();

      // Batch session fetches in parallel with bounded concurrency instead of serial N+1 waterfall
      const BATCH_SIZE = 8;
      const allSessions: Array<{ projectId: string; session: Session }> = [];
      for (let i = 0; i < projectList.length; i += BATCH_SIZE) {
        const chunk = projectList.slice(i, i + BATCH_SIZE);
        const results = await Promise.all(
          chunk.map(async (p) => ({
            project: p,
            sessions: await window.knotApi!.sessions.list(p.id),
          }))
        );
        for (const { project: p, sessions: sList } of results) {
          sessionMap.set(p.id, sList);
          for (const s of sList) {
            allSessions.push({ projectId: p.id, session: s });
          }
        }
      }

      // Fetch tasks in parallel batches; for very large workspaces prioritize active project/session tasks first
      const activePid = selectedProjectRef.current?.id;
      const activeSid = selectedSessionRef.current?.id;
      const targetSessions =
        allSessions.length > 40 && activePid
          ? allSessions.filter((item) => item.projectId === activePid || item.session.id === activeSid)
          : allSessions;

      for (let i = 0; i < targetSessions.length; i += BATCH_SIZE) {
        const chunk = targetSessions.slice(i, i + BATCH_SIZE);
        const results = await Promise.all(
          chunk.map(async ({ session: s }) => ({
            sessionId: s.id,
            tasks: await window.knotApi!.orchestration.listTasks(s.id),
          }))
        );
        for (const { sessionId, tasks } of results) {
          taskMap.set(sessionId, tasks);
        }
      }

      setSessionsByProject(sessionMap);
      tasksBySessionRef.current = taskMap;
      setTasksBySession(taskMap);

      if (!hasAutoSelectedRef.current) {
        for (const p of projectList) {
          const sList = sessionMap.get(p.id) || [];
          if (sList.length > 0) {
            hasAutoSelectedRef.current = true;
            void selectSession(p, sList[0]);
            break;
          }
        }
      }

      if (selectedProjectRef.current) {
        try {
          const conflicts = await window.knotApi.context.listConflicts(
            selectedProjectRef.current.id,
            true
          );
          setUnresolvedConflictsCount(conflicts.length);
        } catch {
          // Context API optional fallback
        }
      } else {
        setUnresolvedConflictsCount(0);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setWorkspaceError(`Failed to load workspace data: ${msg}`);
      console.error('[useWorkspaceData] Failed to load workspace data:', err);
    } finally {
      isFetchingWorkspaceRef.current = false;
      setHasLoadedProjects(true);
    }
  }, [selectSession]);

  const triggerDebouncedLoad = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      void loadWorkspaceData();
    }, 150);
  }, [loadWorkspaceData]);

  useEffect(() => {
    void loadWorkspaceData();

    if (!window.knotApi) return;

    const unlistenBridge = window.knotApi.bridge.onEvent((evt) => {
      if (
        evt.type === 'message-received' ||
        evt.type === 'message-published' ||
        evt.type === 'message-rejected' ||
        evt.type === 'activity-received' ||
        evt.type === 'task-assignment-received' ||
        evt.type === 'workspace-index-updated' ||
        evt.type === 'context-updated' ||
        evt.type === 'context-created' ||
        evt.type === 'context-conflict'
      ) {
        triggerDebouncedLoad();
      }
    });

    const unlistenStatus = window.knotApi.onStatusChange(() => {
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

  const applyProjectUpdate = useCallback((updated: Project) => {
    setSelectedProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setActiveRepoLabel(formatProjectRepoLabel(updated));
  }, [setActiveRepoLabel]);

  return {
    projects,
    sessionsByProject,
    tasksBySession,
    tasksBySessionRef,
    selectedProject,
    selectedSession,
    sessionPaths,
    bridgeStatus,
    unresolvedConflictsCount,
    workspaceError,
    hasLoadedProjects,
    setWorkspaceError,
    updateSelectedProject,
    updateSelectedSession,
    clearSessionPaths: () => {
      sessionPathsRef.current = null;
      setSessionPaths(null);
    },
    selectSession,
    loadWorkspaceData,
    applyProjectUpdate,
  };
}
