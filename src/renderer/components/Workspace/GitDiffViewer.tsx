import React, { useState, useEffect, useMemo } from 'react';
import {
  GitCommit,
  GitBranch,
  X,
  FileCode,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  ShieldAlert,
  Search,
  FilePlus,
  FileEdit,
  FileMinus,
  HelpCircle,
} from 'lucide-react';
import type { TaskGitInspectionResult, FileChangeType, FileProvenance } from '../../../shared/types.js';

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
  const [copiedCommit, setCopiedCommit] = useState<boolean>(false);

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
    navigator.clipboard.writeText(hash);
    setCopiedCommit(true);
    setTimeout(() => setCopiedCommit(false), 2000);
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

  const renderChangeTypeIcon = (type: FileChangeType) => {
    switch (type) {
      case 'added':
      case 'untracked':
        return <FilePlus size={14} className="text-[#22C55E] shrink-0" />;
      case 'deleted':
        return <FileMinus size={14} className="text-[#EF4444] shrink-0" />;
      case 'renamed':
      case 'modified':
      default:
        return <FileEdit size={14} className="text-[#F59E0B] shrink-0" />;
    }
  };

  const renderProvenanceBadge = (provenance: FileProvenance) => {
    switch (provenance) {
      case 'git-derived':
        return (
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#22C55E]/[0.12] text-[#22C55E] border border-[#22C55E]/25">
            Git-derived
          </span>
        );
      case 'antigravity-reported':
        return (
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#FF6E42]/[0.12] text-[#FF6E42] border border-[#FF6E42]/30">
            Antigravity-reported
          </span>
        );
      case 'attribution-uncertain':
        return (
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#F59E0B]/[0.12] text-[#F59E0B] border border-[#F59E0B]/30">
            Attribution uncertain
          </span>
        );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Git Change Inspection and Diff Viewer"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-sm p-4 animate-in fade-in duration-150"
    >
      <div className="w-full max-w-6xl h-[88vh] bg-[#09090B] border border-white/[0.11] rounded-xl shadow-2xl flex flex-col overflow-hidden text-[#F4F4F5]">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#111113] border-b border-white/[0.06] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-[#16161A] border border-white/[0.06] text-[#FF6E42]">
              <GitCommit size={17} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold truncate text-[#F4F4F5]">Git Change Inspection</h2>
              <p className="text-[11px] text-[#71717A] truncate font-mono">
                Task: {inspection?.taskTitle || taskId}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
            title="Close Diff Viewer"
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#A1A1AA]">
            <div className="w-8 h-8 border-2 border-[#1E1E24] border-t-[#FF6E42] rounded-full animate-spin mb-3" />
            <p className="text-sm font-medium">Inspecting Git changes &amp; calculating task attribution...</p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-lg mx-auto">
            <AlertTriangle size={34} className="text-[#EF4444] mb-3" />
            <h3 className="text-base font-semibold text-[#F4F4F5] mb-1">Git Inspection Failed</h3>
            <p className="text-xs text-[#A1A1AA] font-mono bg-[#111113] p-3 rounded-lg border border-white/[0.06] text-left w-full mb-4 whitespace-pre-wrap">
              {error}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-[#16161A] hover:bg-[#1E1E24] border border-white/[0.11] text-[#F4F4F5] text-xs font-semibold transition-colors cursor-pointer"
            >
              Close Viewer
            </button>
          </div>
        )}

        {/* Loaded Inspection Content */}
        {!loading && inspection && (
          <>
            {/* Repository & Task Context Bar */}
            <div className="px-4 py-2.5 bg-[#111113] border-b border-white/[0.06] text-xs space-y-2 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Branch */}
                  <div className="flex items-center gap-1.5 font-mono text-[#A1A1AA]">
                    <GitBranch size={13} className="text-[#71717A]" />
                    <span className="text-[#F4F4F5]">{inspection.branch || 'HEAD'}</span>
                  </div>

                  {/* Commit Hash if verified */}
                  {inspection.verifiedCommitHash && (
                    <div className="flex items-center gap-1 font-mono text-[#A1A1AA]">
                      <GitCommit size={13} className="text-[#71717A]" />
                      <span>{inspection.verifiedCommitHash.slice(0, 8)}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyCommit(inspection.verifiedCommitHash!)}
                        className="p-1 hover:text-[#F4F4F5] text-[#71717A] rounded cursor-pointer transition-colors"
                        title="Copy commit hash"
                        aria-label="Copy commit hash"
                      >
                        {copiedCommit ? <Check size={11} className="text-[#22C55E]" /> : <Copy size={11} />}
                      </button>
                    </div>
                  )}

                  {/* Attribution Confidence Chip */}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                      inspection.attributionConfidence === 'high'
                        ? 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/25'
                        : inspection.attributionConfidence === 'medium'
                        ? 'bg-[#16161A] text-[#A1A1AA] border-white/[0.11]'
                        : 'bg-[#F59E0B]/[0.12] text-[#F59E0B] border-[#F59E0B]/30'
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
                <div className="flex items-center gap-2.5 font-mono text-[11px] text-[#A1A1AA] tabular-nums">
                  <span>{inspection.summary.totalFiles} files</span>
                  <span className="text-[#22C55E] font-semibold">+{inspection.summary.totalAdditions}</span>
                  <span className="text-[#EF4444] font-semibold">-{inspection.summary.totalDeletions}</span>
                  {inspection.summary.uncertainCount > 0 && (
                    <span className="text-[#F59E0B]">({inspection.summary.uncertainCount} uncertain)</span>
                  )}
                </div>
              </div>

              {/* Warnings and Attribution Notes */}
              {inspection.repositoryChangedSinceCompletion && (
                <div className="flex items-center gap-2 p-2 rounded-lg bg-[#F59E0B]/[0.10] border border-[#F59E0B]/25 text-[11px] text-[#F4F4F5]">
                  <AlertTriangle size={13} className="shrink-0 text-[#F59E0B]" />
                  <span>
                    <strong>Repository state moved:</strong> HEAD or working tree has changed since this task completed.
                    Current diff may reflect subsequent edits.
                  </span>
                </div>
              )}

              {inspection.attributionNotes && inspection.attributionNotes.length > 0 && !inspection.repositoryChangedSinceCompletion && (
                <div className="flex items-start gap-1.5 text-[11px] text-[#A1A1AA] font-mono">
                  <HelpCircle size={12} className="text-[#71717A] mt-0.5 shrink-0" />
                  <span>{inspection.attributionNotes.join(' ')}</span>
                </div>
              )}
            </div>

            {/* Main Area: Dedicated Empty State OR Sidebar + Diff Viewer */}
            {inspection.files.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto">
                <CheckCircle2 size={36} className="text-[#22C55E] mb-3" />
                <h3 className="text-base font-semibold text-[#F4F4F5] mb-1">No Git Changes Detected</h3>
                <p className="text-xs text-[#A1A1AA]">
                  This task produced no committed or working-tree file modifications.
                </p>
              </div>
            ) : (
              <div className="flex-1 flex min-h-0 overflow-hidden">
                {/* Left Sidebar: Changed Files */}
                <div className="w-80 border-r border-white/[0.06] bg-[#111113] flex flex-col shrink-0">
                  {/* Search & Filter Bar */}
                  <div className="p-2.5 border-b border-white/[0.06] space-y-2 shrink-0">
                    <div className="relative">
                      <Search size={13} className="absolute left-2.5 top-2 text-[#71717A]" />
                      <input
                        type="text"
                        placeholder="Filter changed files..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-[#16161A] border border-white/[0.06] rounded-md pl-8 pr-2.5 py-1 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FF6E42]"
                      />
                    </div>

                    {/* Filter chips */}
                    <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                      <button
                        type="button"
                        onClick={() => setActiveFilter('all')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'all'
                            ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.20]'
                            : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5]'
                        }`}
                      >
                        All ({inspection.summary.totalFiles})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('added')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'added'
                            ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.20]'
                            : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5]'
                        }`}
                      >
                        Added
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('modified')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'modified'
                            ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.20]'
                            : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5]'
                        }`}
                      >
                        Modified
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('deleted')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'deleted'
                            ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.20]'
                            : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5]'
                        }`}
                      >
                        Deleted
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('staged')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'staged'
                            ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.20]'
                            : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5]'
                        }`}
                      >
                        Staged ({inspection.summary.stagedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('unstaged')}
                        className={`px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                          activeFilter === 'unstaged'
                            ? 'bg-[#1E1E24] text-[#F4F4F5] border-white/[0.20]'
                            : 'bg-[#16161A] text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F4F5]'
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
                              ? 'bg-[#F59E0B]/[0.20] text-[#F59E0B] border-[#F59E0B]/40'
                              : 'bg-[#16161A] text-[#F59E0B] border-[#F59E0B]/25 hover:bg-[#F59E0B]/[0.12]'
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
                      <div className="p-4 text-center text-xs text-[#71717A] font-mono">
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
                            className={`w-full text-left p-2 rounded-lg border transition-colors flex flex-col gap-1 cursor-pointer ${
                              isSelected
                                ? 'bg-[#1E1E24] border-white/[0.14] text-[#F4F4F5]'
                                : 'bg-[#16161A]/60 border-transparent text-[#A1A1AA] hover:bg-[#16161A] hover:border-white/[0.06] hover:text-[#F4F4F5]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {renderChangeTypeIcon(file.changeType)}
                              <span className="text-xs font-mono font-medium truncate flex-1" title={file.path}>
                                {file.path}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] font-mono text-[#71717A] pl-5 tabular-nums">
                              <div className="flex items-center gap-1.5">
                                {file.additions > 0 && (
                                  <span className="text-[#22C55E] font-semibold">+{file.additions}</span>
                                )}
                                {file.deletions > 0 && (
                                  <span className="text-[#EF4444] font-semibold">-{file.deletions}</span>
                                )}
                                {file.isStaged && <span className="text-[#A1A1AA] font-semibold">[staged]</span>}
                                {file.isUntracked && <span className="text-[#F59E0B]">[untracked]</span>}
                              </div>
                              {renderProvenanceBadge(file.provenance)}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right Panel: Unified Diff View */}
                <div className="flex-1 flex flex-col min-w-0 bg-[#09090B] overflow-hidden">
                  {selectedFile ? (
                    <>
                      {/* Selected File Details Bar */}
                      <div className="px-4 py-2.5 bg-[#111113] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-2 min-w-0">
                          {renderChangeTypeIcon(selectedFile.changeType)}
                          <span className="text-xs font-mono font-semibold truncate text-[#F4F4F5]">
                            {selectedFile.path}
                          </span>
                          {selectedFile.oldPath && (
                            <span className="text-[11px] font-mono text-[#71717A] truncate">
                              (renamed from {selectedFile.oldPath})
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
                            {selectedFile.additions > 0 && (
                              <span className="text-[#22C55E] font-semibold">+{selectedFile.additions}</span>
                            )}
                            {selectedFile.deletions > 0 && (
                              <span className="text-[#EF4444] font-semibold">-{selectedFile.deletions}</span>
                            )}
                          </div>
                          {renderProvenanceBadge(selectedFile.provenance)}
                        </div>
                      </div>

                      {/* Attribution Note */}
                      {selectedFile.attributionReason && (
                        <div className="px-4 py-1.5 bg-[#111113]/60 border-b border-white/[0.06] text-[11px] font-mono text-[#A1A1AA] flex items-center gap-1.5">
                          <HelpCircle size={12} className="text-[#71717A] shrink-0" />
                          <span>{selectedFile.attributionReason}</span>
                        </div>
                      )}

                      {/* Diff View / Omission Banner */}
                      <div className="flex-1 overflow-auto p-3 font-mono text-xs">
                        {selectedFile.omittedReason ? (
                          <div className="h-full flex flex-col items-center justify-center text-center p-8 max-w-md mx-auto">
                            {selectedFile.omittedReason === 'sensitive_file' ? (
                              <>
                                <ShieldAlert size={34} className="text-[#EF4444] mb-3" />
                                <h4 className="text-sm font-semibold text-[#F4F4F5] mb-1">
                                  Diff Omitted for Security
                                </h4>
                                <p className="text-xs text-[#A1A1AA]">
                                  Diff omitted: File may contain sensitive credentials or secrets.
                                </p>
                              </>
                            ) : selectedFile.omittedReason === 'binary' ? (
                              <>
                                <FileCode size={34} className="text-[#71717A] mb-3" />
                                <h4 className="text-sm font-semibold text-[#F4F4F5] mb-1">Binary File</h4>
                                <p className="text-xs text-[#A1A1AA]">
                                  Diff omitted: Binary file detected.
                                </p>
                              </>
                            ) : selectedFile.omittedReason === 'large_file' ? (
                              <>
                                <AlertTriangle size={34} className="text-[#F59E0B] mb-3" />
                                <h4 className="text-sm font-semibold text-[#F4F4F5] mb-1">Large File</h4>
                                <p className="text-xs text-[#A1A1AA]">
                                  Diff omitted: File exceeds display threshold.
                                </p>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={34} className="text-[#22C55E] mb-3" />
                                <h4 className="text-sm font-semibold text-[#F4F4F5] mb-1">Empty Diff</h4>
                                <p className="text-xs text-[#A1A1AA]">
                                  No textual changes detected between baselines.
                                </p>
                              </>
                            )}
                          </div>
                        ) : selectedFile.hunks && selectedFile.hunks.length > 0 ? (
                        <div className="space-y-4">
                          {selectedFile.hunks.map((hunk, hIdx) => (
                            <div key={hIdx} className="border border-white/[0.06] rounded-lg overflow-hidden">
                              {/* Hunk Header */}
                              <div className="px-3 py-1.5 bg-[#16161A] text-[#A1A1AA] font-semibold text-[11px] border-b border-white/[0.06]">
                                {hunk.header}
                              </div>

                              {/* Hunk Lines */}
                              <table className="w-full border-collapse">
                                <tbody>
                                  {hunk.lines.map((line, lIdx) => {
                                    const isAdd = line.type === 'addition';
                                    const isDel = line.type === 'deletion';

                                    return (
                                      <tr
                                        key={lIdx}
                                        className={
                                          isAdd
                                            ? 'bg-[#22C55E]/[0.10] text-[#F4F4F5]'
                                            : isDel
                                            ? 'bg-[#EF4444]/[0.12] text-[#EF4444]'
                                            : 'hover:bg-white/[0.03] text-[#A1A1AA]'
                                        }
                                      >
                                        <td className="w-10 px-2 py-0.5 text-right text-[10px] text-[#71717A] select-none border-r border-white/[0.06] tabular-nums">
                                          {line.oldLineNumber ?? ''}
                                        </td>
                                        <td className="w-10 px-2 py-0.5 text-right text-[10px] text-[#71717A] select-none border-r border-white/[0.06] tabular-nums">
                                          {line.newLineNumber ?? ''}
                                        </td>
                                        <td className={`w-5 px-1 py-0.5 text-center select-none font-bold ${isAdd ? 'text-[#22C55E]' : isDel ? 'text-[#EF4444]' : ''}`}>
                                          {isAdd ? '+' : isDel ? '-' : ' '}
                                        </td>
                                        <td className="px-2 py-0.5 whitespace-pre overflow-x-auto">
                                          {line.content}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="h-full flex items-center justify-center text-[#71717A] text-xs">
                          No diff available for this file.
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-[#71717A] text-xs">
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
