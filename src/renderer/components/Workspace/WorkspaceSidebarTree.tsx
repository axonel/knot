import React, { useState } from 'react';
import {
  FolderGit2,
  MessageSquare,
  Plus,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ListTodo,
} from 'lucide-react';
import type { Project, Session, Task } from '../../../shared/types.js';

interface WorkspaceSidebarTreeProps {
  projects: Project[];
  sessionsByProject: Map<string, Session[]>;
  tasksBySession: Map<string, Task[]>;
  selectedProjectId: string | null;
  selectedSessionId: string | null;
  onSelectSession: (project: Project, session: Session) => void;
  onCreateProject: () => void;
  onCreateSession: (project: Project) => void;
  onCollapse?: () => void;
}

export const WorkspaceSidebarTree: React.FC<WorkspaceSidebarTreeProps> = ({
  projects,
  sessionsByProject,
  tasksBySession,
  selectedProjectId,
  selectedSessionId,
  onSelectSession,
  onCreateProject,
  onCreateSession,
  onCollapse,
}) => {
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(
    new Set(projects.map((p) => p.id))
  );
  const seenProjectsRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    setExpandedProjects((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const p of projects) {
        if (!seenProjectsRef.current.has(p.id)) {
          seenProjectsRef.current.add(p.id);
          next.add(p.id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [projects]);

  const toggleExpand = (projectId: string) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) {
        next.delete(projectId);
      } else {
        next.add(projectId);
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#111113] p-3 space-y-3 select-none">
      {/* Header & Quick Create */}
      <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#71717A]">
          Projects &amp; Sessions
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCreateProject}
            title="Create New Project"
            className="px-2 py-1 rounded bg-[#16161A] hover:bg-[#1E1E24] text-[#F4F4F5] transition-colors text-xs flex items-center gap-1 cursor-pointer border border-white/[0.06]"
          >
            <Plus size={12} />
            <span className="text-[10px] font-mono pr-0.5">Project</span>
          </button>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title="Collapse Projects Panel"
              aria-label="Collapse Projects Panel"
              className="p-1 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Projects List */}
      <div className="flex-1 overflow-y-auto space-y-2">
        {projects.length === 0 ? (
          <div className="text-center py-6 text-[#71717A] text-xs">
            <p>No projects yet.</p>
            <button
              type="button"
              onClick={onCreateProject}
              className="mt-2 px-2.5 py-1 rounded bg-[#16161A] hover:bg-[#1E1E24] text-[#F4F4F5] text-xs font-medium border border-white/[0.11] transition-colors cursor-pointer"
            >
              Create First Project
            </button>
          </div>
        ) : (
          projects.map((project) => {
            const isExpanded = expandedProjects.has(project.id);
            const isSelected = selectedProjectId === project.id;
            const sessions = sessionsByProject.get(project.id) || [];

            return (
              <div key={project.id} className="space-y-1">
                {/* Project Item */}
                <div
                  className={`flex items-center justify-between px-2 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#1E1E24] text-[#F4F4F5]'
                      : 'text-[#A1A1AA] hover:bg-[#16161A] hover:text-[#F4F4F5]'
                  }`}
                  onClick={() => toggleExpand(project.id)}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isExpanded ? (
                      <ChevronDown size={14} className="text-[#A1A1AA] shrink-0" />
                    ) : (
                      <ChevronRight size={14} className="text-[#71717A] shrink-0" />
                    )}
                    <FolderGit2
                      size={14}
                      className={isSelected ? 'text-[#FF6E42] shrink-0' : 'text-[#A1A1AA] shrink-0'}
                    />
                    <span className="truncate">{project.name}</span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCreateSession(project);
                    }}
                    title="Add session to project"
                    className="p-1 rounded hover:bg-[#1E1E24] text-[#71717A] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    <Plus size={12} />
                  </button>
                </div>

                {/* Sessions Sub-Tree */}
                {isExpanded && (
                  <div className="pl-3 space-y-0.5 border-l border-white/[0.06] ml-2.5">
                    {sessions.length === 0 ? (
                      <div className="py-1 px-2 text-[11px] text-[#71717A] italic">
                        No sessions yet.
                      </div>
                    ) : (
                      sessions.map((session) => {
                        const isSessionSelected = selectedSessionId === session.id;
                        const tasks = tasksBySession.get(session.id) || [];
                        const pendingTasks = tasks.filter((t) =>
                          ['queued', 'awaiting_approval', 'running'].includes(t.status)
                        );

                        return (
                          <div
                            key={session.id}
                            onClick={() => onSelectSession(project, session)}
                            className={`flex items-center justify-between px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
                              isSessionSelected
                                ? 'bg-[#1E1E24] text-[#F4F4F5] font-medium border-l-2 border-[#FF6E42]'
                                : 'text-[#A1A1AA] hover:bg-[#16161A] hover:text-[#F4F4F5]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <MessageSquare size={12} className="shrink-0 text-current opacity-70" />
                              <span className="truncate">{session.title}</span>
                            </div>

                            {pendingTasks.length > 0 && (
                              <span
                                title={`${pendingTasks.length} pending task(s)`}
                                className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded-full font-medium bg-[#F59E0B]/[0.12] text-[#F59E0B] border border-[#F59E0B]/20 tabular-nums shrink-0"
                              >
                                <ListTodo size={9} />
                                {pendingTasks.length}
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
