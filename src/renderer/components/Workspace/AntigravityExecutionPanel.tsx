import React, { useState, useEffect } from 'react';
import { Sparkles, Terminal, ListTodo } from 'lucide-react';
import type { Task, Session, AntigravityStatus, AntigravityUiEvent } from '../../../shared/types.js';
import { GitDiffViewer } from './GitDiffViewer.js';
import { ActiveTaskCard, TaskQueueItem } from './TaskExecutionCards.js';
import { useTaskUndoManager, type PendingTaskAction } from '../../hooks/useTaskUndoManager.js';
import { ErrorBanner, StatusBadge } from '../ui';
import { deriveAntigravityHealth } from '../../hooks/useSystemStatus.js';

interface AntigravityExecutionPanelProps {
  session: Session | null;
  onRefresh?: () => void;
  selectedTaskId?: string | null;
  onSelectTaskId?: (taskId: string | null) => void;
  onRegisterApproveHandler?: (handler: ((taskId: string) => Promise<void>) | null) => void;
  // Safety guardrail props from parent workspace
  scheduleUndoAction?: (task: Task, actionType: 'cancel' | 'reject') => void;
  undoAction?: (taskId: string) => void;
  isTaskPending?: (taskId: string) => boolean;
  getPendingAction?: (taskId: string) => PendingTaskAction | undefined;
}

const ACTIVE_TASK_STATUSES = new Set<Task['status']>([
  'queued',
  'awaiting_approval',
  'approved',
  'running',
]);

function isActiveTask(task: Task): boolean {
  return ACTIVE_TASK_STATUSES.has(task.status);
}

export const AntigravityExecutionPanel: React.FC<AntigravityExecutionPanelProps> = ({
  session,
  onRefresh,
  selectedTaskId,
  onSelectTaskId,
  onRegisterApproveHandler,
  scheduleUndoAction,
  undoAction,
  isTaskPending,
  getPendingAction,
}) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState<AntigravityStatus | null>(null);
  const [runningTask, setRunningTask] = useState<Task | null>(null);
  const [activeTab, setActiveTab] = useState<'queue' | 'stream'>('queue');
  const [streamEvents, setStreamEvents] = useState<
    Array<{ type: string; timestamp: string; data: Record<string, unknown> }>
  >([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [inspectingTaskId, setInspectingTaskId] = useState<string | null>(null);

  const loadData = async () => {
    if (!session || !window.knotApi) {
      setTasks([]);
      setRunningTask(null);
      return;
    }

    try {
      const [taskList, running, agyStatus] = await Promise.all([
        window.knotApi.orchestration.listTasks(session.id),
        window.knotApi.orchestration.getRunningTask(session.id),
        window.knotApi.antigravity.getStatus(session.id),
      ]);
      setTasks(taskList);
      setRunningTask(running);
      setStatus(agyStatus);
    } catch (err) {
      console.error('[AntigravityExecutionPanel] Failed to load data:', err);
    }
  };

  // Local fallback undo manager if parent did not provide one (e.g. standalone test)
  const localUndoManager = useTaskUndoManager(async (taskId, actionType) => {
    if (!window.knotApi) return;
    try {
      const taskList = session ? await window.knotApi.orchestration.listTasks(session.id) : [];
      const currentTask = taskList.find((t) => t.id === taskId);
      if (currentTask && ['succeeded', 'failed', 'cancelled'].includes(currentTask.status)) {
        return;
      }

      if (actionType === 'cancel') {
        await window.knotApi.orchestration.cancelTask(taskId, 'Cancelled by user');
      } else {
        await window.knotApi.orchestration.rejectTask(taskId, 'Rejected by user');
      }
      await loadData();
      onRefresh?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(`Failed to execute ${actionType}: ${msg}`);
      console.error(`[AntigravityExecutionPanel] Deferred ${actionType} failed:`, err);
    }
  });

  const effectiveScheduleUndo = scheduleUndoAction || localUndoManager.scheduleAction;
  const effectiveUndoAction = undoAction || localUndoManager.undoAction;
  const effectiveIsTaskPending = isTaskPending || localUndoManager.isTaskPending;
  const effectiveGetPendingAction = getPendingAction || localUndoManager.getPendingAction;

  const orchDebounceTimer = React.useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setStreamEvents([]);
    setActionError(null);
    loadData();

    if (!window.knotApi) return;

    const debouncedLoad = () => {
      if (orchDebounceTimer.current) {
        clearTimeout(orchDebounceTimer.current);
      }
      orchDebounceTimer.current = setTimeout(() => {
        loadData();
      }, 150);
    };

    const unAgy = window.knotApi.antigravity.onEvent((evt: AntigravityUiEvent) => {
      if (evt.sessionId === session?.id) {
        setStreamEvents((prev) => [
          ...prev.slice(-49),
          { type: evt.type, timestamp: evt.timestamp, data: evt.data },
        ]);
        if (evt.type === 'status_changed' || evt.type === 'turn_completed') {
          debouncedLoad();
        }
      }
    });

    const unOrch = window.knotApi.orchestration.onEvent(() => {
      debouncedLoad();
    });

    return () => {
      if (orchDebounceTimer.current) {
        clearTimeout(orchDebounceTimer.current);
      }
      unAgy();
      unOrch();
    };
  }, [session?.id]);

  const handleApprove = async (taskId: string) => {
    if (!window.knotApi) return;
    const pending = effectiveGetPendingAction(taskId);
    if (pending && pending.actionType === 'reject') {
      return;
    }

    setActionLoading(taskId);
    setActionError(null);
    try {
      await window.knotApi.orchestration.approveTask(taskId);
      await loadData();
      onRefresh?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(`Failed to approve task: ${msg}`);
      console.error('[AntigravityExecutionPanel] Failed to approve task:', err);
    } finally {
      setActionLoading(null);
    }
  };

  useEffect(() => {
    if (onRegisterApproveHandler) {
      onRegisterApproveHandler(handleApprove);
      return () => onRegisterApproveHandler(null);
    }
  }, [onRegisterApproveHandler, session?.id]);

  const handleReject = (task: Task) => {
    effectiveScheduleUndo(task, 'reject');
  };

  const handleCancel = (task: Task) => {
    effectiveScheduleUndo(task, 'cancel');
  };

  const handleRetry = async (taskId: string) => {
    if (!window.knotApi) return;
    setActionLoading(taskId);
    setActionError(null);
    try {
      await window.knotApi.orchestration.retryTask(taskId);
      await loadData();
      onRefresh?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(`Retry failed: ${msg}`);
      console.error('[AntigravityExecutionPanel] Retry failed:', err);
    } finally {
      setActionLoading(null);
    }
  };

  // Only render the ACTIVE TASK hero block when a task is actually queued/approved/running/awaiting_approval.
  // Completed, failed, or cancelled tasks belong strictly in the Task Queue / History list below.
  const activeTasks = tasks.filter(isActiveTask);
  const selectedActiveTask = selectedTaskId
    ? activeTasks.find((t) => t.id === selectedTaskId) ?? null
    : null;
  const highlightedTask =
    selectedActiveTask ||
    (runningTask && isActiveTask(runningTask) ? runningTask : null) ||
    activeTasks.find((t) => t.status === 'awaiting_approval') ||
    activeTasks.find((t) => t.status === 'running') ||
    activeTasks[0] ||
    null;

  const highlightedPendingAction = highlightedTask
    ? effectiveGetPendingAction(highlightedTask.id)
    : undefined;

  const workerHealth = deriveAntigravityHealth(status);

  return (
    <div className="flex flex-col h-full bg-sidebar overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 bg-sidebar border-b border-border-subtle flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles size={15} className="text-accent shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-fg truncate">
              Antigravity Execution
            </h3>
            <div className="text-[10px] text-fg-muted font-mono truncate">
              Deterministic task execution engine
            </div>
          </div>
        </div>

        <StatusBadge
          status={workerHealth.badgeVariant}
          label={workerHealth.label}
          pulse={workerHealth.pulse}
          size="sm"
        />
      </div>

      {/* Action Error Banner */}
      {actionError && (
        <ErrorBanner
          compact
          message={actionError}
          onDismiss={() => setActionError(null)}
          data-testid="execution-action-error"
        />
      )}

      {/* Active / Pending Task Hero Block */}
      {highlightedTask && (
        <ActiveTaskCard
          task={highlightedTask}
          pendingAction={effectiveIsTaskPending(highlightedTask.id) ? highlightedPendingAction : undefined}
          actionLoading={actionLoading}
          onApprove={(id) => void handleApprove(id)}
          onReject={handleReject}
          onCancel={handleCancel}
          onUndo={effectiveUndoAction}
          onInspectGit={setInspectingTaskId}
        />
      )}

      {/* Tabs */}
      <div className="flex items-center border-b border-border-subtle bg-sidebar px-3 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className={`px-3 py-2 text-xs font-medium border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
            activeTab === 'queue'
              ? 'border-accent text-fg font-semibold'
              : 'border-transparent text-fg-secondary hover:text-fg'
          }`}
        >
          <ListTodo size={12} />
          <span className="tabular-nums">Task Queue ({tasks.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stream')}
          className={`px-3 py-2 text-xs font-medium border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
            activeTab === 'stream'
              ? 'border-accent text-fg font-semibold'
              : 'border-transparent text-fg-secondary hover:text-fg'
          }`}
        >
          <Terminal size={12} />
          <span className="tabular-nums">Live Stream ({streamEvents.length})</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-sidebar">
        {activeTab === 'queue' ? (
          tasks.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-fg-secondary text-xs">
              <ListTodo size={22} className="mb-2 text-fg-muted" />
              <p className="font-semibold text-fg">No tasks in queue</p>
              <p className="text-[11px] mt-1 max-w-xs text-fg-muted">
                Tasks delegated by ChatGPT will automatically appear and queue here for execution.
              </p>
            </div>
          ) : (
            tasks.map((task) => {
              const isSelected =
                selectedTaskId === task.id ||
                (!selectedTaskId && highlightedTask?.id === task.id);

              return (
                <TaskQueueItem
                  key={task.id}
                  task={task}
                  isSelected={isSelected}
                  actionLoading={actionLoading}
                  onSelect={(id) => onSelectTaskId?.(id)}
                  onInspectGit={setInspectingTaskId}
                  onRetry={(id) => void handleRetry(id)}
                />
              );
            })
          )
        ) : streamEvents.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-fg-muted text-xs font-mono">
            Waiting for execution stream events...
          </div>
        ) : (
          <div className="space-y-1.5 font-mono text-[11px]">
            {streamEvents.map((evt, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-md bg-surface border border-border-subtle"
              >
                <div className="flex items-center justify-between text-[10px] text-accent tabular-nums">
                  <span className="font-semibold">{evt.type}</span>
                  <span className="text-fg-muted">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <pre className="text-[10px] text-fg overflow-x-auto whitespace-pre-wrap mt-1 font-mono">
                  {JSON.stringify(evt.data, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Git Diff Viewer Modal */}
      {inspectingTaskId && (
        <GitDiffViewer
          taskId={inspectingTaskId}
          onClose={() => setInspectingTaskId(null)}
        />
      )}
    </div>
  );
};
