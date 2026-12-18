import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Search,
  Plus,
  RefreshCw,
  History,
  Archive,
  RotateCcw,
  AlertTriangle,
  GitCompare,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { diffLines } from 'diff';
import { Checkbox, ErrorBanner, MarkdownContent } from '../ui';
import { ContextFormModal, ContextArchiveModal } from './ContextVaultModals';
import { ContextHistoryView, ContextDiffView } from './ContextRevisionViews';
import type {
  Project,
  Session,
  ContextDocument,
  ContextRevision,
  ContextConflict,
  ContextScope,
  ContextProvenance,
  CreateContextInput,
  UpdateContextInput,
} from '../../../shared/types.js';

interface ContextVaultPanelProps {
  project: Project | null;
  session: Session | null;
  compact?: boolean;
  onRefresh?: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  architecture_decisions: 'Architecture Decisions',
  product_requirements: 'Product Requirements',
  technical_constraints: 'Technical Constraints',
  coding_conventions: 'Coding Conventions',
  environment_setup: 'Environment Setup',
  project_overview: 'Project Overview',
  known_issues: 'Known Issues',
  user_notes: 'User Notes',
  session_objective: 'Session Objective',
  current_focus: 'Current Focus',
  recorded_decisions: 'Recorded Decisions',
  active_constraints: 'Active Constraints',
  unresolved_questions: 'Unresolved Questions',
  important_findings: 'Important Findings',
  pending_verification: 'Pending Verification',
  session_handoff: 'Session Handoff',
};

export const ContextVaultPanel: React.FC<ContextVaultPanelProps> = ({
  project,
  session,
  compact = false,
  onRefresh,
}) => {
  const [documents, setDocuments] = useState<ContextDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<ContextRevision[]>([]);
  const [selectedRevisionNum, setSelectedRevisionNum] = useState<number | null>(null);
  const [conflicts, setConflicts] = useState<ContextConflict[]>([]);
  const [loading, setLoading] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);

  // Filters
  const [scopeFilter, setScopeFilter] = useState<'all' | 'project' | 'session'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // View state
  const [activeTab, setActiveTab] = useState<'content' | 'history' | 'diff'>('content');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [docToArchive, setDocToArchive] = useState<ContextDocument | null>(null);

  // Form states
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<string>('architecture_decisions');
  const [formScope, setFormScope] = useState<ContextScope>('project');
  const [formContent, setFormContent] = useState('');
  const [formRequiresVerification, setFormRequiresVerification] = useState(false);
  const [formChangeSummary, setFormChangeSummary] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const selectedDoc = useMemo(
    () => documents.find((d) => d.id === selectedDocId) || null,
    [documents, selectedDocId]
  );

  const selectedHistoricalRevision = useMemo(() => {
    if (selectedRevisionNum === null) return null;
    return revisions.find((r) => r.revision === selectedRevisionNum) || null;
  }, [revisions, selectedRevisionNum]);

  const loadDocuments = async () => {
    if (!project || !window.knotApi?.context) return;
    setLoading(true);
    setVaultError(null);
    try {
      const docs = await window.knotApi.context.list({
        projectId: project.id,
        sessionId: session?.id || null,
        includeArchived: showArchived,
      });
      setDocuments(docs);

      const conflictList = await window.knotApi.context.listConflicts(project.id, true);
      setConflicts(conflictList);

      if (docs.length === 0) {
        setSelectedDocId(null);
        setRevisions([]);
        setSelectedRevisionNum(null);
      } else {
        // Default select first doc if none selected or if selected is missing
        setSelectedDocId((prev) => {
          if (!prev) {
            return docs[0].id;
          }
          if (!docs.some((d) => d.id === prev)) {
            return docs[0].id;
          }
          return prev;
        });
      }
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : String(err));
      console.error('[ContextVaultPanel] Failed to load documents:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadRevisions = async (docId: string) => {
    if (!window.knotApi?.context) return;
    try {
      const revs = await window.knotApi.context.getRevisions(docId);
      setRevisions(revs);
      if (revs.length > 1 && selectedRevisionNum === null) {
        setSelectedRevisionNum(revs[1].revision);
      }
    } catch (err) {
      console.error('[ContextVaultPanel] Failed to load revisions:', err);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [project?.id, session?.id, showArchived]);

  useEffect(() => {
    if (!window.knotApi?.bridge?.onEvent || !project?.id) return;
    const unlisten = window.knotApi.bridge.onEvent((evt) => {
      if (
        evt.type === 'context-updated' ||
        evt.type === 'context-created' ||
        evt.type === 'context-conflict'
      ) {
        const evtProjectId = evt.data?.projectId as string | undefined;
        if (!evtProjectId || evtProjectId === project.id) {
          loadDocuments();
        }
      }
    });
    return () => unlisten();
  }, [project?.id, session?.id, showArchived]);

  useEffect(() => {
    if (selectedDocId) {
      loadRevisions(selectedDocId);
      setSelectedRevisionNum(null);
      setActiveTab('content');
    } else {
      setRevisions([]);
      setSelectedRevisionNum(null);
    }
  }, [selectedDocId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showCreateModal) {
          e.stopPropagation();
          e.preventDefault();
          setShowCreateModal(false);
          return;
        }
        if (showEditModal) {
          e.stopPropagation();
          e.preventDefault();
          setShowEditModal(false);
          return;
        }
        if (selectedRevisionNum !== null) {
          e.stopPropagation();
          e.preventDefault();
          setSelectedRevisionNum(null);
          return;
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [showCreateModal, showEditModal, selectedRevisionNum]);

  // Filtered documents
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      if (scopeFilter !== 'all' && doc.scope !== scopeFilter) return false;
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = doc.title.toLowerCase().includes(query);
        const matchesContent = doc.contentMarkdown.toLowerCase().includes(query);
        if (!matchesTitle && !matchesContent) return false;
      }
      return true;
    });
  }, [documents, scopeFilter, categoryFilter, searchQuery]);

  // Synchronize selected document when filters change
  useEffect(() => {
    if (filteredDocuments.length > 0) {
      if (!selectedDocId || !filteredDocuments.some((d) => d.id === selectedDocId)) {
        setSelectedDocId(filteredDocuments[0].id);
      }
    } else {
      setSelectedDocId(null);
    }
  }, [filteredDocuments, selectedDocId]);

  // Session Handoff note for active session
  const currentSessionHandoff = useMemo(() => {
    if (!session) return null;
    return documents.find(
      (d) => d.sessionId === session.id && d.category === 'session_handoff' && !d.isArchived
    );
  }, [documents, session]);

  // Unique categories for filter dropdown
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const doc of documents) {
      set.add(doc.category);
    }
    return Array.from(set);
  }, [documents]);

  // Diff comparison lines between current document and selected revision
  const diffLinesData = useMemo(() => {
    if (!selectedDoc || !selectedHistoricalRevision) return [];
    return diffLines(selectedHistoricalRevision.contentMarkdown, selectedDoc.contentMarkdown);
  }, [selectedDoc, selectedHistoricalRevision]);

  // Handlers
  const handleOpenCreateModal = (suggestedCategory?: string, suggestedScope?: ContextScope) => {
    setFormTitle('');
    setFormCategory(suggestedCategory || 'architecture_decisions');
    setFormScope(suggestedScope || (session ? 'session' : 'project'));
    setFormContent('');
    setFormRequiresVerification(false);
    setFormChangeSummary('');
    setFormError(null);
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !window.knotApi?.context) return;
    if (!formTitle.trim()) {
      setFormError('Title cannot be empty');
      return;
    }
    setFormError(null);

    try {
      const input: CreateContextInput = {
        projectId: project.id,
        sessionId: formScope === 'session' && session ? session.id : null,
        scope: formScope,
        category: formCategory.trim(),
        title: formTitle.trim(),
        contentMarkdown: formContent,
        requiresVerification: formRequiresVerification,
        changeSummary: formChangeSummary.trim() || undefined,
        author: 'user',
        provenance: 'user-authored',
      };
      const created = await window.knotApi.context.create(input);
      setShowCreateModal(false);
      await loadDocuments();
      setSelectedDocId(created.id);
      onRefresh?.();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleOpenEditModal = () => {
    if (!selectedDoc) return;
    setFormTitle(selectedDoc.title);
    setFormCategory(selectedDoc.category);
    setFormScope(selectedDoc.scope);
    setFormContent(selectedDoc.contentMarkdown);
    setFormRequiresVerification(selectedDoc.requiresVerification);
    setFormChangeSummary('');
    setFormError(null);
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !window.knotApi?.context) return;
    if (!formTitle.trim()) {
      setFormError('Title cannot be empty');
      return;
    }
    setFormError(null);

    try {
      const input: UpdateContextInput = {
        title: formTitle.trim(),
        category: formCategory.trim(),
        contentMarkdown: formContent,
        requiresVerification: formRequiresVerification,
        changeSummary: formChangeSummary.trim() || undefined,
        author: 'user',
        provenance: 'user-authored',
        expectedRevision: selectedDoc.currentRevision,
        expectedContentHash: selectedDoc.contentHash,
      };
      const updated = await window.knotApi.context.update(selectedDoc.id, input);
      setShowEditModal(false);
      await loadDocuments();
      await loadRevisions(updated.id);
      onRefresh?.();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleArchiveToggle = async (doc: ContextDocument) => {
    if (!window.knotApi?.context) return;
    setVaultError(null);
    try {
      if (doc.isArchived) {
        await window.knotApi.context.restore(doc.id);
      } else {
        await window.knotApi.context.archive(doc.id);
      }
      setShowArchiveConfirm(false);
      setDocToArchive(null);
      await loadDocuments();
      onRefresh?.();
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : String(err));
      console.error('[ContextVaultPanel] Error archiving/restoring doc:', err);
    }
  };

  const handleResolveConflict = async (conflictId: string) => {
    if (!window.knotApi?.context) return;
    setVaultError(null);
    try {
      await window.knotApi.context.resolveConflict(conflictId);
      await loadDocuments();
      onRefresh?.();
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : String(err));
      console.error('[ContextVaultPanel] Error resolving conflict:', err);
    }
  };

  const getProvenanceBadgeStyle = (provenance: ContextProvenance) => {
    switch (provenance) {
      case 'chatgpt-authored':
        return 'bg-success-bg border-success/25 text-success';
      case 'antigravity-reported':
        return 'bg-accent-muted border-accent/30 text-accent';
      case 'knot-derived':
        return 'bg-hover border-border text-fg-secondary';
      case 'user-authored':
      default:
        return 'bg-surface border-border text-fg';
    }
  };

  if (!project) {
    return (
      <div className="h-full relative flex items-center justify-center p-8 bg-canvas overflow-hidden">
        <div className="p-8 rounded-[6px] bg-sidebar border border-border-subtle text-center max-w-md relative z-10 space-y-3">
          <BookOpen size={28} className="mx-auto text-accent" />
          <h3 className="text-sm font-semibold text-fg">Project Context Vault</h3>
          <p className="text-xs text-fg-secondary leading-relaxed">
            Select a project from the sidebar to inspect its Context Vault, architecture decisions, and session handoffs.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-canvas text-fg overflow-hidden">
      {/* Top Header */}
      <div className="px-4 py-3 bg-sidebar border-b border-border-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <BookOpen size={17} className="text-accent" />
          <div>
            <h2 className="text-[13px] font-semibold text-fg">
              Project Context Vault
            </h2>
            <p className="text-[11.5px] text-fg-secondary tabular-nums">
              {project.name} · {documents.length} document{documents.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleOpenCreateModal()}
            className="px-3 py-1.5 rounded-[6px] bg-accent text-accent-fg font-semibold text-xs flex items-center gap-1.5 hover:bg-accent-hover transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>New Document</span>
          </button>

          <button
            type="button"
            onClick={loadDocuments}
            title="Refresh Vault Data"
            aria-label="Refresh Vault Data"
            disabled={loading}
            className="p-2 rounded-[6px] bg-surface border border-border text-fg-secondary hover:text-fg hover:bg-hover transition-colors text-xs cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Vault Error Banner */}
      {vaultError && (
        <ErrorBanner
          compact
          message={vaultError}
          onDismiss={() => setVaultError(null)}
          dismissLabel="Dismiss vault error"
          className="rounded-none border-x-0 border-t-0 shrink-0"
        />
      )}

      {/* Unresolved Conflicts Warning Banner */}
      {conflicts.length > 0 && (
        <div className="p-3 bg-error-bg border-b border-error/25 shrink-0 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-error-text font-mono">
              <ShieldAlert size={15} />
              <span>
                {conflicts.length} Unresolved Context Update Conflict{conflicts.length !== 1 ? 's' : ''}
              </span>
            </div>
            <span className="text-[11px] text-fg-secondary font-mono">
              Preserved current document; update was safely rejected
            </span>
          </div>

          <div className="space-y-1.5">
            {conflicts.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-[6px] bg-sidebar border border-error/25 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-fg truncate">
                    Incoming: &quot;{c.incomingTitle}&quot; (Author: {c.incomingAuthor})
                  </div>
                  <div className="text-[11px] text-fg-secondary font-mono truncate tabular-nums">
                    {c.conflictReason} &bull; Expected Rev: {c.expectedRevision ?? 'none'}, Actual Rev:{' '}
                    {c.actualRevision}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleResolveConflict(c.id)}
                  className="px-2.5 py-1 rounded-md bg-surface border border-border text-fg font-medium text-[11px] hover:bg-hover transition-colors shrink-0 cursor-pointer"
                >
                  Mark Resolved
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Session Handoff Highlight Card */}
      {session && (
        <div className="px-4 py-2 bg-sidebar border-b border-border-subtle shrink-0 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-accent-muted text-accent border border-accent/30 shrink-0">
              Session handoff
            </span>
            {currentSessionHandoff ? (
              <span className="text-xs font-semibold text-fg truncate">
                {currentSessionHandoff.title} (Rev {currentSessionHandoff.currentRevision})
              </span>
            ) : (
              <span className="text-xs text-fg-muted font-mono truncate">
                No active handoff note written for session &quot;{session.title}&quot;
              </span>
            )}
          </div>

          {currentSessionHandoff ? (
            <button
              type="button"
              onClick={() => setSelectedDocId(currentSessionHandoff.id)}
              className="text-[11px] font-mono text-accent hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>View Handoff</span>
              <ArrowRight size={11} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleOpenCreateModal('session_handoff', 'session')}
              className="text-[11px] font-mono text-fg-secondary hover:text-accent transition-colors shrink-0 cursor-pointer"
            >
              + Create Handoff Note
            </button>
          )}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="p-3 bg-sidebar border-b border-border-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Filter Chips */}
          <div className="flex items-center bg-surface p-0.5 rounded-[6px] border border-border-subtle">
            {(['all', 'project', 'session'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScopeFilter(s)}
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                  scopeFilter === s
                    ? 'bg-hover text-fg font-semibold'
                    : 'text-fg-secondary hover:text-fg'
                }`}
              >
                {s === 'all' ? 'All scopes' : s === 'project' ? 'Project' : 'Session'}
              </button>
            ))}
          </div>

          {/* Category Dropdown */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="bg-surface border border-border rounded-[6px] px-2.5 py-1 text-xs text-fg focus:outline-none focus:border-accent font-mono"
          >
            <option value="all">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c] || c}
              </option>
            ))}
          </select>

          {/* Show Archived Toggle */}
          <Checkbox
            checked={showArchived}
            onCheckedChange={setShowArchived}
            label="Show Archived"
          />
        </div>

        {/* Search Input */}
        <div className={compact ? 'relative w-full' : 'relative w-48 sm:w-64'}>
          <Search size={13} className="absolute left-2.5 top-2 text-fg-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search documents..."
            className="w-full bg-surface border border-border-subtle rounded-[6px] pl-8 pr-3 py-1 text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Main Content Area (Stacked in compact inspector, two columns when expanded) */}
      <div className={`flex-1 flex min-h-0 overflow-hidden ${compact ? 'flex-col' : ''}`}>
        {/* Left / Top Column: Document List */}
        <div
          className={
            compact
              ? 'w-full max-h-44 border-b border-border-subtle flex flex-col overflow-y-auto shrink-0 bg-sidebar divide-y divide-border-subtle'
              : 'w-56 xl:w-72 border-r border-border-subtle flex flex-col overflow-y-auto shrink-0 bg-sidebar divide-y divide-border-subtle'
          }
        >
          {filteredDocuments.length === 0 ? (
            <div className="p-8 text-center text-fg-muted text-xs space-y-2">
              <BookOpen size={20} className="mx-auto text-fg-muted" />
              <p>No context documents match the current filter.</p>
            </div>
          ) : (
            filteredDocuments.map((doc) => {
              const isSelected = doc.id === selectedDocId;
              return (
                <button
                  type="button"
                  key={doc.id}
                  onClick={() => setSelectedDocId(doc.id)}
                  className={`w-full text-left p-3.5 transition-colors flex flex-col gap-1.5 cursor-pointer relative ${
                    isSelected
                      ? 'bg-surface'
                      : 'hover:bg-surface'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-2 bottom-2 w-0.5 bg-accent rounded-r" aria-hidden="true" />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-fg truncate">{doc.title}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-hover text-fg-secondary border border-border-subtle shrink-0 tabular-nums">
                      Rev {doc.currentRevision}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-surface border border-border-subtle text-fg">
                      {CATEGORY_LABELS[doc.category] || doc.category}
                    </span>

                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] ${getProvenanceBadgeStyle(
                        doc.provenance
                      )}`}
                    >
                      {doc.provenance}
                    </span>

                    {doc.scope === 'session' && (
                      <span className="px-1.5 py-0.5 rounded bg-surface text-fg-secondary border border-border-subtle">
                        Session
                      </span>
                    )}

                    {doc.requiresVerification && (
                      <span className="px-1.5 py-0.5 rounded bg-warning-bg text-warning border border-warning/25">
                        Needs Verification
                      </span>
                    )}

                    {doc.isArchived && (
                      <span className="px-1.5 py-0.5 rounded bg-neutral-status-bg text-fg-muted border border-border">
                        Archived
                      </span>
                    )}
                  </div>

                  <div className="text-[10px] text-fg-muted font-mono truncate tabular-nums">
                    Updated: {new Date(doc.updatedAt).toLocaleTimeString()}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right / Bottom Column: Selected Document Detail & History */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-canvas">
          {selectedDoc ? (
            <>
              {/* Document Subheader / Meta Bar */}
              <div className="p-4 bg-sidebar border-b border-border-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <h3 className="text-sm font-semibold text-fg truncate">{selectedDoc.title}</h3>
                    <span className="text-[11px] font-mono font-medium px-1.5 py-0.5 rounded-[4px] bg-hover border border-border text-fg-secondary tabular-nums whitespace-nowrap shrink-0">
                      Rev {selectedDoc.currentRevision}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-mono text-fg-secondary">
                    <span>Scope: <strong className="text-fg">{selectedDoc.scope}</strong></span>
                    <span>&bull;</span>
                    <span>Category: <strong className="text-fg">{CATEGORY_LABELS[selectedDoc.category] || selectedDoc.category}</strong></span>
                    <span>&bull;</span>
                    <span>Author: <strong className="text-fg">{selectedDoc.author}</strong></span>
                    <span>&bull;</span>
                    <span title={selectedDoc.contentHash}>SHA: {selectedDoc.contentHash.slice(0, 8)}...</span>
                  </div>
                </div>

                {/* Document Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center bg-surface p-0.5 rounded-[6px] border border-border-subtle">
                    <button
                      type="button"
                      onClick={() => setActiveTab('content')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        activeTab === 'content'
                          ? 'bg-hover text-fg font-semibold'
                          : 'text-fg-secondary hover:text-fg'
                      }`}
                    >
                      Content
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer tabular-nums ${
                        activeTab === 'history'
                          ? 'bg-hover text-fg font-semibold'
                          : 'text-fg-secondary hover:text-fg'
                      }`}
                    >
                      <History size={12} />
                      <span>History ({revisions.length})</span>
                    </button>
                    {revisions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('diff')}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer ${
                          activeTab === 'diff'
                            ? 'bg-hover text-fg font-semibold'
                            : 'text-fg-secondary hover:text-fg'
                        }`}
                      >
                        <GitCompare size={12} />
                        <span>Diff</span>
                      </button>
                    )}
                  </div>

                  {!selectedDoc.isArchived ? (
                    <>
                      <button
                        type="button"
                        onClick={handleOpenEditModal}
                        className="px-2.5 py-1 rounded-md bg-surface border border-border text-fg text-xs font-medium hover:bg-hover transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDocToArchive(selectedDoc);
                          setShowArchiveConfirm(true);
                        }}
                        className="p-1.5 rounded-md bg-surface border border-border text-fg-secondary hover:text-error-text hover:border-error/25 transition-colors cursor-pointer"
                        title="Archive Document"
                        aria-label="Archive Document"
                      >
                        <Archive size={13} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDocToArchive(selectedDoc);
                        setShowArchiveConfirm(true);
                      }}
                      className="px-2.5 py-1 rounded-md bg-surface border border-border text-fg text-xs font-medium flex items-center gap-1 hover:bg-hover transition-colors cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      <span>Restore</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Tab Views */}
              <div className="flex-1 overflow-y-auto p-5">
                {activeTab === 'content' && (
                  <div className="max-w-[74ch] mx-auto space-y-4">
                    {selectedDoc.requiresVerification && (
                      <div className="p-3 rounded-[6px] bg-warning-bg border border-warning/25 text-xs text-warning flex items-center gap-2">
                        <AlertTriangle size={14} />
                        <span>This document is marked as requiring verification against the repository.</span>
                      </div>
                    )}
                    <div className="bg-sidebar border border-border-subtle rounded-[6px] p-5">
                      <MarkdownContent content={selectedDoc.contentMarkdown} />
                    </div>
                  </div>
                )}

                {activeTab === 'history' && (
                  <ContextHistoryView
                    selectedDoc={selectedDoc}
                    revisions={revisions}
                    onCompareRevision={(revision) => {
                      setSelectedRevisionNum(revision);
                      setActiveTab('diff');
                    }}
                  />
                )}

                {activeTab === 'diff' && (
                  <ContextDiffView
                    selectedDoc={selectedDoc}
                    revisions={revisions}
                    selectedRevisionNum={selectedRevisionNum}
                    diffLinesData={diffLinesData}
                    onSelectRevision={setSelectedRevisionNum}
                  />
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-fg-muted space-y-2">
              <BookOpen size={22} className="text-fg-muted" />
              <p>Select a context document from the left list to inspect its Markdown and revisions.</p>
            </div>
          )}
        </div>
      </div>

      <ContextFormModal
        mode="create"
        isOpen={showCreateModal}
        session={session}
        selectedDoc={selectedDoc}
        formScope={formScope}
        formCategory={formCategory}
        formTitle={formTitle}
        formContent={formContent}
        formChangeSummary={formChangeSummary}
        formRequiresVerification={formRequiresVerification}
        formError={formError}
        onScopeChange={setFormScope}
        onCategoryChange={setFormCategory}
        onTitleChange={setFormTitle}
        onContentChange={setFormContent}
        onChangeSummaryChange={setFormChangeSummary}
        onRequiresVerificationChange={setFormRequiresVerification}
        onSubmit={handleCreateSubmit}
        onClose={() => setShowCreateModal(false)}
      />

      <ContextFormModal
        mode="edit"
        isOpen={showEditModal}
        session={session}
        selectedDoc={selectedDoc}
        formScope={formScope}
        formCategory={formCategory}
        formTitle={formTitle}
        formContent={formContent}
        formChangeSummary={formChangeSummary}
        formRequiresVerification={formRequiresVerification}
        formError={formError}
        onScopeChange={setFormScope}
        onCategoryChange={setFormCategory}
        onTitleChange={setFormTitle}
        onContentChange={setFormContent}
        onChangeSummaryChange={setFormChangeSummary}
        onRequiresVerificationChange={setFormRequiresVerification}
        onSubmit={handleEditSubmit}
        onClose={() => setShowEditModal(false)}
      />

      <ContextArchiveModal
        doc={docToArchive}
        isOpen={showArchiveConfirm}
        onConfirm={handleArchiveToggle}
        onCancel={() => {
          setShowArchiveConfirm(false);
          setDocToArchive(null);
        }}
      />
    </div>
  );
};
