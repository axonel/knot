import React, { useState, useEffect, useCallback } from 'react';
import { Archive, ChevronDown, ChevronRight, Folder, Pencil, Plus, RotateCcw } from 'lucide-react';
import type { Project, Session, SessionStatus } from '../../../shared/types.js';
import { Badge, Button, Checkbox, ErrorBanner, StatusIndicator } from '../ui';

export interface ProjectsSettingsSectionProps {
  selectedProjectId: string | null;
  selectedSessionId: string | null;
  onOpenSession: (project: Project, session: Session) => void;
  onNewProject: () => void;
  onEditProject: (project: Project) => void;
  onArchiveProject: (project: Project) => void;
  onUnarchiveProject: (project: Project) => Promise<void>;
  onNewSession: (project: Project) => void;
  onRenameSession: (project: Project, session: Session) => void;
  onUpdateSessionStatus: (session: Session, nextStatus: SessionStatus) => Promise<void>;
}

export const ProjectsSettingsSection: React.FC<ProjectsSettingsSectionProps> = ({
  selectedProjectId,
  selectedSessionId,
  onOpenSession,
  onNewProject,
  onEditProject,
  onArchiveProject,
  onUnarchiveProject,
  onNewSession,
  onRenameSession,
  onUpdateSessionStatus,
}) => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessionsMap, setSessionsMap] = useState<Map<string, Session[]>>(new Map());
  const [expandedProjectIds, setExpandedProjectIds] = useState<Set<string>>(() =>
    selectedProjectId ? new Set([selectedProjectId]) : new Set()
  );
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!window.knotApi?.projects?.list) return;
    setLoading(true);
    setError(null);
    try {
      const list = await window.knotApi.projects.list(showArchived);
      setProjects(list);
      const map = new Map<string, Session[]>();
      for (const p of list) {
        const sList = await window.knotApi.sessions.list(p.id, showArchived);
        map.set(p.id, sList);
      }
      setSessionsMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const toggleProject = (id: string) => {
    setExpandedProjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6" data-testid="settings-section-projects">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-semibold text-fg leading-snug">Projects &amp; Sessions</h2>
          <p className="text-[13px] text-fg-secondary mt-1">
            Manage local repository paths, trust defaults, and archived projects or sessions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Checkbox
            checked={showArchived}
            onCheckedChange={setShowArchived}
            label="Show archived"
          />
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus size={13} />}
            onClick={onNewProject}
            data-testid="settings-new-project-btn"
          >
            New project
          </Button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {projects.length === 0 && !loading ? (
        <div className="border-t border-b border-border-subtle py-6 text-[13px] text-fg-secondary">
          No projects added yet. Add a local folder to start collaborating.
        </div>
      ) : (
        <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
          {projects.map((project) => {
            const expanded = expandedProjectIds.has(project.id);
            const sessions = sessionsMap.get(project.id) || [];
            const isArchived = Boolean(project.archivedAt);

            return (
              <div key={project.id} className="py-3.5 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleProject(project.id)}
                    aria-expanded={expanded}
                    className="flex items-start gap-2 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <span className="mt-0.5 text-fg-muted shrink-0">
                      {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                    <Folder size={14} className="mt-0.5 text-fg-secondary shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14px] font-medium text-fg">{project.name}</span>
                        <Badge variant={project.trustPolicy === 'trusted' ? 'warning' : 'neutral'}>
                          {project.trustPolicy === 'trusted' ? 'Trusted' : 'Approval required'}
                        </Badge>
                        {isArchived && <Badge variant="neutral">Archived</Badge>}
                      </div>
                      <div className="text-[12px] font-mono text-fg-muted truncate mt-0.5">
                        {project.repositoryPath || 'No local repository path'}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isArchived && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Pencil size={12} />}
                          onClick={() => onEditProject(project)}
                          data-testid={`edit-project-btn-${project.id}`}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Plus size={12} />}
                          onClick={() => onNewSession(project)}
                        >
                          New session
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Archive size={12} />}
                          onClick={() => onArchiveProject(project)}
                          data-testid={`archive-project-btn-${project.id}`}
                        >
                          Archive
                        </Button>
                      </>
                    )}
                    {isArchived && (
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<RotateCcw size={12} />}
                        onClick={() => void onUnarchiveProject(project).then(loadAll)}
                        data-testid={`restore-project-btn-${project.id}`}
                      >
                        Restore
                      </Button>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="pl-6 space-y-1.5">
                    {sessions.length === 0 ? (
                      <div className="text-[12px] text-fg-muted py-1">No sessions in this project.</div>
                    ) : (
                      sessions.map((sess) => (
                        <div
                          key={sess.id}
                          className="rounded-[6px] border border-border-subtle bg-sidebar px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <StatusIndicator
                              status={sess.status}
                              tone={
                                sess.status === 'active'
                                  ? 'success'
                                  : sess.status === 'paused'
                                  ? 'warning'
                                  : 'neutral'
                              }
                              label={
                                sess.status === 'active'
                                  ? 'Active'
                                  : sess.status === 'paused'
                                  ? 'Paused'
                                  : sess.status === 'completed'
                                  ? 'Completed'
                                  : 'Archived'
                              }
                            />
                            <span className="font-medium text-fg truncate">{sess.title}</span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {sess.status !== 'archived' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onOpenSession(project, sess)}
                              >
                                {sess.id === selectedSessionId ? 'Current' : 'Open'}
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onRenameSession(project, sess)}
                              data-testid={`rename-session-btn-${sess.id}`}
                            >
                              Rename
                            </Button>
                            {sess.status === 'active' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void onUpdateSessionStatus(sess, 'paused').then(loadAll)}
                              >
                                Pause
                              </Button>
                            )}
                            {sess.status === 'paused' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void onUpdateSessionStatus(sess, 'active').then(loadAll)}
                              >
                                Resume
                              </Button>
                            )}
                            {(sess.status === 'active' || sess.status === 'paused') && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void onUpdateSessionStatus(sess, 'completed').then(loadAll)}
                              >
                                Complete
                              </Button>
                            )}
                            {sess.status !== 'archived' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void onUpdateSessionStatus(sess, 'archived').then(loadAll)}
                              >
                                Archive
                              </Button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
