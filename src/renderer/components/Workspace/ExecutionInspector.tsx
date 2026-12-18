import React, { useState, useEffect } from 'react';
import { X, GitBranch, Maximize2 } from 'lucide-react';
import type { Project, Session, Task, GitRepoStatusResult } from '../../../shared/types.js';
import { Dialog, IconButton, Tabs, Button } from '../ui';
import { AntigravityExecutionPanel } from './AntigravityExecutionPanel.js';
import { ContextVaultPanel } from './ContextVaultPanel.js';
import { UnifiedTimelinePanel } from './UnifiedTimelinePanel.js';
import { GitDiffViewer } from './GitDiffViewer.js';
import type { PendingTaskAction } from '../../hooks/useTaskUndoManager.js';

export type InspectorTab = 'tasks' | 'changes' | 'context' | 'activity';

export interface ExecutionInspectorProps {
  open: boolean;
  tab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onClose: () => void;
  project: Project | null;
  session: Session | null;
  tasks: Task[];
  selectedTaskId: string | null;
  onSelectTaskId: (taskId: string | null) => void;
  unresolvedConflictsCount: number;
  selectedTimelineTaskId: string | null;
  onRefresh: () => void;
  onRegisterApproveHandler?: (handler: ((taskId: string) => Promise<void>) | null) => void;
  scheduleUndoAction?: (task: Task, actionType: 'cancel' | 'reject') => void;
  undoAction?: (taskId: string) => void;
  isTaskPending?: (taskId: string) => boolean;
  getPendingAction?: (taskId: string) => PendingTaskAction | undefined;
}

/**
 * Optional collapsible right-side inspector hosting Tasks, Changes, Context, and Activity.
 */
export const ExecutionInspector: React.FC<ExecutionInspectorProps> = ({
  open,
  tab,
  onTabChange,
  onClose,
  project,
  session,
  tasks,
  selectedTaskId,
  onSelectTaskId,
  unresolvedConflictsCount,
  selectedTimelineTaskId,
  onRefresh,
  onRegisterApproveHandler,
  scheduleUndoAction,
  undoAction,
  isTaskPending,
  getPendingAction,
}) => {
  const [repoStatus, setRepoStatus] = useState<GitRepoStatusResult | null>(null);
  const [expandedContext, setExpandedContext] = useState(false);
  const [diffModalTaskId, setDiffModalTaskId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || tab !== 'changes' || !project || !window.knotApi?.git?.getRepoStatus) {
      return;
    }
    window.knotApi.git
      .getRepoStatus(project.id)
      .then(setRepoStatus)
      .catch(() => setRepoStatus(null));
  }, [open, tab, project?.id]);

  if (!open) return null;

  const activeTaskCount = tasks.filter((t) =>
    ['queued', 'awaiting_approval', 'approved', 'running'].includes(t.status)
  ).length;

  return (
    <>
      <aside
        data-testid="execution-inspector"
        aria-label="Execution inspector"
        className="w-[360px] xl:w-[400px] max-w-[90vw] bg-sidebar border-l border-border-subtle flex flex-col shrink-0 h-full overflow-hidden z-20"
      >
        {/* Tab Bar + Close */}
        <div className="px-3 flex items-center justify-between gap-2 border-b border-border-subtle shrink-0">
          <Tabs<InspectorTab>
            aria-label="Inspector sections"
            value={tab}
            onChange={onTabChange}
            className="border-b-0 flex-1 min-w-0"
            items={[
              { id: 'tasks', label: 'Tasks', count: activeTaskCount || undefined, testId: 'inspector-tab-tasks' },
              { id: 'changes', label: 'Changes', testId: 'inspector-tab-changes' },
              { id: 'context', label: 'Context', count: unresolvedConflictsCount || undefined, testId: 'inspector-tab-context' },
              { id: 'activity', label: 'Activity', testId: 'inspector-tab-activity' },
            ]}
          />
          <IconButton label="Close inspector" size="sm" onClick={onClose} data-testid="close-inspector-btn">
            <X size={14} />
          </IconButton>
        </div>

        {/* Active Inspector Section */}
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {tab === 'tasks' && (
            <AntigravityExecutionPanel
              session={session}
              onRefresh={onRefresh}
              selectedTaskId={selectedTaskId}
              onSelectTaskId={onSelectTaskId}
              onRegisterApproveHandler={onRegisterApproveHandler}
              scheduleUndoAction={scheduleUndoAction}
              undoAction={undoAction}
              isTaskPending={isTaskPending}
              getPendingAction={getPendingAction}
            />
          )}

          {tab === 'changes' && (
            <div data-testid="git-changes-inspector" className="flex-1 overflow-y-auto p-3 space-y-3">
              <div className="rounded-[6px] border border-border-subtle bg-surface p-3 space-y-1.5 text-[12px]">
                <div className="flex items-center gap-2 font-medium text-fg">
                  <GitBranch size={13} className="text-fg-secondary shrink-0" />
                  <span className="truncate font-mono">
                    {repoStatus?.branch || (repoStatus ? 'HEAD detached' : 'Inspecting…')}
                  </span>
                </div>
                {repoStatus && (
                  <p className="text-fg-secondary tabular-nums">
                    {repoStatus.isClean
                      ? 'Working tree clean'
                      : `${repoStatus.stagedFiles.length} staged · ${repoStatus.unstagedFiles.length} unstaged · ${repoStatus.untrackedFiles.length} untracked`}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="text-[12px] font-medium text-fg-secondary px-0.5">
                  Task diffs
                </div>
                {tasks.length === 0 ? (
                  <p className="text-[12px] text-fg-muted px-0.5">
                    No tasks recorded in this session yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border-subtle rounded-[6px] border border-border-subtle bg-canvas">
                    {tasks.map((task) => (
                      <div
                        key={task.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                      >
                        <div className="min-w-0">
                          <div className="text-fg truncate">{task.title}</div>
                          <div className="text-[11px] text-fg-muted">
                            {task.status.replace('_', ' ')}
                          </div>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setDiffModalTaskId(task.id)}
                        >
                          Diff
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'context' && (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="px-3 py-1.5 border-b border-border-subtle flex items-center justify-between text-[12px] text-fg-secondary shrink-0">
                <span>Context vault</span>
                <IconButton
                  label="Expand context vault"
                  size="sm"
                  onClick={() => setExpandedContext(true)}
                >
                  <Maximize2 size={12} />
                </IconButton>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <ContextVaultPanel
                  project={project}
                  session={session}
                  compact
                  onRefresh={onRefresh}
                />
              </div>
            </div>
          )}

          {tab === 'activity' && (
            <UnifiedTimelinePanel
              project={project}
              session={session}
              initialTaskId={selectedTimelineTaskId}
              onRefresh={onRefresh}
            />
          )}
        </div>
      </aside>

      <Dialog
        open={expandedContext}
        onClose={() => setExpandedContext(false)}
        title="Context Vault"
        size="xl"
        className="h-[82vh]"
      >
        <div className="h-[68vh] -mx-5 -my-4">
          <ContextVaultPanel
            project={project}
            session={session}
            onRefresh={onRefresh}
          />
        </div>
      </Dialog>

      {diffModalTaskId && (
        <GitDiffViewer
          taskId={diffModalTaskId}
          onClose={() => setDiffModalTaskId(null)}
        />
      )}
    </>
  );
};
