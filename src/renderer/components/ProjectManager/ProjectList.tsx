import React, { useState } from 'react';
import type { Project } from '../../../shared/types.js';
import {
  FolderGit2,
  FolderOpen,
  Plus,
  Archive,
  ArchiveRestore,
  ExternalLink,
  Clock,
  Layers,
  X,
  AlertCircle,
} from 'lucide-react';
import { PageShell, Checkbox } from '../ui';

interface ProjectListProps {
  projects: Project[];
  isLoading: boolean;
  onSelectProject: (projectId: string) => void;
  onRefresh: () => void;
}

export const ProjectList: React.FC<ProjectListProps> = ({
  projects,
  isLoading,
  onSelectProject,
  onRefresh,
}) => {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [repositoryPath, setRepositoryPath] = useState('');
  const [repositoryRemote, setRepositoryRemote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredProjects = projects.filter((p) => includeArchived || !p.archivedAt);

  const openModal = () => {
    setError(null);
    setIsModalOpen(true);
  };

  const handleSelectDirectory = async () => {
    try {
      const selected = await window.knotApi?.projects.selectDirectory();
      if (selected) {
        setRepositoryPath(selected);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to select directory: ${msg}`);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await window.knotApi?.projects.create({
        name: name.trim(),
        repositoryPath: repositoryPath.trim() || undefined,
        repositoryRemote: repositoryRemote.trim() || undefined,
      });

      setName('');
      setRepositoryPath('');
      setRepositoryRemote('');
      setIsModalOpen(false);
      onRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to create project: ${msg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleArchive = async (e: React.MouseEvent, project: Project) => {
    e.stopPropagation();
    try {
      if (project.archivedAt) {
        await window.knotApi?.projects.unarchive(project.id);
      } else {
        await window.knotApi?.projects.archive(project.id);
      }
      onRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to update project: ${msg}`);
    }
  };

  return (
    <PageShell
      title="Projects & Sessions"
      subtitle="Coordinate agent sessions, messages, and task history across local repositories."
      actions={
        <div className="flex items-center gap-3">
          <Checkbox
            checked={includeArchived}
            onCheckedChange={setIncludeArchived}
            label="Show archived"
          />

          <button
            type="button"
            onClick={openModal}
            data-testid="new-project-btn"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FF6E42] text-[#09090B] hover:bg-[#ff825c] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42]"
          >
            <Plus size={14} />
            <span>New Project</span>
          </button>
        </div>
      }
    >
      {/* Global Error Banner */}
      {error && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-[#EF4444]/[0.12] border border-[#EF4444]/30 text-xs text-[#EF4444]">
          <AlertCircle size={15} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Projects Grid / Empty State */}
      {isLoading ? (
        <div className="p-10 text-center text-xs text-[#71717A] font-mono rounded-xl border border-white/[0.06] bg-[#111113]">
          Loading projects...
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-dashed border-white/[0.11] bg-[#111113] space-y-4">
          <div className="w-11 h-11 mx-auto rounded-lg bg-[#16161A] border border-white/[0.06] flex items-center justify-center text-[#A1A1AA]">
            <FolderGit2 size={20} />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">No projects found</h2>
            <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto leading-relaxed">
              {includeArchived
                ? 'No projects exist yet. Register your first repository to begin multi-agent coordination.'
                : 'No active projects found. Create a new project or enable "Show archived" above.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Create First Project</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              onClick={() => onSelectProject(project.id)}
              className={`group p-4 rounded-xl border transition-colors cursor-pointer bg-[#111113] hover:bg-[#16161A] ${
                project.archivedAt
                  ? 'border-white/[0.05] opacity-65'
                  : 'border-white/[0.06] hover:border-white/[0.14]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-center justify-center text-[#A1A1AA] group-hover:text-[#F4F4F5] shrink-0 transition-colors">
                    <FolderGit2 size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-[#F4F4F5] truncate">
                        {project.name}
                      </h2>
                      {project.archivedAt && (
                        <span className="px-1.5 py-0.5 rounded bg-[#71717A]/[0.14] border border-[#71717A]/25 text-[10px] font-mono text-[#71717A] uppercase tracking-wider shrink-0">
                          Archived
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#16161A] border border-white/[0.06] text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                    <Layers size={11} className="text-[#71717A]" />
                    <span>
                      {project.sessionCount} {project.sessionCount === 1 ? 'session' : 'sessions'}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={(e) => handleToggleArchive(e, project)}
                    title={project.archivedAt ? 'Unarchive Project' : 'Archive Project'}
                    aria-label={project.archivedAt ? 'Unarchive Project' : 'Archive Project'}
                    className="p-1.5 rounded-md text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#1E1E24] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer"
                  >
                    {project.archivedAt ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                  </button>
                </div>
              </div>

              {/* Path & Remote info */}
              <div className="mt-3 space-y-1.5 text-xs font-mono">
                {project.repositoryPath ? (
                  <div className="flex items-center gap-1.5 text-[#A1A1AA] truncate" title={project.repositoryPath}>
                    <FolderOpen size={12} className="shrink-0 text-[#71717A]" />
                    <span className="truncate">{project.repositoryPath}</span>
                  </div>
                ) : (
                  <div className="text-[11px] text-[#71717A] italic font-sans">No local path set</div>
                )}

                {project.repositoryRemote && (
                  <div className="flex items-center gap-1.5 text-[#A1A1AA] truncate" title={project.repositoryRemote}>
                    <ExternalLink size={12} className="shrink-0 text-[#71717A]" />
                    <span className="truncate">{project.repositoryRemote}</span>
                  </div>
                )}
              </div>

              {/* Card Footer */}
              <div className="mt-4 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#71717A]">
                <span className="font-mono truncate">
                  {project.archivedAt ? 'Archived repository' : 'Ready for orchestration'}
                </span>
                <div className="flex items-center gap-1 font-mono tabular-nums shrink-0">
                  <Clock size={11} />
                  <span>{new Date(project.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))}

          {/* Add Repository Affordance Tile */}
          <button
            type="button"
            onClick={openModal}
            className="p-4 rounded-xl border border-dashed border-white/[0.08] hover:border-white/[0.20] bg-[#111113]/50 hover:bg-[#111113] transition-colors flex flex-col items-center justify-center gap-2 min-h-[132px] text-[#71717A] hover:text-[#F4F4F5] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42]"
          >
            <div className="w-8 h-8 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-center justify-center">
              <Plus size={16} />
            </div>
            <span className="text-xs font-medium">Add another repository</span>
          </button>
        </div>
      )}

      {/* New Project Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111113] border border-white/[0.11] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F4F5]">
                <FolderGit2 size={16} className="text-[#FF6E42]" />
                <span>New Project</span>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#71717A] hover:text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Project Name <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. knot or my-project"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Local Repository Path
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="/home/user/projects/my-repo"
                    value={repositoryPath}
                    onChange={(e) => setRepositoryPath(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-hidden font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSelectDirectory}
                    className="px-3 py-2 rounded-lg bg-[#16161A] border border-white/[0.11] hover:bg-[#1E1E24] text-xs text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    Browse
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Remote Repository URL
                </label>
                <input
                  type="text"
                  placeholder="https://github.com/org/repo"
                  value={repositoryRemote}
                  onChange={(e) => setRepositoryRemote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FF6E42] focus:outline-hidden font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#16161A] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !name.trim()}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FF6E42] text-[#09090B] hover:bg-[#ff825c] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSubmitting ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageShell>
  );
};
