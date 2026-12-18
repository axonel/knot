import React, { useState, useEffect, useMemo } from 'react';
import {
  GitCommit,
  GitBranch,
  X,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Search,
  HelpCircle,
} from 'lucide-react';
import type { TaskGitInspectionResult } from '../../../shared/types.js';
import { useClipboard } from '../../hooks/useClipboard.js';
import { DiffHunkView, renderChangeTypeIcon, renderFileProvenanceBadge } from './DiffHunkView.js';

interface GitDiffViewerProps {
  taskId: string;
  onClose: () => void;
}

type FilterOption = 'all' | 'added' | 'modified' | 'deleted' | 'staged' | 'unstaged' | 'uncertain';

export const GitDiffViewer: React.FC<GitDiffViewerProps> = ({ taskId, onClose }) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<TaskGitInspectionResult | null>(null);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterOption>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { copied: copiedCommit, copy: copyCommit } = useClipboard(2000);

  useEffect(() => {
    let isCancelled = false;

    const fetchDiff = async () => {
      setLoading(true);
      setError(null);
      try {
        if (!window.knotApi?.git?.getTaskDiff) {
          throw new Error('Git inspection API not available in desktop runtime.');
        }
        const res = await window.knotApi.git.getTaskDiff(taskId);
        if (!isCancelled) {
          setInspection(res);
          if (res.files.length > 0) {
            setSelectedFilePath(res.files[0].path);
          }
        }
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchDiff();

    return () => {
      isCancelled = true;
    };
  }, [taskId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const handleCopyCommit = (hash: string) => {
    void copyCommit(hash, 'commit');
  };

  const filteredFiles = useMemo(() => {
    if (!inspection) return [];
    return inspection.files.filter((file) => {
      // Filter by type
      if (activeFilter === 'added' && file.changeType !== 'added' && file.changeType !== 'untracked') return false;
      if (activeFilter === 'modified' && file.changeType !== 'modified' && file.changeType !== 'renamed') return false;
      if (activeFilter === 'deleted' && file.changeType !== 'deleted') return false;
      if (activeFilter === 'staged' && !file.isStaged) return false;
      if (activeFilter === 'unstaged' && (file.isStaged || file.isUntracked)) return false;
      if (activeFilter === 'uncertain' && file.provenance !== 'attribution-uncertain') return false;

      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return file.path.toLowerCase().includes(q) || (file.oldPath && file.oldPath.toLowerCase().includes(q));
      }

      return true;
    });
  }, [inspection, activeFilter, searchQuery]);

  const selectedFile = useMemo(() => {
    if (!inspection || !selectedFilePath) return null;
    return inspection.files.find((f) => f.path === selectedFilePath) || null;
  }, [inspection, selectedFilePath]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Git Change Inspection and Diff Viewer"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
    >
      <div className="w-full max-w-6xl h-[88vh] bg-canvas border border-border rounded-[8px] flex flex-col overflow-hidden text-fg">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-sidebar border-b border-border-subtle shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-[6px] bg-surface border border-border-subtle text-accent">
              <GitCommit size={17} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold truncate text-fg">Git Change Inspection</h2>
              <p className="text-[11px] text-fg-muted truncate font-mono">
                Task: {inspection?.taskTitle || taskId}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[6px] text-fg-secondary hover:text-fg hover:bg-hover transition-colors cursor-pointer"
            title="Close Diff Viewer"
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-fg-secondary">
            <div className="w-7 h-7 border-2 border-border border-t-accent rounded-full animate-spin mb-3" />
            <p className="text-sm font-medium">Inspecting Git changes &amp; calculating task attribution...</p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-lg mx-auto">
            <AlertTriangle size={34} className="text-error-text mb-3" />
            <h3 className="text-base font-semibold text-fg mb-1">Git Inspection Failed</h3>
            <p className="text-xs text-fg-secondary font-mono bg-sidebar p-3 rounded-[6px] border border-border-subtle text-left w-full mb-4 whitespace-pre-wrap">
              {error}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-[6px] bg-surface hover:bg-hover border border-border text-fg text-xs font-semibold transition-colors cursor-pointer"
            >
              Close Viewer
            </button>
          </div>
        )}

        {/* Loaded Inspection Content */}
        {!loading && inspection && (
          <>
            {/* Repository & Task Context Bar */}
            <div className="px-4 py-2.5 bg-sidebar border-b border-border-subtle text-xs space-y-2 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Branch */}
                  <div className="flex items-center gap-1.5 font-mono text-fg-secondary">
                    <GitBranch size={13} className="text-fg-muted" />
                    <span className="text-fg">{inspection.branch || 'HEAD'}</span>
                  </div>

                  {/* Commit Hash if verified */}
                  {inspection.verifiedCommitHash && (
                    <div className="flex items-center gap-1 font-mono text-fg-secondary">
                      <GitCommit size={13} className="text-fg-muted" />
                      <span>{inspection.verifiedCommitHash.slice(0, 8)}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyCommit(inspection.verifiedCommitHash!)}
                        className="p-1 hover:text-fg text-fg-muted rounded cursor-pointer transition-colors"
                        title="Copy commit hash"
                        aria-label="Copy commit hash"
                      >
                        {copiedCommit ? <Check size={11} className="text-success" /> : <Copy size={11} />}
                      </button>
                    </div>
                  )}

                  {/* Attribution Confidence Chip */}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                      inspection.attributionConfidence === 'high'
                        ? 'bg-success-bg text-success border-success/25'
                        : inspection.attributionConfidence === 'medium'
                        ? 'bg-surface text-fg-secondary border-border'
                        : 'bg-warning-bg text-warning border-warning/25'
                    }`}
                  >
                    {inspection.attributionConfidence === 'high'
                      ? 'Likely Task-Derived (Clean Baseline)'
                      : inspection.attributionConfidence === 'medium'
                      ? 'Medium Attribution'
                      : 'Attribution Uncertain (Dirty Baseline)'}
                  </span>
                </div>

                {/* Summary Metrics */}
                <div className="flex items-center gap-2.5 font-mono text-[11px] text-fg-secondary tabular-nums">
                  <span>{inspection.summary.totalFiles} files</span>
                  <span className="text-success font-semibold">+{inspection.summary.totalAdditions}</span>
                  <span className="text-error-text font-semibold">-{inspection.summary.totalDeletions}</span>
                  {inspection.summary.uncertainCount > 0 && (
                    <span className="text-warning">({inspection.summary.uncertainCount} uncertain)</span>
                  )}
                </div>
              </div>

              {/* Warnings and Attribution Notes */}
              {inspection.repositoryChangedSinceCompletion && (
                <div className="flex items-center gap-2 p-2 rounded-[6px] bg-warning-bg border border-warning/25 text-[11px] text-fg">
                  <AlertTriangle size={13} className="shrink-0 text-warning" />
                  <span>
                    <strong>Repository state moved:</strong> HEAD or working tree has changed since this task completed.
                    Current diff may reflect subsequent edits.
                  </span>
                </div>
              )}

              {inspection.attributionNotes && inspection.attributionNotes.length > 0 && !inspection.repositoryChangedSinceCompletion && (
                <div className="flex items-start gap-1.5 text-[11px] text-fg-secondary font-mono">
                  <HelpCircle size={12} className="text-fg-muted mt-0.5 shrink-0" />
                  <span>{inspection.attributionNotes.join(' ')}</span>
                </div>
              )}
            </div>

            {/* Main Area: Dedicated Empty State OR Sidebar + Diff Viewer */}
            {inspection.files.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto">
                <CheckCircle2 size={36} className="text-success mb-3" />
                <h3 className="text-base font-semibold text-fg mb-1">No Git Changes Detected</h3>
                <p className="text-xs text-fg-secondary">
                  This task produced no committed or working-tree file modifications.
                </p>
              </div>
            ) : (
              <div className="flex-1 flex min-h-0 overflow-hidden">
                {/* Left Sidebar: Changed Files */}
                <div className="w-80 border-r border-border-subtle bg-sidebar flex flex-col shrink-0">
                  {/* Search & Filter Bar */}
                  <div className="p-2.5 border-b border-border-subtle space-y-2 shrink-0">
                    <div className="relative">
                      <Search size={13} className="absolute left-2.5 top-2 text-fg-muted" />
                      <input
                        type="text"
                        placeholder="Filter changed files..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-surface border border-border-subtle rounded-md pl-8 pr-2.5 py-1 text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:border-accent"
                      />
                    </div>

                    {/* Filter chips */}
                    <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                      <button
                        type="button"
                        onClick={() => setActiveFilter('all')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'all'
                            ? 'bg-hover text-fg border-border-strong'
                            : 'bg-surface text-fg-secondary border-border-subtle hover:text-fg'
                        }`}
                      >
                        All ({inspection.summary.totalFiles})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('added')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'added'
                            ? 'bg-hover text-fg border-border-strong'
                            : 'bg-surface text-fg-secondary border-border-subtle hover:text-fg'
                        }`}
                      >
                        Added
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('modified')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'modified'
                            ? 'bg-hover text-fg border-border-strong'
                            : 'bg-surface text-fg-secondary border-border-subtle hover:text-fg'
                        }`}
                      >
                        Modified
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('deleted')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'deleted'
                            ? 'bg-hover text-fg border-border-strong'
                            : 'bg-surface text-fg-secondary border-border-subtle hover:text-fg'
                        }`}
                      >
                        Deleted
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('staged')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'staged'
                            ? 'bg-hover text-fg border-border-strong'
                            : 'bg-surface text-fg-secondary border-border-subtle hover:text-fg'
                        }`}
                      >
                        Staged ({inspection.summary.stagedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('unstaged')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'unstaged'
                            ? 'bg-hover text-fg border-border-strong'
                            : 'bg-surface text-fg-secondary border-border-subtle hover:text-fg'
                        }`}
                      >
                        Unstaged ({inspection.summary.unstagedCount})
                      </button>
                      {inspection.summary.uncertainCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveFilter('uncertain')}
                          className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                            activeFilter === 'uncertain'
                              ? 'bg-warning-bg text-warning border-warning/25'
                              : 'bg-surface text-warning border-warning/25 hover:bg-warning-bg'
                          }`}
                        >
                          Uncertain ({inspection.summary.uncertainCount})
                        </button>
                      )}
                    </div>
                  </div>

                  {/* File list */}
                  <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
                    {filteredFiles.length === 0 ? (
                      <div className="p-4 text-center text-xs text-fg-muted font-mono">
                        No matching files found.
                      </div>
                    ) : (
                      filteredFiles.map((file) => {
                        const isSelected = selectedFilePath === file.path;
                        return (
                          <button
                            type="button"
                            key={file.path}
                            onClick={() => setSelectedFilePath(file.path)}
                            className={`w-full text-left p-2 rounded-[6px] border transition-colors flex flex-col gap-1 cursor-pointer ${
                              isSelected
                                ? 'bg-hover border-white/[0.14] text-fg'
                                : 'bg-surface border-transparent text-fg-secondary hover:bg-surface hover:border-border-subtle hover:text-fg'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {renderChangeTypeIcon(file.changeType)}
                              <span className="text-xs font-mono font-medium truncate flex-1" title={file.path}>
                                {file.path}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] font-mono text-fg-muted pl-5 tabular-nums">
                              <div className="flex items-center gap-1.5">
                                {file.additions > 0 && (
                                  <span className="text-success font-semibold">+{file.additions}</span>
                                )}
                                {file.deletions > 0 && (
                                  <span className="text-error-text font-semibold">-{file.deletions}</span>
                                )}
                                {file.isStaged && <span className="text-fg-secondary font-semibold">[staged]</span>}
                                {file.isUntracked && <span className="text-warning">[untracked]</span>}
                              </div>
                              {renderFileProvenanceBadge(file.provenance)}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right Panel: Unified Diff View */}
                <div className="flex-1 flex flex-col min-w-0 bg-canvas overflow-hidden">
                  {selectedFile ? (
                    <DiffHunkView selectedFile={selectedFile} />
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-fg-muted text-xs">
                      Select a changed file from the sidebar to inspect its diff.
                    </div>
                  )}
                </div>
            </div>
          )}
        </>
      )}
      </div>
    </div>
  );
};
