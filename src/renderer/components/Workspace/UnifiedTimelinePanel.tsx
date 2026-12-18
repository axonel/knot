import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Clock,
  Search,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  ExternalLink,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  Project,
  Session,
  Task,
  EventItem,
  TaskExecutionTrace,
  EventActor,
} from '../../../shared/types.js';
import { GitDiffViewer } from './GitDiffViewer.js';
import { ErrorBanner } from '../ui';
import { useClipboard } from '../../hooks/useClipboard.js';
import {
  formatTimelineTimestamp,
  renderActorBadge,
  renderProvenanceBadge,
  renderSeverityDot,
} from './timelineHelpers.js';
import { TimelineExportModal, TimelineTaskTraceView } from './TimelineTaskTraceView.js';

export interface UnifiedTimelinePanelProps {
  project: Project | null;
  session: Session | null;
  initialTaskId?: string | null;
  onRefresh?: () => void;
  onNavigateToTask?: (taskId: string) => void;
  onNavigateToContext?: () => void;
  onNavigateToConversation?: () => void;
}

type TimelineViewLevel = 'project' | 'session' | 'task';
type ActorFilter = 'all' | EventActor;
type CategoryFilter =
  | 'all'
  | 'tasks'
  | 'execution'
  | 'approvals'
  | 'git'
  | 'context'
  | 'verification'
  | 'errors';

export const UnifiedTimelinePanel: React.FC<UnifiedTimelinePanelProps> = ({
  project,
  session,
  initialTaskId,
  onRefresh,
  onNavigateToTask,
  onNavigateToContext,
  onNavigateToConversation,
}) => {
  // Navigation / Scope level
  const [viewLevel, setViewLevel] = useState<TimelineViewLevel>(
    initialTaskId ? 'task' : session ? 'session' : 'project'
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialTaskId || null);

  // Data states
  const [events, setEvents] = useState<EventItem[]>([]);
  const [taskTrace, setTaskTrace] = useState<TaskExecutionTrace | null>(null);
  const [sessionTasks, setSessionTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [actorFilter, setActorFilter] = useState<ActorFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('ASC');

  // Accordion open/close states
  const [expandedEventIds, setExpandedEventIds] = useState<Set<string>>(new Set());
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({
    assignment: true,
    queue: true,
    approval: true,
    execution: true,
    git: true,
    completion: true,
    verification: true,
  });

  // Export & Git Diff Modals
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<'markdown' | 'json'>('markdown');
  const [exportContent, setExportContent] = useState<string>('');
  const [showGitDiffModal, setShowGitDiffModal] = useState<boolean>(false);
  const { copiedKey, copy: copyToClipboard } = useClipboard(2000);

  // Load session tasks for dropdown selection
  useEffect(() => {
    if (!session || !window.knotApi?.orchestration) {
      setSessionTasks([]);
      return;
    }
    window.knotApi.orchestration
      .listTasks(session.id)
      .then((tasks) => setSessionTasks(tasks))
      .catch((err) => console.error('[UnifiedTimelinePanel] Error loading tasks:', err));
  }, [session?.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showExportModal) {
          e.stopPropagation();
          e.preventDefault();
          setShowExportModal(false);
          return;
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [showExportModal]);

  // Load events or trace based on view level and selected task
  const loadTimelineData = useCallback(async () => {
    if (!window.knotApi?.events) return;
    setLoading(true);
    setError(null);

    try {
      if (viewLevel === 'task' && selectedTaskId) {
        const trace = await window.knotApi.events.getTaskTrace(selectedTaskId);
        setTaskTrace(trace);
        setEvents(trace.events);
      } else if (viewLevel === 'session' && session) {
        const list = await window.knotApi.events.list(session.id, {
          projectId: project?.id,
          order: sortOrder,
        });
        setEvents(list);
        setTaskTrace(null);
      } else if (project) {
        const list = await window.knotApi.events.list({
          projectId: project.id,
          order: sortOrder,
        });
        setEvents(list);
        setTaskTrace(null);
      } else {
        setEvents([]);
        setTaskTrace(null);
      }
    } catch (err) {
      console.error('[UnifiedTimelinePanel] Error loading timeline:', err);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [viewLevel, selectedTaskId, session?.id, project?.id, sortOrder]);

  useEffect(() => {
    loadTimelineData();
  }, [loadTimelineData]);

  // Handle switching to a task
  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    setViewLevel('task');
    if (onNavigateToTask) {
      onNavigateToTask(taskId);
    }
  };

  const handleBackToTimeline = () => {
    setSelectedTaskId(null);
    setViewLevel(session ? 'session' : 'project');
  };

  // Toggle single event payload expansion
  const toggleEventExpanded = (id: string) => {
    setExpandedEventIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Toggle stage accordion
  const toggleStageExpanded = (stageName: string) => {
    setExpandedStages((prev) => ({
      ...prev,
      [stageName]: !prev[stageName],
    }));
  };

  // Handle trace export
  const handleOpenExport = async (format: 'markdown' | 'json') => {
    if (!selectedTaskId || !window.knotApi?.events?.exportTaskTrace) return;
    try {
      const content = await window.knotApi.events.exportTaskTrace(selectedTaskId, format);
      setExportFormat(format);
      setExportContent(content);
      setShowExportModal(true);
    } catch (err) {
      console.error('[UnifiedTimelinePanel] Error exporting trace:', err);
    }
  };

  const handleCopyExport = async () => {
    await copyToClipboard(exportContent, 'export');
  };

  const handleDownloadExport = () => {
    if (!exportContent) return;
    const blob = new Blob([exportContent], {
      type: exportFormat === 'json' ? 'application/json' : 'text/markdown',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `task-trace-${selectedTaskId || 'export'}.${exportFormat === 'json' ? 'json' : 'md'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyCommit = (hash: string) => {
    void copyToClipboard(hash, 'commit');
  };

  // Filter events client-side for immediate responsiveness
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      // 1. Actor filter
      if (actorFilter !== 'all' && ev.actor !== actorFilter) {
        return false;
      }

      // 2. Category filter
      if (categoryFilter !== 'all') {
        const type = ev.eventType.toLowerCase();
        if (categoryFilter === 'tasks' && !type.includes('task')) return false;
        if (categoryFilter === 'execution' && !type.includes('tool') && !type.includes('turn') && !type.includes('process')) return false;
        if (categoryFilter === 'approvals' && !type.includes('approval')) return false;
        if (categoryFilter === 'git' && !type.includes('git')) return false;
        if (categoryFilter === 'context' && !type.includes('context')) return false;
        if (categoryFilter === 'verification' && !type.includes('verif')) return false;
        if (categoryFilter === 'errors' && ev.severity !== 'error' && !type.includes('fail') && !type.includes('denied')) return false;
      }

      // 3. Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const titleMatch = (ev.title || '').toLowerCase().includes(query);
        const typeMatch = (ev.eventType || '').toLowerCase().includes(query);
        const actorMatch = (ev.actor || '').toLowerCase().includes(query);
        const provenanceMatch = (ev.provenance || '').toLowerCase().includes(query);
        const dataMatch = ev.data ? JSON.stringify(ev.data).toLowerCase().includes(query) : false;
        if (!titleMatch && !typeMatch && !actorMatch && !provenanceMatch && !dataMatch) {
          return false;
        }
      }

      return true;
    });
  }, [events, actorFilter, categoryFilter, searchQuery]);

  return (
    <div className="flex flex-col h-full w-full bg-canvas text-fg overflow-hidden">
      {/* Top Header & View Level Selector */}
      <div className="p-3 bg-sidebar border-b border-border-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Clock size={15} className="text-accent" />
            <h2 className="text-[13px] font-semibold text-fg">
              Unified Execution Timeline
            </h2>
          </div>

          {/* Level Switcher: Project vs Session vs Task */}
          <div className="flex items-center bg-surface p-0.5 rounded-[6px] border border-border-subtle">
            <button
              type="button"
              onClick={() => {
                setViewLevel('project');
                setSelectedTaskId(null);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewLevel === 'project'
                  ? 'bg-hover text-fg font-semibold'
                  : 'text-fg-secondary hover:text-fg'
              }`}
            >
              Project
            </button>
            <button
              type="button"
              onClick={() => {
                setViewLevel('session');
                setSelectedTaskId(null);
              }}
              disabled={!session}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewLevel === 'session'
                  ? 'bg-hover text-fg font-semibold'
                  : 'text-fg-secondary hover:text-fg'
              } ${!session ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              Session
            </button>
            <button
              type="button"
              onClick={() => {
                if (sessionTasks.length > 0 && !selectedTaskId) {
                  setSelectedTaskId(sessionTasks[0].id);
                }
                setViewLevel('task');
              }}
              disabled={sessionTasks.length === 0}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer ${
                viewLevel === 'task'
                  ? 'bg-accent text-accent-fg font-semibold'
                  : 'text-fg-secondary hover:text-fg'
              } ${sessionTasks.length === 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              <span>Task Trace</span>
              {selectedTaskId && <span className="text-[10px] font-mono">({selectedTaskId.slice(0, 6)})</span>}
            </button>
          </div>
        </div>

        {/* Task Selector */}
        <div className="flex items-center gap-2">
          {sessionTasks.length > 0 && (
            <select
              value={selectedTaskId || ''}
              onChange={(e) => {
                if (e.target.value) handleSelectTask(e.target.value);
              }}
              aria-label="Select Task Trace"
              className="bg-surface text-xs font-mono border border-border rounded-md px-2.5 py-1 text-fg focus:outline-none focus:border-accent max-w-[200px] truncate"
            >
              <option value="" disabled>
                Select Task Trace...
              </option>
              {sessionTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.status})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => {
              loadTimelineData();
              if (onRefresh) onRefresh();
            }}
            title="Refresh Timeline"
            aria-label="Refresh Timeline"
            className="p-1.5 rounded-md bg-surface border border-border text-fg-secondary hover:text-fg hover:bg-hover transition-colors text-xs cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-2.5 bg-sidebar border-b border-border-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Search input */}
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events, tools, commits..."
            className="w-full bg-surface text-xs pl-8 pr-6 py-1 rounded-md border border-border-subtle text-fg placeholder:text-fg-muted focus:outline-none focus:border-accent"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              title="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg cursor-pointer"
            >
              <X size={11} />
            </button>
          )}
        </div>

        {/* Actor Filter Chips */}
        <div className="flex flex-wrap items-center gap-1 py-0.5">
          <span className="text-[11px] font-medium text-fg-muted mr-1">Actor:</span>
          {(['all', 'chatgpt', 'antigravity', 'knot', 'user', 'git'] as ActorFilter[]).map((act) => (
            <button
              type="button"
              key={act}
              onClick={() => setActorFilter(act)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                actorFilter === act
                  ? 'bg-hover text-fg font-semibold border border-white/[0.14]'
                  : 'bg-surface text-fg-secondary hover:text-fg border border-border-subtle'
              }`}
            >
              {act === 'all' ? 'All' : act.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center gap-1 py-0.5">
          <span className="text-[11px] font-medium text-fg-muted mr-1">Category:</span>
          {(
            [
              ['all', 'All'],
              ['tasks', 'Tasks'],
              ['execution', 'Execution'],
              ['approvals', 'Approvals'],
              ['git', 'Git'],
              ['context', 'Context'],
              ['verification', 'Verification'],
              ['errors', 'Errors'],
            ] as [CategoryFilter, string][]
          ).map(([cat, label]) => (
            <button
              type="button"
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-2 py-0.5 rounded text-[11px] transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-hover text-fg font-semibold border border-white/[0.14]'
                  : 'bg-surface text-fg-secondary hover:text-fg border border-border-subtle'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Chronological Sort Toggle */}
        <button
          type="button"
          onClick={() => setSortOrder((o) => (o === 'ASC' ? 'DESC' : 'ASC'))}
          title={`Order: ${sortOrder === 'ASC' ? 'Oldest first (Chronological)' : 'Newest first'}`}
          className="px-2 py-1 rounded-md bg-surface border border-border text-xs text-fg-secondary hover:text-fg font-mono flex items-center gap-1 cursor-pointer transition-colors"
        >
          <span>{sortOrder === 'ASC' ? 'ASC ↑' : 'DESC ↓'}</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {error && <ErrorBanner message={error} />}

        {/* LEVEL 3: TASK EXECUTION TRACE VIEW */}
        {viewLevel === 'task' && taskTrace ? (
          <TimelineTaskTraceView
            taskTrace={taskTrace}
            hasSession={Boolean(session)}
            expandedStages={expandedStages}
            expandedEventIds={expandedEventIds}
            copiedCommit={copiedKey === 'commit'}
            onBack={handleBackToTimeline}
            onOpenExport={handleOpenExport}
            onOpenGitDiff={() => setShowGitDiffModal(true)}
            onCopyCommit={handleCopyCommit}
            onToggleStage={toggleStageExpanded}
            onToggleEvent={toggleEventExpanded}
            onNavigateToConversation={onNavigateToConversation}
          />
        ) : (
          /* LEVEL 1 & 2: PROJECT AND SESSION TIMELINE VIEW */
          <div className="space-y-2">
            <div className="flex items-center justify-between pb-1 text-xs text-fg-secondary font-mono tabular-nums">
              <span>
                Showing {filteredEvents.length} of {events.length} events
              </span>
              <span>Sorted {sortOrder === 'ASC' ? 'oldest first' : 'newest first'}</span>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="text-center py-12 bg-sidebar rounded-[6px] border border-dashed border-border space-y-2">
                <Clock size={24} className="mx-auto text-fg-muted" />
                <div className="text-xs text-fg-secondary">No events match the selected criteria.</div>
              </div>
            ) : (
              <div className="relative pl-6 space-y-3 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-white/[0.11]">
                {filteredEvents.map((ev) => {
                  const isExpanded = expandedEventIds.has(ev.id);
                  const isError = ev.severity === 'error' || ev.eventType.includes('failed');

                  return (
                    <div
                      key={ev.id}
                      className="relative bg-sidebar p-3.5 rounded-[6px] border border-border-subtle hover:border-white/[0.14] transition-colors space-y-2"
                    >
                      {/* Timeline Dot on the line */}
                      <div
                        className={`absolute -left-[22px] top-4 w-2.5 h-2.5 rounded-full border-2 border-canvas ${
                          isError ? 'bg-destructive' : 'bg-neutral-status'
                        }`}
                      />

                      {/* Event Row Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {renderSeverityDot(ev.severity)}
                          <span className="text-xs font-semibold text-fg truncate">
                            {ev.title || ev.eventType}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {renderActorBadge(ev.actor)}
                          {renderProvenanceBadge(ev.provenance)}
                          <span className="text-[11px] font-mono text-fg-muted tabular-nums">
                            {formatTimelineTimestamp(ev.timestamp)}
                          </span>
                        </div>
                      </div>

                      {/* Context / Task / Navigation Links */}
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        {ev.taskId && (
                          <button
                            type="button"
                            onClick={() => handleSelectTask(ev.taskId!)}
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-accent hover:underline cursor-pointer"
                          >
                            <Sparkles size={11} />
                            <span>View Task Trace ({ev.taskId.slice(0, 6)})</span>
                          </button>
                        )}

                        {ev.data && typeof ev.data.contextId === 'string' && onNavigateToContext && (
                          <button
                            type="button"
                            onClick={onNavigateToContext}
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-fg-secondary hover:text-fg hover:underline cursor-pointer"
                          >
                            <ExternalLink size={11} />
                            <span>View in Context Vault</span>
                          </button>
                        )}
                      </div>

                      {/* Expandable Payload preview */}
                      {ev.data && Object.keys(ev.data).length > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() => toggleEventExpanded(ev.id)}
                            className="text-[10px] font-mono text-fg-secondary hover:text-fg flex items-center gap-1 cursor-pointer"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronDown size={10} /> Hide details
                              </>
                            ) : (
                              <>
                                <ChevronRight size={10} /> Show details
                              </>
                            )}
                          </button>

                          {isExpanded && (
                            <pre className="mt-1.5 p-2 bg-canvas rounded border border-border-subtle text-[10px] font-mono text-fg-secondary overflow-x-auto max-h-48">
                              {JSON.stringify(ev.data, null, 2)}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <TimelineExportModal
        isOpen={showExportModal}
        format={exportFormat}
        content={exportContent}
        isCopied={copiedKey === 'export'}
        onCopy={() => void handleCopyExport()}
        onDownload={handleDownloadExport}
        onClose={() => setShowExportModal(false)}
      />

      {/* Git Diff Viewer Modal */}
      {showGitDiffModal && selectedTaskId && (
        <GitDiffViewer taskId={selectedTaskId} onClose={() => setShowGitDiffModal(false)} />
      )}
    </div>
  );
};
