import React from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FolderGit2,
  GitCommit,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { TaskExecutionTrace, TaskTraceStage } from '../../../shared/types.js';
import {
  formatDurationMs,
  formatTimelineTimestamp,
  renderActorBadge,
  renderProvenanceBadge,
  renderSeverityDot,
} from './timelineHelpers.js';

interface TimelineTaskTraceViewProps {
  taskTrace: TaskExecutionTrace;
  hasSession: boolean;
  expandedStages: Record<string, boolean>;
  expandedEventIds: Set<string>;
  copiedCommit: boolean;
  onBack: () => void;
  onOpenExport: (format: 'markdown' | 'json') => void;
  onOpenGitDiff: () => void;
  onCopyCommit: (hash: string) => void;
  onToggleStage: (stageName: string) => void;
  onToggleEvent: (eventId: string) => void;
  onNavigateToConversation?: () => void;
}

export const TimelineTaskTraceView: React.FC<TimelineTaskTraceViewProps> = ({
  taskTrace,
  hasSession,
  expandedStages,
  expandedEventIds,
  copiedCommit,
  onBack,
  onOpenExport,
  onOpenGitDiff,
  onCopyCommit,
  onToggleStage,
  onToggleEvent,
  onNavigateToConversation,
}) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-fg-secondary hover:text-fg font-mono transition-colors cursor-pointer"
      >
        <ArrowLeft size={13} />
        <span>Back to {hasSession ? 'Session' : 'Project'} Timeline</span>
      </button>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenExport('markdown')}
          className="px-2.5 py-1 rounded-md bg-surface border border-border text-xs text-fg hover:bg-hover transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          <Download size={12} />
          <span>Export MD</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenExport('json')}
          className="px-2.5 py-1 rounded-md bg-surface border border-border text-xs text-fg hover:bg-hover transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          <Download size={12} />
          <span>Export JSON</span>
        </button>
      </div>
    </div>

    <div className="p-4 bg-sidebar rounded-[6px] border border-border-subtle space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-fg truncate">
              {taskTrace.task.title}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase border ${
                taskTrace.summary.status === 'succeeded'
                  ? 'bg-success-bg text-success border-success/25'
                  : taskTrace.summary.status === 'failed'
                  ? 'bg-error-bg text-error-text border-error/25'
                  : 'bg-warning-bg text-warning border-warning/25'
              }`}
            >
              {taskTrace.summary.status}
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface text-fg-secondary border border-border-subtle">
              mode: {taskTrace.summary.executionMode}
            </span>
          </div>
          <div className="text-xs text-fg-muted font-mono">
            Task ID: <span className="text-fg-secondary">{taskTrace.task.id}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenGitDiff}
            className="px-3 py-1.5 rounded-[6px] bg-surface border border-border text-xs text-fg hover:bg-hover transition-colors flex items-center gap-1.5 font-medium cursor-pointer"
          >
            <FolderGit2 size={13} className="text-accent" />
            <span>Inspect Git Diff</span>
          </button>

          {onNavigateToConversation && (
            <button
              type="button"
              onClick={onNavigateToConversation}
              className="px-3 py-1.5 rounded-[6px] bg-surface border border-border text-xs text-fg-secondary hover:text-fg hover:bg-hover transition-colors flex items-center gap-1.5 font-medium cursor-pointer"
            >
              <ExternalLink size={12} />
              <span>Conversation</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-3 border-t border-border-subtle text-xs tabular-nums">
        <div className="p-2.5 bg-surface rounded-[6px] border border-border-subtle">
          <div className="text-[10px] uppercase font-mono text-fg-muted">Total Duration</div>
          <div className="font-mono text-sm font-semibold text-fg mt-0.5">
            {formatDurationMs(taskTrace.summary.totalDurationMs)}
          </div>
        </div>
        <div className="p-2.5 bg-surface rounded-[6px] border border-border-subtle">
          <div className="text-[10px] uppercase font-mono text-fg-muted">Queue Wait</div>
          <div className="font-mono text-sm font-semibold text-fg mt-0.5">
            {formatDurationMs(taskTrace.summary.queueDurationMs)}
          </div>
        </div>
        <div className="p-2.5 bg-surface rounded-[6px] border border-border-subtle">
          <div className="text-[10px] uppercase font-mono text-fg-muted">Execution Time</div>
          <div className="font-mono text-sm font-semibold text-accent mt-0.5">
            {formatDurationMs(taskTrace.summary.executionDurationMs)}
          </div>
        </div>
        <div className="p-2.5 bg-surface rounded-[6px] border border-border-subtle">
          <div className="text-[10px] uppercase font-mono text-fg-muted">Approver</div>
          <div className="font-mono text-xs text-fg truncate mt-1">
            {taskTrace.summary.isApproved ? taskTrace.summary.approver || 'User Approved' : 'Not Required'}
          </div>
        </div>
      </div>

      {(taskTrace.summary.verifiedCommit || taskTrace.summary.hasChatGptVerification) && (
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-border-subtle text-xs font-mono">
          {taskTrace.summary.verifiedCommit && (
            <div className="flex items-center gap-1.5">
              <GitCommit size={13} className="text-success" />
              <span className="text-fg-secondary">Verified Commit:</span>
              <span className="text-fg font-semibold">
                {taskTrace.summary.verifiedCommit.slice(0, 8)}
              </span>
              <button
                type="button"
                onClick={() => onCopyCommit(taskTrace.summary.verifiedCommit!)}
                title="Copy commit hash"
                aria-label="Copy commit hash"
                className="text-fg-muted hover:text-fg cursor-pointer"
              >
                {copiedCommit ? <Check size={11} className="text-success" /> : <Copy size={11} />}
              </button>
            </div>
          )}

          {taskTrace.summary.hasChatGptVerification && (
            <div className="flex items-center gap-1.5">
              <ShieldCheck size={13} className="text-success" />
              <span className="text-success font-semibold">ChatGPT Verified:</span>
              <span className="text-fg-secondary truncate max-w-sm">
                {taskTrace.summary.chatGptVerificationSummary || 'Verified by ChatGPT'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>

    <div className="space-y-3">
      <h3 className="text-xs font-mono uppercase tracking-wider text-fg-secondary px-1">
        7-Stage Execution Lifecycle
      </h3>

      {taskTrace.stages.map((stage: TaskTraceStage, idx: number) => {
        const isExpanded = Boolean(expandedStages[stage.name]);
        const isSuccess = stage.status === 'completed';
        const isFail = stage.status === 'failed';
        const isPending = stage.status === 'pending';

        return (
          <div key={stage.name} className="bg-sidebar rounded-[6px] border border-border-subtle overflow-hidden">
            <button
              type="button"
              onClick={() => onToggleStage(stage.name)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-surface transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold font-mono ${
                    isSuccess
                      ? 'bg-success-bg text-success border border-success/25'
                      : isFail
                      ? 'bg-error-bg text-error-text border border-error/25'
                      : isPending
                      ? 'bg-surface text-fg-muted border border-border'
                      : 'bg-warning-bg text-warning border border-warning/25'
                  }`}
                >
                  {idx + 1}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-fg">{stage.label}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded uppercase ${
                        isSuccess
                          ? 'text-success bg-success-bg'
                          : isFail
                          ? 'text-error-text bg-error-bg'
                          : 'text-fg-muted bg-surface'
                      }`}
                    >
                      {stage.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-fg-muted">{stage.description}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono text-fg-muted tabular-nums">
                  {stage.events.length} {stage.events.length === 1 ? 'event' : 'events'}
                </span>
                {isExpanded ? <ChevronDown size={14} className="text-fg-secondary" /> : <ChevronRight size={14} className="text-fg-secondary" />}
              </div>
            </button>

            {isExpanded && (
              <div className="p-3 bg-black/65 border-t border-border-subtle space-y-2">
                {stage.events.length === 0 ? (
                  <div className="text-center py-3 text-xs text-fg-muted font-mono">
                    No events recorded for this stage yet.
                  </div>
                ) : (
                  stage.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-2.5 rounded-[6px] bg-surface border border-border-subtle hover:border-white/[0.14] transition-colors space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {renderSeverityDot(ev.severity)}
                          <span className="text-xs font-semibold text-fg">{ev.title || ev.eventType}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          {renderActorBadge(ev.actor)}
                          {renderProvenanceBadge(ev.provenance)}
                          <span className="text-fg-muted tabular-nums">{formatTimelineTimestamp(ev.timestamp)}</span>
                        </div>
                      </div>
                      {ev.data && Object.keys(ev.data).length > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() => onToggleEvent(ev.id)}
                            className="text-[10px] font-mono text-fg-secondary hover:text-fg flex items-center gap-1 mt-1 cursor-pointer"
                          >
                            {expandedEventIds.has(ev.id) ? (
                              <>
                                <ChevronDown size={10} /> Hide details
                              </>
                            ) : (
                              <>
                                <ChevronRight size={10} /> View payload details
                              </>
                            )}
                          </button>
                          {expandedEventIds.has(ev.id) && (
                            <pre className="mt-1.5 p-2 bg-canvas rounded border border-border-subtle text-[10px] font-mono text-fg-secondary overflow-x-auto max-h-48">
                              {JSON.stringify(ev.data, null, 2)}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  </div>
);

interface TimelineExportModalProps {
  isOpen: boolean;
  format: 'markdown' | 'json';
  content: string;
  isCopied: boolean;
  onCopy: () => void;
  onDownload: () => void;
  onClose: () => void;
}

export const TimelineExportModal: React.FC<TimelineExportModalProps> = ({
  isOpen,
  format,
  content,
  isCopied,
  onCopy,
  onDownload,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="bg-sidebar border border-border rounded-[6px] max-w-2xl w-full flex flex-col max-h-[85vh] overflow-hidden">
        <div className="px-4 py-3 border-b border-border-subtle bg-surface flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Download size={15} className="text-accent" />
            <h3 className="text-sm font-semibold font-mono text-fg">
              Export Task Trace ({format.toUpperCase()})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            title="Close export modal"
            className="text-fg-secondary hover:text-fg cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          <pre className="p-3 bg-canvas rounded-[6px] border border-border-subtle text-xs font-mono text-fg overflow-x-auto max-h-[50vh] whitespace-pre-wrap">
            {content}
          </pre>
        </div>

        <div className="px-4 py-3 border-t border-border-subtle flex items-center justify-end gap-2 bg-surface">
          <button
            type="button"
            onClick={onCopy}
            className="px-3 py-1.5 rounded-[6px] bg-hover border border-border text-xs font-medium text-fg hover:bg-selected transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {isCopied ? <Check size={12} className="text-success" /> : <Copy size={12} />}
            <span>{isCopied ? 'Copied!' : 'Copy to Clipboard'}</span>
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="px-3.5 py-1.5 rounded-[6px] bg-accent text-xs font-semibold text-accent-fg hover:bg-accent-hover transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={12} />
            <span>Download File</span>
          </button>
        </div>
      </div>
    </div>
  );
};
