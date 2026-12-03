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
  X,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { diffLines, type Change } from 'diff';
import { Magnet, CountUp, SpotlightCard } from '../ReactBits/index.js';
import { Checkbox, MarkdownContent } from '../ui';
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
  onRefresh,
}) => {
  const [documents, setDocuments] = useState<ContextDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<ContextRevision[]>([]);
  const [selectedRevisionNum, setSelectedRevisionNum] = useState<number | null>(null);
  const [conflicts, setConflicts] = useState<ContextConflict[]>([]);
  const [loading, setLoading] = useState(false);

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
    try {
      const docs = await window.knotApi.context.list({
        projectId: project.id,
        sessionId: session?.id || null,
        includeArchived: showArchived,
      });
      setDocuments(docs);

      const conflictList = await window.knotApi.context.listConflicts(project.id, true);
      setConflicts(conflictList);

      // Default select first doc if none selected or if selected is missing
      setSelectedDocId((prev) => {
        if (!prev && docs.length > 0) {
          return docs[0].id;
        }
        if (prev && !docs.some((d) => d.id === prev)) {
          return docs.length > 0 ? docs[0].id : null;
        }
        return prev;
      });
    } catch (err) {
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
    if (selectedDocId) {
      loadRevisions(selectedDocId);
      setSelectedRevisionNum(null);
      setActiveTab('content');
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
      console.error('[ContextVaultPanel] Error archiving/restoring doc:', err);
    }
  };

  const handleResolveConflict = async (conflictId: string) => {
    if (!window.knotApi?.context) return;
    try {
      await window.knotApi.context.resolveConflict(conflictId);
      await loadDocuments();
      onRefresh?.();
    } catch (err) {
      console.error('[ContextVaultPanel] Error resolving conflict:', err);
    }
  };

  const getProvenanceBadgeStyle = (provenance: ContextProvenance) => {
    switch (provenance) {
      case 'chatgpt-authored':
        return 'bg-[#22C55E]/[0.12] border-[#22C55E]/25 text-[#22C55E]';
      case 'antigravity-reported':
        return 'bg-[#FF6E42]/[0.12] border-[#FF6E42]/30 text-[#FF6E42]';
      case 'knot-derived':
        return 'bg-[#1E1E24] border-white/[0.11] text-[#A1A1AA]';
      case 'user-authored':
      default:
        return 'bg-[#16161A] border-white/[0.11] text-[#F4F4F5]';
    }
  };

  if (!project) {
    return (
      <div className="h-full relative flex items-center justify-center p-8 bg-[#09090B] overflow-hidden">
        <SpotlightCard
          spotlightColor="rgba(255, 110, 66, 0.10)"
          className="p-8 rounded-xl bg-[#111113] border border-white/[0.06] text-center max-w-md shadow-2xl relative z-10 space-y-3"
        >
          <BookOpen size={28} className="mx-auto text-[#FF6E42]" />
          <h3 className="text-sm font-semibold text-[#F4F4F5]">Project Context Vault</h3>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            Select a project from the sidebar to inspect its Context Vault, architecture decisions, and session handoffs.
          </p>
        </SpotlightCard>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[#09090B] text-[#F4F4F5] overflow-hidden">
      {/* Top Header */}
      <div className="px-4 py-3 bg-[#111113] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <BookOpen size={17} className="text-[#FF6E42]" />
          <div>
            <h2 className="text-xs font-semibold text-[#F4F4F5] tracking-wider uppercase font-mono">
              Project Context Vault
            </h2>
            <p className="text-[11px] text-[#A1A1AA] font-mono tabular-nums">
              {project.name} &bull; <CountUp to={documents.length} /> document{documents.length !== 1 ? 's' : ''} stored
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Magnet padding={10} disabled={false}>
            <button
              type="button"
              onClick={() => handleOpenCreateModal()}
              className="px-3 py-1.5 rounded-lg bg-[#FF6E42] text-[#09090B] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#ff825c] transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>New Document</span>
            </button>
          </Magnet>

          <button
            type="button"
            onClick={loadDocuments}
            title="Refresh Vault Data"
            aria-label="Refresh Vault Data"
            disabled={loading}
            className="p-2 rounded-lg bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors text-xs cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Unresolved Conflicts Warning Banner */}
      {conflicts.length > 0 && (
        <div className="p-3 bg-[#EF4444]/[0.08] border-b border-[#EF4444]/30 shrink-0 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#EF4444] font-mono">
              <ShieldAlert size={15} />
              <span>
                {conflicts.length} Unresolved Context Update Conflict{conflicts.length !== 1 ? 's' : ''}
              </span>
            </div>
            <span className="text-[11px] text-[#A1A1AA] font-mono">
              Preserved current document; update was safely rejected
            </span>
          </div>

          <div className="space-y-1.5">
            {conflicts.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-lg bg-[#111113] border border-[#EF4444]/30 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#F4F4F5] truncate">
                    Incoming: &quot;{c.incomingTitle}&quot; (Author: {c.incomingAuthor})
                  </div>
                  <div className="text-[11px] text-[#A1A1AA] font-mono truncate tabular-nums">
                    {c.conflictReason} &bull; Expected Rev: {c.expectedRevision ?? 'none'}, Actual Rev:{' '}
                    {c.actualRevision}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleResolveConflict(c.id)}
                  className="px-2.5 py-1 rounded-md bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] font-medium text-[11px] hover:bg-[#1E1E24] transition-colors shrink-0 cursor-pointer"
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
        <div className="px-4 py-2 bg-[#111113]/60 border-b border-white/[0.06] shrink-0 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold bg-[#FF6E42]/[0.12] text-[#FF6E42] border border-[#FF6E42]/25 shrink-0">
              Session Handoff
            </span>
            {currentSessionHandoff ? (
              <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                {currentSessionHandoff.title} (Rev {currentSessionHandoff.currentRevision})
              </span>
            ) : (
              <span className="text-xs text-[#71717A] font-mono truncate">
                No active handoff note written for session &quot;{session.title}&quot;
              </span>
            )}
          </div>

          {currentSessionHandoff ? (
            <button
              type="button"
              onClick={() => setSelectedDocId(currentSessionHandoff.id)}
              className="text-[11px] font-mono text-[#FF6E42] hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>View Handoff</span>
              <ArrowRight size={11} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleOpenCreateModal('session_handoff', 'session')}
              className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FF6E42] transition-colors shrink-0 cursor-pointer"
            >
              + Create Handoff Note
            </button>
          )}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="p-3 bg-[#111113] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Filter Chips */}
          <div className="flex items-center bg-[#16161A] p-0.5 rounded-lg border border-white/[0.06]">
            {(['all', 'project', 'session'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScopeFilter(s)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono uppercase transition-colors cursor-pointer ${
                  scopeFilter === s
                    ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {s === 'all' ? 'All Scopes' : `${s} Context`}
              </button>
            ))}
          </div>

          {/* Category Dropdown */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="bg-[#16161A] border border-white/[0.11] rounded-lg px-2.5 py-1 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6E42] font-mono"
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
        <div className="relative w-48 sm:w-64">
          <Search size={13} className="absolute left-2.5 top-2 text-[#71717A]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search documents..."
            className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg pl-8 pr-3 py-1 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FF6E42]"
          />
        </div>
      </div>

      {/* Main Content Area (Two Columns) */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Column: Document List */}
        <div className="w-80 border-r border-white/[0.06] flex flex-col overflow-y-auto shrink-0 bg-[#111113] divide-y divide-white/[0.06]">
          {filteredDocuments.length === 0 ? (
            <div className="p-8 text-center text-[#71717A] text-xs space-y-2">
              <BookOpen size={20} className="mx-auto text-[#71717A]" />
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
                      ? 'bg-[#16161A]'
                      : 'hover:bg-[#16161A]/60'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-2 bottom-2 w-0.5 bg-[#FF6E42] rounded-r" aria-hidden="true" />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F4F4F5] truncate">{doc.title}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1E1E24] text-[#A1A1AA] border border-white/[0.06] shrink-0 tabular-nums">
                      Rev {doc.currentRevision}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-[#16161A] border border-white/[0.06] text-[#F4F4F5]">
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
                      <span className="px-1.5 py-0.5 rounded bg-[#16161A] text-[#A1A1AA] border border-white/[0.06]">
                        Session
                      </span>
                    )}

                    {doc.requiresVerification && (
                      <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/[0.12] text-[#F59E0B] border border-[#F59E0B]/25">
                        Needs Verification
                      </span>
                    )}

                    {doc.isArchived && (
                      <span className="px-1.5 py-0.5 rounded bg-[#71717A]/[0.14] text-[#71717A] border border-[#71717A]/25">
                        Archived
                      </span>
                    )}
                  </div>

                  <div className="text-[10px] text-[#71717A] font-mono truncate tabular-nums">
                    Updated: {new Date(doc.updatedAt).toLocaleTimeString()}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Column: Selected Document Detail & History */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#09090B]">
          {selectedDoc ? (
            <>
              {/* Document Subheader / Meta Bar */}
              <div className="p-4 bg-[#111113] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#F4F4F5] truncate">{selectedDoc.title}</h3>
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#1E1E24] border border-white/[0.11] text-[#FF6E42] tabular-nums">
                      Revision {selectedDoc.currentRevision}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-mono text-[#A1A1AA]">
                    <span>Scope: <strong className="text-[#F4F4F5]">{selectedDoc.scope}</strong></span>
                    <span>&bull;</span>
                    <span>Category: <strong className="text-[#F4F4F5]">{CATEGORY_LABELS[selectedDoc.category] || selectedDoc.category}</strong></span>
                    <span>&bull;</span>
                    <span>Author: <strong className="text-[#F4F4F5]">{selectedDoc.author}</strong></span>
                    <span>&bull;</span>
                    <span title={selectedDoc.contentHash}>SHA: {selectedDoc.contentHash.slice(0, 8)}...</span>
                  </div>
                </div>

                {/* Document Actions */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-[#16161A] p-0.5 rounded-lg border border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setActiveTab('content')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        activeTab === 'content'
                          ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                      }`}
                    >
                      Content
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer tabular-nums ${
                        activeTab === 'history'
                          ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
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
                            ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                            : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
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
                        className="px-2.5 py-1 rounded-md bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] text-xs font-medium hover:bg-[#1E1E24] transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDocToArchive(selectedDoc);
                          setShowArchiveConfirm(true);
                        }}
                        className="p-1.5 rounded-md bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] hover:text-[#EF4444] hover:border-[#EF4444]/40 transition-colors cursor-pointer"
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
                      className="px-2.5 py-1 rounded-md bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] text-xs font-medium flex items-center gap-1 hover:bg-[#1E1E24] transition-colors cursor-pointer"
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
                      <div className="p-3 rounded-lg bg-[#F59E0B]/[0.10] border border-[#F59E0B]/25 text-xs text-[#F59E0B] flex items-center gap-2">
                        <AlertTriangle size={14} />
                        <span>This document is marked as requiring verification against the repository.</span>
                      </div>
                    )}
                    <div className="bg-[#111113] border border-white/[0.06] rounded-xl p-5">
                      <MarkdownContent content={selectedDoc.contentMarkdown} />
                    </div>
                  </div>
                )}

                {activeTab === 'history' && (
                  <div className="max-w-[74ch] mx-auto space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider font-mono text-[#A1A1AA] mb-2 tabular-nums">
                      Revision Timeline ({revisions.length} total)
                    </h4>
                    {revisions.map((rev) => (
                      <div
                        key={rev.id}
                        className={`p-3.5 rounded-xl border transition-colors ${
                          rev.revision === selectedDoc.currentRevision
                            ? 'bg-[#16161A] border-[#FF6E42]/40'
                            : 'bg-[#111113] border-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-[#F4F4F5]">
                              Revision {rev.revision}
                            </span>
                            {rev.revision === selectedDoc.currentRevision && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#22C55E]/[0.12] border border-[#22C55E]/25 text-[#22C55E] font-semibold font-mono">
                                Current
                              </span>
                            )}
                            <span className="text-[11px] text-[#A1A1AA] font-mono">
                              &bull; Author: {rev.author} ({rev.provenance})
                            </span>
                          </div>

                          <span className="text-[11px] text-[#71717A] font-mono tabular-nums">
                            {new Date(rev.createdAt).toLocaleString()}
                          </span>
                        </div>

                        {rev.changeSummary && (
                          <div className="mt-2 text-xs text-[#A1A1AA] font-sans italic">
                            &ldquo;{rev.changeSummary}&rdquo;
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-mono text-[#71717A]">
                          <span>SHA: {rev.contentHash.slice(0, 12)}...</span>
                          {rev.revision !== selectedDoc.currentRevision && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRevisionNum(rev.revision);
                                setActiveTab('diff');
                              }}
                              className="text-[#FF6E42] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                            >
                              <span>Compare with Current</span>
                              <GitCompare size={11} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'diff' && (
                  <div className="max-w-4xl mx-auto space-y-4">
                    <div className="p-3 bg-[#111113] border border-white/[0.06] rounded-lg flex items-center justify-between text-xs font-mono">
                      <div className="flex items-center gap-2">
                        <span className="text-[#A1A1AA]">Comparing:</span>
                        <select
                          value={selectedRevisionNum || ''}
                          onChange={(e) => setSelectedRevisionNum(Number(e.target.value))}
                          className="bg-[#16161A] border border-white/[0.11] rounded px-2 py-0.5 text-xs text-[#F4F4F5]"
                        >
                          {revisions
                            .filter((r) => r.revision !== selectedDoc.currentRevision)
                            .map((r) => (
                              <option key={r.revision} value={r.revision}>
                                Revision {r.revision} ({new Date(r.createdAt).toLocaleDateString()})
                              </option>
                            ))}
                        </select>
                        <ArrowRight size={12} className="text-[#71717A]" />
                        <span className="font-semibold text-[#22C55E]">Current (Rev {selectedDoc.currentRevision})</span>
                      </div>
                    </div>

                    <div className="border border-white/[0.06] rounded-xl overflow-hidden bg-[#111113] font-mono text-xs">
                      {diffLinesData.map((part: Change, idx: number) => {
                        const isAdded = part.added;
                        const isRemoved = part.removed;
                        let lineStyle = 'text-[#A1A1AA]';
                        let prefix = ' ';
                        let bgStyle = 'bg-transparent';

                        if (isAdded) {
                          lineStyle = 'text-[#22C55E] font-medium';
                          prefix = '+';
                          bgStyle = 'bg-[#22C55E]/[0.10]';
                        } else if (isRemoved) {
                          lineStyle = 'text-[#EF4444] font-medium';
                          prefix = '-';
                          bgStyle = 'bg-[#EF4444]/[0.12]';
                        }

                        return (
                          <div
                            key={idx}
                            className={`px-4 py-1 flex items-start gap-3 whitespace-pre-wrap ${bgStyle} ${lineStyle}`}
                          >
                            <span className="select-none text-[#71717A] shrink-0 font-bold">{prefix}</span>
                            <span className="flex-1">{part.value}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-[#71717A] space-y-2">
              <BookOpen size={22} className="text-[#71717A]" />
              <p>Select a context document from the left list to inspect its Markdown and revisions.</p>
            </div>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-xl bg-[#111113] border border-white/[0.11] rounded-xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">Create Context Document</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close Create Modal"
                title="Close Create Modal"
                className="text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg bg-[#EF4444]/[0.12] border border-[#EF4444]/30 text-xs text-[#EF4444] font-mono">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Scope</label>
                <select
                  value={formScope}
                  onChange={(e) => setFormScope(e.target.value as ContextScope)}
                  className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] focus:border-[#FF6E42] focus:outline-none"
                >
                  <option value="project">Project Context (Survives Sessions)</option>
                  <option value="session" disabled={!session}>
                    Session Context ({session ? session.title : 'No active session'})
                  </option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Category</label>
                <input
                  type="text"
                  required
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  placeholder="e.g. architecture_decisions"
                  className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Document Title</label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Database Architecture Decisions"
                className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Markdown Content</label>
              <textarea
                required
                rows={8}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                placeholder="# Decisions..."
                className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg p-3 text-xs text-[#F4F4F5] placeholder:text-[#71717A] font-mono focus:border-[#FF6E42] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Change Summary</label>
              <input
                type="text"
                value={formChangeSummary}
                onChange={(e) => setFormChangeSummary(e.target.value)}
                placeholder="Initial creation rationale"
                className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-none"
              />
            </div>

            <Checkbox
              checked={formRequiresVerification}
              onCheckedChange={setFormRequiresVerification}
              label="Flag as requiring verification against repository"
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] text-xs hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FF6E42] text-[#09090B] font-semibold text-xs hover:bg-[#ff825c] transition-colors cursor-pointer"
              >
                Create Document
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-xs p-4">
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-xl bg-[#111113] border border-white/[0.11] rounded-xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">
                Edit Document (Rev {selectedDoc.currentRevision} &rarr; {selectedDoc.currentRevision + 1})
              </h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                aria-label="Close Edit Modal"
                title="Close Edit Modal"
                className="text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg bg-[#EF4444]/[0.12] border border-[#EF4444]/30 text-xs text-[#EF4444] font-mono">
                {formError}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Document Title</label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] focus:border-[#FF6E42] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Category</label>
              <input
                type="text"
                required
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] focus:border-[#FF6E42] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Markdown Content</label>
              <textarea
                required
                rows={8}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg p-3 text-xs text-[#F4F4F5] font-mono focus:border-[#FF6E42] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] uppercase">Change Summary (Required for history)</label>
              <input
                type="text"
                required
                value={formChangeSummary}
                onChange={(e) => setFormChangeSummary(e.target.value)}
                placeholder="What changed in this revision?"
                className="w-full bg-[#16161A] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="px-4 py-2 rounded-lg bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] text-xs hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FF6E42] text-[#09090B] font-semibold text-xs hover:bg-[#ff825c] transition-colors cursor-pointer"
              >
                Save Revision {selectedDoc.currentRevision + 1}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Archive / Restore Confirmation Modal */}
      {showArchiveConfirm && docToArchive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-[#111113] border border-white/[0.11] rounded-xl p-5 space-y-4 shadow-2xl">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              {docToArchive.isArchived ? 'Restore Context Document' : 'Archive Context Document'}
            </h3>
            <p className="text-xs text-[#A1A1AA] font-mono leading-relaxed">
              {docToArchive.isArchived
                ? `Are you sure you want to restore "${docToArchive.title}"? It will reappear in active searches and be discoverable by ChatGPT.`
                : `Are you sure you want to archive "${docToArchive.title}"? Archived documents will no longer be attached to tasks or included in active context manifests.`}
            </p>
            <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  setShowArchiveConfirm(false);
                  setDocToArchive(null);
                }}
                className="px-4 py-2 rounded-lg bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] text-xs hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleArchiveToggle(docToArchive)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  docToArchive.isArchived
                    ? 'bg-[#1E1E24] text-[#F4F4F5] border border-white/[0.11] hover:bg-[#27272F]'
                    : 'bg-[#EF4444] text-[#F4F4F5] hover:bg-[#dc2626]'
                }`}
              >
                {docToArchive.isArchived ? 'Confirm Restore' : 'Confirm Archive'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
