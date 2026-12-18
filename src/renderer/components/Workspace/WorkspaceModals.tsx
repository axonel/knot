import React, { useState, useEffect } from 'react';
import { FolderOpen } from 'lucide-react';
import type { DirectoryValidationResult, Project, Session } from '../../../shared/types.js';
import { Button, Dialog, ErrorBanner, Input } from '../ui';

interface NewProjectModalProps {
  isOpen: boolean;
  name: string;
  repoPath: string;
  error: string | null;
  onNameChange: (value: string) => void;
  onRepoPathChange: (value: string) => void;
  onSelectDirectory: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  isOpen,
  name,
  repoPath,
  error,
  onNameChange,
  onRepoPathChange,
  onSelectDirectory,
  onSubmit,
  onCancel,
}) => {
  const [validation, setValidation] = useState<DirectoryValidationResult | null>(null);

  useEffect(() => {
    if (!isOpen) setValidation(null);
  }, [isOpen]);

  const checkDirectory = async (pathStr: string) => {
    const trimmed = pathStr.trim();
    if (!trimmed || !window.knotApi?.projects?.validateDirectory) {
      setValidation(null);
      return;
    }
    try {
      const res = await window.knotApi.projects.validateDirectory(trimmed);
      setValidation(res);
    } catch {
      setValidation(null);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onCancel}
      title="Open project"
      description="Register a local repository directory for agent collaboration."
      size="sm"
      data-testid="new-project-dialog"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" form="new-project-form" variant="primary">
            Open project
          </Button>
        </>
      }
    >
      <form id="new-project-form" onSubmit={onSubmit} className="space-y-4">
        {error && <ErrorBanner message={error} />}

        <div>
          <label className="block text-[12px] font-medium text-fg-secondary mb-1">
            Project name
          </label>
          <Input
            required
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="e.g. knot"
            data-testid="project-name-input"
          />
        </div>

        <div>
          <label className="block text-[12px] font-medium text-fg-secondary mb-1">
            Folder path
          </label>
          <div className="flex gap-2">
            <Input
              value={repoPath}
              onChange={(e) => onRepoPathChange(e.target.value)}
              onBlur={() => void checkDirectory(repoPath)}
              placeholder="/home/user/projects/my-app"
              className="flex-1 font-mono text-[12px]"
              data-testid="project-path-input"
            />
            <Button
              type="button"
              variant="secondary"
              leftIcon={<FolderOpen size={13} />}
              onClick={onSelectDirectory}
            >
              Browse
            </Button>
          </div>
          {validation && (
            <p
              className={`text-[12px] mt-1.5 ${
                !validation.valid
                  ? 'text-error-text'
                  : validation.isGitRepo
                  ? 'text-success'
                  : 'text-warning'
              }`}
            >
              {!validation.valid
                ? validation.error
                : validation.isGitRepo
                ? `Git repository verified${validation.branch ? ` (${validation.branch})` : ''}.`
                : validation.warning}
            </p>
          )}
        </div>
      </form>
    </Dialog>
  );
};

interface EditProjectModalProps {
  isOpen: boolean;
  project: Project | null;
  error: string | null;
  onSave: (projectId: string, name: string, repoPath: string) => Promise<void>;
  onSelectDirectory: () => Promise<string | null>;
  onClose: () => void;
}

export const EditProjectModal: React.FC<EditProjectModalProps> = ({
  isOpen,
  project,
  error,
  onSave,
  onSelectDirectory,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [repoPath, setRepoPath] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && project) {
      setName(project.name);
      setRepoPath(project.repositoryPath || '');
    }
  }, [isOpen, project]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !name.trim()) return;
    setSaving(true);
    try {
      await onSave(project.id, name.trim(), repoPath.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={isOpen && Boolean(project)}
      onClose={onClose}
      title="Edit project"
      size="sm"
      data-testid="edit-project-dialog"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="edit-project-form" variant="primary" loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <form id="edit-project-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="block text-[12px] font-medium text-fg-secondary mb-1">
            Project name
          </label>
          <Input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="edit-project-name-input"
          />
        </div>
        <div>
          <label className="block text-[12px] font-medium text-fg-secondary mb-1">
            Folder path
          </label>
          <div className="flex gap-2">
            <Input
              value={repoPath}
              onChange={(e) => setRepoPath(e.target.value)}
              className="flex-1 font-mono text-[12px]"
              data-testid="edit-project-path-input"
            />
            <Button
              type="button"
              variant="secondary"
              leftIcon={<FolderOpen size={13} />}
              onClick={async () => {
                const chosen = await onSelectDirectory();
                if (chosen) setRepoPath(chosen);
              }}
            >
              Browse
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
};

interface NewSessionModalProps {
  isOpen: boolean;
  project: Project | null;
  title: string;
  error: string | null;
  onTitleChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export const NewSessionModal: React.FC<NewSessionModalProps> = ({
  isOpen,
  project,
  title,
  error,
  onTitleChange,
  onSubmit,
  onCancel,
}) => (
  <Dialog
    open={isOpen && Boolean(project)}
    onClose={onCancel}
    title={project ? `New session in ${project.name}` : 'New session'}
    size="sm"
    data-testid="new-session-dialog"
    footer={
      <>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" form="new-session-form" variant="primary">
          Create session
        </Button>
      </>
    }
  >
    <form id="new-session-form" onSubmit={onSubmit} className="space-y-4">
      {error && <ErrorBanner message={error} />}
      <div>
        <label className="block text-[12px] font-medium text-fg-secondary mb-1">
          Session title
        </label>
        <Input
          required
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="e.g. Fix authentication bug"
          data-testid="session-title-input"
        />
      </div>
    </form>
  </Dialog>
);

interface RenameSessionModalProps {
  isOpen: boolean;
  session: Session | null;
  error: string | null;
  onSave: (sessionId: string, title: string) => Promise<void>;
  onClose: () => void;
}

export const RenameSessionModal: React.FC<RenameSessionModalProps> = ({
  isOpen,
  session,
  error,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && session) setTitle(session.title);
  }, [isOpen, session]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !title.trim()) return;
    setSaving(true);
    try {
      await onSave(session.id, title.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={isOpen && Boolean(session)}
      onClose={onClose}
      title="Rename session"
      size="sm"
      data-testid="rename-session-dialog"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="rename-session-form" variant="primary" loading={saving}>
            Save title
          </Button>
        </>
      }
    >
      <form id="rename-session-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="block text-[12px] font-medium text-fg-secondary mb-1">
            Session title
          </label>
          <Input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            data-testid="rename-session-input"
          />
        </div>
      </form>
    </Dialog>
  );
};

interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel,
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) => (
  <Dialog
    open={isOpen}
    onClose={() => !loading && onCancel()}
    title={title}
    size="sm"
    data-testid="confirm-action-dialog"
    footer={
      <>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          loading={loading}
          onClick={() => void onConfirm()}
          data-testid="confirm-action-btn"
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    <p className="text-[13px] text-fg-secondary leading-relaxed">{description}</p>
  </Dialog>
);
