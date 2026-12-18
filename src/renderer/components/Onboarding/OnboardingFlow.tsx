import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import type {
  DirectoryValidationResult,
  EnvironmentCheckResult,
  Project,
  Session,
} from '../../../shared/types.js';
import { Badge, Button, ErrorBanner, Input, Spinner, StatusIndicator } from '../ui';
import { KnotLogo } from '../KnotLogo.js';
import { useSystemStatus } from '../../hooks/useSystemStatus.js';

export interface OnboardingFlowProps {
  initialStep: number;
  existingProjects: Project[];
  onStepChange: (step: number) => void;
  onComplete: (project: Project | null, session: Session | null) => void;
  onSkip: () => void;
}

const STEPS = [
  { id: 0, label: 'Welcome' },
  { id: 1, label: 'Environment' },
  { id: 2, label: 'Connect agents' },
  { id: 3, label: 'Open a project' },
  { id: 4, label: 'Start session' },
] as const;

/**
 * Minimal, resumable 5-step first-run onboarding wizard grounded in live environment checks.
 */
export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialStep,
  existingProjects,
  onStepChange,
  onComplete,
  onSkip,
}) => {
  const { desktopCommanderRaw, desktopCommander, antigravity, refreshAll } = useSystemStatus();
  const [step, setStep] = useState<number>(() => Math.max(0, Math.min(4, initialStep)));

  const [envResult, setEnvResult] = useState<EnvironmentCheckResult | null>(null);
  const [envLoading, setEnvLoading] = useState(false);

  const [agentBusy, setAgentBusy] = useState(false);
  const [agentFeedback, setAgentFeedback] = useState<string | null>(null);

  const [projectName, setProjectName] = useState('');
  const [repoPath, setRepoPath] = useState('');
  const [dirValidation, setDirValidation] = useState<DirectoryValidationResult | null>(null);
  const [validatingDir, setValidatingDir] = useState(false);
  const [createdProject, setCreatedProject] = useState<Project | null>(
    existingProjects[0] ?? null
  );

  const [sessionTitle, setSessionTitle] = useState('Development');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const goToStep = (next: number) => {
    const clamped = Math.max(0, Math.min(4, next));
    setStep(clamped);
    setError(null);
    onStepChange(clamped);
  };

  const runEnvCheck = useCallback(async () => {
    setEnvLoading(true);
    setError(null);
    try {
      if (window.knotApi?.environment?.check) {
        const res = await window.knotApi.environment.check();
        setEnvResult(res);
      } else {
        // Fallback composed strictly from real existing IPC methods
        const [bridge, dc, agy] = await Promise.all([
          window.knotApi?.bridge?.getStatus?.() ?? Promise.resolve(null),
          window.knotApi?.getStatus?.() ?? Promise.resolve(null),
          window.knotApi?.antigravity?.detect?.() ?? Promise.resolve(null),
        ]);
        setEnvResult({
          checkedAt: new Date().toISOString(),
          platform: 'linux',
          arch: 'x64',
          items: [
            {
              id: 'filesystem',
              label: 'Workspace folder permissions',
              required: true,
              status: bridge && bridge.readable && bridge.writable ? 'ready' : 'warning',
              detail: bridge
                ? bridge.readable && bridge.writable
                  ? 'Bridge workspace folder is readable and writable.'
                  : 'Bridge folder permissions could not be verified.'
                : 'Workspace permissions will be verified when creating a project.',
            },
            {
              id: 'desktop_commander',
              label: 'Desktop Commander connection',
              required: false,
              status: dc?.connectionVerified ? 'ready' : 'warning',
              detail: dc?.connectionVerified
                ? 'Running and verified.'
                : 'Stopped — optional until connecting ChatGPT.',
            },
            {
              id: 'antigravity',
              label: 'Antigravity CLI',
              required: false,
              status: agy?.installed ? (agy.readiness === 'ready' ? 'ready' : 'warning') : 'missing',
              detail: agy?.installed
                ? `${agy.executablePath || 'agy'} (${agy.version || 'installed'})`
                : 'Not detected yet.',
            },
          ],
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setEnvLoading(false);
    }
  }, []);

  useEffect(() => {
    if (step === 1 && !envResult && !envLoading) {
      void runEnvCheck();
    }
  }, [step, envResult, envLoading, runEnvCheck]);

  const validatePath = useCallback(async (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed) {
      setDirValidation(null);
      return;
    }
    if (!window.knotApi?.projects?.validateDirectory) {
      setDirValidation({
        valid: true,
        exists: true,
        isDirectory: true,
        readable: true,
        isGitRepo: false,
      });
      return;
    }
    setValidatingDir(true);
    try {
      const res = await window.knotApi.projects.validateDirectory(trimmed);
      setDirValidation(res);
    } catch (err) {
      setDirValidation({
        valid: false,
        exists: false,
        isDirectory: false,
        readable: false,
        isGitRepo: false,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setValidatingDir(false);
    }
  }, []);

  const handleBrowseFolder = async () => {
    if (!window.knotApi?.projects?.selectDirectory) return;
    try {
      const chosen = await window.knotApi.projects.selectDirectory();
      if (chosen) {
        setRepoPath(chosen);
        if (!projectName.trim()) {
          const base = chosen.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean).pop();
          if (base) setProjectName(base);
        }
        await validatePath(chosen);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleStartCommander = async () => {
    if (!window.knotApi?.startDesktopCommander) return;
    setAgentBusy(true);
    setAgentFeedback(null);
    setError(null);
    try {
      const res = await window.knotApi.startDesktopCommander();
      if (!res.success && res.message) setError(res.message);
      await refreshAll();
      setAgentFeedback('Desktop Commander start requested. Complete pairing if prompted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAgentBusy(false);
    }
  };

  const handleDetectAgy = async () => {
    if (!window.knotApi?.antigravity?.detect) return;
    setAgentBusy(true);
    setAgentFeedback(null);
    setError(null);
    try {
      const caps = await window.knotApi.antigravity.detect();
      await refreshAll();
      setAgentFeedback(
        !caps.installed
          ? 'Antigravity CLI (agy) was not found in PATH.'
          : caps.readiness === 'auth_required'
          ? 'Antigravity CLI detected — run `agy` in a terminal to sign in.'
          : `Antigravity CLI ready (${caps.version || 'detected'}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAgentBusy(false);
    }
  };

  const handleConfirmProject = async () => {
    if (createdProject && !repoPath.trim() && !projectName.trim()) {
      goToStep(4);
      return;
    }
    const name = projectName.trim();
    const pathVal = repoPath.trim();
    if (!name) {
      setError('Enter a project name.');
      return;
    }
    if (pathVal) {
      if (window.knotApi?.projects?.validateDirectory) {
        const res = await window.knotApi.projects.validateDirectory(pathVal);
        setDirValidation(res);
        if (!res.valid) {
          setError(res.error || 'Select a valid existing folder.');
          return;
        }
      }
    }

    if (!window.knotApi?.projects?.create) return;
    setSubmitting(true);
    setError(null);
    try {
      const project = await window.knotApi.projects.create({
        name,
        repositoryPath: pathVal || undefined,
        repositoryRemote: dirValidation?.remoteUrl || undefined,
      });
      setCreatedProject(project);
      goToStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    const project = createdProject || existingProjects[0] || null;
    if (!project) {
      onComplete(null, null);
      return;
    }
    const title = sessionTitle.trim() || 'Development';
    if (!window.knotApi?.sessions?.create) {
      onComplete(project, null);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const session = await window.knotApi.sessions.create({
        projectId: project.id,
        title,
      });
      onComplete(project, session);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const hasRequiredFailure = Boolean(
    envResult?.items.some((i) => i.required && i.status === 'error')
  );

  return (
    <div
      data-testid="onboarding-flow"
      className="h-screen w-screen bg-canvas text-fg flex flex-col justify-between overflow-y-auto px-6 py-8"
    >
      {/* Top Row: Logo + Skip */}
      <div className="max-w-2xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <KnotLogo showText={false} size={22} />
          <span className="text-[14px] font-semibold text-fg tracking-tight">Knot Setup</span>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={onSkip}
          data-testid="onboarding-skip-btn"
        >
          Skip setup
        </Button>
      </div>

      {/* Main Step Card */}
      <div className="max-w-2xl w-full mx-auto my-auto py-6 space-y-6">
        {/* Stepper */}
        <ol className="flex items-center gap-2 text-[12px] text-fg-muted overflow-x-auto pb-1">
          {STEPS.map((s) => {
            const active = s.id === step;
            const completed = s.id < step;
            return (
              <li key={s.id} className="flex items-center gap-2 shrink-0">
                <span
                  className={
                    active
                      ? 'text-fg font-medium'
                      : completed
                      ? 'text-fg-secondary'
                      : 'text-fg-muted'
                  }
                >
                  {s.id + 1}. {s.label}
                </span>
                {s.id < STEPS.length - 1 && (
                  <span aria-hidden="true" className="text-border-strong">
                    /
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        <div className="rounded-[8px] border border-border bg-surface p-6 space-y-5">
          {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

          {/* Step 0: Welcome */}
          {step === 0 && (
            <div className="space-y-4" data-testid="onboarding-step-welcome">
              <div className="space-y-1.5">
                <h1 className="text-[18px] font-semibold text-fg leading-snug">
                  Welcome to Knot
                </h1>
                <p className="text-[13px] text-fg-secondary leading-relaxed">
                  Knot gives you one workspace to collaborate with ChatGPT and local coding agents like Antigravity against your repositories—with explicit approvals before sensitive commands run.
                </p>
              </div>

              <div className="border-t border-border-subtle pt-4 space-y-2 text-[12.5px] text-fg-secondary">
                <p>This short setup checks your environment, helps verify agent connections, and opens your first local project.</p>
                <p className="text-fg-muted">Every step is optional and can be updated anytime in Settings.</p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={onSkip}>
                  Skip for now
                </Button>
                <Button
                  variant="primary"
                  rightIcon={<ArrowRight size={14} />}
                  onClick={() => goToStep(1)}
                  data-testid="onboarding-next-btn"
                >
                  Check environment
                </Button>
              </div>
            </div>
          )}

          {/* Step 1: Environment Check */}
          {step === 1 && (
            <div className="space-y-4" data-testid="onboarding-step-environment">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-[18px] font-semibold text-fg leading-snug">Environment check</h1>
                  <p className="text-[13px] text-fg-secondary mt-0.5">
                    Detecting workspace permissions and installed developer tools.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<RefreshCw size={12} className={envLoading ? 'animate-spin' : ''} />}
                  onClick={() => void runEnvCheck()}
                  disabled={envLoading}
                  data-testid="onboarding-recheck-btn"
                >
                  Re-check
                </Button>
              </div>

              {envLoading && !envResult ? (
                <div className="py-6 flex items-center gap-2 text-[13px] text-fg-secondary">
                  <Spinner size={14} />
                  <span>Inspecting local tools and folders…</span>
                </div>
              ) : (
                <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
                  {envResult?.items.map((item) => (
                    <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {item.status === 'ready' ? (
                          <CheckCircle2 size={15} className="text-success shrink-0 mt-0.5" />
                        ) : item.status === 'error' ? (
                          <XCircle size={15} className="text-error-text shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle size={15} className="text-warning shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-medium text-fg">{item.label}</span>
                            <Badge variant="neutral">
                              {item.required ? 'Required' : 'Optional'}
                            </Badge>
                          </div>
                          <p className="text-[12px] text-fg-secondary">{item.detail}</p>
                          {item.hint && (
                            <p className="text-[11.5px] text-fg-muted">{item.hint}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="ghost"
                  leftIcon={<ArrowLeft size={14} />}
                  onClick={() => goToStep(0)}
                >
                  Back
                </Button>
                <Button
                  variant="primary"
                  rightIcon={<ArrowRight size={14} />}
                  onClick={() => goToStep(2)}
                  disabled={hasRequiredFailure}
                  data-testid="onboarding-next-btn"
                >
                  Continue
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Connect Agents */}
          {step === 2 && (
            <div className="space-y-4" data-testid="onboarding-step-agents">
              <div>
                <h1 className="text-[18px] font-semibold text-fg leading-snug">Connect your agents</h1>
                <p className="text-[13px] text-fg-secondary mt-0.5">
                  Connect ChatGPT, Antigravity, or both. You can also start and verify either later from Settings.
                </p>
              </div>

              {agentFeedback && (
                <div className="rounded-[6px] border border-border-subtle bg-sidebar px-3 py-2 text-[12px] text-fg-secondary">
                  {agentFeedback}
                </div>
              )}

              <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="text-[13px] font-medium text-fg">ChatGPT (Desktop Commander)</div>
                    <StatusIndicator
                      status={
                        desktopCommanderRaw?.connectionVerified
                          ? 'connected'
                          : desktopCommander.dotTone === 'error'
                          ? 'error'
                          : desktopCommanderRaw?.state === 'Running'
                          ? 'starting'
                          : 'stopped'
                      }
                      tone={
                        desktopCommanderRaw?.connectionVerified
                          ? 'success'
                          : desktopCommander.dotTone === 'error'
                          ? 'error'
                          : desktopCommanderRaw?.state === 'Running'
                          ? 'warning'
                          : 'neutral'
                      }
                      label={desktopCommander.label}
                    />
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleStartCommander()}
                    disabled={agentBusy || desktopCommanderRaw?.state === 'Running'}
                    data-testid="onboarding-start-dc-btn"
                  >
                    {desktopCommanderRaw?.state === 'Running' ? 'Running' : 'Start'}
                  </Button>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="text-[13px] font-medium text-fg">Antigravity CLI</div>
                    <StatusIndicator
                      status={
                        antigravity.dotTone === 'healthy'
                          ? 'ready'
                          : antigravity.dotTone === 'warning'
                          ? 'idle'
                          : antigravity.dotTone === 'error'
                          ? 'error'
                          : 'stopped'
                      }
                      tone={
                        antigravity.dotTone === 'healthy'
                          ? 'success'
                          : antigravity.dotTone === 'warning'
                          ? 'warning'
                          : antigravity.dotTone === 'error'
                          ? 'error'
                          : 'neutral'
                      }
                      label={antigravity.label}
                    />
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleDetectAgy()}
                    disabled={agentBusy}
                    data-testid="onboarding-detect-agy-btn"
                  >
                    Check CLI
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="ghost"
                  leftIcon={<ArrowLeft size={14} />}
                  onClick={() => goToStep(1)}
                >
                  Back
                </Button>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" onClick={() => goToStep(3)}>
                    Configure later
                  </Button>
                  <Button
                    variant="primary"
                    rightIcon={<ArrowRight size={14} />}
                    onClick={() => goToStep(3)}
                    data-testid="onboarding-next-btn"
                  >
                    Continue
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Open a Project */}
          {step === 3 && (
            <div className="space-y-4" data-testid="onboarding-step-project">
              <div>
                <h1 className="text-[18px] font-semibold text-fg leading-snug">Open a project</h1>
                <p className="text-[13px] text-fg-secondary mt-0.5">
                  Choose a local repository folder you want AI agents to inspect or work in.
                </p>
              </div>

              {existingProjects.length > 0 && !projectName.trim() && !repoPath.trim() && (
                <div className="rounded-[6px] border border-border-subtle bg-sidebar px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px]">
                  <span className="text-fg-secondary">
                    Existing project available: <strong className="text-fg">{existingProjects[0].name}</strong>
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setCreatedProject(existingProjects[0]);
                      goToStep(4);
                    }}
                  >
                    Use existing
                  </Button>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-[12px] font-medium text-fg-secondary mb-1">
                    Project name
                  </label>
                  <Input
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. knot"
                    data-testid="onboarding-project-name"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-fg-secondary mb-1">
                    Local folder path
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      value={repoPath}
                      onChange={(e) => setRepoPath(e.target.value)}
                      onBlur={() => void validatePath(repoPath)}
                      placeholder="/home/user/projects/my-repo"
                      className="flex-1 font-mono text-[12px]"
                      data-testid="onboarding-project-path"
                    />
                    <Button
                      variant="secondary"
                      leftIcon={<FolderOpen size={13} />}
                      onClick={() => void handleBrowseFolder()}
                      data-testid="onboarding-browse-btn"
                    >
                      Browse
                    </Button>
                  </div>

                  {validatingDir && (
                    <p className="text-[12px] text-fg-muted mt-1.5">Checking directory…</p>
                  )}

                  {dirValidation && (
                    <p
                      className={`text-[12px] mt-1.5 ${
                        !dirValidation.valid
                          ? 'text-error-text'
                          : dirValidation.isGitRepo
                          ? 'text-success'
                          : 'text-warning'
                      }`}
                    >
                      {!dirValidation.valid
                        ? dirValidation.error
                        : dirValidation.isGitRepo
                        ? `Git repository verified${dirValidation.branch ? ` (branch ${dirValidation.branch})` : ''}.`
                        : dirValidation.warning}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="ghost"
                  leftIcon={<ArrowLeft size={14} />}
                  onClick={() => goToStep(2)}
                >
                  Back
                </Button>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" onClick={onSkip}>
                    Skip for now
                  </Button>
                  <Button
                    variant="primary"
                    loading={submitting}
                    rightIcon={<ArrowRight size={14} />}
                    onClick={() => void handleConfirmProject()}
                    data-testid="onboarding-create-project-btn"
                  >
                    Continue
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Start Collaborating */}
          {step === 4 && (
            <form onSubmit={(e) => void handleFinish(e)} className="space-y-4" data-testid="onboarding-step-session">
              <div>
                <h1 className="text-[18px] font-semibold text-fg leading-snug">Start a session</h1>
                <p className="text-[13px] text-fg-secondary mt-0.5">
                  Create your first workspace session in{' '}
                  <strong className="text-fg">
                    {createdProject?.name || existingProjects[0]?.name || 'your project'}
                  </strong>
                  .
                </p>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-fg-secondary mb-1">
                  Session title
                </label>
                <Input
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  placeholder="Development"
                  data-testid="onboarding-session-title"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  leftIcon={<ArrowLeft size={14} />}
                  onClick={() => goToStep(3)}
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  data-testid="onboarding-finish-btn"
                >
                  Open workspace
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="max-w-2xl w-full mx-auto text-[11.5px] text-fg-muted text-center">
        Local workspace preferences are saved on this device. No external telemetry is collected.
      </div>
    </div>
  );
};
