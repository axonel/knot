import React, { useState, useEffect, useCallback } from 'react';
import type { Project, Session, SessionStatus } from '../../../shared/types.js';
import { StatusPill } from './StatusPill.js';
import {
  ArrowLeft,
  Plus,
  Play,
  Pause,
  CheckCircle2,
  Archive,
  ArchiveRestore,
  Clock,
  FolderOpen,
  ExternalLink,
  MessageSquare,
  AlertCircle,
  X,
} from 'lucide-react';
import { PageShell, Checkbox, StatusBadge, CopyableMonoChip } from '../ui';

interface ProjectDetailProps {
  project: Project;
  onBack: () => void;
  onSelectSession: (sessionId: string) => void;
  onProjectUpdated: () => void;
}

export const ProjectDetail: React.FC<ProjectDetailProps> = ({
  project,
  onBack,
  onSelectSession,
  onProjectUpdated,
}) => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sessionTitle, setSessionTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSessions = useCallback(async () => {
    try {
      setIsLoading(true);
      const list = await window.knotApi?.sessions.list(project.id, includeArchived);
      setSessions(list || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to load sessions: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  }, [project.id, includeArchived]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const defaultTitle = `Session ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const titleToUse = sessionTitle.trim() || defaultTitle;

    setIsSubmitting(true);
    setError(null);

    try {
      const created = await window.knotApi?.sessions.create({
        projectId: project.id,
        title: titleToUse,
      });

      setSessionTitle('');
      setIsModalOpen(false);
      fetchSessions();
      onProjectUpdated();
      if (created) {
        onSelectSession(created.id);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to create session: ${msg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusTransition = async (
    e: React.MouseEvent,
    sessionId: string,
    targetStatus: SessionStatus
  ) => {
    e.stopPropagation();
    try {
      await window.knotApi?.sessions.updateStatus(sessionId, targetStatus);
      fetchSessions();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`State transition failed: ${msg}`);
    }
  };

  const handleToggleArchiveProject = async () => {
    try {
      if (project.archivedAt) {
        await window.knotApi?.projects.unarchive(project.id);
      } else {
        await window.knotApi?.projects.archive(project.id);
      }
      onProjectUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to update project: ${msg}`);
    }
  };

  return (
    <PageShell
      title={project.name}
      subtitle="Independent execution threads, agent discussions, and task states."
      status={
        project.archivedAt ? (
          <StatusBadge status="stopped" label="Archived" />
        ) : (
          <StatusBadge status="live" label={`${sessions.length} ${sessions.length === 1 ? 'Session' : 'Sessions'}`} />
        )
      }
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.11] bg-[#16161A] hover:bg-[#1E1E24] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <ArrowLeft size={13} />
            <span>All Projects</span>
          </button>

          <button
            type="button"
            onClick={handleToggleArchiveProject}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.11] bg-[#16161A] hover:bg-[#1E1E24] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            {project.archivedAt ? <ArchiveRestore size={13} /> : <Archive size={13} />}
            <span>{project.archivedAt ? 'Unarchive' : 'Archive'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsModalOpen(true);
            }}
            data-testid="new-session-btn"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FF6E42] text-[#09090B] hover:bg-[#ff825c] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42]"
          >
            <Plus size={14} />
            <span>New Session</span>
          </button>
        </div>
      }
    >
      {/* Repository Metadata Strip */}
      {(project.repositoryPath || project.repositoryRemote) && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-lg bg-[#111113] border border-white/[0.06] text-xs font-mono">
          {project.repositoryPath && (
            <div className="flex items-center gap-2 min-w-0">
              <FolderOpen size={13} className="text-[#71717A] shrink-0" />
              <CopyableMonoChip value={project.repositoryPath} maxWidthClass="max-w-[340px]" />
            </div>
          )}
          {project.repositoryRemote && (
            <div className="flex items-center gap-2 min-w-0 text-[#A1A1AA]">
              <ExternalLink size={13} className="text-[#71717A] shrink-0" />
              <span className="truncate">{project.repositoryRemote}</span>
            </div>
          )}
        </div>
      )}

      {/* Sessions Section Bar */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F4F4F5]">Agent Sessions</h2>
          <p className="text-xs text-[#A1A1AA]">
            Select a session to inspect messages, background tasks, and runtime events.
          </p>
        </div>

        <Checkbox
          checked={includeArchived}
          onCheckedChange={setIncludeArchived}
          label="Show archived"
        />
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

      {/* Sessions List */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-[#71717A] font-mono rounded-xl border border-white/[0.06] bg-[#111113]">
          Loading sessions...
        </div>
      ) : sessions.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-dashed border-white/[0.11] bg-[#111113] space-y-3">
          <div className="w-10 h-10 mx-auto rounded-lg bg-[#16161A] border border-white/[0.06] flex items-center justify-center text-[#A1A1AA]">
            <MessageSquare size={18} />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">No sessions yet</h3>
            <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto">
              Create a new session to record conversations, tasks, and telemetry for this project.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Create Session</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sessions.map((session) => (
            <div
              key={session.id}
              onClick={() => onSelectSession(session.id)}
              className="group p-4 rounded-xl border border-white/[0.06] bg-[#111113] hover:bg-[#16161A] hover:border-white/[0.14] transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-sm font-semibold text-[#F4F4F5] truncate">
                    {session.title}
                  </h3>
                  <StatusPill status={session.status} type="session" />
                </div>

                <div className="flex items-center gap-4 text-xs text-[#71717A] font-mono tabular-nums">
                  <span className="flex items-center gap-1">
                    <Clock size={12} />
                    <span>
                      Last active{' '}
                      {new Date(session.lastActivityAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                  <span>Created {new Date(session.createdAt).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Status Actions */}
              <div className="flex items-center gap-2 shrink-0">
                {session.status === 'active' && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => handleStatusTransition(e, session.id, 'paused')}
                      title="Pause Session"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-[#F59E0B]/[0.08] border border-[#F59E0B]/30 text-[#F59E0B] hover:bg-[#F59E0B]/[0.15] transition-colors cursor-pointer"
                    >
                      <Pause size={12} />
                      <span>Pause</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleStatusTransition(e, session.id, 'completed')}
                      title="Mark Completed"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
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
                      onClick={(e) => handleStatusTransition(e, session.id, 'active')}
                      title="Resume Session"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-[#22C55E]/[0.12] border border-[#22C55E]/30 text-[#22C55E] hover:bg-[#22C55E]/20 transition-colors cursor-pointer"
                    >
                      <Play size={12} />
                      <span>Resume</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleStatusTransition(e, session.id, 'completed')}
                      title="Mark Completed"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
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
                      onClick={(e) => handleStatusTransition(e, session.id, 'active')}
                      title="Reopen Session"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
                    >
                      <Play size={12} />
                      <span>Reopen</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleStatusTransition(e, session.id, 'archived')}
                      title="Archive Session"
                      className="p-1.5 rounded-lg text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
                    >
                      <Archive size={13} />
                    </button>
                  </>
                )}

                {session.status === 'archived' && (
                  <button
                    type="button"
                    onClick={(e) => handleStatusTransition(e, session.id, 'active')}
                    title="Unarchive Session"
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
                  >
                    <ArchiveRestore size={12} />
                    <span>Unarchive</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Session Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111113] border border-white/[0.11] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F4F5]">
                <MessageSquare size={16} className="text-[#FF6E42]" />
                <span>New Agent Session</span>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#71717A] hover:text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateSession} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Session Title
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. Implement SQLite storage (optional)"
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-hidden"
                />
                <p className="text-[11px] text-[#71717A] mt-1.5">
                  Leave empty to generate a default timestamped session title.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#16161A] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FF6E42] text-[#09090B] hover:bg-[#ff825c] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSubmitting ? 'Creating...' : 'Create Session'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageShell>
  );
};
