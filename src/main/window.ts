import { app, BrowserWindow, shell } from 'electron';
import * as path from 'node:path';
import fs from 'node:fs';
import { logger } from './diagnosticLogger.js';
import { validateNavigationUrl, validateExternalUrl } from './security/navigationSecurity.js';

function resolveIconPath(mainDir: string): string | undefined {
  const candidates = [
    path.join(mainDir, 'icons/128x128.png'),
    path.join(mainDir, '../renderer/icons/128x128.png'),
    path.join(process.resourcesPath, 'build/icons/128x128.png'),
    path.join(process.resourcesPath, 'icons/128x128.png'),
    path.join(mainDir, '../../build/icons/128x128.png'),
    path.join(mainDir, '../../build/icon.png'),
  ];

  return candidates.find((candidate) => fs.existsSync(candidate));
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getErrorHtml(title: string, details: string): string {
  const safeTitle = escapeHtml(title);
  const safeDetails = escapeHtml(details);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Knot — ${safeTitle}</title>
  <style>
    body {
      background-color: #09090B;
      color: #F4F4F5;
      font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      margin: 0;
      padding: 40px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 80vh;
    }
    .card {
      background-color: #111113;
      border: 1px solid rgba(239, 68, 68, 0.35);
      border-radius: 8px;
      padding: 32px;
      max-width: 680px;
      width: 100%;
    }
    h1 { color: #EF4444; font-size: 18px; margin-top: 0; }
    p { color: #F4F4F5; line-height: 1.6; font-size: 13px; }
    pre {
      background-color: #16161A;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 6px;
      padding: 16px;
      color: #EF4444;
      font-size: 12px;
      overflow-x: auto;
      white-space: pre-wrap;
    }
    .footer { margin-top: 24px; font-size: 12px; color: #71717A; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${safeTitle}</h1>
    <p>The Knot desktop workspace encountered an initialization issue:</p>
    <pre>${safeDetails}</pre>
    <p>Diagnostic telemetry has been recorded to <code>~/.local/state/knot/logs/main.log</code>.</p>
    <div class="footer">Knot Desktop Workspace</div>
  </div>
</body>
</html>`;
}

function showErrorPage(win: BrowserWindow, title: string, details: string): void {
  const errorPage = getErrorHtml(title, details);
  win
    .loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(errorPage)}`)
    .catch((err) => {
      logger.error('Failed to load fallback error page', err);
    });
  win.show();
}

export interface CreateMainWindowOptions {
  mainDir: string;
  rendererDir: string;
  isShuttingDown: () => boolean;
  onRequestShutdown: () => void;
  onClosed: () => void;
}

export function createMainWindow(options: CreateMainWindowOptions): BrowserWindow {
  const { mainDir, rendererDir, isShuttingDown, onRequestShutdown, onClosed } = options;

  logger.info('Creating primary BrowserWindow...');
  logger.info('Environment telemetry', {
    DISPLAY: process.env.DISPLAY,
    WAYLAND_DISPLAY: process.env.WAYLAND_DISPLAY,
    XDG_SESSION_TYPE: process.env.XDG_SESSION_TYPE,
    node: process.versions.node,
    electron: process.versions.electron,
    arch: process.arch,
    platform: process.platform,
    isPackaged: app.isPackaged,
  });

  const preloadPath = path.join(mainDir, '../preload/index.cjs');
  const preloadExists = fs.existsSync(preloadPath);
  if (!preloadExists) {
    logger.error(`Critical: Preload script not found at expected path: ${preloadPath}`);
  }

  const win = new BrowserWindow({
    title: 'Knot',
    width: 1140,
    height: 780,
    minWidth: 840,
    minHeight: 620,
    icon: resolveIconPath(mainDir),
    backgroundColor: '#09090B',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: preloadExists ? preloadPath : undefined,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  win.webContents.on('will-navigate', (event, navigationUrl) => {
    const result = validateNavigationUrl(navigationUrl, process.env.VITE_DEV_SERVER_URL, rendererDir);
    if (!result.allowed) {
      logger.warn('Prevented untrusted navigation attempt', { navigationUrl, reason: result.reason });
      event.preventDefault();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    const result = validateExternalUrl(url);
    if (result.allowed && result.sanitizedUrl) {
      shell.openExternal(result.sanitizedUrl).catch((err) => {
        logger.error('Failed to open external URL in system browser', err);
      });
    } else {
      logger.warn('Blocked opening invalid or non-HTTP(S) external URL', { url, reason: result.reason });
    }
    return { action: 'deny' };
  });

  win.once('ready-to-show', () => win.show());
  win.webContents.on('did-finish-load', () => {
    if (!win.isVisible()) win.show();
  });

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    logger.error('WebContents failed to load', { errorCode, errorDescription, validatedURL, isMainFrame });
    if (isMainFrame) {
      showErrorPage(
        win,
        'Renderer Loading Failed',
        `Failed to load URL: ${validatedURL}\nError code: ${errorCode} (${errorDescription})`
      );
    }
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const rendererPath = path.join(mainDir, '../renderer/index.html');

  const loadWorkspaceUrl = () => {
    if (isDev && devServerUrl) {
      return win.loadURL(devServerUrl);
    }
    return win.loadFile(rendererPath);
  };

  let crashTimestamps: number[] = [];
  win.webContents.on('render-process-gone', (_event, details) => {
    logger.error('Renderer process gone', details);
    if (win.isDestroyed() || isShuttingDown() || details.reason === 'clean-exit') {
      return;
    }

    const now = Date.now();
    crashTimestamps = crashTimestamps.filter((ts) => now - ts < 30_000);
    crashTimestamps.push(now);

    if (crashTimestamps.length <= 2) {
      logger.warn(`Attempting automatic workspace recovery after renderer crash (${details.reason})...`);
      loadWorkspaceUrl().catch((err) => {
        logger.error('Automatic renderer recovery failed', err);
        showErrorPage(
          win,
          'Workspace Crash Recovery Failed',
          `Renderer exited (${details.reason}, exitCode=${details.exitCode}) and reload failed.\n${err instanceof Error ? err.message : String(err)}`
        );
      });
    } else {
      showErrorPage(
        win,
        'Workspace Interrupted Repeatedly',
        `The renderer process crashed repeatedly (${details.reason}, exitCode=${details.exitCode}).\nRestart Knot or inspect diagnostic logs before retrying.`
      );
    }
  });

  win.webContents.on('console-message', (details) => {
    if (details.level === 'warning' || details.level === 'error') {
      logger.warn(`Renderer Console [${details.level}]: ${details.message} (${details.sourceId}:${details.lineNumber})`);
    }
  });

  if (isDev && devServerUrl) {
    logger.info(`Loading renderer from Vite Dev Server at ${devServerUrl}`);
    loadWorkspaceUrl().catch((err) => {
      logger.error(`Failed to load dev server URL: ${devServerUrl}`, err);
      showErrorPage(win, 'Dev Server Unreachable', `Could not connect to Vite dev server at ${devServerUrl}.\n${err.message}`);
    });
  } else {
    logger.info(`Loading production renderer from ${rendererPath}`);
    if (!fs.existsSync(rendererPath)) {
      logger.error(`Renderer HTML not found at path: ${rendererPath}`);
      showErrorPage(win, 'Missing Production Bundle', `Renderer entrypoint missing at: ${rendererPath}\nRun "npm run build" first.`);
    } else {
      loadWorkspaceUrl().catch((err) => {
        logger.error(`Failed to load file ${rendererPath}`, err);
        showErrorPage(win, 'Load Failure', `Failed to load ${rendererPath}: ${err.message}`);
      });
    }
  }

  win.on('close', (e) => {
    if (!isShuttingDown()) {
      e.preventDefault();
      onRequestShutdown();
    }
  });

  win.on('unresponsive', () => {
    logger.warn('Main window became unresponsive.');
  });

  win.on('responsive', () => {
    logger.info('Main window recovered responsiveness.');
  });

  win.on('closed', () => {
    logger.info('Main window closed.');
    onClosed();
  });

  return win;
}
