import React from 'react';
import { ChevronDown } from 'lucide-react';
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
}) => (
  <div className={cn('flex flex-wrap items-center gap-2 select-none', className)}>
    <label
      className={cn(
        'relative flex items-center gap-1.5 rounded-[6px] bg-surface border border-border hover:border-border-strong hover:bg-hover focus-within:border-accent',
        compact ? 'h-7 px-2' : 'h-8 px-2.5',
        disabled && 'opacity-45 pointer-events-none'
      )}
    >
      <span className="text-[11px] font-medium text-fg-muted shrink-0">Project</span>
      <select
        value={selectedProjectId ?? ''}
        onChange={(e) => onSelectProject(e.target.value)}
        disabled={disabled || projects.length === 0}
        data-testid={projectTestId}
        aria-label="Select Project"
        className="appearance-none bg-transparent pr-4 text-[12px] font-medium text-fg focus:outline-none cursor-pointer disabled:cursor-not-allowed max-w-[160px] truncate"
      >
        {projects.length === 0 ? (
          <option value="" className="bg-surface text-fg-secondary">
            No projects
          </option>
        ) : (
          projects.map((project) => (
            <option key={project.id} value={project.id} className="bg-surface text-fg">
              {project.name}
            </option>
          ))
        )}
      </select>
      <ChevronDown size={12} aria-hidden="true" className="text-fg-muted pointer-events-none absolute right-1.5" />
    </label>

    <label
      className={cn(
        'relative flex items-center gap-1.5 rounded-[6px] bg-surface border border-border hover:border-border-strong hover:bg-hover focus-within:border-accent',
        compact ? 'h-7 px-2' : 'h-8 px-2.5',
        (disabled || sessions.length === 0) && 'opacity-45'
      )}
    >
      <span className="text-[11px] font-medium text-fg-muted shrink-0">Session</span>
      <select
        value={selectedSessionId ?? ''}
        onChange={(e) => onSelectSession(e.target.value)}
        disabled={disabled || sessions.length === 0}
        data-testid={sessions.length > 0 ? sessionTestId : undefined}
        aria-label="Select Session"
        className="appearance-none bg-transparent pr-4 text-[12px] font-medium text-fg focus:outline-none cursor-pointer disabled:cursor-not-allowed max-w-[200px] truncate"
      >
        {sessions.length === 0 ? (
          <option value="" className="bg-surface text-fg-secondary">
            No sessions
          </option>
        ) : (
          sessions.map((session) => (
            <option key={session.id} value={session.id} className="bg-surface text-fg">
              {session.title} ({session.id.slice(0, 8)})
            </option>
          ))
        )}
      </select>
      <ChevronDown size={12} aria-hidden="true" className="text-fg-muted pointer-events-none absolute right-1.5" />
    </label>
  </div>
);
