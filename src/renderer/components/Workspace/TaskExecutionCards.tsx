import React from 'react';
import { CheckCircle2, GitCommit, RotateCcw, XCircle } from 'lucide-react';
import type { Task } from '../../../shared/types.js';
import type { PendingTaskAction } from '../../hooks/useTaskUndoManager.js';
import { StatusBadge, type StatusBadgeVariant } from '../ui/StatusBadge.js';
import { TaskApprovalPreview } from './TaskApprovalPreview.js';

export function getTaskStatusBadge(task: Task): React.ReactNode {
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
    case 'interrupted':
      variant = 'warning';
      label = 'Interrupted';
      break;
    case 'needs_attention':
      variant = 'warning';
      label = 'Needs Attention';
      break;
    case 'queued':
    default:
      variant = 'idle';
      label = 'Queued';
      break;
  }

  return <StatusBadge status={variant} label={label} pulse={pulse} size="sm" />;
}

interface ActiveTaskCardProps {
  task: Task;
  pendingAction?: PendingTaskAction;
  actionLoading: string | null;
  onApprove: (taskId: string) => void;
  onReject: (task: Task) => void;
  onCancel: (task: Task) => void;
  onUndo: (taskId: string) => void;
  onInspectGit: (taskId: string) => void;
}

export const ActiveTaskCard: React.FC<ActiveTaskCardProps> = ({
  task,
  pendingAction,
  actionLoading,
  onApprove,
  onReject,
  onCancel,
  onUndo,
  onInspectGit,
}) => {
  const isPendingCancellation = pendingAction?.actionType === 'cancel';
  const isPendingRejection = pendingAction?.actionType === 'reject';

  return (
    <div
      data-testid={`highlighted-task-card-${task.id}`}
      className="p-3.5 border-b border-border-subtle bg-surface space-y-2.5 shrink-0"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span
          className={`text-[10px] font-mono font-semibold uppercase tracking-wider ${
            task.status === 'awaiting_approval' ? 'text-warning' : 'text-success'
          }`}
        >
          {task.status === 'awaiting_approval' ? 'Requires Approval' : 'Active Task'}
        </span>
        {getTaskStatusBadge(task)}
      </div>

      <h4 className="text-xs font-semibold text-fg leading-snug">{task.title}</h4>

      {pendingAction && (
        <div
          data-testid={`active-task-pending-banner-${task.id}`}
          className="p-2.5 rounded-md bg-sidebar border border-warning/25 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1 rounded bg-warning-bg text-warning shrink-0">
                <RotateCcw size={12} className="animate-pulse" />
              </div>
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-warning">
                  {isPendingCancellation ? 'Cancellation Scheduled' : 'Rejection Scheduled'}
                </span>
                <span
                  data-testid={`active-task-countdown-${task.id}`}
                  className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-warning-bg text-warning tabular-nums"
                >
                  {pendingAction.secondsRemaining}s remaining
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onUndo(task.id)}
              data-testid="undo-task-action-btn"
              aria-label={`Undo ${pendingAction.actionType} for ${task.title}`}
              className="px-2.5 py-1 rounded bg-hover hover:bg-selected text-fg text-xs font-medium flex items-center gap-1 border border-border cursor-pointer shrink-0"
            >
              <RotateCcw size={11} className="text-warning" />
              <span>Undo</span>
            </button>
          </div>

          <p className="text-[10px] text-fg-secondary font-mono">
            {isPendingCancellation
              ? 'Task execution continues in background until the grace period expires without undo.'
              : 'Action will dispatch to backend when the 3-second timer expires.'}
          </p>
        </div>
      )}

      <TaskApprovalPreview task={task} defaultExpanded={task.status === 'awaiting_approval'} />

      <div className="flex items-center flex-wrap gap-2 pt-1">
        {task.status === 'awaiting_approval' ? (
          <>
            <button
              type="button"
              onClick={() => onApprove(task.id)}
              disabled={actionLoading === task.id || isPendingRejection}
              title={
                isPendingRejection
                  ? 'Task is currently scheduled for rejection'
                  : 'Approve & Dispatch Task (Ctrl+Enter)'
              }
              aria-label="Approve and Dispatch Task (Ctrl+Enter)"
              className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-accent-fg text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
            >
              <CheckCircle2 size={12} />
              <span>Approve &amp; Dispatch</span>
              <kbd className="hidden sm:inline-flex px-1 py-0.5 rounded text-[10px] font-mono bg-black/65 text-accent-fg">
                Ctrl+Enter
              </kbd>
            </button>
            {isPendingRejection ? (
              <button
                type="button"
                onClick={() => onUndo(task.id)}
                data-testid="undo-rejection-btn"
                className="px-3 py-1.5 rounded-md bg-hover hover:bg-selected text-fg text-xs font-medium flex items-center gap-1.5 border border-warning/25 cursor-pointer"
              >
                <RotateCcw size={12} className="text-warning" />
                <span>Undo Rejection</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onReject(task)}
                disabled={actionLoading === task.id}
                data-testid="reject-task-btn"
                className="px-3 py-1.5 rounded-md bg-error-bg hover:bg-error-bg text-error-text border border-error/25 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
              >
                <XCircle size={12} />
                <span>Reject</span>
              </button>
            )}
          </>
        ) : task.status === 'running' ? (
          <>
            {isPendingCancellation ? (
              <button
                type="button"
                onClick={() => onUndo(task.id)}
                data-testid="undo-cancellation-btn"
                className="px-2.5 py-1 rounded-md bg-hover hover:bg-selected text-fg text-xs font-medium flex items-center gap-1.5 border border-warning/25 cursor-pointer"
              >
                <RotateCcw size={12} className="text-warning" />
                <span>Undo Cancellation</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onCancel(task)}
                disabled={actionLoading === task.id}
                data-testid="cancel-task-btn"
                className="px-2.5 py-1 rounded-md bg-error-bg hover:bg-error-bg text-error-text border border-error/25 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
              >
                <XCircle size={12} />
                <span>Cancel Task</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onInspectGit(task.id)}
              className="px-2.5 py-1 rounded-md bg-hover hover:bg-selected text-fg text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer border border-border-subtle"
            >
              <GitCommit size={12} />
              <span>Inspect Git Changes</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onInspectGit(task.id)}
            className="px-2.5 py-1 rounded-md bg-hover hover:bg-selected text-fg text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer border border-border-subtle"
          >
            <GitCommit size={12} />
            <span>Inspect Git Changes</span>
          </button>
        )}
      </div>
    </div>
  );
};

interface TaskQueueItemProps {
  task: Task;
  isSelected: boolean;
  actionLoading: string | null;
  onSelect: (taskId: string) => void;
  onInspectGit: (taskId: string) => void;
  onRetry: (taskId: string) => void;
}

export const TaskQueueItem: React.FC<TaskQueueItemProps> = ({
  task,
  isSelected,
  actionLoading,
  onSelect,
  onInspectGit,
  onRetry,
}) => (
  <div
    data-testid={`task-history-item-${task.id}`}
    onClick={() => onSelect(task.id)}
    className={`p-3 rounded-[6px] space-y-2 transition-colors cursor-pointer border ${
      isSelected
        ? 'bg-hover border-border'
        : 'bg-surface border-border-subtle hover:border-border'
    }`}
  >
    <div className="flex items-center justify-between gap-2">
      <span className="font-medium text-xs text-fg truncate">{task.title}</span>
      {getTaskStatusBadge(task)}
    </div>

    <div className="flex items-center justify-between text-[10px] font-mono text-fg-muted tabular-nums">
      <span>Priority: {task.priority || 'normal'}</span>
      <span>{new Date(task.createdAt).toLocaleTimeString()}</span>
    </div>

    <div className="pt-0.5 flex items-center gap-2">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onInspectGit(task.id);
        }}
        className="px-2 py-1 rounded bg-sidebar hover:bg-hover text-fg border border-border-subtle text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer"
      >
        <GitCommit size={10} /> Inspect Changes
      </button>
      {['failed', 'cancelled', 'interrupted'].includes(task.status) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRetry(task.id);
          }}
          disabled={actionLoading === task.id}
          className="px-2 py-1 rounded bg-hover hover:bg-selected text-fg text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer border border-border-subtle"
        >
          <RotateCcw size={10} /> Retry
        </button>
      )}
    </div>
  </div>
);
