import React from 'react';
import { RotateCcw, AlertTriangle, ShieldAlert } from 'lucide-react';
import type { PendingTaskAction } from '../../hooks/useTaskUndoManager.js';
import { Magnet } from '../ReactBits/index.js';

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
          className="flex flex-col p-3.5 rounded-xl bg-[#111113] border border-[#EF4444]/35 shadow-2xl space-y-2 backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 rounded-lg bg-[#EF4444]/[0.14] text-[#EF4444] shrink-0">
                {action.actionType === 'cancel' ? (
                  <AlertTriangle size={15} className="animate-pulse" />
                ) : (
                  <ShieldAlert size={15} className="animate-pulse" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF4444]">
                    {action.actionType === 'cancel' ? 'Cancellation Scheduled' : 'Rejection Scheduled'}
                  </span>
                  <span
                    data-testid={`undo-countdown-${action.taskId}`}
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#EF4444] text-[#F4F4F5] tabular-nums"
                  >
                    {action.secondsRemaining}s
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#F4F4F5] truncate" title={action.taskTitle}>
                  {action.taskTitle}
                </p>
              </div>
            </div>

            <Magnet padding={8} disabled={false}>
              <button
                type="button"
                onClick={() => onUndo(action.taskId)}
                data-testid={`undo-btn-${action.taskId}`}
                aria-label={`Undo ${action.actionType} for task ${action.taskTitle}`}
                className="px-3 py-1.5 rounded-lg bg-[#16161A] hover:bg-[#1E1E24] text-[#F4F4F5] text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors border border-white/[0.11] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] cursor-pointer"
              >
                <RotateCcw size={13} className="text-[#FF6E42]" />
                <span>Undo</span>
              </button>
            </Magnet>
          </div>

          <p className="text-[10px] text-[#A1A1AA] font-mono">
            {action.actionType === 'cancel'
              ? 'Task execution continues until the grace period expires without undo.'
              : 'Proposal will be rejected after countdown expires unless undone.'}
          </p>

          {/* Progress Countdown Bar */}
          <div className="w-full h-1 bg-[#16161A] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#EF4444] transition-all duration-200"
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
