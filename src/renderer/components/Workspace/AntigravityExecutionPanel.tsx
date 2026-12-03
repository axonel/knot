import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  RotateCcw,
  XCircle,
  CheckCircle2,
  Terminal,
  ListTodo,
  GitCommit,
} from 'lucide-react';
import type { Task, Session, AntigravityStatus, AntigravityUiEvent } from '../../../shared/types.js';
import { GitDiffViewer } from './GitDiffViewer.js';
import { TaskApprovalPreview } from './TaskApprovalPreview.js';
import { useTaskUndoManager, type PendingTaskAction } from '../../hooks/useTaskUndoManager.js';
import { StatusBadge, type StatusBadgeVariant } from '../ui/StatusBadge.js';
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
      console.error(`[AntigravityExecutionPanel] Deferred ${actionType} failed:`, err);
    }
  });

  const effectiveScheduleUndo = scheduleUndoAction || localUndoManager.scheduleAction;
  const effectiveUndoAction = undoAction || localUndoManager.undoAction;
  const effectiveIsTaskPending = isTaskPending || localUndoManager.isTaskPending;
  const effectiveGetPendingAction = getPendingAction || localUndoManager.getPendingAction;

  const orchDebounceTimer = React.useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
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
    try {
      await window.knotApi.orchestration.approveTask(taskId);
      await loadData();
      onRefresh?.();
    } catch (err) {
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
    try {
      await window.knotApi.orchestration.retryTask(taskId);
      await loadData();
      onRefresh?.();
    } catch (err) {
      console.error('[AntigravityExecutionPanel] Retry failed:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const getTaskStatusBadge = (task: Task) => {
    let variant: StatusBadgeVariant = 'idle';
    let label = 'Queued';
    let pulse = false;

    switch (task.status) {
      case 'awaiting_approval':
        variant = 'warning';
        label = 'Awaiting Approval';
        break;
      case 'running':
        variant = 'live';
        label = 'Running';
        pulse = true;
        break;
      case 'approved':
        variant = 'ready';
        label = 'Approved';
        break;
      case 'succeeded':
        variant = 'ready';
        label = 'Succeeded';
        break;
      case 'failed':
        variant = 'error';
        label = 'Failed';
        break;
      case 'cancelled':
        variant = 'cancelled';
        label = 'Cancelled';
        break;
      case 'queued':
      default:
        variant = 'idle';
        label = 'Queued';
        break;
    }

    return <StatusBadge status={variant} label={label} pulse={pulse} size="sm" />;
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

  const isHighlightedPending = highlightedTask ? effectiveIsTaskPending(highlightedTask.id) : false;
  const highlightedPendingAction = highlightedTask
    ? effectiveGetPendingAction(highlightedTask.id)
    : undefined;
  const isPendingCancellation = highlightedPendingAction?.actionType === 'cancel';
  const isPendingRejection = highlightedPendingAction?.actionType === 'reject';

  const workerHealth = deriveAntigravityHealth(status);

  return (
    <div className="flex flex-col h-full bg-[#111113] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 bg-[#111113] border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles size={15} className="text-[#FF6E42] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-[#F4F4F5] truncate">
              Antigravity Execution
            </h3>
            <div className="text-[10px] text-[#71717A] font-mono truncate">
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

      {/* Active / Pending Task Hero Block (never shown for completed/cancelled tasks) */}
      {highlightedTask && (
        <div
          data-testid={`highlighted-task-card-${highlightedTask.id}`}
          className="p-3.5 border-b border-white/[0.06] bg-[#16161A] space-y-2.5 shrink-0"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={`text-[10px] font-mono font-semibold uppercase tracking-wider ${
                highlightedTask.status === 'awaiting_approval'
                  ? 'text-[#F59E0B]'
                  : 'text-[#22C55E]'
              }`}
            >
              {highlightedTask.status === 'awaiting_approval' ? 'Requires Approval' : 'Active Task'}
            </span>
            {getTaskStatusBadge(highlightedTask)}
          </div>

          <h4 className="text-xs font-semibold text-[#F4F4F5] leading-snug">
            {highlightedTask.title}
          </h4>

          {/* Pending 3-Second Undo Grace Period Banner */}
          {isHighlightedPending && highlightedPendingAction && (
            <div
              data-testid={`active-task-pending-banner-${highlightedTask.id}`}
              className="p-2.5 rounded-md bg-[#111113] border border-[#F59E0B]/30 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="p-1 rounded bg-[#F59E0B]/[0.12] text-[#F59E0B] shrink-0">
                    <RotateCcw size={12} className="animate-pulse" />
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#F59E0B]">
                      {isPendingCancellation ? 'Cancellation Scheduled' : 'Rejection Scheduled'}
                    </span>
                    <span
                      data-testid={`active-task-countdown-${highlightedTask.id}`}
                      className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#F59E0B]/[0.16] text-[#F59E0B] tabular-nums"
                    >
                      {highlightedPendingAction.secondsRemaining}s remaining
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => effectiveUndoAction(highlightedTask.id)}
                  data-testid="undo-task-action-btn"
                  aria-label={`Undo ${highlightedPendingAction.actionType} for ${highlightedTask.title}`}
                  className="px-2.5 py-1 rounded bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] text-xs font-medium flex items-center gap-1 border border-white/[0.11] cursor-pointer shrink-0"
                >
                  <RotateCcw size={11} className="text-[#F59E0B]" />
                  <span>Undo</span>
                </button>
              </div>

              <p className="text-[10px] text-[#A1A1AA] font-mono">
                {isPendingCancellation
                  ? 'Task execution continues in background until the grace period expires without undo.'
                  : 'Action will dispatch to backend when the 3-second timer expires.'}
              </p>
            </div>
          )}

          {/* Pre-Execution Proposal Preview */}
          <TaskApprovalPreview
            task={highlightedTask}
            defaultExpanded={highlightedTask.status === 'awaiting_approval'}
          />

          {/* Action Buttons */}
          <div className="flex items-center flex-wrap gap-2 pt-1">
            {highlightedTask.status === 'awaiting_approval' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleApprove(highlightedTask.id)}
                  disabled={actionLoading === highlightedTask.id || isPendingRejection}
                  title={
                    isPendingRejection
                      ? 'Task is currently scheduled for rejection'
                      : 'Approve & Dispatch Task (Ctrl+Enter)'
                  }
                  aria-label="Approve and Dispatch Task (Ctrl+Enter)"
                  className="px-3 py-1.5 rounded-md bg-[#FF6E42] hover:bg-[#ff825c] disabled:opacity-40 disabled:cursor-not-allowed text-[#09090B] text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] cursor-pointer"
                >
                  <CheckCircle2 size={12} />
                  <span>Approve &amp; Dispatch</span>
                  <kbd className="hidden sm:inline-flex px-1 py-0.5 rounded text-[10px] font-mono bg-[#09090B]/20 text-[#09090B]">
                    Ctrl+Enter
                  </kbd>
                </button>
                {isPendingRejection ? (
                  <button
                    type="button"
                    onClick={() => effectiveUndoAction(highlightedTask.id)}
                    data-testid="undo-rejection-btn"
                    className="px-3 py-1.5 rounded-md bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] text-xs font-medium flex items-center gap-1.5 border border-[#F59E0B]/40 cursor-pointer"
                  >
                    <RotateCcw size={12} className="text-[#F59E0B]" />
                    <span>Undo Rejection</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleReject(highlightedTask)}
                    disabled={actionLoading === highlightedTask.id}
                    data-testid="reject-task-btn"
                    className="px-3 py-1.5 rounded-md bg-[#EF4444]/[0.12] hover:bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/25 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <XCircle size={12} />
                    <span>Reject</span>
                  </button>
                )}
              </>
            ) : highlightedTask.status === 'running' ? (
              <>
                {isPendingCancellation ? (
                  <button
                    type="button"
                    onClick={() => effectiveUndoAction(highlightedTask.id)}
                    data-testid="undo-cancellation-btn"
                    className="px-2.5 py-1 rounded-md bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] text-xs font-medium flex items-center gap-1.5 border border-[#F59E0B]/40 cursor-pointer"
                  >
                    <RotateCcw size={12} className="text-[#F59E0B]" />
                    <span>Undo Cancellation</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleCancel(highlightedTask)}
                    disabled={actionLoading === highlightedTask.id}
                    data-testid="cancel-task-btn"
                    className="px-2.5 py-1 rounded-md bg-[#EF4444]/[0.12] hover:bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/25 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <XCircle size={12} />
                    <span>Cancel Task</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectingTaskId(highlightedTask.id)}
                  className="px-2.5 py-1 rounded-md bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer border border-white/[0.06]"
                >
                  <GitCommit size={12} />
                  <span>Inspect Git Changes</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setInspectingTaskId(highlightedTask.id)}
                className="px-2.5 py-1 rounded-md bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer border border-white/[0.06]"
              >
                <GitCommit size={12} />
                <span>Inspect Git Changes</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center border-b border-white/[0.06] bg-[#111113] px-3 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className={`px-3 py-2 text-xs font-medium border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
            activeTab === 'queue'
              ? 'border-[#FF6E42] text-[#F4F4F5] font-semibold'
              : 'border-transparent text-[#A1A1AA] hover:text-[#F4F4F5]'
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
              ? 'border-[#FF6E42] text-[#F4F4F5] font-semibold'
              : 'border-transparent text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          <Terminal size={12} />
          <span className="tabular-nums">Live Stream ({streamEvents.length})</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-[#111113]">
        {activeTab === 'queue' ? (
          tasks.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#A1A1AA] text-xs">
              <ListTodo size={22} className="mb-2 text-[#71717A]" />
              <p className="font-semibold text-[#F4F4F5]">No tasks in queue</p>
              <p className="text-[11px] mt-1 max-w-xs text-[#71717A]">
                Tasks delegated by ChatGPT will automatically appear and queue here for execution.
              </p>
            </div>
          ) : (
            tasks.map((task) => {
              const isSelected =
                selectedTaskId === task.id ||
                (!selectedTaskId && highlightedTask?.id === task.id);

              return (
                <div
                  key={task.id}
                  data-testid={`task-history-item-${task.id}`}
                  onClick={() => onSelectTaskId?.(task.id)}
                  className={`p-3 rounded-lg space-y-2 transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-[#1E1E24] border-white/[0.11]'
                      : 'bg-[#16161A] border-white/[0.06] hover:border-white/[0.11]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-xs text-[#F4F4F5] truncate">
                      {task.title}
                    </span>
                    {getTaskStatusBadge(task)}
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-[#71717A] tabular-nums">
                    <span>Priority: {task.priority || 'normal'}</span>
                    <span>{new Date(task.createdAt).toLocaleTimeString()}</span>
                  </div>

                  <div className="pt-0.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectingTaskId(task.id);
                      }}
                      className="px-2 py-1 rounded bg-[#111113] hover:bg-[#1E1E24] text-[#F4F4F5] border border-white/[0.06] text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <GitCommit size={10} /> Inspect Changes
                    </button>
                    {['failed', 'cancelled'].includes(task.status) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRetry(task.id);
                        }}
                        disabled={actionLoading === task.id}
                        className="px-2 py-1 rounded bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer border border-white/[0.06]"
                      >
                        <RotateCcw size={10} /> Retry
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )
        ) : streamEvents.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#71717A] text-xs font-mono">
            Waiting for execution stream events...
          </div>
        ) : (
          <div className="space-y-1.5 font-mono text-[11px]">
            {streamEvents.map((evt, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-md bg-[#16161A] border border-white/[0.06]"
              >
                <div className="flex items-center justify-between text-[10px] text-[#FF6E42] tabular-nums">
                  <span className="font-semibold">{evt.type}</span>
                  <span className="text-[#71717A]">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <pre className="text-[10px] text-[#F4F4F5] overflow-x-auto whitespace-pre-wrap mt-1 font-mono">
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
