import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode,
  FileEdit,
  FileMinus,
  FilePlus,
  HelpCircle,
  ShieldAlert,
} from 'lucide-react';
import type { FileChangeType, FileDiffEntry, FileProvenance } from '../../../shared/types.js';

export function renderChangeTypeIcon(type: FileChangeType): React.ReactNode {
  switch (type) {
    case 'added':
    case 'untracked':
      return <FilePlus size={14} className="text-success shrink-0" />;
    case 'deleted':
      return <FileMinus size={14} className="text-error-text shrink-0" />;
    case 'renamed':
    case 'modified':
    default:
      return <FileEdit size={14} className="text-warning shrink-0" />;
  }
}

export function renderFileProvenanceBadge(provenance: FileProvenance): React.ReactNode {
  switch (provenance) {
    case 'git-derived':
      return (
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-success-bg text-success border border-success/25">
          Git-derived
        </span>
      );
    case 'antigravity-reported':
      return (
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-accent-muted text-accent border border-accent/30">
          Antigravity-reported
        </span>
      );
    case 'attribution-uncertain':
      return (
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-warning-bg text-warning border border-warning/25">
          Attribution uncertain
        </span>
      );
  }
}

interface DiffHunkViewProps {
  selectedFile: FileDiffEntry;
}

export const DiffHunkView: React.FC<DiffHunkViewProps> = ({ selectedFile }) => (
  <>
    <div className="px-4 py-2.5 bg-sidebar border-b border-border-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        {renderChangeTypeIcon(selectedFile.changeType)}
        <span className="text-xs font-mono font-semibold truncate text-fg">
          {selectedFile.path}
        </span>
        {selectedFile.oldPath && (
          <span className="text-[11px] font-mono text-fg-muted truncate">
            (renamed from {selectedFile.oldPath})
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
          {selectedFile.additions > 0 && (
            <span className="text-success font-semibold">+{selectedFile.additions}</span>
          )}
          {selectedFile.deletions > 0 && (
            <span className="text-error-text font-semibold">-{selectedFile.deletions}</span>
          )}
        </div>
        {renderFileProvenanceBadge(selectedFile.provenance)}
      </div>
    </div>

    {selectedFile.attributionReason && (
      <div className="px-4 py-1.5 bg-sidebar border-b border-border-subtle text-[11px] font-mono text-fg-secondary flex items-center gap-1.5">
        <HelpCircle size={12} className="text-fg-muted shrink-0" />
        <span>{selectedFile.attributionReason}</span>
      </div>
    )}

    <div className="flex-1 overflow-auto p-3 font-mono text-xs">
      {selectedFile.omittedReason ? (
        <div className="h-full flex flex-col items-center justify-center text-center p-8 max-w-md mx-auto">
          {selectedFile.omittedReason === 'sensitive_file' ? (
            <>
              <ShieldAlert size={34} className="text-error-text mb-3" />
              <h4 className="text-sm font-semibold text-fg mb-1">Diff Omitted for Security</h4>
              <p className="text-xs text-fg-secondary">
                Diff omitted: File may contain sensitive credentials or secrets.
              </p>
            </>
          ) : selectedFile.omittedReason === 'binary' ? (
            <>
              <FileCode size={34} className="text-fg-muted mb-3" />
              <h4 className="text-sm font-semibold text-fg mb-1">Binary File</h4>
              <p className="text-xs text-fg-secondary">Diff omitted: Binary file detected.</p>
            </>
          ) : selectedFile.omittedReason === 'large_file' ? (
            <>
              <AlertTriangle size={34} className="text-warning mb-3" />
              <h4 className="text-sm font-semibold text-fg mb-1">Large File</h4>
              <p className="text-xs text-fg-secondary">
                Diff omitted: File exceeds display threshold.
              </p>
            </>
          ) : (
            <>
              <CheckCircle2 size={34} className="text-success mb-3" />
              <h4 className="text-sm font-semibold text-fg mb-1">Empty Diff</h4>
              <p className="text-xs text-fg-secondary">
                No textual changes detected between baselines.
              </p>
            </>
          )}
        </div>
      ) : selectedFile.hunks && selectedFile.hunks.length > 0 ? (
        <div className="space-y-4">
          {selectedFile.hunks.map((hunk, hIdx) => (
            <div key={hIdx} className="border border-border-subtle rounded-[6px] overflow-hidden">
              <div className="px-3 py-1.5 bg-surface text-fg-secondary font-semibold text-[11px] border-b border-border-subtle">
                {hunk.header}
              </div>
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
                            ? 'bg-success-bg text-fg'
                            : isDel
                            ? 'bg-error-bg text-error-text'
                            : 'hover:bg-white/[0.03] text-fg-secondary'
                        }
                      >
                        <td className="w-10 px-2 py-0.5 text-right text-[10px] text-fg-muted select-none border-r border-border-subtle tabular-nums">
                          {line.oldLineNumber ?? ''}
                        </td>
                        <td className="w-10 px-2 py-0.5 text-right text-[10px] text-fg-muted select-none border-r border-border-subtle tabular-nums">
                          {line.newLineNumber ?? ''}
                        </td>
                        <td
                          className={`w-5 px-1 py-0.5 text-center select-none font-bold ${
                            isAdd ? 'text-success' : isDel ? 'text-error-text' : ''
                          }`}
                        >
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
        <div className="h-full flex items-center justify-center text-fg-muted text-xs">
          No diff available for this file.
        </div>
      )}
    </div>
  </>
);
