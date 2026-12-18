import React, { useState } from 'react';
import {
  ShieldAlert,
  Terminal,
  FileCode,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  CheckCircle2,
  Workflow,
  ListChecks,
} from 'lucide-react';
import type { Task } from '../../../shared/types.js';
import { StatusBadge } from '../ui/StatusBadge.js';

interface TaskApprovalPreviewProps {
  task: Task;
  defaultExpanded?: boolean;
}

/**
 * Extracts declared shell commands strictly from task.payload or description code blocks.
 * Grounded in actual data — returns null if none were declared.
 */
function extractDeclaredCommands(task: Task): string[] | null {
  const commands: string[] = [];

  const payload = task.payload;
  if (payload) {
    if (Array.isArray(payload.commands)) {
      for (const cmd of payload.commands) {
        if (typeof cmd === 'string' && cmd.trim()) commands.push(cmd.trim());
      }
    } else if (typeof payload.command === 'string' && payload.command.trim()) {
      commands.push(payload.command.trim());
    } else if (typeof payload.cmd === 'string' && payload.cmd.trim()) {
      commands.push(payload.cmd.trim());
    }
  }

  // Also check code blocks in description if payload had none
  if (commands.length === 0 && task.description) {
    const codeBlockRegex = /```(?:bash|sh|shell|zsh)?\r?\n([\s\S]*?)```/g;
    let match: RegExpExecArray | null;
    while ((match = codeBlockRegex.exec(task.description)) !== null) {
      const block = match[1]?.trim();
      if (block) {
        const lines = block
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith('#'));
        if (lines.length > 0) {
          commands.push(...lines);
        }
      }
    }
  }

  return commands.length > 0 ? commands : null;
}

/**
 * Extracts declared file paths strictly from task.payload or gitBoundary.
 * Grounded in actual data — returns null if none were declared.
 */
function extractDeclaredFiles(task: Task): string[] | null {
  const files: Set<string> = new Set();

  const payload = task.payload as Record<string, unknown> | null | undefined;
  if (payload) {
    const candidateArrays = [
      payload.files,
      payload.affectedFiles,
      payload.paths,
      (payload.executionDetails as Record<string, unknown> | undefined)?.changedFiles,
    ];

    for (const arr of candidateArrays) {
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (typeof item === 'string' && item.trim()) {
            files.add(item.trim());
          }
        }
      }
    }
  }

  if (task.gitBoundary?.start) {
    const { unstagedFiles = [], untrackedFiles = [] } = task.gitBoundary.start;
    for (const f of unstagedFiles) if (f) files.add(f);
    for (const f of untrackedFiles) if (f) files.add(f);
  }

  return files.size > 0 ? Array.from(files) : null;
}

export const TaskApprovalPreview: React.FC<TaskApprovalPreviewProps> = ({
  task,
  defaultExpanded = true,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const proposedCommands = extractDeclaredCommands(task);
  const affectedFiles = extractDeclaredFiles(task);

  const rawCategory =
    (task.payload?.policyCategory as string) ||
    (task.payload?.riskLevel as string) ||
    (task.payload?.riskCategory as string) ||
    (task.status === 'awaiting_approval' ? 'approval_required' : 'safe');

  const policyReason =
    (task.payload?.policyReason as string) ||
    (task.payload?.reason as string) ||
    null;

  const executionMode =
    task.executionMode || (task.payload?.executionMode as string) || 'direct';

  const normalizedCategory = rawCategory.toLowerCase();
  const isSensitive =
    normalizedCategory === 'sensitive' ||
    normalizedCategory === 'high' ||
    normalizedCategory === 'destructive' ||
    task.priority === 'urgent' ||
    Boolean(policyReason);

  const isApprovalRequired =
    normalizedCategory === 'approval_required' && !isSensitive;

  const renderPolicyBadge = () => {
    if (isSensitive) {
      return (
        <StatusBadge
          status="warning"
          label={rawCategory.toUpperCase()}
          size="sm"
          data-testid="approval-policy-badge"
        />
      );
    }
    if (isApprovalRequired) {
      return (
        <StatusBadge
          status="warning"
          label="APPROVAL REQUIRED"
          size="sm"
          data-testid="approval-policy-badge"
        />
      );
    }
    return (
      <StatusBadge
        status="safe"
        label={normalizedCategory === 'standard' ? 'SAFE' : rawCategory.toUpperCase()}
        size="sm"
        data-testid="approval-policy-badge"
      />
    );
  };

  return (
    <div
      data-testid={`approval-preview-${task.id}`}
      className="rounded-[6px] border border-border-subtle bg-surface overflow-hidden text-[12px] my-1.5"
    >
      {/* Header Toggle */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        data-testid={`approval-preview-toggle-${task.id}`}
        className="w-full px-3 py-2 flex flex-col gap-1.5 bg-surface hover:bg-hover text-fg cursor-pointer text-left"
      >
        <div className="w-full flex items-center justify-between gap-2 min-w-0">
          <span className="flex items-center gap-1.5 min-w-0">
            <ShieldAlert
              size={13}
              className={isSensitive ? 'text-warning shrink-0' : 'text-success shrink-0'}
            />
            <span className="text-[12px] font-medium text-fg truncate">
              Execution proposal
            </span>
          </span>

          <span className="flex items-center gap-1 text-fg-secondary shrink-0 text-[11px]">
            <span>{isExpanded ? 'Hide' : 'Inspect'}</span>
            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {renderPolicyBadge()}
        </div>
      </button>

      {/* Expandable Preview Details (flat hairline sections, no nested cages) */}
      {isExpanded && (
        <div className="border-t border-border-subtle divide-y divide-border-subtle">
          <div
            data-testid="preview-proposal-disclaimer"
            className="px-3 py-2 flex items-start gap-2 bg-warning-bg text-[12px] text-fg-secondary leading-snug"
          >
            <Info size={13} className="shrink-0 mt-0.5 text-warning" />
            <span>
              Unexecuted proposal — review instructions and commands before approving.
            </span>
          </div>

          {policyReason && (
            <div className="px-3 py-2 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-warning">
                <AlertTriangle size={12} />
                <span>Policy trigger</span>
              </div>
              <p className="text-[12px] text-fg leading-snug">{policyReason}</p>
            </div>
          )}

          <div className="px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-fg-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Workflow size={12} className="text-fg-muted" />
              Mode: <strong className="text-fg font-medium">{executionMode}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={12} className="text-fg-muted" />
              Priority: <strong className="text-fg font-medium">{task.priority || 'normal'}</strong>
            </span>
          </div>

          <div className="px-3 py-2 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-fg-secondary">
              <Terminal size={12} className="text-fg-muted" />
              <span>Declared shell commands</span>
            </div>
            {proposedCommands && proposedCommands.length > 0 ? (
              <div
                data-testid="preview-proposed-commands"
                className="px-2.5 py-2 rounded-[4px] bg-canvas space-y-1 overflow-x-auto"
              >
                {proposedCommands.map((cmd, idx) => (
                  <div key={idx} className="font-mono text-[11px] text-fg flex items-start gap-2">
                    <span className="text-fg-muted select-none">$</span>
                    <code className="whitespace-pre">{cmd}</code>
                  </div>
                ))}
              </div>
            ) : (
              <p data-testid="preview-no-commands" className="text-[12px] text-fg-muted">
                None declared in task payload.
              </p>
            )}
          </div>

          <div className="px-3 py-2 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-fg-secondary">
              <FileCode size={12} className="text-fg-muted" />
              <span>Declared file paths</span>
            </div>
            {affectedFiles && affectedFiles.length > 0 ? (
              <ul
                data-testid="preview-affected-files"
                className="space-y-1 text-[11px] font-mono text-fg max-h-36 overflow-y-auto"
              >
                {affectedFiles.map((file, idx) => (
                  <li key={idx} className="flex items-center gap-1.5">
                    <span className="w-1 h-1 rounded-full bg-fg-muted shrink-0" />
                    <span className="truncate">{file}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p data-testid="preview-no-files" className="text-[12px] text-fg-muted">
                None declared in task payload.
              </p>
            )}
          </div>

          {task.description && (
            <div className="px-3 py-2 space-y-1">
              <span className="text-[11px] font-medium text-fg-secondary block">
                Description
              </span>
              <p className="text-[12px] text-fg leading-relaxed whitespace-pre-wrap">
                {task.description}
              </p>
            </div>
          )}

          {task.acceptanceCriteria && task.acceptanceCriteria.length > 0 && (
            <div className="px-3 py-2 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-fg-secondary">
                <ListChecks size={12} className="text-fg-muted" />
                <span>Acceptance criteria</span>
              </div>
              <ul className="text-[12px] text-fg space-y-1">
                {task.acceptanceCriteria.map((criterion, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                    <span>{criterion}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
