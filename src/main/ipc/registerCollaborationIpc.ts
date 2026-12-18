import { ipcMain, shell } from 'electron';
import * as path from 'node:path';
import fs from 'node:fs';
import { logger } from '../diagnosticLogger.js';
import { validateCrossProjectAccess as validateCrossProjectAccessFn } from '../security/ipcSecurity.js';
import type {
  TaskStatus,
  CreateContextInput,
  UpdateContextInput,
  ContextFilterOptions,
  ProjectTrustPolicy,
  SecurityDiagnostics,
  EventActor,
  EventProvenance,
} from '../../shared/types.js';
import {
  type MainIpcContext,
  isPathAllowedForOpen,
  requireAntigravity,
  requireBridge,
  requireDb,
  requireGit,
  requireOrchestrator,
  requireReconciliation,
  validateIpcSender,
} from './context.js';

/**
 * Registers collaboration & diagnostics IPC handlers:
 * Bridge, Antigravity, Orchestration, Git Inspection, Context Vault, Reliability, and Security.
 */
export function registerCollaborationIpc(ctx: MainIpcContext): void {
  const syncContextAndLog = (params: {
    projectId: string;
    sessionId?: string | null;
    eventType: string;
    actor: EventActor;
    provenance: EventProvenance;
    title: string;
    data: Record<string, unknown>;
  }) => {
    requireDb(ctx).events.append({
      projectId: params.projectId,
      sessionId: params.sessionId || undefined,
      eventType: params.eventType,
      actor: params.actor,
      source: 'context_vault',
      provenance: params.provenance,
      title: params.title,
      data: params.data,
    });
    ctx.getBridgeService()?.syncContextWorkspace(params.projectId);
  };

  // ChatGPT ↔ Knot Filesystem Bridge
  ipcMain.handle('bridge:status', (event, sessionId?: string) => {
    validateIpcSender(ctx, event);
    return requireBridge(ctx).getStatus(sessionId);
  });

  ipcMain.handle('bridge:initSessionBridge', (event, projectId: string, sessionId: string) => {
    validateIpcSender(ctx, event);
    validateCrossProjectAccessFn(projectId, sessionId, requireDb(ctx));
    return requireBridge(ctx).initSessionBridge(projectId, sessionId);
  });

  ipcMain.handle(
    'bridge:sendMessage',
    (event, projectId: string, sessionId: string, content: string) => {
      validateIpcSender(ctx, event);
      validateCrossProjectAccessFn(projectId, sessionId, requireDb(ctx));
      return requireBridge(ctx).sendMessage(projectId, sessionId, content);
    }
  );

  ipcMain.handle(
    'bridge:startConnectionTest',
    (event, projectId: string, sessionId: string, options?: { forceNew?: boolean }) => {
      validateIpcSender(ctx, event);
      validateCrossProjectAccessFn(projectId, sessionId, requireDb(ctx));
      return requireBridge(ctx).verifyOrStartConnectionTest(projectId, sessionId, options);
    }
  );

  ipcMain.handle('bridge:openDirectory', async (event, dirPath: string) => {
    validateIpcSender(ctx, event);
    if (!dirPath || typeof dirPath !== 'string') {
      throw new Error('Directory path must be a non-empty string.');
    }
    if (!isPathAllowedForOpen(ctx, dirPath)) {
      logger.warn('Forbidden: Directory access outside allowed project or bridge boundaries attempted', { dirPath });
      throw new Error('Access denied: Selected path is outside project and bridge directories.');
    }
    if (fs.existsSync(dirPath)) {
      await shell.openPath(dirPath);
      return true;
    }
    return false;
  });

  ipcMain.handle(
    'bridge:getInstructions',
    (event, projectId: string, sessionId: string) => {
      validateIpcSender(ctx, event);
      validateCrossProjectAccessFn(projectId, sessionId, requireDb(ctx));
      return requireBridge(ctx).getInstructions(projectId, sessionId);
    }
  );

  // Google Antigravity CLI Integration
  ipcMain.handle('antigravity:detect', async (event, customPath?: string) => {
    validateIpcSender(ctx, event);
    if (customPath !== undefined) {
      if (typeof customPath !== 'string' || customPath.includes('\0') || !customPath.trim()) {
        throw new Error('Invalid custom Antigravity CLI path.');
      }
      const baseName = path.basename(customPath.trim());
      if (!/^(?:agy|antigravity|mock-agy)(?:\.[a-z0-9]+)?$/i.test(baseName)) {
        throw new Error('Forbidden: Custom CLI path must reference an agy/antigravity executable.');
      }
    }
    return requireAntigravity(ctx).detect(customPath);
  });

  ipcMain.handle('antigravity:getStatus', async (event, sessionId: string) => {
    validateIpcSender(ctx, event);
    return requireAntigravity(ctx).getStatus(sessionId);
  });

  ipcMain.handle('antigravity:start', async (event, sessionId: string, options?: unknown) => {
    validateIpcSender(ctx, event);
    const raw =
      options && typeof options === 'object' && !Array.isArray(options)
        ? (options as Record<string, unknown>)
        : {};
    const safeOptions: {
      mode?: 'default' | 'accept-edits' | 'auto' | 'plan';
      model?: string;
      effort?: string;
      resumeConversationId?: string;
    } = {};
    if (raw.mode === 'default' || raw.mode === 'accept-edits' || raw.mode === 'auto' || raw.mode === 'plan') {
      safeOptions.mode = raw.mode;
    }
    if (typeof raw.model === 'string') safeOptions.model = raw.model;
    if (typeof raw.effort === 'string') safeOptions.effort = raw.effort;
    if (typeof raw.resumeConversationId === 'string') safeOptions.resumeConversationId = raw.resumeConversationId;
    return requireAntigravity(ctx).start(sessionId, safeOptions);
  });

  ipcMain.handle('antigravity:sendMessage', async (event, sessionId: string, prompt: string) => {
    validateIpcSender(ctx, event);
    return requireAntigravity(ctx).sendMessage(sessionId, prompt);
  });

  ipcMain.handle('antigravity:stop', async (event, sessionId: string) => {
    validateIpcSender(ctx, event);
    return requireAntigravity(ctx).stop(sessionId);
  });

  ipcMain.handle('antigravity:interrupt', async (event, sessionId: string) => {
    validateIpcSender(ctx, event);
    return requireAntigravity(ctx).interrupt(sessionId);
  });

  ipcMain.handle('antigravity:resume', async (event, sessionId: string) => {
    validateIpcSender(ctx, event);
    return requireAntigravity(ctx).resume(sessionId);
  });

  ipcMain.handle('antigravity:getHistory', async (event, sessionId: string) => {
    validateIpcSender(ctx, event);
    return requireAntigravity(ctx).getHistory(sessionId);
  });

  // ChatGPT-Led Orchestration
  ipcMain.handle('orchestration:approve-task', async (event, taskId: string) => {
    validateIpcSender(ctx, event);
    return await requireOrchestrator(ctx).approveTask(taskId);
  });

  ipcMain.handle('orchestration:reject-task', async (event, taskId: string, reason?: string) => {
    validateIpcSender(ctx, event);
    return requireOrchestrator(ctx).rejectTask(taskId, reason);
  });

  ipcMain.handle('orchestration:cancel-task', async (event, taskId: string, reason?: string) => {
    validateIpcSender(ctx, event);
    return requireOrchestrator(ctx).cancelTask(taskId, reason);
  });

  ipcMain.handle('orchestration:retry-task', async (event, taskId: string) => {
    validateIpcSender(ctx, event);
    return await requireOrchestrator(ctx).retryTask(taskId);
  });

  ipcMain.handle('orchestration:list-tasks', (event, sessionId: string, status?: TaskStatus) => {
    validateIpcSender(ctx, event);
    return requireOrchestrator(ctx).listTasks(sessionId, status);
  });

  ipcMain.handle('orchestration:list-queued', (event, sessionId?: string) => {
    validateIpcSender(ctx, event);
    return requireOrchestrator(ctx).getQueue().listQueuedTasks(sessionId);
  });

  ipcMain.handle('orchestration:get-running-task', (event, sessionId: string) => {
    validateIpcSender(ctx, event);
    return requireOrchestrator(ctx).getQueue().getRunningTask(sessionId);
  });

  ipcMain.handle('orchestration:dispatch-next', async (event, sessionId: string) => {
    validateIpcSender(ctx, event);
    return await requireOrchestrator(ctx).getDispatcher().dispatchNext(sessionId);
  });

  // Read-Only Git Inspection
  ipcMain.handle('git:get-task-diff', async (event, taskId: string) => {
    validateIpcSender(ctx, event);
    if (!taskId || typeof taskId !== 'string') {
      throw new Error('Task ID must be a non-empty string.');
    }
    return await requireGit(ctx).getTaskDiff(taskId);
  });

  ipcMain.handle('git:get-file-diff', async (event, taskId: string, filePath: string) => {
    validateIpcSender(ctx, event);
    if (!taskId || typeof taskId !== 'string') {
      throw new Error('Task ID must be a non-empty string.');
    }
    if (!filePath || typeof filePath !== 'string') {
      throw new Error('File path must be a non-empty string.');
    }
    return await requireGit(ctx).getFileDiff(taskId, filePath);
  });

  ipcMain.handle('git:get-repo-status', async (event, projectId: string) => {
    validateIpcSender(ctx, event);
    if (!projectId || typeof projectId !== 'string') {
      throw new Error('Project ID must be a non-empty string.');
    }
    const project = requireDb(ctx).projects.get(projectId);
    if (!project) throw new Error(`Project not found with id: "${projectId}".`);
    if (!project.repositoryPath) throw new Error(`Project "${project.name}" has no repository path configured.`);
    return await requireGit(ctx).getRepoStatus(project.repositoryPath, project.repositoryPath);
  });

  // Context Vault
  ipcMain.handle('context:list', (event, filter: ContextFilterOptions) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).context.list(filter);
  });

  ipcMain.handle('context:get', (event, id: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).context.get(id);
  });

  ipcMain.handle('context:create', (event, input: CreateContextInput) => {
    validateIpcSender(ctx, event);
    const doc = requireDb(ctx).context.create(input);
    syncContextAndLog({
      projectId: doc.projectId,
      sessionId: doc.sessionId,
      eventType: 'context_created',
      actor: (input.author as EventActor) || 'user',
      provenance: (input.provenance as EventProvenance) || 'user_recorded',
      title: `Context document created: ${doc.title}`,
      data: { contextId: doc.id, title: doc.title, revision: doc.currentRevision, category: doc.category, scope: doc.scope },
    });
    return doc;
  });

  ipcMain.handle('context:update', (event, id: string, input: UpdateContextInput) => {
    validateIpcSender(ctx, event);
    const doc = requireDb(ctx).context.update(id, input);
    syncContextAndLog({
      projectId: doc.projectId,
      sessionId: doc.sessionId,
      eventType: 'context_updated',
      actor: (input.author as EventActor) || 'user',
      provenance: (input.provenance as EventProvenance) || 'user_recorded',
      title: `Context document updated: ${doc.title}`,
      data: { contextId: doc.id, title: doc.title, revision: doc.currentRevision, category: doc.category, scope: doc.scope },
    });
    return doc;
  });

  ipcMain.handle('context:archive', (event, id: string) => {
    validateIpcSender(ctx, event);
    const doc = requireDb(ctx).context.archive(id);
    syncContextAndLog({
      projectId: doc.projectId,
      sessionId: doc.sessionId,
      eventType: 'context_archived',
      actor: 'user',
      provenance: 'user_recorded',
      title: `Archived context document: ${doc.title}`,
      data: { contextId: doc.id, title: doc.title, revision: doc.currentRevision },
    });
    return doc;
  });

  ipcMain.handle('context:restore', (event, id: string) => {
    validateIpcSender(ctx, event);
    const doc = requireDb(ctx).context.restore(id);
    syncContextAndLog({
      projectId: doc.projectId,
      sessionId: doc.sessionId,
      eventType: 'context_restored',
      actor: 'user',
      provenance: 'user_recorded',
      title: `Restored context document: ${doc.title}`,
      data: { contextId: doc.id, title: doc.title, revision: doc.currentRevision },
    });
    return doc;
  });

  ipcMain.handle('context:getRevisions', (event, contextId: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).context.getRevisions(contextId);
  });

  ipcMain.handle('context:getRevision', (event, contextId: string, revision: number) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).context.getRevision(contextId, revision);
  });

  ipcMain.handle('context:listConflicts', (event, projectId: string, unresolvedOnly?: boolean) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).context.listConflicts(projectId, unresolvedOnly);
  });

  ipcMain.handle('context:resolveConflict', (event, conflictId: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).context.resolveConflict(conflictId);
  });

  ipcMain.handle('context:getHandoff', (event, sessionId: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).context.getHandoff(sessionId);
  });

  ipcMain.handle('context:getManifest', (event, projectId: string) => {
    validateIpcSender(ctx, event);
    return requireBridge(ctx).getContextManifest(projectId);
  });

  // Reliability & State Reconciliation
  ipcMain.handle('reliability:getDiagnostics', async (event) => {
    validateIpcSender(ctx, event);
    return await requireReconciliation(ctx).getDiagnostics();
  });

  ipcMain.handle('reliability:reconcile', async (event) => {
    validateIpcSender(ctx, event);
    return await requireReconciliation(ctx).reconcile();
  });

  // Security Diagnostics
  ipcMain.handle('security:getDiagnostics', (event, projectId?: string) => {
    validateIpcSender(ctx, event);
    const db = requireDb(ctx);

    const allProjects = db.projects.list(true);
    const trustedProjectsCount = allProjects.filter((p) => p.trustPolicy === 'trusted').length;
    const approvalRequiredProjectsCount = allProjects.length - trustedProjectsCount;

    let currentProject = projectId ? db.projects.get(projectId) : null;
    if (!currentProject && allProjects.length > 0) {
      currentProject = allProjects[0];
    }

    const pendingApprovalsCount = db.tasks
      .listQueued()
      .filter((t) => t.status === 'awaiting_approval').length;

    const currentPolicy: ProjectTrustPolicy = currentProject?.trustPolicy || 'approval_required';
    const status: 'enforced' | 'warning' = currentPolicy === 'trusted' ? 'warning' : 'enforced';

    const diagnostics: SecurityDiagnostics = {
      status,
      timestamp: new Date().toISOString(),
      bridgeTrust: {
        mode: 'unauthenticated_filesystem',
        description:
          'Bridge inbox files are unauthenticated local files. Sender metadata claims are not cryptographically verified.',
        senderIdentityGuaranteed: false,
      },
      projectTrust: {
        projectId: currentProject?.id || null,
        projectName: currentProject?.name || null,
        trustPolicy: currentPolicy,
        trustedProjectsCount,
        approvalRequiredProjectsCount,
      },
      taskAuthorization: {
        pendingApprovalsCount,
        sensitivePolicy:
          'Sensitive operations (credentials, filesystem deletion, environment modifications) require explicit user approval in all modes.',
        contentHashIntegrityEnforced: true,
      },
      antigravityPermissions: {
        mode: 'native_interactive_permissions',
        dangerouslySkipPermissions: false,
        alwaysProceed: false,
        sandboxActive: true,
        nativePermissionsPreserved: true,
      },
      filesystemScope: {
        enforceRepositoryBoundaries: true,
        rejectSymlinkEscapes: true,
        maxMessageSizeBytes: 262144,
      },
      desktopCommander: {
        running: ctx.manager.getStatus().state === 'Running',
        isolatedConfig: true,
        independentAccessControl: true,
      },
    };

    return diagnostics;
  });
}
