import { app, BrowserWindow } from 'electron';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DesktopCommanderManager } from './desktopCommanderManager.js';
import { logger } from './diagnosticLogger.js';
import { initDatabaseService, type DatabaseService } from './database/index.js';
import { BridgeService } from './bridge/index.js';
import { AntigravityManager } from './antigravity/index.js';
import { Orchestrator } from './orchestration/index.js';
import { GitService } from './git/gitService.js';
import { ReconciliationService } from './reliability/index.js';
import { createMainWindow } from './window.js';
import type { MainIpcContext } from './ipc/context.js';
import { registerCoreIpc } from './ipc/registerCoreIpc.js';
import { registerCollaborationIpc } from './ipc/registerCollaborationIpc.js';

let mainWindow: BrowserWindow | null = null;
const manager = new DesktopCommanderManager();
let dbService: DatabaseService | null = null;
let bridgeService: BridgeService | null = null;
let antigravityManager: AntigravityManager | null = null;
let orchestrator: Orchestrator | null = null;
let gitService: GitService | null = null;
let reconciliationService: ReconciliationService | null = null;
let isShuttingDown = false;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rendererDir = path.resolve(__dirname, '../renderer');

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception in Main Process', error);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection in Main Process', reason);
});

app.name = 'knot';
if (process.platform === 'linux') {
  app.setAppUserModelId('knot');
}

// CLI flags (--version, --help)
const args = process.argv.slice(1);
if (args.includes('--version') || args.includes('-v')) {
  console.log('Knot v1.0.0');
  process.exit(0);
}
if (args.includes('--help') || args.includes('-h')) {
  console.log(`Knot — Where AI agents work together.

Usage:
  knot [options]

Options:
  -v, --version    Show application version
  -h, --help       Show help text
`);
  process.exit(0);
}

// Single-instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  logger.info('Duplicate Knot launch detected; focusing existing instance and exiting.');
  app.exit(0);
} else {
  app.on('second-instance', (_event, commandLine) => {
    logger.info('Second instance launch requested', commandLine);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function sendToRenderer(channel: string, payload: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

async function performGracefulShutdown(): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info('Application initiating graceful shutdown...');

  const watchdog = setTimeout(() => {
    logger.warn('Shutdown watchdog expired (5000ms). Force exiting.');
    app.exit(0);
  }, 5000);
  watchdog.unref();

  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.destroy();
    } catch {
      // ignore destroy errors during exit
    }
    mainWindow = null;
  }

  try {
    orchestrator?.close();
  } catch (err) {
    logger.error('Error closing orchestrator on app quit', err);
  }

  try {
    if (antigravityManager) await antigravityManager.cleanup(2000);
  } catch (err) {
    logger.error('Error cleaning up Antigravity processes on quit', err);
  }

  try {
    await manager.cleanup(2000);
  } catch (err) {
    logger.error('Error during Desktop Commander cleanup on app quit', err);
  }

  try {
    if (bridgeService) await bridgeService.close();
  } catch (err) {
    logger.error('Error closing bridge service on app quit', err);
  }

  try {
    dbService?.close();
  } catch (err) {
    logger.error('Error closing database on app quit', err);
  }

  clearTimeout(watchdog);
  logger.info('Graceful shutdown completed.');
  app.exit(0);
}

const ipcContext: MainIpcContext = {
  manager,
  rendererDir,
  getMainWindow: () => mainWindow,
  getDbService: () => dbService,
  getBridgeService: () => bridgeService,
  getAntigravityManager: () => antigravityManager,
  getOrchestrator: () => orchestrator,
  getGitService: () => gitService,
  getReconciliationService: () => reconciliationService,
};

registerCoreIpc(ipcContext);
registerCollaborationIpc(ipcContext);

manager.on('statusChange', (status) => sendToRenderer('desktop-commander:status-changed', status));
manager.on('log', (logEntry) => sendToRenderer('desktop-commander:new-log', logEntry));

app.on('before-quit', (event) => {
  if (!isShuttingDown) {
    event.preventDefault();
    void performGracefulShutdown();
  }
});

if (gotTheLock) {
  try {
    dbService = initDatabaseService();
    bridgeService = new BridgeService({ dbService, commanderManager: manager });
    bridgeService.onEvent((bridgeEvent) => sendToRenderer('bridge:event', bridgeEvent));

    antigravityManager = new AntigravityManager({ dbService, bridgeService });
    bridgeService.setAntigravityManager(antigravityManager);
    antigravityManager.on('event', (agyEvent) => sendToRenderer('antigravity:event', agyEvent));

    gitService = new GitService(dbService);
    orchestrator = new Orchestrator({ dbService, bridgeService, antigravityManager, gitService });

    const forwardedEvents = ['task_created', 'task_completed', 'task_failed', 'task_status_changed'] as const;
    for (const type of forwardedEvents) {
      orchestrator.on(type, (task) =>
        sendToRenderer('orchestration:event', {
          type,
          data: { task },
          timestamp: new Date().toISOString(),
        })
      );
    }

    orchestrator.start();
    reconciliationService = new ReconciliationService({ dbService, bridgeService, antigravityManager });

    reconciliationService
      .reconcile()
      .then((report) => {
        logger.info('Startup reconciliation completed.', {
          durationMs: report.durationMs,
          issuesDetected: report.issuesDetected,
          issuesRepaired: report.issuesRepaired,
        });
      })
      .catch((err) => {
        logger.error('Startup reconciliation failed', err);
      });
  } catch (err) {
    logger.error('Failed to initialize services at startup', err);
  }

  app.whenReady().then(() => {
    mainWindow = createMainWindow({
      mainDir: __dirname,
      rendererDir,
      isShuttingDown: () => isShuttingDown,
      onRequestShutdown: () => void performGracefulShutdown(),
      onClosed: () => {
        mainWindow = null;
      },
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow({
          mainDir: __dirname,
          rendererDir,
          isShuttingDown: () => isShuttingDown,
          onRequestShutdown: () => void performGracefulShutdown(),
          onClosed: () => {
            mainWindow = null;
          },
        });
      }
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !isShuttingDown) {
    void performGracefulShutdown();
  }
});
