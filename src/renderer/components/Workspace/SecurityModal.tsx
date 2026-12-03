import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Lock,
  FileCode,
  CheckCircle,
  RefreshCw,
  FolderGit2,
} from 'lucide-react';
import type { SecurityDiagnostics, Project, ProjectTrustPolicy } from '../../../shared/types.js';

interface SecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project | null;
  onProjectUpdated?: (project: Project) => void;
}

export const SecurityModal: React.FC<SecurityModalProps> = ({
  isOpen,
  onClose,
  project,
  onProjectUpdated,
}) => {
  const [diagnostics, setDiagnostics] = useState<SecurityDiagnostics | null>(null);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirmTrust, setShowConfirmTrust] = useState(false);

  const fetchDiagnostics = useCallback(async () => {
    if (!window.knotApi?.security) return;
    setLoading(true);
    setError(null);
    try {
      const data = await window.knotApi.security.getDiagnostics(project?.id);
      setDiagnostics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [project?.id]);

  useEffect(() => {
    if (isOpen) {
      fetchDiagnostics();
      setShowConfirmTrust(false);
    }
  }, [isOpen, fetchDiagnostics]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentPolicy: ProjectTrustPolicy =
    project?.trustPolicy || diagnostics?.projectTrust.trustPolicy || 'approval_required';

  const handleTogglePolicy = async () => {
    if (!project || !window.knotApi?.projects?.updateTrustPolicy) return;
    const nextPolicy: ProjectTrustPolicy =
      currentPolicy === 'trusted' ? 'approval_required' : 'trusted';

    if (nextPolicy === 'trusted' && !showConfirmTrust) {
      setShowConfirmTrust(true);
      return;
    }

    setUpdating(true);
    setError(null);
    try {
      const updated = await window.knotApi.projects.updateTrustPolicy(project.id, nextPolicy);
      if (onProjectUpdated) {
        onProjectUpdated(updated);
      }
      setShowConfirmTrust(false);
      await fetchDiagnostics();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/80 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-[#111113] border border-white/[0.11] rounded-xl shadow-2xl flex flex-col overflow-hidden text-[#F4F4F5]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] bg-[#16161A]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#1E1E24] border border-white/[0.06] text-[#FF6E42]">
              <ShieldAlert size={18} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F4F4F5]">
                Security Boundaries &amp; Threat Hardening
              </h2>
              <p className="text-xs text-[#A1A1AA]">
                Permission model, execution safeguards, and filesystem isolation
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchDiagnostics}
              disabled={loading}
              title="Refresh Security Status"
              aria-label="Refresh Security Status"
              className="p-1.5 rounded-lg hover:bg-[#1E1E24] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close Security Modal"
              aria-label="Close Security Modal"
              className="p-1.5 rounded-lg hover:bg-[#1E1E24] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {error && (
            <div className="p-3 bg-[#EF4444]/[0.12] border border-[#EF4444]/30 rounded-lg text-[#EF4444] flex items-center gap-2">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* Project Trust Policy Card */}
          <div className="p-4 bg-[#16161A] border border-white/[0.06] rounded-xl space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Lock size={15} className="text-[#A1A1AA]" />
                <span className="font-semibold text-sm text-[#F4F4F5]">Project Trust Policy</span>
                {project && (
                  <span className="px-2 py-0.5 rounded text-[11px] bg-[#1E1E24] text-[#A1A1AA] border border-white/[0.06]">
                    {project.name}
                  </span>
                )}
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wider border ${
                  currentPolicy === 'trusted'
                    ? 'bg-[#F59E0B]/[0.12] text-[#F59E0B] border-[#F59E0B]/30'
                    : 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/25'
                }`}
              >
                {currentPolicy === 'trusted' ? 'Trusted (Opt-in)' : 'Approval Required (Default)'}
              </span>
            </div>

            <p className="text-[#A1A1AA] leading-relaxed">
              {currentPolicy === 'trusted'
                ? 'Tasks classified as safe will be automatically approved and dispatched. Tasks with sensitive keywords (credentials, filesystem deletion, environment configuration) or ambiguous instructions strictly require manual user approval.'
                : 'All inbound task assignments from ChatGPT require explicit user review and approval before Antigravity execution is allowed. This is the secure, fail-safe default.'}
            </p>

            {showConfirmTrust && (
              <div className="p-3 bg-[#F59E0B]/[0.10] border border-[#F59E0B]/30 rounded-lg space-y-2">
                <div className="flex items-center gap-2 text-[#F59E0B] font-semibold">
                  <AlertTriangle size={14} />
                  <span>Confirm Switching to Trusted Mode</span>
                </div>
                <p className="text-[#F4F4F5]/85">
                  Tasks from ChatGPT will automatically execute without manual prompts unless they
                  touch sensitive operations. Ensure you understand the prompts ChatGPT will
                  dispatch.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleTogglePolicy}
                    disabled={updating}
                    className="px-3 py-1 bg-[#F59E0B] hover:bg-[#fbbf24] text-[#09090B] font-semibold rounded-md text-xs transition-colors cursor-pointer"
                  >
                    Confirm &amp; Enable Trusted Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirmTrust(false)}
                    className="px-3 py-1 bg-[#16161A] hover:bg-[#1E1E24] text-[#F4F4F5] rounded-md text-xs border border-white/[0.11] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {!showConfirmTrust && project && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleTogglePolicy}
                  disabled={updating}
                  className={`px-3 py-1.5 rounded-lg font-medium text-xs transition-colors border cursor-pointer ${
                    currentPolicy === 'trusted'
                      ? 'bg-[#1E1E24] hover:bg-[#27272F] text-[#F4F4F5] border-white/[0.11]'
                      : 'bg-[#F59E0B]/[0.12] hover:bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/30'
                  }`}
                >
                  {currentPolicy === 'trusted'
                    ? 'Switch to Approval Required (Recommended)'
                    : 'Switch to Trusted Mode...'}
                </button>
              </div>
            )}
          </div>

          {/* Grid of Safeguards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Task Authorization & Content Hash Binding */}
            <div className="p-4 bg-[#16161A] border border-white/[0.06] rounded-xl space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#F4F4F5]">
                <FileCode size={14} className="text-[#FF6E42]" />
                <span>Task Authorization &amp; Integrity</span>
              </div>
              <ul className="space-y-1.5 text-[#A1A1AA]">
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Deterministic SHA-256 content hashing on all tasks</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Approvals bound to hash; modified tasks invalidate approval</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Retried tasks reset approval state to awaiting approval</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>
                    Pending approvals:{' '}
                    <strong className="text-[#F4F4F5] tabular-nums">
                      {diagnostics?.taskAuthorization.pendingApprovalsCount ?? 0}
                    </strong>
                  </span>
                </li>
              </ul>
            </div>

            {/* Antigravity CLI Permissions */}
            <div className="p-4 bg-[#16161A] border border-white/[0.06] rounded-xl space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#F4F4F5]">
                <ShieldCheck size={14} className="text-[#22C55E]" />
                <span>Antigravity Process Hardening</span>
              </div>
              <ul className="space-y-1.5 text-[#A1A1AA]">
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Native interactive permissions preserved</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Bypass flags (--dangerously-skip-permissions) blocked</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Executable path pinned to validated system binary</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Root (/) and home (~) working directories rejected</span>
                </li>
              </ul>
            </div>

            {/* Filesystem Boundary & Symlink Guards */}
            <div className="p-4 bg-[#16161A] border border-white/[0.06] rounded-xl space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#F4F4F5]">
                <FolderGit2 size={14} className="text-[#A1A1AA]" />
                <span>Filesystem Boundary Isolation</span>
              </div>
              <ul className="space-y-1.5 text-[#A1A1AA]">
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Enforced repository path boundaries</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Inbox symlinks rejected via lstat before read</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>256 KB message size limit strictly enforced</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Directory traversal outside project root blocked</span>
                </li>
              </ul>
            </div>

            {/* Electron & IPC Boundary */}
            <div className="p-4 bg-[#16161A] border border-white/[0.06] rounded-xl space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#F4F4F5]">
                <Lock size={14} className="text-[#A1A1AA]" />
                <span>Electron Renderer &amp; IPC Boundary</span>
              </div>
              <ul className="space-y-1.5 text-[#A1A1AA]">
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Context isolation and sandbox enabled</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Node.js integration disabled in renderer</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>IPC sender frame verified on privileged handlers</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={12} className="text-[#22C55E] shrink-0" />
                  <span>Secrets &amp; tokens redacted from SQLite audit logs</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Unauthenticated Bridge Notice */}
          <div className="p-3 bg-[#16161A] border border-white/[0.06] rounded-lg text-[#A1A1AA] leading-relaxed text-[11px]">
            <strong className="text-[#F4F4F5]">Bridge Trust Notice:</strong> The filesystem
            bridge operates over local directories. Frontmatter metadata claims (such as{' '}
            <code className="px-1 py-0.5 rounded bg-[#09090B] text-[#FF6E42] font-mono">sender: chatgpt</code>) reflect transport attribution,
            not cryptographic identity. Knot treats all bridge inbox content as untrusted input and
            enforces local user approval policies accordingly.
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3 border-t border-white/[0.06] bg-[#16161A]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#1E1E24] hover:bg-[#27272F] border border-white/[0.11] text-[#F4F4F5] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
