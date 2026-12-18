import React, { useEffect, useRef } from 'react';
import { AlertOctagon, X, ShieldAlert, Cpu, Hash, Activity, Terminal } from 'lucide-react';

export interface ProcessDetails {
  name: string; // e.g. 'Desktop Commander' | 'Antigravity Worker'
  processType: 'desktop_commander' | 'antigravity';
  state: string; // e.g. 'Running' | 'Thinking' | 'Starting' | 'Ready'
  pid?: number | null;
  activeSessionId?: string | null;
}

export interface StopProcessModalProps {
  isOpen: boolean;
  processDetails: ProcessDetails | null;
  isStopping?: boolean;
  onConfirmStop: () => Promise<void> | void;
  onCancel: () => void;
}

export const StopProcessModal: React.FC<StopProcessModalProps> = ({
  isOpen,
  processDetails,
  isStopping = false,
  onConfirmStop,
  onCancel,
}) => {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  // Focus restoration & initial focus on CANCEL (safety default)
  useEffect(() => {
    if (isOpen) {
      previousActiveElementRef.current = document.activeElement as HTMLElement | null;
      const timer = setTimeout(() => {
        cancelBtnRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else if (previousActiveElementRef.current) {
      previousActiveElementRef.current.focus();
      previousActiveElementRef.current = null;
    }
  }, [isOpen]);

  // Escape key closes modal safely without stopping
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isStopping) {
        e.stopPropagation();
        e.preventDefault();
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, isStopping, onCancel]);

  if (!isOpen || !processDetails) return null;

  const isDesktopCommander = processDetails.processType === 'desktop_commander';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stop-process-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 select-none"
      onClick={() => {
        if (!isStopping) onCancel();
      }}
    >
      <div
        className="w-full max-w-xl flex flex-col rounded-[8px] bg-surface border border-border overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-surface border-b border-border-subtle flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-[6px] bg-error-bg text-error-text border border-error/25">
              <AlertOctagon size={15} />
            </div>
            <div>
              <h2 id="stop-process-modal-title" className="text-[15px] font-semibold text-fg leading-snug">
                Confirm process stop
              </h2>
              <p className="text-[12px] text-fg-secondary">
                Stops the active local child process cleanly.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isStopping}
            aria-label="Cancel process termination"
            title="Cancel (Esc)"
            className="p-1.5 rounded-[6px] text-fg-secondary hover:text-fg hover:bg-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Target Process Identification */}
          <div className="p-3 rounded-[6px] bg-surface border border-border-subtle space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu size={14} className="text-error-text" />
                <span className="font-bold text-fg text-sm">
                  {processDetails.name}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-hover text-fg border border-border">
                {processDetails.state}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-fg-secondary pt-1 border-t border-border-subtle tabular-nums">
              <div className="flex items-center gap-1.5">
                <Hash size={12} className="text-fg-muted" />
                <span>PID: {processDetails.pid ?? 'Unavailable (Child/Spawned)'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity size={12} className="text-fg-muted" />
                <span>Lifecycle: Dedicated Subprocess</span>
              </div>
            </div>
          </div>

          {/* Explicit Distinction: Stop vs Restart */}
          <div className="flex items-start gap-2.5 p-3 rounded-[6px] bg-warning-bg border border-warning/25 text-fg">
            <ShieldAlert size={15} className="shrink-0 mt-0.5 text-warning" />
            <div className="space-y-1">
              <span className="font-bold block text-[11px] tracking-wide uppercase font-mono text-warning">
                Explicit Stop Operation &bull; No Automatic Restart
              </span>
              <p className="text-[11px] text-fg-secondary leading-relaxed">
                This will shut down {processDetails.name}. Knot will not automatically restart the process.
                You must manually click Start to re-initialize it.
              </p>
            </div>
          </div>

          {/* Graceful Termination & Escalation Strategy */}
          <div className="space-y-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-error-text flex items-center gap-1.5">
              <Terminal size={12} />
              <span>Termination &amp; Escalation Policy</span>
            </span>

            <div className="p-3 rounded-[6px] bg-canvas border border-border-subtle space-y-2 text-[11px] text-fg-secondary leading-relaxed font-mono">
              <p>
                <strong className="text-fg">1. Graceful Phase:</strong> Knot sends a standard OS <code className="text-warning">SIGINT</code>/<code className="text-warning">SIGTERM</code> signal, allowing buffers to flush and file descriptors to close cleanly.
              </p>
              <p>
                <strong className="text-fg">2. Timeout Escalation:</strong> If the process does not terminate within the 3.0s grace timeout, Knot automatically escalates to <code className="text-error-text">SIGKILL</code> to prevent orphaned background processes.
              </p>
            </div>
          </div>

          {/* Operational Impact */}
          <div className="space-y-1.5 text-[11px] text-fg-secondary">
            <span className="font-bold font-mono text-[10px] uppercase text-fg-muted tracking-wider">
              Potential Effects on Active Connections &amp; Tasks:
            </span>
            <ul className="space-y-1 list-disc list-inside text-fg-secondary pl-1">
              {isDesktopCommander ? (
                <>
                  <li>Active MCP client connections from external AI assistants will be terminated.</li>
                  <li>Inbound and outbound filesystem mailbox watchers will be suspended.</li>
                </>
              ) : (
                <>
                  <li>Active task execution in this session will be immediately interrupted.</li>
                  <li>The active task will transition to <code className="text-warning">interrupted</code> status in the SQLite database and Timeline.</li>
                  <li>Uncommitted tool edits or active subprocess streams may be abandoned.</li>
                </>
              )}
            </ul>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-surface border-t border-border-subtle flex items-center justify-between shrink-0">
          <span className="text-[10px] font-mono text-fg-muted">
            Press <kbd className="px-1.5 py-0.5 rounded bg-sidebar text-fg border border-border">Esc</kbd> to cancel
          </span>

          <div className="flex items-center gap-2">
            {/* Cancel Button has initial focus for safety */}
            <button
              type="button"
              ref={cancelBtnRef}
              onClick={onCancel}
              disabled={isStopping}
              data-testid="cancel-stop-btn"
              className="px-4 py-2 rounded-[6px] bg-hover hover:bg-selected text-fg text-xs font-semibold border border-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
            >
              Cancel &bull; Keep Running
            </button>

            {/* Confirm Stop Button — destructive action styled in crimson */}
            <button
              type="button"
              onClick={() => onConfirmStop()}
              disabled={isStopping}
              data-testid="confirm-stop-btn"
              className="px-4 py-2 rounded-[6px] bg-destructive hover:bg-destructive-hover text-white text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer disabled:opacity-50"
            >
              <AlertOctagon size={13} />
              <span>{isStopping ? 'Stopping Process...' : 'Stop Process'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
