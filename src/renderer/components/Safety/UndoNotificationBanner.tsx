import React from 'react';
import { RotateCcw, AlertTriangle, ShieldAlert } from 'lucide-react';
import type { PendingTaskAction } from '../../hooks/useTaskUndoManager.js';

interface UndoNotificationBannerProps {
  pendingActions: PendingTaskAction[];
  onUndo: (taskId: string) => void;
}

export const UndoNotificationBanner: React.FC<UndoNotificationBannerProps> = ({
  pendingActions,
  onUndo,
}) => {
  if (pendingActions.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Pending task actions with undo"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-md w-full animate-in slide-in-from-bottom-2 duration-150 select-none pointer-events-auto"
    >
      {pendingActions.map((action) => (
        <div
          key={action.taskId}
          data-testid={`undo-banner-${action.taskId}`}
          className="flex flex-col p-3.5 rounded-[6px] bg-sidebar border border-error/25 space-y-2"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 rounded-[6px] bg-error-bg text-error-text shrink-0">
                {action.actionType === 'cancel' ? (
                  <AlertTriangle size={15} className="animate-pulse" />
                ) : (
                  <ShieldAlert size={15} className="animate-pulse" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-error-text">
                    {action.actionType === 'cancel' ? 'Cancellation Scheduled' : 'Rejection Scheduled'}
                  </span>
                  <span
                    data-testid={`undo-countdown-${action.taskId}`}
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-destructive text-fg tabular-nums"
                  >
                    {action.secondsRemaining}s
                  </span>
                </div>
                <p className="text-xs font-semibold text-fg truncate" title={action.taskTitle}>
                  {action.taskTitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onUndo(action.taskId)}
              data-testid={`undo-btn-${action.taskId}`}
              aria-label={`Undo ${action.actionType} for task ${action.taskTitle}`}
              className="px-3 py-1.5 rounded-[6px] bg-surface hover:bg-hover text-fg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
            >
              <RotateCcw size={13} className="text-accent" />
              <span>Undo</span>
            </button>
          </div>

          <p className="text-[10px] text-fg-secondary font-mono">
            {action.actionType === 'cancel'
              ? 'Task execution continues until the grace period expires without undo.'
              : 'Proposal will be rejected after countdown expires unless undone.'}
          </p>

          {/* Progress Countdown Bar */}
          <div className="w-full h-1 bg-surface rounded-full overflow-hidden">
            <div
              className="h-full bg-destructive transition-colors duration-200"
              style={{
                width: `${Math.max(0, Math.min(100, (action.secondsRemaining / action.totalSeconds) * 100))}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};
