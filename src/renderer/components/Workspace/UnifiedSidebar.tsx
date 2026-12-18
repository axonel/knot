import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Archive,
  FolderCog,
  Pencil,
  Pause,
  Play,
  Check,
} from 'lucide-react';
import type { Project, Session, SessionStatus, Task } from '../../../shared/types.js';
import { DropdownMenu, IconButton, SearchInput } from '../ui';
import { cn } from '@/renderer/utils/cn.js';

export interface UnifiedSidebarProps {
  projects: Project[];
  sessionsByProject: Map<string, Session[]>;
  tasksBySession: Map<string, Task[]>;
  selectedProjectId: string | null;
  selectedSessionId: string | null;
  isSettingsView: boolean;
  width: number;
  searchOpen: boolean;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onToggleSearch: (open: boolean) => void;
  onResizeStart: (clientX: number) => void;
  onSelectSession: (project: Project, session: Session) => void;
  onCreateProject: () => void;
  onEditProject?: (project: Project) => void;
  onCreateSession: (project: Project) => void;
  onRenameSession?: (project: Project, session: Session) => void;
  onUpdateSessionStatus?: (session: Session, status: SessionStatus) => void;
  onArchiveSession?: (project: Project, session: Session) => void;
  onArchiveProject: (project: Project) => void;
  onManageProjects: () => void;
  onOpenSettings: () => void;
}

/**
 * Unified single sidebar combining Projects, grouped Sessions, quick actions, and Settings.
 */
export const UnifiedSidebar: React.FC<UnifiedSidebarProps> = ({
  projects,
  sessionsByProject,
  tasksBySession,
  selectedProjectId,
  selectedSessionId,
  isSettingsView,
  width,
  searchOpen,
  searchInputRef,
  onToggleSearch,
  onResizeStart,
  onSelectSession,
  onCreateProject,
  onEditProject,
  onCreateSession,
  onRenameSession,
  onUpdateSessionStatus,
  onArchiveSession,
  onArchiveProject,
  onManageProjects,
  onOpenSettings,
}) => {
  const [query, setQuery] = useState('');
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(
    () => new Set(projects.map((p) => p.id))
  );
  const seenProjectsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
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
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      return next;
    });
  };

  const normalizedQuery = query.trim().toLowerCase();
  const visibleProjects = projects.filter((p) => {
    if (!normalizedQuery) return true;
    if (p.name.toLowerCase().includes(normalizedQuery)) return true;
    const sessions = sessionsByProject.get(p.id) || [];
    return sessions.some((s) => s.title.toLowerCase().includes(normalizedQuery));
  });

  return (
    <aside
      data-testid="unified-sidebar"
      style={{ width }}
      className="relative bg-sidebar border-r border-border-subtle flex flex-col shrink-0 select-none h-full"
    >
      {/* Top Projects Header */}
      <div className="px-3 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
        <span className="text-[12px] font-medium text-fg-secondary">Projects</span>
        <div className="flex items-center gap-0.5">
          {projects.length > 0 && (
            <IconButton
              label="Search projects and sessions (Ctrl+K)"
              size="sm"
              active={searchOpen}
              onClick={() => {
                onToggleSearch(!searchOpen);
                if (searchOpen) setQuery('');
              }}
              data-testid="sidebar-search-toggle"
            >
              <Search size={13} />
            </IconButton>
          )}
          <IconButton
            label="Add project"
            size="sm"
            onClick={onCreateProject}
            data-testid="sidebar-add-project-btn"
          >
            <Plus size={14} />
          </IconButton>
        </div>
      </div>

      {/* Collapsible Search */}
      {searchOpen && (
        <div className="px-2.5 pb-2 shrink-0">
          <SearchInput
            ref={searchInputRef}
            aria-label="Search projects and sessions"
            placeholder="Filter…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            className="h-7 text-[12px]"
          />
        </div>
      )}

      {/* Project & Session Tree */}
      <nav
        aria-label="Projects and sessions"
        className="flex-1 overflow-y-auto px-2 pb-2 space-y-1 min-h-0"
      >
        {visibleProjects.length === 0 ? (
          <div className="px-2 py-4 text-[12px] text-fg-muted space-y-2">
            <p>{normalizedQuery ? 'No matches.' : 'No projects yet.'}</p>
            {!normalizedQuery && (
              <button
                type="button"
                onClick={onCreateProject}
                className="text-fg hover:text-accent cursor-pointer font-medium"
              >
                + Add project
              </button>
            )}
          </div>
        ) : (
          visibleProjects.map((project) => {
            const isExpanded = normalizedQuery.length > 0 || expandedProjects.has(project.id);
            const allSessions = sessionsByProject.get(project.id) || [];
            const sessions = normalizedQuery
              ? allSessions.filter(
                  (s) =>
                    s.title.toLowerCase().includes(normalizedQuery) ||
                    project.name.toLowerCase().includes(normalizedQuery)
                )
              : allSessions;

            return (
              <div key={project.id} className="space-y-0.5">
                <div className="group flex items-center justify-between gap-1 rounded-[5px] hover:bg-hover pr-1">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpand(project.id)}
                    className="flex-1 min-w-0 flex items-center gap-1.5 h-7 px-1.5 text-[13px] font-medium text-fg cursor-pointer text-left"
                  >
                    {isExpanded ? (
                      <ChevronDown size={13} className="text-fg-muted shrink-0" />
                    ) : (
                      <ChevronRight size={13} className="text-fg-muted shrink-0" />
                    )}
                    <Folder size={13} className="text-fg-secondary shrink-0" />
                    <span className="truncate">{project.name}</span>
                  </button>

                  <DropdownMenu
                    align="right"
                    trigger={({ toggle, ...triggerProps }) => (
                      <button
                        type="button"
                        {...triggerProps}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle();
                        }}
                        aria-label={`Project actions for ${project.name}`}
                        className="p-1 rounded-[4px] text-fg-muted hover:text-fg opacity-0 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                      >
                        <MoreHorizontal size={13} />
                      </button>
                    )}
                    items={[
                      {
                        id: 'new-session',
                        label: 'New session',
                        icon: <Plus size={12} />,
                        onSelect: () => onCreateSession(project),
                      },
                      ...(onEditProject
                        ? [
                            {
                              id: 'edit-project',
                              label: 'Edit project',
                              icon: <Pencil size={12} />,
                              onSelect: () => onEditProject(project),
                            },
                          ]
                        : []),
                      {
                        id: 'manage',
                        label: 'Manage projects',
                        icon: <FolderCog size={12} />,
                        onSelect: onManageProjects,
                      },
                      {
                        id: 'archive',
                        label: 'Archive project',
                        icon: <Archive size={12} />,
                        danger: true,
                        onSelect: () => onArchiveProject(project),
                      },
                    ]}
                  />
                </div>

                {isExpanded && (
                  <div className="space-y-0.5 pl-4">
                    {sessions.map((session) => {
                      const isActive =
                        !isSettingsView &&
                        selectedProjectId === project.id &&
                        selectedSessionId === session.id;
                      const tasks = tasksBySession.get(session.id) || [];
                      const hasApproval = tasks.some((t) => t.status === 'awaiting_approval');
                      const hasRunning = tasks.some((t) => t.status === 'running');

                      return (
                        <div
                          key={session.id}
                          className={cn(
                            'group flex items-center gap-0.5 rounded-[5px] pr-1',
                            isActive
                              ? 'bg-selected text-fg font-medium'
                              : 'text-fg-secondary hover:bg-hover hover:text-fg'
                          )}
                        >
                          <button
                            type="button"
                            data-testid={`sidebar-session-${session.id}`}
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => onSelectSession(project, session)}
                            className="flex-1 min-w-0 h-7 px-2 flex items-center justify-between gap-2 text-[13px] cursor-pointer text-left"
                          >
                            <span className="truncate">{session.title}</span>
                            {hasApproval ? (
                              <span
                                title="Approval pending"
                                aria-label="Approval pending"
                                className="h-1.5 w-1.5 rounded-full bg-warning shrink-0"
                              />
                            ) : hasRunning ? (
                              <span
                                title="Task running"
                                aria-label="Task running"
                                className="h-1.5 w-1.5 rounded-full bg-success shrink-0"
                              />
                            ) : null}
                          </button>

                          {(onRenameSession || onUpdateSessionStatus || onArchiveSession) && (
                            <DropdownMenu
                              align="right"
                              trigger={({ toggle, ...triggerProps }) => (
                                <button
                                  type="button"
                                  {...triggerProps}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggle();
                                  }}
                                  aria-label={`Session actions for ${session.title}`}
                                  data-testid={`sidebar-session-menu-${session.id}`}
                                  className="p-1 rounded-[4px] text-fg-muted hover:text-fg opacity-0 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer shrink-0"
                                >
                                  <MoreHorizontal size={12} />
                                </button>
                              )}
                              items={[
                                ...(onRenameSession
                                  ? [
                                      {
                                        id: 'rename',
                                        label: 'Rename session',
                                        icon: <Pencil size={12} />,
                                        onSelect: () => onRenameSession(project, session),
                                      },
                                    ]
                                  : []),
                                ...(onUpdateSessionStatus && session.status === 'active'
                                  ? [
                                      {
                                        id: 'pause',
                                        label: 'Pause session',
                                        icon: <Pause size={12} />,
                                        onSelect: () => onUpdateSessionStatus(session, 'paused'),
                                      },
                                    ]
                                  : []),
                                ...(onUpdateSessionStatus && session.status === 'paused'
                                  ? [
                                      {
                                        id: 'resume',
                                        label: 'Resume session',
                                        icon: <Play size={12} />,
                                        onSelect: () => onUpdateSessionStatus(session, 'active'),
                                      },
                                    ]
                                  : []),
                                ...(onUpdateSessionStatus &&
                                (session.status === 'active' || session.status === 'paused')
                                  ? [
                                      {
                                        id: 'complete',
                                        label: 'Mark completed',
                                        icon: <Check size={12} />,
                                        onSelect: () => onUpdateSessionStatus(session, 'completed'),
                                      },
                                    ]
                                  : []),
                                ...(onArchiveSession && session.status !== 'archived'
                                  ? [
                                      {
                                        id: 'archive',
                                        label: 'Archive session',
                                        icon: <Archive size={12} />,
                                        danger: true,
                                        onSelect: () => onArchiveSession(project, session),
                                      },
                                    ]
                                  : []),
                              ]}
                            />
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      data-testid={`sidebar-new-session-${project.id}`}
                      onClick={() => onCreateSession(project)}
                      className="w-full h-7 px-2 rounded-[5px] flex items-center gap-1.5 text-[12px] text-fg-muted hover:text-fg hover:bg-hover cursor-pointer"
                    >
                      <Plus size={12} />
                      <span>New session</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>

      {/* Pinned Footer: Settings */}
      <div className="p-2 border-t border-border-subtle shrink-0">
        <button
          type="button"
          data-testid="sidebar-settings-btn"
          aria-current={isSettingsView ? 'page' : undefined}
          onClick={onOpenSettings}
          className={cn(
            'w-full h-8 px-2 rounded-[6px] flex items-center gap-2 text-[13px] font-medium cursor-pointer',
            isSettingsView
              ? 'bg-selected text-fg'
              : 'text-fg-secondary hover:bg-hover hover:text-fg'
          )}
        >
          <Settings size={14} className="shrink-0" />
          <span>Settings</span>
        </button>
      </div>

      {/* Drag Resize Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        onMouseDown={(e) => {
          e.preventDefault();
          onResizeStart(e.clientX);
        }}
        className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-accent/50 active:bg-accent"
      />
    </aside>
  );
};
