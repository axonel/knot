import React from 'react';
import { ArrowRight, GitCompare } from 'lucide-react';
import type { Change } from 'diff';
import type { ContextDocument, ContextRevision } from '../../../shared/types.js';

interface ContextHistoryViewProps {
  selectedDoc: ContextDocument;
  revisions: ContextRevision[];
  onCompareRevision: (revision: number) => void;
}

export const ContextHistoryView: React.FC<ContextHistoryViewProps> = ({
  selectedDoc,
  revisions,
  onCompareRevision,
}) => (
  <div className="max-w-[74ch] mx-auto space-y-3">
    <h4 className="text-[13px] font-semibold text-fg-secondary mb-2 tabular-nums">
      Revision Timeline ({revisions.length} total)
    </h4>
    {revisions.map((rev) => (
      <div
        key={rev.id}
        className={`p-3.5 rounded-[6px] border transition-colors ${
          rev.revision === selectedDoc.currentRevision
            ? 'bg-surface border-border'
            : 'bg-sidebar border-border-subtle'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs text-fg tabular-nums">
              Revision {rev.revision}
            </span>
            {rev.revision === selectedDoc.currentRevision && (
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-success-bg border border-success/25 text-success font-semibold font-mono">
                Current
              </span>
            )}
            <span className="text-[11px] text-fg-secondary font-mono">
              &bull; Author: {rev.author} ({rev.provenance})
            </span>
          </div>

          <span className="text-[11px] text-fg-muted font-mono tabular-nums">
            {new Date(rev.createdAt).toLocaleString()}
          </span>
        </div>

        {rev.changeSummary && (
          <div className="mt-2 text-xs text-fg-secondary font-sans italic">
            &ldquo;{rev.changeSummary}&rdquo;
          </div>
        )}

        <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-mono text-fg-muted">
          <span>SHA: {rev.contentHash.slice(0, 12)}...</span>
          {rev.revision !== selectedDoc.currentRevision && (
            <button
              type="button"
              onClick={() => onCompareRevision(rev.revision)}
              className="text-accent hover:underline flex items-center gap-1 font-semibold cursor-pointer"
            >
              <span>Compare with Current</span>
              <GitCompare size={11} />
            </button>
          )}
        </div>
      </div>
    ))}
  </div>
);

interface ContextDiffViewProps {
  selectedDoc: ContextDocument;
  revisions: ContextRevision[];
  selectedRevisionNum: number | null;
  diffLinesData: Change[];
  onSelectRevision: (revision: number) => void;
}

export const ContextDiffView: React.FC<ContextDiffViewProps> = ({
  selectedDoc,
  revisions,
  selectedRevisionNum,
  diffLinesData,
  onSelectRevision,
}) => (
  <div className="max-w-4xl mx-auto space-y-4">
    <div className="p-3 bg-sidebar border border-border-subtle rounded-[6px] flex items-center justify-between text-xs font-mono">
      <div className="flex items-center gap-2">
        <span className="text-fg-secondary">Comparing:</span>
        <select
          value={selectedRevisionNum || ''}
          onChange={(e) => onSelectRevision(Number(e.target.value))}
          className="bg-surface border border-border rounded px-2 py-0.5 text-xs text-fg"
        >
          {revisions
            .filter((r) => r.revision !== selectedDoc.currentRevision)
            .map((r) => (
              <option key={r.revision} value={r.revision}>
                Revision {r.revision} ({new Date(r.createdAt).toLocaleDateString()})
              </option>
            ))}
        </select>
        <ArrowRight size={12} className="text-fg-muted" />
        <span className="font-semibold text-success">Current (Rev {selectedDoc.currentRevision})</span>
      </div>
    </div>

    <div className="border border-border-subtle rounded-[6px] overflow-hidden bg-sidebar font-mono text-xs">
      {diffLinesData.map((part, idx) => {
        const lineStyle = part.added
          ? 'text-success font-medium'
          : part.removed
          ? 'text-error-text font-medium'
          : 'text-fg-secondary';
        const prefix = part.added ? '+' : part.removed ? '-' : ' ';
        const bgStyle = part.added
          ? 'bg-success-bg'
          : part.removed
          ? 'bg-error-bg'
          : 'bg-transparent';

        return (
          <div
            key={idx}
            className={`px-4 py-1 flex items-start gap-3 whitespace-pre-wrap ${bgStyle} ${lineStyle}`}
          >
            <span className="select-none text-fg-muted shrink-0 font-bold">{prefix}</span>
            <span className="flex-1">{part.value}</span>
          </div>
        );
      })}
    </div>
  </div>
);
