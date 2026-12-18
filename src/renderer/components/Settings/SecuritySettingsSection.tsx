import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { Project, ProjectTrustPolicy, SecurityDiagnostics } from '../../../shared/types.js';
import { Badge, Button, Dialog, ErrorBanner, StatusIndicator } from '../ui';

export interface SecuritySettingsSectionProps {
  project: Project | null;
  onProjectUpdated?: (project: Project) => void;
}

export const SecuritySettingsSection: React.FC<SecuritySettingsSectionProps> = ({
  project,
  onProjectUpdated,
}) => {
  const [diagnostics, setDiagnostics] = useState<SecurityDiagnostics | null>(null);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmTrustedOpen, setConfirmTrustedOpen] = useState(false);

  const fetchDiagnostics = useCallback(async () => {
    if (!window.knotApi?.security?.getDiagnostics) return;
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
    void fetchDiagnostics();
  }, [fetchDiagnostics]);

  const currentPolicy: ProjectTrustPolicy =
    project?.trustPolicy || diagnostics?.projectTrust.trustPolicy || 'approval_required';

  const applyPolicy = async (nextPolicy: ProjectTrustPolicy) => {
    if (!project || !window.knotApi?.projects?.updateTrustPolicy) return;
    setUpdating(true);
    setError(null);
    try {
      const updated = await window.knotApi.projects.updateTrustPolicy(project.id, nextPolicy);
      onProjectUpdated?.(updated);
      setConfirmTrustedOpen(false);
      await fetchDiagnostics();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUpdating(false);
    }
  };

  const handleTogglePolicy = () => {
    if (!project) return;
    if (currentPolicy === 'approval_required') {
      setConfirmTrustedOpen(true);
    } else {
      void applyPolicy('approval_required');
    }
  };

  return (
    <div className="space-y-6" data-testid="settings-section-security">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-semibold text-fg leading-snug">Security &amp; Permissions</h2>
          <p className="text-[13px] text-fg-secondary mt-1">
            Inspect active filesystem boundaries, permission defaults, and project approval policies.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<RefreshCw size={13} className={loading ? 'animate-spin' : ''} />}
          onClick={() => void fetchDiagnostics()}
          disabled={loading}
        >
          Refresh
        </Button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
        {/* Project Trust Policy */}
        <div className="py-4 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-fg">
                Project approval policy {project ? `— ${project.name}` : ''}
              </span>
              <Badge variant={currentPolicy === 'trusted' ? 'warning' : 'success'}>
                {currentPolicy === 'trusted' ? 'Trusted project' : 'Approval required'}
              </Badge>
            </div>
            <p className="text-[12px] text-fg-secondary leading-relaxed max-w-xl">
              {project
                ? currentPolicy === 'approval_required'
                  ? 'Sensitive actions (deployments, pushes, deletions, database edits) pause for your explicit confirmation.'
                  : 'Routine local tasks auto-approve; inherently dangerous operations still prompt for approval.'
                : 'Select a project in the sidebar to inspect or adjust its approval policy.'}
            </p>
          </div>

          {project && (
            <Button
              variant="secondary"
              size="sm"
              loading={updating}
              onClick={handleTogglePolicy}
              data-testid="toggle-trust-policy-btn"
            >
              {currentPolicy === 'trusted' ? 'Require approval' : 'Trust routine edits'}
            </Button>
          )}
        </div>

        {/* Agent CLI Permissions */}
        <div className="py-4 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="text-[13px] font-medium text-fg">Agent CLI permissions</div>
            <p className="text-[12px] text-fg-secondary leading-relaxed max-w-xl">
              Antigravity never launches with <code className="font-mono text-fg">--dangerously-skip-permissions</code> or{' '}
              <code className="font-mono text-fg">--always-proceed</code>. Native prompt and permission gates stay active.
            </p>
          </div>
          <StatusIndicator
            status={
              diagnostics &&
              !diagnostics.antigravityPermissions.dangerouslySkipPermissions &&
              !diagnostics.antigravityPermissions.alwaysProceed
                ? 'connected'
                : diagnostics
                ? 'idle'
                : 'stopped'
            }
            tone={
              diagnostics &&
              !diagnostics.antigravityPermissions.dangerouslySkipPermissions &&
              !diagnostics.antigravityPermissions.alwaysProceed
                ? 'success'
                : diagnostics
                ? 'warning'
                : 'neutral'
            }
            label={
              diagnostics
                ? !diagnostics.antigravityPermissions.dangerouslySkipPermissions
                  ? 'Restricted'
                  : 'Elevated'
                : 'Checked'
            }
          />
        </div>

        {/* Filesystem Boundaries */}
        <div className="py-4 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="text-[13px] font-medium text-fg">Filesystem &amp; session boundaries</div>
            <p className="text-[12px] text-fg-secondary leading-relaxed max-w-xl">
              Git diffing and file inspection are restricted to registered repository roots. Symlink escapes, traversal sequences, and sensitive files are blocked or redacted.
            </p>
          </div>
          <StatusIndicator
            status={diagnostics?.filesystemScope.enforceRepositoryBoundaries === false ? 'idle' : 'connected'}
            tone={diagnostics?.filesystemScope.enforceRepositoryBoundaries === false ? 'warning' : 'success'}
            label={diagnostics?.filesystemScope.rejectSymlinkEscapes ? 'Contained' : 'Active'}
          />
        </div>

        {/* Task Content Hash */}
        <div className="py-4 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="text-[13px] font-medium text-fg">Approval binding &amp; tampering protection</div>
            <p className="text-[12px] text-fg-secondary leading-relaxed max-w-xl">
              Approving a task binds authorization to its exact content hash. Any later payload edit invalidates approval automatically.
            </p>
          </div>
          <StatusIndicator
            status={diagnostics?.taskAuthorization.contentHashIntegrityEnforced === false ? 'idle' : 'connected'}
            tone={diagnostics?.taskAuthorization.contentHashIntegrityEnforced === false ? 'warning' : 'success'}
            label={
              diagnostics?.taskAuthorization.contentHashIntegrityEnforced === false
                ? 'Unverified'
                : 'Hash-bound'
            }
          />
        </div>

        {/* Bridge & Commander isolation */}
        <div className="py-4 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="text-[13px] font-medium text-fg">Local mailbox &amp; process isolation</div>
            <p className="text-[12px] text-fg-secondary leading-relaxed max-w-xl">
              ChatGPT communicates exclusively over the local bridge directory while Desktop Commander enforces its own <code className="font-mono text-fg">allowedDirectories</code> scope. Diagnostic logs automatically redact tokens and keys.
            </p>
          </div>
          <Badge variant="neutral">
            <ShieldCheck size={11} className="mr-1" />
            Sandboxed IPC
          </Badge>
        </div>
      </div>

      <Dialog
        open={confirmTrustedOpen}
        onClose={() => !updating && setConfirmTrustedOpen(false)}
        title="Allow routine auto-approvals?"
        description="Safe development tasks in this project will run without pausing for approval."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmTrustedOpen(false)} disabled={updating}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={updating}
              onClick={() => void applyPolicy('trusted')}
              data-testid="confirm-trust-policy-btn"
            >
              Confirm policy change
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-2.5 text-[12.5px] text-fg-secondary">
          <AlertTriangle size={16} className="text-warning shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            For <strong className="text-fg">{project?.name}</strong>, only explicitly trusted routine tasks will auto-approve. Push, delete, system, and database migration actions still require your approval.
          </p>
        </div>
      </Dialog>
    </div>
  );
};
