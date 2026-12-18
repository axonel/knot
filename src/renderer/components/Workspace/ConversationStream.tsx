import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  User,
  Bot,
  Sparkles,
  Terminal,
  Check,
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  FolderGit2,
  Plus,
} from 'lucide-react';
import type { EventItem, Message, Project, Session, Task } from '../../../shared/types.js';
import { Button, MarkdownContent, Spinner } from '../ui';
import { TaskApprovalPreview } from './TaskApprovalPreview.js';
import { cn } from '@/renderer/utils/cn.js';

export interface StreamEventEntry {
  type: string;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface ConversationStreamProps {
  project: Project | null;
  session: Session | null;
  messages: Message[];
  events: EventItem[];
  tasks: Task[];
  streamEvents: StreamEventEntry[];
  isLoading?: boolean;
  isApprovingTask?: boolean;
  isTaskPending?: (taskId: string) => boolean;
  onApproveTask: (taskId: string) => void;
  onRejectTask: (task: Task) => void;
  onRetryTask: (taskId: string) => void;
  onInspectChanges: (taskId: string) => void;
  onCreateProject: () => void;
  onCreateSession: () => void;
}

type FeedEntry =
  | { kind: 'message'; id: string; timestamp: string; message: Message }
  | { kind: 'activity_group'; id: string; timestamp: string; events: EventItem[] };

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function getSenderMeta(sender: string): {
  label: string;
  icon: React.ReactNode;
} {
  const key = sender.toLowerCase();
  if (key === 'user') {
    return { label: 'You', icon: <User size={14} className="text-fg-secondary shrink-0" /> };
  }
  if (key === 'chatgpt') {
    return { label: 'ChatGPT', icon: <Bot size={14} className="text-fg-secondary shrink-0" /> };
  }
  if (key === 'antigravity') {
    return { label: 'Antigravity', icon: <Sparkles size={14} className="text-accent shrink-0" /> };
  }
  return { label: 'Knot', icon: <Terminal size={14} className="text-fg-muted shrink-0" /> };
}

function getEventSummary(ev: EventItem): { headline: string; reference: string | null; fullMarkdown: string | null } {
  const rawSummary = typeof ev.data?.summary === 'string' ? ev.data.summary.trim() : '';
  const rawRef = typeof ev.data?.reference === 'string' ? ev.data.reference.trim() : null;
  const genericTitles = new Set([
    'ChatGPT activity reported',
    'ChatGPT verified execution results',
    'ChatGPT Activity',
  ]);
  const title = ev.title?.trim() || '';

  if (rawSummary) {
    const firstLine = rawSummary
      .split(/\r?\n/)
      .map((l) => l.replace(/^#+\s*/, '').trim())
      .find(Boolean) || rawSummary;
    const headline =
      !title || genericTitles.has(title)
        ? firstLine
        : title === firstLine
        ? title
        : `${title} — ${firstLine}`;
    const fullMarkdown = rawSummary.includes('\n') || rawSummary.length > 160 ? rawSummary : null;
    return { headline, reference: rawRef, fullMarkdown };
  }

  return { headline: title || ev.eventType, reference: rawRef, fullMarkdown: null };
}

function getEventIcon(ev: EventItem): React.ReactNode {
  const t = ev.eventType.toLowerCase();
  if (ev.severity === 'error' || t.includes('fail') || t.includes('denied') || t.includes('reject')) {
    return <AlertCircle size={13} className="text-error-text shrink-0 mt-0.5" />;
  }
  if (t.includes('await') || t.includes('conflict') || ev.severity === 'warning') {
    return <AlertTriangle size={13} className="text-warning shrink-0 mt-0.5" />;
  }
  if (t.includes('start') || t.includes('dispatch') || t.includes('running')) {
    return <Spinner size={12} className="mt-0.5" />;
  }
  return <Check size={13} className="text-success shrink-0 mt-0.5" />;
}

const INITIAL_VISIBLE_ENTRIES = 120;

interface ConversationMessageRowProps {
  message: Message;
}

const ConversationMessageRow: React.FC<ConversationMessageRowProps> = React.memo(({ message }) => {
  const sender = getSenderMeta(message.sender);
  const content = message.contentMarkdown || '';
  const time = formatShortTime(message.createdAt);

  return (
    <article
      data-testid={`conversation-message-${message.id}`}
      className="space-y-1.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[13px] font-medium text-fg-secondary">
          {sender.icon}
          <span className="text-fg">{sender.label}</span>
        </div>
        {time && (
          <time className="text-[12px] text-fg-muted tabular-nums shrink-0">
            {time}
          </time>
        )}
      </div>
      <div className="pl-6 max-w-[74ch] text-[13.5px] leading-relaxed text-fg">
        <MarkdownContent content={content} />
      </div>
    </article>
  );
});
ConversationMessageRow.displayName = 'ConversationMessageRow';

interface ConversationActivityGroupRowProps {
  groupId: string;
  events: EventItem[];
  isExpanded: boolean;
  onToggleGroup: (groupId: string) => void;
  onInspectChanges: (taskId: string) => void;
}

const ConversationActivityGroupRow: React.FC<ConversationActivityGroupRowProps> = React.memo(({
  groupId,
  events,
  isExpanded,
  onToggleGroup,
  onInspectChanges,
}) => {
  const visibleEvents = isExpanded ? events : events.slice(-4);
  const hiddenCount = events.length - visibleEvents.length;

  return (
    <div
      data-testid={`activity-group-${groupId}`}
      className="pl-6"
    >
      <div className="rounded-[6px] border border-border-subtle bg-sidebar px-3.5 py-2.5 space-y-1.5">
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => onToggleGroup(groupId)}
            className="text-[12px] text-fg-muted hover:text-fg flex items-center gap-1 cursor-pointer"
          >
            <ChevronRight size={12} />
            <span>Show {hiddenCount} earlier event{hiddenCount === 1 ? '' : 's'}</span>
          </button>
        )}

        {visibleEvents.map((ev) => {
          const display = getEventSummary(ev);
          return (
            <div key={ev.id} className="space-y-1">
              <div className="flex items-start justify-between gap-3 text-[12.5px]">
                <span className="flex items-start gap-2 min-w-0">
                  {getEventIcon(ev)}
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                    <span className="text-fg-secondary break-words">{display.headline}</span>
                    {display.reference && (
                      <code className="text-[11px] font-mono text-fg-muted truncate max-w-[240px]">
                        {display.reference}
                      </code>
                    )}
                  </span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  {ev.taskId && ev.eventType.includes('git') && (
                    <button
                      type="button"
                      onClick={() => onInspectChanges(ev.taskId!)}
                      className="text-[11px] text-accent hover:underline cursor-pointer"
                    >
                      Diff
                    </button>
                  )}
                  <time className="text-[11px] text-fg-muted tabular-nums">
                    {formatShortTime(ev.createdAt)}
                  </time>
                </span>
              </div>

              {isExpanded && display.fullMarkdown && (
                <div className="ml-5 p-2.5 rounded-[4px] bg-canvas border border-border-subtle text-[12.5px]">
                  <MarkdownContent content={display.fullMarkdown} />
                </div>
              )}

              {isExpanded && ev.data && Object.keys(ev.data).length > 0 && (
                <pre className="ml-5 p-2 rounded-[4px] bg-canvas border border-border-subtle text-[11px] font-mono text-fg-secondary overflow-x-auto max-h-36">
                  {JSON.stringify(ev.data, null, 2)}
                </pre>
              )}
            </div>
          );
        })}

        {events.length > 0 && (
          <button
            type="button"
            onClick={() => onToggleGroup(groupId)}
            className="pt-0.5 text-[11px] text-fg-muted hover:text-fg inline-flex items-center gap-1 cursor-pointer"
          >
            {isExpanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
            <span>{isExpanded ? 'Hide details' : 'Details'}</span>
          </button>
        )}
      </div>
    </div>
  );
});
ConversationActivityGroupRow.displayName = 'ConversationActivityGroupRow';

/**
 * Primary conversation-first stream merging canonical messages, grouped inline activity rows,
 * live streaming output, and explicit security approval gates.
 */
export const ConversationStream: React.FC<ConversationStreamProps> = ({
  project,
  session,
  messages,
  events,
  tasks,
  streamEvents,
  isLoading = false,
  isApprovingTask = false,
  isTaskPending,
  onApproveTask,
  onRejectTask,
  onRetryTask,
  onInspectChanges,
  onCreateProject,
  onCreateSession,
}) => {
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [visibleLimit, setVisibleLimit] = useState<number>(INITIAL_VISIBLE_ENTRIES);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    setVisibleLimit(INITIAL_VISIBLE_ENTRIES);
    setExpandedGroups(new Set());
    stickToBottomRef.current = true;
  }, [session?.id]);

  const feedEntries = useMemo<FeedEntry[]>(() => {
    const combined: Array<
      | { kind: 'message'; timestamp: string; order: number; message: Message }
      | { kind: 'event'; timestamp: string; order: number; event: EventItem }
    > = [];

    for (const msg of messages) {
      combined.push({
        kind: 'message',
        timestamp: msg.createdAt,
        order: msg.sequence ?? 0,
        message: msg,
      });
    }

    for (const ev of events) {
      // Skip raw message echo duplicates already rendered as canonical messages
      if (ev.eventType === 'message_sent' || ev.eventType === 'message_received') {
        continue;
      }
      combined.push({
        kind: 'event',
        timestamp: ev.createdAt,
        order: Number.MAX_SAFE_INTEGER,
        event: ev,
      });
    }

    combined.sort((a, b) => {
      const ta = new Date(a.timestamp).getTime() || 0;
      const tb = new Date(b.timestamp).getTime() || 0;
      if (ta !== tb) return ta - tb;
      return a.order - b.order;
    });

    const grouped: FeedEntry[] = [];
    for (const item of combined) {
      if (item.kind === 'message') {
        grouped.push({
          kind: 'message',
          id: item.message.id,
          timestamp: item.timestamp,
          message: item.message,
        });
      } else {
        const last = grouped[grouped.length - 1];
        if (last && last.kind === 'activity_group') {
          last.events.push(item.event);
        } else {
          grouped.push({
            kind: 'activity_group',
            id: `group-${item.event.id}`,
            timestamp: item.timestamp,
            events: [item.event],
          });
        }
      }
    }

    return grouped;
  }, [messages, events]);

  const pendingApprovals = useMemo(
    () => tasks.filter((t) => t.status === 'awaiting_approval'),
    [tasks]
  );

  const attentionTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.status === 'failed' || t.status === 'interrupted' || t.status === 'cancelled'
      ),
    [tasks]
  );

  const liveStreamText = useMemo(() => {
    const chunks: string[] = [];
    for (const evt of streamEvents) {
      if (evt.type === 'text_delta' && typeof evt.data?.text === 'string') {
        chunks.push(evt.data.text);
      } else if (evt.type === 'assistant_text' && typeof evt.data?.text === 'string') {
        chunks.push(evt.data.text);
      }
    }
    return chunks.join('');
  }, [streamEvents]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [feedEntries.length, liveStreamText, pendingApprovals.length]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distance < 80;
  };

  const visibleEntries = useMemo(
    () => (feedEntries.length > visibleLimit ? feedEntries.slice(-visibleLimit) : feedEntries),
    [feedEntries, visibleLimit]
  );
  const hiddenEntryCount = feedEntries.length - visibleEntries.length;

  const toggleGroup = React.useCallback((groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }, []);

  if (!project) {
    return (
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-sm text-center space-y-3">
          <FolderGit2 size={22} className="mx-auto text-fg-muted" />
          <p className="text-[14px] font-medium text-fg">Open a project to start</p>
          <p className="text-[13px] text-fg-secondary">
            Register a local repository to collaborate with ChatGPT and Antigravity.
          </p>
          <Button variant="primary" size="md" leftIcon={<Plus size={14} />} onClick={onCreateProject}>
            Add project
          </Button>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-sm text-center space-y-3">
          <p className="text-[14px] font-medium text-fg">{project.name}</p>
          <p className="text-[13px] text-fg-secondary">
            Create a session to start a conversation and run tasks.
          </p>
          <Button variant="primary" size="md" leftIcon={<Plus size={14} />} onClick={onCreateSession}>
            New session
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      data-testid="conversation-stream"
      className="flex-1 overflow-y-auto min-h-0"
    >
      <div className="max-w-3xl mx-auto px-6 py-5 space-y-5">
        {/* Session Title Header */}
        <header className="pb-3 border-b border-border-subtle">
          <h1 className="text-[16px] font-semibold text-fg leading-snug truncate">
            {session.title}
          </h1>
        </header>

        {isLoading && feedEntries.length === 0 ? (
          <div className="py-8 flex items-center gap-2 text-[13px] text-fg-secondary">
            <Spinner size={14} />
            <span>Loading conversation…</span>
          </div>
        ) : feedEntries.length === 0 && pendingApprovals.length === 0 && !liveStreamText ? (
          <div className="py-8 text-[13px] text-fg-muted">
            No messages yet. Send an instruction below to begin.
          </div>
        ) : (
          <div className="space-y-5">
            {hiddenEntryCount > 0 && (
              <div className="pl-6">
                <button
                  type="button"
                  data-testid="load-earlier-entries-btn"
                  onClick={() => setVisibleLimit((prev) => prev + INITIAL_VISIBLE_ENTRIES)}
                  className="text-[12px] text-fg-muted hover:text-fg flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight size={12} />
                  <span>Show {hiddenEntryCount} earlier conversation {hiddenEntryCount === 1 ? 'item' : 'items'}</span>
                </button>
              </div>
            )}
            {visibleEntries.map((entry) => {
              if (entry.kind === 'message') {
                return <ConversationMessageRow key={entry.id} message={entry.message} />;
              }

              return (
                <ConversationActivityGroupRow
                  key={entry.id}
                  groupId={entry.id}
                  events={entry.events}
                  isExpanded={expandedGroups.has(entry.id)}
                  onToggleGroup={toggleGroup}
                  onInspectChanges={onInspectChanges}
                />
              );
            })}
          </div>
        )}

        {/* Live Antigravity Streaming Turn */}
        {streamEvents.length > 0 && (
          <div
            data-testid="live-stream-block"
            className="space-y-1.5"
          >
            <div className="flex items-center gap-2 text-[13px] font-medium text-fg">
              <Sparkles size={14} className="text-accent shrink-0" />
              <span>Antigravity</span>
              <Spinner size={12} />
            </div>
            <div className="pl-6">
              {liveStreamText ? (
                <MarkdownContent content={liveStreamText} />
              ) : (
                <div className="rounded-[6px] border border-border-subtle bg-sidebar px-3.5 py-2.5 text-[12.5px] text-fg-secondary flex items-center gap-2">
                  <Spinner size={12} />
                  <span>
                    {String(
                      streamEvents[streamEvents.length - 1]?.data?.toolName ||
                        streamEvents[streamEvents.length - 1]?.type ||
                        'Working…'
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Explicit Inline Security Approvals (Never hidden) */}
        {pendingApprovals.map((task) => {
          const pendingUndo = isTaskPending?.(task.id) ?? false;
          return (
            <section
              key={task.id}
              data-testid={`inline-approval-${task.id}`}
              aria-label={`Approval required for ${task.title}`}
              className="rounded-[6px] border border-warning/40 bg-surface p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-warning">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>Approval required</span>
                  </div>
                  <h2 className="text-[14px] font-semibold text-fg leading-snug">
                    {task.title}
                  </h2>
                </div>
              </div>

              <TaskApprovalPreview task={task} defaultExpanded={true} />

              <div className="flex items-center gap-2 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  loading={isApprovingTask}
                  disabled={isApprovingTask || pendingUndo}
                  onClick={() => onApproveTask(task.id)}
                  data-testid={`inline-approve-btn-${task.id}`}
                >
                  Approve &amp; run
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isApprovingTask || pendingUndo}
                  onClick={() => onRejectTask(task)}
                  data-testid={`inline-reject-btn-${task.id}`}
                >
                  Reject
                </Button>
              </div>
            </section>
          );
        })}

        {/* Recent failed / interrupted / cancelled notices with Retry */}
        {attentionTasks.length > 0 && (
          <div className="space-y-2">
            {attentionTasks.slice(0, 2).map((task) => {
              const isFailed = task.status === 'failed';
              return (
                <div
                  key={task.id}
                  data-testid={`task-notice-${task.id}`}
                  className={cn(
                    'rounded-[6px] border px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12.5px]',
                    isFailed
                      ? 'border-error/30 bg-error-bg text-error-text'
                      : 'border-border-subtle bg-sidebar text-fg-secondary'
                  )}
                >
                  <div className="min-w-0">
                    <span className="font-medium text-fg">{task.title}</span>
                    <span className="ml-2 text-fg-muted">
                      ({task.status.replace('_', ' ')})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onInspectChanges(task.id)}
                    >
                      Changes
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<RotateCcw size={12} />}
                      onClick={() => onRetryTask(task.id)}
                    >
                      Retry
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
