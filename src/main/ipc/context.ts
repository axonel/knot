import type { BrowserWindow, IpcMainInvokeEvent } from 'electron';
import type { DatabaseService } from '../database/index.js';
import type { BridgeService } from '../bridge/index.js';
import type { AntigravityManager } from '../antigravity/index.js';
import type { Orchestrator } from '../orchestration/index.js';
import type { GitService } from '../git/gitService.js';
import type { ReconciliationService } from '../reliability/index.js';
import type { DesktopCommanderManager } from '../desktopCommanderManager.js';
import {
  validateIpcSender as validateIpcSenderFn,
  isPathAllowedForOpen as isPathAllowedForOpenFn,
} from '../security/ipcSecurity.js';

export interface MainIpcContext {
  manager: DesktopCommanderManager;
  rendererDir: string;
  getMainWindow: () => BrowserWindow | null;
  getDbService: () => DatabaseService | null;
  getBridgeService: () => BridgeService | null;
  getAntigravityManager: () => AntigravityManager | null;
  getOrchestrator: () => Orchestrator | null;
  getGitService: () => GitService | null;
  getReconciliationService: () => ReconciliationService | null;
}

export function validateIpcSender(ctx: MainIpcContext, event: IpcMainInvokeEvent): void {
  const mainWindow = ctx.getMainWindow();
  const mainFrame = mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents.mainFrame : null;
  validateIpcSenderFn(event, mainFrame, {
    devServerUrl: process.env.VITE_DEV_SERVER_URL,
    rendererDir: ctx.rendererDir,
  });
}

export function isPathAllowedForOpen(ctx: MainIpcContext, dirPath: string): boolean {
  const bridgeRoot = ctx.getBridgeService()?.getBridgeRoot();
  const repoPaths = ctx.getDbService()?.projects.list(true).map((p) => p.repositoryPath) ?? [];
  return isPathAllowedForOpenFn(dirPath, bridgeRoot, repoPaths);
}

export function requireDb(ctx: MainIpcContext): DatabaseService {
  const db = ctx.getDbService();
  if (!db) throw new Error('Database service not initialized');
  return db;
}

export function requireBridge(ctx: MainIpcContext): BridgeService {
  const bridge = ctx.getBridgeService();
  if (!bridge) throw new Error('Bridge service not initialized');
  return bridge;
}

export function requireAntigravity(ctx: MainIpcContext): AntigravityManager {
  const agy = ctx.getAntigravityManager();
  if (!agy) throw new Error('Antigravity manager not initialized');
  return agy;
}

export function requireOrchestrator(ctx: MainIpcContext): Orchestrator {
  const orch = ctx.getOrchestrator();
  if (!orch) throw new Error('Orchestrator not initialized');
  return orch;
}

export function requireGit(ctx: MainIpcContext): GitService {
  const git = ctx.getGitService();
  if (!git) throw new Error('Git inspection service not initialized');
  return git;
}

export function requireReconciliation(ctx: MainIpcContext): ReconciliationService {
  const recon = ctx.getReconciliationService();
  if (!recon) throw new Error('Reconciliation service not initialized');
  return recon;
}
