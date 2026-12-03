import React from 'react';
import { FolderGit2, Layers, ChevronDown } from 'lucide-react';
import type { Project, Session } from '@/shared/types.js';
import { cn } from '@/renderer/utils/cn.js';

export interface SessionSelectorProps {
  projects: Project[];
  sessions: Session[];
  selectedProjectId: string | null;
  selectedSessionId: string | null;
  onSelectProject: (projectId: string) => void;
  onSelectSession: (sessionId: string) => void;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  projectTestId?: string;
  sessionTestId?: string;
}

export const SessionSelector: React.FC<SessionSelectorProps> = ({
  projects,
  sessions,
  selectedProjectId,
  selectedSessionId,
  onSelectProject,
  onSelectSession,
  disabled = false,
  compact = false,
  className,
  projectTestId = 'project-selector',
  sessionTestId = 'session-selector',
}) => {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 select-none',
        className
      )}
    >
      {/* Project Picker */}
      <label
        className={cn(
          'relative flex items-center gap-2 rounded-md bg-[#16161A] border border-white/[0.11] hover:bg-[#1E1E24] transition-colors focus-within:border-white/[0.20] focus-within:ring-2 focus-within:ring-[#FF6E42]/50',
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5',
          disabled && 'opacity-50 pointer-events-none'
        )}
      >
        <FolderGit2 size={13} className="text-[#FF6E42] shrink-0" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717A] shrink-0">
          Project
        </span>
        <select
          value={selectedProjectId ?? ''}
          onChange={(e) => onSelectProject(e.target.value)}
          disabled={disabled || projects.length === 0}
          data-testid={projectTestId}
          aria-label="Select Project"
          className="appearance-none bg-transparent pr-5 text-[12px] font-medium text-[#F4F4F5] focus:outline-none cursor-pointer disabled:cursor-not-allowed max-w-[180px] truncate"
        >
          {projects.length === 0 ? (
            <option value="" className="bg-[#16161A] text-[#A1A1AA]">
              No projects
            </option>
          ) : (
            projects.map((project) => (
              <option
                key={project.id}
                value={project.id}
                className="bg-[#16161A] text-[#F4F4F5]"
              >
                {project.name}
              </option>
            ))
          )}
        </select>
        <ChevronDown
          size={12}
          className="text-[#71717A] pointer-events-none absolute right-2"
        />
      </label>

      {/* Session Picker */}
      <label
        className={cn(
          'relative flex items-center gap-2 rounded-md bg-[#16161A] border border-white/[0.11] hover:bg-[#1E1E24] transition-colors focus-within:border-white/[0.20] focus-within:ring-2 focus-within:ring-[#FF6E42]/50',
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5',
          (disabled || sessions.length === 0) && 'opacity-50'
        )}
      >
        <Layers size={13} className="text-[#A1A1AA] shrink-0" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717A] shrink-0">
          Session
        </span>
        <select
          value={selectedSessionId ?? ''}
          onChange={(e) => onSelectSession(e.target.value)}
          disabled={disabled || sessions.length === 0}
          data-testid={sessions.length > 0 ? sessionTestId : undefined}
          aria-label="Select Session"
          className="appearance-none bg-transparent pr-5 text-[12px] font-medium text-[#F4F4F5] focus:outline-none cursor-pointer disabled:cursor-not-allowed max-w-[220px] truncate"
        >
          {sessions.length === 0 ? (
            <option value="" className="bg-[#16161A] text-[#A1A1AA]">
              No sessions
            </option>
          ) : (
            sessions.map((session) => (
              <option
                key={session.id}
                value={session.id}
                className="bg-[#16161A] text-[#F4F4F5]"
              >
                {session.title} ({session.id.slice(0, 8)})
              </option>
            ))
          )}
        </select>
        <ChevronDown
          size={12}
          className="text-[#71717A] pointer-events-none absolute right-2"
        />
      </label>
    </div>
  );
};
