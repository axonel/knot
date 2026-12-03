import React, { useState, useEffect, useCallback } from 'react';
import type {
  Session,
  Message,
  Task,
  EventItem,
  SessionStatus,
  MessageSender,
  TaskStatus,
} from '../../../shared/types.js';
import { StatusPill } from './StatusPill.js';
import {
  ArrowLeft,
  MessageSquare,
  ListTodo,
  Activity,
  Send,
  Plus,
  Play,
  Pause,
  CheckCircle2,
  Archive,
  ArchiveRestore,
  Clock,
  AlertCircle,
  X,
  User,
  Bot,
  Terminal,
} from 'lucide-react';
import { PageShell, MarkdownContent, CopyableMonoChip } from '../ui';

interface SessionDetailProps {
  sessionId: string;
  onBack: () => void;
  onSessionUpdated: () => void;
}

export const SessionDetail: React.FC<SessionDetailProps> = ({
  sessionId,
  onBack,
  onSessionUpdated,
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [activeTab, setActiveTab] = useState<'messages' | 'tasks' | 'events'>('messages');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New message form state
  const [msgSender, setMsgSender] = useState<MessageSender>('user');
  const [msgContent, setMsgContent] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  // New task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAgent, setTaskAgent] = useState('antigravity');
  const [isCreatingTask, setIsCreatingTask] = useState(false);

  // New event form state
  const [eventType, setEventType] = useState('checkpoint');
  const [eventActor, setEventActor] = useState('user');
  const [isRecordingEvent, setIsRecordingEvent] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [sess, msgList, taskList, eventList] = await Promise.all([
        window.knotApi?.sessions.get(sessionId),
        window.knotApi?.messages.list(sessionId, { limit: 100 }),
        window.knotApi?.tasks.list(sessionId),
        window.knotApi?.events.list(sessionId, { limit: 100 }),
      ]);

      setSession(sess || null);
      setMessages(msgList || []);
      setTasks(taskList || []);
      setEvents(eventList || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to load session details: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusTransition = async (targetStatus: SessionStatus) => {
    try {
      await window.knotApi?.sessions.updateStatus(sessionId, targetStatus);
      loadData();
      onSessionUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Status update failed: ${msg}`);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgContent.trim()) return;

    setIsSendingMsg(true);
    setError(null);

    try {
      await window.knotApi?.messages.append({
        sessionId,
        sender: msgSender,
        contentMarkdown: msgContent.trim(),
      });
      setMsgContent('');
      loadData();
      onSessionUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to send message: ${msg}`);
    } finally {
      setIsSendingMsg(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    setIsCreatingTask(true);
    setError(null);

    try {
      await window.knotApi?.tasks.create({
        sessionId,
        title: taskTitle.trim(),
        description: taskDesc.trim() || undefined,
        assignedTo: taskAgent.trim() || undefined,
      });
      setTaskTitle('');
      setTaskDesc('');
      loadData();
      onSessionUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to create task: ${msg}`);
    } finally {
      setIsCreatingTask(false);
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, status: TaskStatus) => {
    try {
      await window.knotApi?.tasks.updateStatus(taskId, status);
      loadData();
      onSessionUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to update task: ${msg}`);
    }
  };

  const handleRecordEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventType.trim()) return;

    setIsRecordingEvent(true);
    setError(null);

    try {
      await window.knotApi?.events.append({
        sessionId,
        eventType: eventType.trim(),
        actor: eventActor.trim(),
        data: { recordedFromUi: true, timestamp: new Date().toISOString() },
      });
      setEventType('checkpoint');
      loadData();
      onSessionUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to record event: ${msg}`);
    } finally {
      setIsRecordingEvent(false);
    }
  };

  const renderSenderIcon = (sender: MessageSender) => {
    switch (sender) {
      case 'user':
        return <User size={13} className="text-[#F4F4F5]" />;
      case 'chatgpt':
        return <Bot size={13} className="text-[#22C55E]" />;
      case 'antigravity':
        return <Bot size={13} className="text-[#FF6E42]" />;
      case 'system':
      default:
        return <Terminal size={13} className="text-[#A1A1AA]" />;
    }
  };

  if (isLoading && !session) {
    return (
      <PageShell title="Session Details" subtitle="Loading session records...">
        <div className="p-8 text-center text-xs text-[#71717A] font-mono rounded-xl border border-white/[0.06] bg-[#111113]">
          Loading session data...
        </div>
      </PageShell>
    );
  }

  if (!session) {
    return (
      <PageShell
        title="Session Details"
        subtitle="Session record unavailable"
        actions={
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
          >
            <ArrowLeft size={13} />
            <span>Return to Project</span>
          </button>
        }
      >
        <div className="p-8 text-center rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/[0.08]">
          <p className="text-xs text-[#EF4444]">Session not found.</p>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      title={session.title}
      subtitle={`Started ${session.startedAt ? new Date(session.startedAt).toLocaleDateString() : 'N/A'} · Last active ${new Date(session.lastActivityAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
      status={<StatusPill status={session.status} type="session" />}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.11] bg-[#16161A] hover:bg-[#1E1E24] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <ArrowLeft size={13} />
            <span>Back to Sessions</span>
          </button>

          {session.status === 'active' && (
            <>
              <button
                type="button"
                onClick={() => handleStatusTransition('paused')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#F59E0B]/[0.08] border border-[#F59E0B]/30 text-[#F59E0B] hover:bg-[#F59E0B]/[0.15] transition-colors cursor-pointer"
              >
                <Pause size={12} />
                <span>Pause</span>
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition('completed')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
              >
                <CheckCircle2 size={12} />
                <span>Complete</span>
              </button>
            </>
          )}

          {session.status === 'paused' && (
            <>
              <button
                type="button"
                onClick={() => handleStatusTransition('active')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#22C55E]/[0.12] border border-[#22C55E]/30 text-[#22C55E] hover:bg-[#22C55E]/20 transition-colors cursor-pointer"
              >
                <Play size={12} />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition('completed')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
              >
                <CheckCircle2 size={12} />
                <span>Complete</span>
              </button>
            </>
          )}

          {session.status === 'completed' && (
            <>
              <button
                type="button"
                onClick={() => handleStatusTransition('active')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
              >
                <Play size={12} />
                <span>Reopen</span>
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition('archived')}
                title="Archive session"
                className="p-1.5 rounded-lg bg-[#16161A] border border-white/[0.11] text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
              >
                <Archive size={13} />
              </button>
            </>
          )}

          {session.status === 'archived' && (
            <button
              type="button"
              onClick={() => handleStatusTransition('active')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
            >
              <ArchiveRestore size={12} />
              <span>Unarchive</span>
            </button>
          )}
        </div>
      }
    >
      {/* Session Metadata Strip + Segmented Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#111113] border border-white/[0.06]">
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#A1A1AA]">
          <CopyableMonoChip label="ID" value={session.id} displayValue={session.id.slice(0, 8)} />
          <span className="flex items-center gap-1 text-[#71717A] tabular-nums">
            <Clock size={12} />
            <span>
              Updated{' '}
              {new Date(session.lastActivityAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </span>
        </div>

        {/* Navigation Segmented Control */}
        <div className="inline-flex items-center rounded-lg bg-[#16161A] p-0.5 border border-white/[0.06] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
              activeTab === 'messages'
                ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <MessageSquare size={13} />
            <span>Messages ({messages.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
              activeTab === 'tasks'
                ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <ListTodo size={13} />
            <span>Tasks ({tasks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
              activeTab === 'events'
                ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <Activity size={13} />
            <span>Events ({events.length})</span>
          </button>
        </div>
      </div>

      {/* Global Error Banner */}
      {error && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-[#EF4444]/[0.12] border border-[#EF4444]/30 text-xs text-[#EF4444]">
          <AlertCircle size={15} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Tab 1: Messages View */}
      {activeTab === 'messages' && (
        <div className="space-y-4">
          <div className="space-y-2.5 min-h-[160px]">
            {messages.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#71717A] border border-dashed border-white/[0.11] rounded-xl bg-[#111113]">
                No messages recorded in this session yet. Use the prompt below to append a note or message.
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-4 rounded-xl border border-white/[0.06] bg-[#111113] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="p-1 rounded-md bg-[#16161A] border border-white/[0.06]">
                        {renderSenderIcon(msg.sender)}
                      </div>
                      <span className="font-semibold uppercase tracking-wider text-[11px] text-[#F4F4F5]">
                        {msg.sender}
                      </span>
                      <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                        #{msg.sequence}
                      </span>
                    </div>

                    <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="pl-7 max-w-[74ch]">
                    <MarkdownContent content={msg.contentMarkdown} />
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add Message Form */}
          <form
            onSubmit={handleSendMessage}
            className="p-4 rounded-xl border border-white/[0.06] bg-[#111113] space-y-3"
          >
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-[#F4F4F5]">Append Message / Test Note</span>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-[#A1A1AA]">Sender:</label>
                <select
                  value={msgSender}
                  onChange={(e) => setMsgSender(e.target.value as MessageSender)}
                  className="px-2.5 py-1 rounded-md bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] focus:border-[#FF6E42] focus:outline-hidden"
                >
                  <option value="user">User</option>
                  <option value="chatgpt">ChatGPT</option>
                  <option value="antigravity">Antigravity</option>
                  <option value="system">System</option>
                </select>
              </div>
            </div>

            <textarea
              rows={2}
              placeholder="Type message content or notes here..."
              value={msgContent}
              onChange={(e) => setMsgContent(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-hidden font-mono"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSendingMsg || !msgContent.trim()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FF6E42] text-[#09090B] hover:bg-[#ff825c] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Send size={13} />
                <span>{isSendingMsg ? 'Appending...' : 'Send Message'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Tasks View */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="space-y-2.5">
            {tasks.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#71717A] border border-dashed border-white/[0.11] rounded-xl bg-[#111113]">
                No tasks assigned to this session yet.
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className="p-3.5 rounded-xl border border-white/[0.06] bg-[#111113] flex items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                        {task.title}
                      </span>
                      <StatusPill status={task.status} type="task" />
                      {task.assignedTo && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#16161A] text-[#A1A1AA] border border-white/[0.06]">
                          @{task.assignedTo}
                        </span>
                      )}
                    </div>
                    {task.description && (
                      <p className="text-[11px] text-[#A1A1AA] truncate">{task.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {task.status !== 'running' && task.status !== 'succeeded' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateTaskStatus(task.id, 'running')}
                        className="px-2.5 py-1 rounded-md text-[11px] bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
                      >
                        Start
                      </button>
                    )}
                    {task.status !== 'succeeded' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateTaskStatus(task.id, 'succeeded')}
                        className="px-2.5 py-1 rounded-md text-[11px] bg-[#22C55E]/[0.12] border border-[#22C55E]/30 text-[#22C55E] hover:bg-[#22C55E]/20 transition-colors cursor-pointer"
                      >
                        Complete
                      </button>
                    )}
                    {task.status !== 'failed' && task.status !== 'succeeded' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateTaskStatus(task.id, 'failed')}
                        className="px-2.5 py-1 rounded-md text-[11px] bg-[#EF4444]/[0.12] border border-[#EF4444]/30 text-[#EF4444] hover:bg-[#EF4444]/20 transition-colors cursor-pointer"
                      >
                        Fail
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add Task Form */}
          <form
            onSubmit={handleCreateTask}
            className="p-4 rounded-xl border border-white/[0.06] bg-[#111113] space-y-3"
          >
            <div className="text-xs font-semibold text-[#F4F4F5]">Create Task</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Task title (e.g. Run test suite)"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-hidden"
              />
              <select
                value={taskAgent}
                onChange={(e) => setTaskAgent(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] focus:border-[#FF6E42] focus:outline-hidden"
              >
                <option value="antigravity">Assign: Antigravity</option>
                <option value="chatgpt">Assign: ChatGPT</option>
                <option value="knot">Assign: Knot Coordinator</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Task description (optional)"
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-hidden"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isCreatingTask || !taskTitle.trim()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FF6E42] text-[#09090B] hover:bg-[#ff825c] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Plus size={13} />
                <span>{isCreatingTask ? 'Adding...' : 'Add Task'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 3: Events View */}
      {activeTab === 'events' && (
        <div className="space-y-4">
          <div className="space-y-2 font-mono text-xs">
            {events.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#71717A] border border-dashed border-white/[0.11] rounded-xl bg-[#111113] font-sans">
                No telemetry events logged yet.
              </div>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-lg border border-white/[0.06] bg-[#111113] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#16161A] border border-white/[0.06] text-[#FF6E42] font-semibold uppercase shrink-0">
                      {ev.eventType}
                    </span>
                    <span className="text-[#A1A1AA] text-[11px] truncate">by {ev.actor}</span>
                  </div>

                  <span className="text-[11px] text-[#71717A] tabular-nums shrink-0">
                    {new Date(ev.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Record Event Form */}
          <form
            onSubmit={handleRecordEvent}
            className="p-3.5 rounded-xl border border-white/[0.06] bg-[#111113] flex items-center gap-3"
          >
            <input
              type="text"
              placeholder="Event type (e.g. handshake, checkpoint)"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-hidden font-mono"
            />
            <input
              type="text"
              placeholder="Actor"
              value={eventActor}
              onChange={(e) => setEventActor(e.target.value)}
              className="w-28 px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] focus:border-[#FF6E42] focus:outline-hidden font-mono"
            />
            <button
              type="submit"
              disabled={isRecordingEvent || !eventType.trim()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FF6E42] text-[#09090B] hover:bg-[#ff825c] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
            >
              <Plus size={13} />
              <span>Record</span>
            </button>
          </form>
        </div>
      )}
    </PageShell>
  );
};
