import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolveDatabasePath } from '../database/connection.js';
import { logger } from '../diagnosticLogger.js';
import type {
  AppInfo,
  DirectoryValidationResult,
  EnvironmentCheckItem,
  EnvironmentCheckResult,
  CreateProjectInput,
  UpdateProjectInput,
  CreateSessionInput,
  SessionStatus,
  AppendMessageInput,
  PaginationOptions,
  CreateTaskInput,
  TaskStatus,
  AppendEventInput,
  EventFilterOptions,
  ProjectTrustPolicy,
} from '../../shared/types.js';
import { type MainIpcContext, requireDb, validateIpcSender } from './context.js';

/**
 * Registers core local runtime IPC handlers:
 * Desktop Commander, Projects, Sessions, Messages, Tasks, and Audit Events.
 */
export function registerCoreIpc(ctx: MainIpcContext): void {
  // Desktop Commander
  ipcMain.handle('desktop-commander:start', async (event) => {
    validateIpcSender(ctx, event);
    return await ctx.manager.start();
  });

  ipcMain.handle('desktop-commander:stop', async (event) => {
    validateIpcSender(ctx, event);
    return await ctx.manager.stop();
  });

  ipcMain.handle('desktop-commander:status', (event) => {
    validateIpcSender(ctx, event);
    return ctx.manager.getStatus();
  });

  ipcMain.handle('desktop-commander:logs', (event) => {
    validateIpcSender(ctx, event);
    return ctx.manager.getLogs();
  });

  ipcMain.handle('desktop-commander:clearLogs', (event) => {
    validateIpcSender(ctx, event);
    ctx.manager.clearLogs();
    return { success: true };
  });

  // Projects
  ipcMain.handle('projects:list', (event, includeArchived?: boolean) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).projects.list(Boolean(includeArchived));
  });

  ipcMain.handle('projects:get', (event, id: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).projects.get(id);
  });

  ipcMain.handle('projects:create', (event, data: CreateProjectInput) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).projects.create(data);
  });

  ipcMain.handle('projects:update', (event, id: string, data: UpdateProjectInput) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).projects.update(id, data);
  });

  ipcMain.handle('projects:updateTrustPolicy', (event, id: string, policy: ProjectTrustPolicy) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).projects.updateTrustPolicy(id, policy);
  });

  ipcMain.handle('projects:archive', (event, id: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).projects.archive(id);
  });

  ipcMain.handle('projects:unarchive', (event, id: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).projects.unarchive(id);
  });

  ipcMain.handle('projects:selectDirectory', async (event) => {
    validateIpcSender(ctx, event);
    const focusedWindow = BrowserWindow.getFocusedWindow() || ctx.getMainWindow();
    const dialogOptions = {
      title: 'Select Project Directory',
      properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[],
    };
    const result = focusedWindow
      ? await dialog.showOpenDialog(focusedWindow, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions);

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const chosenPath = result.filePaths[0];
    if (fs.existsSync(chosenPath) && fs.statSync(chosenPath).isDirectory()) {
      return chosenPath;
    }
    throw new Error('Selected path is not a valid directory.');
  });

  ipcMain.handle('projects:validateDirectory', async (event, rawPath: string): Promise<DirectoryValidationResult> => {
    validateIpcSender(ctx, event);
    const execFileAsync = promisify(execFile);

    if (typeof rawPath !== 'string' || !rawPath.trim() || rawPath.includes('\0')) {
      return {
        valid: false,
        exists: false,
        isDirectory: false,
        readable: false,
        isGitRepo: false,
        error: 'Enter a valid local folder path.',
      };
    }

    const resolved = path.resolve(rawPath.trim());
    if (!fs.existsSync(resolved)) {
      return {
        valid: false,
        exists: false,
        isDirectory: false,
        readable: false,
        isGitRepo: false,
        error: `Directory does not exist: ${resolved}`,
      };
    }

    let stats: fs.Stats;
    try {
      stats = fs.statSync(resolved);
    } catch (err) {
      return {
        valid: false,
        exists: true,
        isDirectory: false,
        readable: false,
        isGitRepo: false,
        error: err instanceof Error ? err.message : 'Unable to inspect selected path.',
      };
    }

    if (!stats.isDirectory()) {
      return {
        valid: false,
        exists: true,
        isDirectory: false,
        readable: false,
        isGitRepo: false,
        error: 'Selected path is a file, not a directory.',
      };
    }

    let readable = false;
    try {
      fs.accessSync(resolved, fs.constants.R_OK);
      readable = true;
    } catch {
      readable = false;
    }

    if (!readable) {
      return {
        valid: false,
        exists: true,
        isDirectory: true,
        readable: false,
        isGitRepo: false,
        error: 'Permission denied reading the selected folder.',
      };
    }

    let isGitRepo = false;
    let branch: string | null = null;
    let remoteUrl: string | null = null;
    try {
      const { stdout } = await execFileAsync('git', ['-C', resolved, 'rev-parse', '--is-inside-work-tree'], {
        timeout: 2000,
      });
      if (stdout.trim() === 'true') {
        isGitRepo = true;
        try {
          const b = await execFileAsync('git', ['-C', resolved, 'rev-parse', '--abbrev-ref', 'HEAD'], { timeout: 2000 });
          branch = b.stdout.trim() || null;
        } catch {
          try {
            const sym = await execFileAsync('git', ['-C', resolved, 'symbolic-ref', '--short', 'HEAD'], { timeout: 2000 });
            branch = sym.stdout.trim() || null;
          } catch {
            branch = null;
          }
        }
        try {
          const r = await execFileAsync('git', ['-C', resolved, 'remote', 'get-url', 'origin'], { timeout: 2000 });
          remoteUrl = r.stdout.trim() || null;
        } catch {
          remoteUrl = null;
        }
      }
    } catch {
      isGitRepo = false;
    }

    return {
      valid: true,
      exists: true,
      isDirectory: true,
      readable: true,
      isGitRepo,
      branch,
      remoteUrl,
      warning: isGitRepo
        ? null
        : 'Directory is valid, but no Git repository was detected. Diff inspection will be unavailable until Git is initialized.',
    };
  });

  // Sessions
  ipcMain.handle('sessions:list', (event, projectId: string, includeArchived?: boolean) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).sessions.listByProject(projectId, Boolean(includeArchived));
  });

  ipcMain.handle('sessions:get', (event, id: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).sessions.get(id);
  });

  ipcMain.handle('sessions:create', (event, data: CreateSessionInput) => {
    validateIpcSender(ctx, event);
    const session = requireDb(ctx).sessions.create(data);
    const bridgeService = ctx.getBridgeService();
    if (bridgeService) {
      try {
        bridgeService.initSessionBridge(session.projectId, session.id);
      } catch (err) {
        logger.error('Failed to initialize session bridge workspace on session create', err);
      }
    }
    return session;
  });

  ipcMain.handle('sessions:updateStatus', (event, id: string, status: SessionStatus) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).sessions.updateStatus(id, status);
  });

  ipcMain.handle('sessions:updateTitle', (event, id: string, title: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).sessions.updateTitle(id, title);
  });

  // Messages
  ipcMain.handle('messages:list', (event, sessionId: string, options?: PaginationOptions) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).messages.listBySession(sessionId, options ?? { limit: 200, tail: true });
  });

  ipcMain.handle('messages:append', (event, data: AppendMessageInput) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).messages.append(data);
  });

  // Tasks
  ipcMain.handle('tasks:list', (event, sessionId: string, status?: TaskStatus) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).tasks.listBySession(sessionId, status);
  });

  ipcMain.handle('tasks:get', (event, id: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).tasks.get(id);
  });

  ipcMain.handle('tasks:create', (event, data: CreateTaskInput) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).tasks.create(data);
  });

  ipcMain.handle('tasks:updateStatus', (event, id: string, status: TaskStatus) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).tasks.updateStatus(id, status);
  });

  // Events & Task Trace
  ipcMain.handle(
    'events:list',
    (event, sessionIdOrFilter?: string | EventFilterOptions, options?: EventFilterOptions) => {
      validateIpcSender(ctx, event);
      const db = requireDb(ctx);
      if (typeof sessionIdOrFilter === 'object' && sessionIdOrFilter !== null) {
        return db.events.list(sessionIdOrFilter);
      }
      if (typeof sessionIdOrFilter === 'string') {
        return db.events.listBySession(sessionIdOrFilter, options ?? { limit: 200, tail: true });
      }
      return db.events.list(options || {});
    }
  );

  ipcMain.handle('events:append', (event, data: AppendEventInput) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).events.append(data);
  });

  ipcMain.handle('events:getTaskTrace', (event, taskId: string) => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).events.getTaskTrace(taskId);
  });

  ipcMain.handle('events:exportTaskTrace', (event, taskId: string, format: 'markdown' | 'json') => {
    validateIpcSender(ctx, event);
    return requireDb(ctx).events.exportTaskTrace(taskId, format);
  });

  // App Info (About)
  ipcMain.handle('app:getInfo', (event): AppInfo => {
    validateIpcSender(ctx, event);
    let sqliteVersion: string | null = null;
    try {
      const db = ctx.getDbService()?.db;
      if (db) {
        const row = db.prepare('SELECT sqlite_version() AS v').get() as { v?: string } | undefined;
        sqliteVersion = row?.v ?? null;
      }
    } catch {
      sqliteVersion = null;
    }

    return {
      name: 'Knot',
      version: app.getVersion() || '1.0.0',
      electronVersion: process.versions.electron || 'unknown',
      chromeVersion: process.versions.chrome || 'unknown',
      nodeVersion: process.versions.node || 'unknown',
      sqliteVersion,
      platform: os.platform(),
      arch: os.arch(),
      repositoryUrl: 'https://github.com/axonel/knot',
      license: 'MIT',
      dbPath: (() => {
        try {
          return resolveDatabasePath();
        } catch {
          return null;
        }
      })(),
      bridgeRoot: ctx.getBridgeService()?.getBridgeRoot() ?? null,
    };
  });

  // Environment prerequisite check (Onboarding & Diagnostics)
  ipcMain.handle('environment:check', async (event): Promise<EnvironmentCheckResult> => {
    validateIpcSender(ctx, event);
    const execFileAsync = promisify(execFile);
    const items: EnvironmentCheckItem[] = [];

    const platform = os.platform();
    const arch = os.arch();
    items.push({
      id: 'os',
      label: 'Operating system',
      required: true,
      status: platform === 'linux' ? 'ready' : 'warning',
      detail: `${platform} (${arch})`,
      hint: platform === 'linux' ? null : 'Knot is designed primarily for Linux desktop workstations.',
    });

    const bridgeStatus = ctx.getBridgeService()?.getStatus() ?? null;
    const bridgeAccessible = Boolean(bridgeStatus && bridgeStatus.readable && bridgeStatus.writable);
    items.push({
      id: 'filesystem',
      label: 'Workspace folder permissions',
      required: true,
      status: bridgeAccessible ? 'ready' : bridgeStatus ? 'error' : 'warning',
      detail: bridgeAccessible
        ? 'Bridge workspace folder is readable and writable.'
        : bridgeStatus
        ? `Cannot read/write bridge folder at ${bridgeStatus.bridgeRoot}`
        : 'Bridge service not initialized yet.',
      hint: bridgeAccessible ? null : 'Ensure Knot has write permission under your user configuration directory.',
    });

    try {
      const { stdout } = await execFileAsync('git', ['--version'], { timeout: 2000 });
      items.push({
        id: 'git',
        label: 'Git CLI',
        required: false,
        status: 'ready',
        detail: stdout.trim() || 'Installed',
      });
    } catch {
      items.push({
        id: 'git',
        label: 'Git CLI',
        required: false,
        status: 'missing',
        detail: 'Git not found in PATH.',
        hint: 'Install git to enable change inspection and diffs.',
      });
    }

    try {
      const { stdout } = await execFileAsync('npx', ['--version'], { timeout: 2000 });
      items.push({
        id: 'npx',
        label: 'Node.js / npx (for Desktop Commander)',
        required: false,
        status: 'ready',
        detail: `npx v${stdout.trim()}`,
      });
    } catch {
      items.push({
        id: 'npx',
        label: 'Node.js / npx (for Desktop Commander)',
        required: false,
        status: 'missing',
        detail: 'npx not found in PATH.',
        hint: 'Install Node.js to start Desktop Commander for ChatGPT.',
      });
    }

    const dcStatus = ctx.manager.getStatus();
    items.push({
      id: 'desktop_commander',
      label: 'Desktop Commander connection',
      required: false,
      status: dcStatus.connectionVerified
        ? 'ready'
        : dcStatus.state === 'Error'
        ? 'error'
        : dcStatus.state === 'Running'
        ? 'warning'
        : 'warning',
      detail: dcStatus.connectionVerified
        ? 'Running and remote connection verified.'
        : dcStatus.connectionState === 'pairing_required'
        ? 'Running — pairing required.'
        : dcStatus.state === 'Running'
        ? 'Process running — remote connection not verified yet.'
        : dcStatus.state === 'Error'
        ? dcStatus.errorMessage || 'Desktop Commander reported an error.'
        : 'Stopped — start when ready to connect ChatGPT.',
      hint: dcStatus.connectionVerified ? null : 'You can start and verify Desktop Commander in the next step or later in Settings -> Connections.',
    });

    const agyManager = ctx.getAntigravityManager();
    if (agyManager) {
      try {
        const caps = await agyManager.detect();
        items.push({
          id: 'antigravity',
          label: 'Antigravity CLI',
          required: false,
          status:
            caps.readiness === 'ready'
              ? 'ready'
              : caps.installed
              ? 'warning'
              : 'missing',
          detail: !caps.installed
            ? 'Antigravity CLI (agy) not found.'
            : caps.readiness === 'auth_required'
            ? `Installed (${caps.version || 'unknown'}) — login required.`
            : `${caps.executablePath || 'agy'} (${caps.version || 'installed'})`,
          hint: !caps.installed
            ? 'Install Google Antigravity CLI to execute local tasks, or use Knot with ChatGPT first.'
            : caps.readiness === 'auth_required'
            ? 'Run `agy` in a terminal to sign in.'
            : null,
        });
      } catch (err) {
        items.push({
          id: 'antigravity',
          label: 'Antigravity CLI',
          required: false,
          status: 'error',
          detail: err instanceof Error ? err.message : 'Detection failed.',
        });
      }
    }

    return {
      checkedAt: new Date().toISOString(),
      platform,
      arch,
      items,
    };
  });
}
