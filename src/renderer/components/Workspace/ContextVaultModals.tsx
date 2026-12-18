import React from 'react';
import { X } from 'lucide-react';
import type { ContextDocument, ContextScope, Session } from '../../../shared/types.js';
import { Checkbox, ErrorBanner } from '../ui';

interface ContextFormModalProps {
  mode: 'create' | 'edit';
  isOpen: boolean;
  session: Session | null;
  selectedDoc: ContextDocument | null;
  formScope: ContextScope;
  formCategory: string;
  formTitle: string;
  formContent: string;
  formChangeSummary: string;
  formRequiresVerification: boolean;
  formError: string | null;
  onScopeChange: (scope: ContextScope) => void;
  onCategoryChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onContentChange: (value: string) => void;
  onChangeSummaryChange: (value: string) => void;
  onRequiresVerificationChange: (value: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const ContextFormModal: React.FC<ContextFormModalProps> = ({
  mode,
  isOpen,
  session,
  selectedDoc,
  formScope,
  formCategory,
  formTitle,
  formContent,
  formChangeSummary,
  formRequiresVerification,
  formError,
  onScopeChange,
  onCategoryChange,
  onTitleChange,
  onContentChange,
  onChangeSummaryChange,
  onRequiresVerificationChange,
  onSubmit,
  onClose,
}) => {
  if (!isOpen || (mode === 'edit' && !selectedDoc)) return null;

  const isCreate = mode === 'create';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-xl bg-surface border border-border rounded-[8px] p-5 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <h3 className="text-sm font-semibold text-fg">
            {isCreate
              ? 'Create Context Document'
              : `Edit Document (Rev ${selectedDoc!.currentRevision} → ${selectedDoc!.currentRevision + 1})`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isCreate ? 'Close Create Modal' : 'Close Edit Modal'}
            title={isCreate ? 'Close Create Modal' : 'Close Edit Modal'}
            className="text-fg-secondary hover:text-fg cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {formError && <ErrorBanner message={formError} />}

        {isCreate ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-fg-secondary">Scope</label>
              <select
                value={formScope}
                onChange={(e) => onScopeChange(e.target.value as ContextScope)}
                className="w-full bg-surface border border-border-subtle rounded-[6px] px-3 py-2 text-xs text-fg focus:border-accent focus:outline-none"
              >
                <option value="project">Project Context (Survives Sessions)</option>
                <option value="session" disabled={!session}>
                  Session Context ({session ? session.title : 'No active session'})
                </option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-fg-secondary">Category</label>
              <input
                type="text"
                required
                value={formCategory}
                onChange={(e) => onCategoryChange(e.target.value)}
                placeholder="e.g. architecture_decisions"
                className="w-full bg-surface border border-border-subtle rounded-[6px] px-3 py-2 text-xs text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-fg-secondary">Category</label>
            <input
              type="text"
              required
              value={formCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="w-full bg-surface border border-border-subtle rounded-[6px] px-3 py-2 text-xs text-fg focus:border-accent focus:outline-none"
            />
          </div>
        )}

        <div className="space-y-1">
          <label className="text-[12px] font-medium text-fg-secondary">Document title</label>
          <input
            type="text"
            required
            value={formTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={isCreate ? 'e.g. Database Architecture Decisions' : undefined}
            className="w-full bg-surface border border-border-subtle rounded-[6px] px-3 py-2 text-xs text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[12px] font-medium text-fg-secondary">Markdown content</label>
          <textarea
            required
            rows={8}
            value={formContent}
            onChange={(e) => onContentChange(e.target.value)}
            placeholder={isCreate ? '# Decisions...' : undefined}
            className="w-full bg-surface border border-border-subtle rounded-[6px] p-3 text-xs text-fg placeholder:text-fg-muted font-mono focus:border-accent focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[12px] font-medium text-fg-secondary">
            {isCreate ? 'Change summary' : 'Change summary (required for history)'}
          </label>
          <input
            type="text"
            required={!isCreate}
            value={formChangeSummary}
            onChange={(e) => onChangeSummaryChange(e.target.value)}
            placeholder={isCreate ? 'Initial creation rationale' : 'What changed in this revision?'}
            className="w-full bg-surface border border-border-subtle rounded-[6px] px-3 py-2 text-xs text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
          />
        </div>

        {isCreate && (
          <Checkbox
            checked={formRequiresVerification}
            onCheckedChange={onRequiresVerificationChange}
            label="Flag as requiring verification against repository"
          />
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[6px] bg-surface border border-border text-fg-secondary text-xs hover:text-fg hover:bg-hover transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-[6px] bg-accent text-accent-fg font-semibold text-xs hover:bg-accent-hover transition-colors cursor-pointer"
          >
            {isCreate ? 'Create Document' : `Save Revision ${selectedDoc!.currentRevision + 1}`}
          </button>
        </div>
      </form>
    </div>
  );
};

interface ContextArchiveModalProps {
  doc: ContextDocument | null;
  isOpen: boolean;
  onConfirm: (doc: ContextDocument) => void;
  onCancel: () => void;
}

export const ContextArchiveModal: React.FC<ContextArchiveModalProps> = ({
  doc,
  isOpen,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen || !doc) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md bg-surface border border-border rounded-[8px] p-5 space-y-4">
        <h3 className="text-[15px] font-semibold text-fg">
          {doc.isArchived ? 'Restore Context Document' : 'Archive Context Document'}
        </h3>
        <p className="text-[12.5px] text-fg-secondary leading-relaxed">
          {doc.isArchived
            ? `Are you sure you want to restore "${doc.title}"? It will reappear in active searches and be discoverable by ChatGPT.`
            : `Are you sure you want to archive "${doc.title}"? Archived documents will no longer be attached to tasks or included in active context manifests.`}
        </p>
        <div className="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-[6px] bg-surface border border-border text-fg-secondary text-xs hover:text-fg hover:bg-hover transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(doc)}
            className={`px-4 py-2 rounded-[6px] text-xs font-semibold transition-colors cursor-pointer ${
              doc.isArchived
                ? 'bg-hover text-fg border border-border hover:bg-selected'
                : 'bg-destructive text-white hover:bg-destructive-hover'
            }`}
          >
            {doc.isArchived ? 'Confirm Restore' : 'Confirm Archive'}
          </button>
        </div>
      </div>
    </div>
  );
};
