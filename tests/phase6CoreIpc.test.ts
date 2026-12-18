import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

type HandlerFn = (event: any, ...args: any[]) => any;
const handlers = new Map<string, HandlerFn>();

vi.mock('electron', () => ({
  app: {
    getVersion: () => '1.0.0',
    getPath: () => os.tmpdir(),
  },
  dialog: {
    showOpenDialog: vi.fn().mockResolvedValue({ canceled: true, filePaths: [] }),
  },
  ipcMain: {
    handle: vi.fn((channel: string, fn: HandlerFn) => {
      handlers.set(channel, fn);
    }),
  },
}));

import { registerCoreIpc } from '../src/main/ipc/registerCoreIpc.js';
import type { MainIpcContext } from '../src/main/ipc/context.js';
import { initDatabaseService, type DatabaseService } from '../src/main/database/index.js';
import { DesktopCommanderManager } from '../src/main/desktopCommanderManager.js';
import { BridgeService } from '../src/main/bridge/bridgeService.js';

describe('Phase 6 Core IPC Handlers (validateDirectory, app:getInfo, environment:check)', () => {
  let tempDir: string;
  let rendererDir: string;
  let dbService: DatabaseService;
  let bridgeService: BridgeService;
  let trustedEvent: any;

  beforeEach(() => {
    handlers.clear();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'knot-phase6-ipc-'));
    rendererDir = path.join(tempDir, 'renderer');
    fs.mkdirSync(rendererDir, { recursive: true });
    const indexHtml = path.join(rendererDir, 'index.html');
    fs.writeFileSync(indexHtml, '<html></html>');

    const trustedFrame = { url: `file://${indexHtml}` };
    trustedEvent = { senderFrame: trustedFrame };

    dbService = initDatabaseService(':memory:');
    const manager = new DesktopCommanderManager();
    const bridgeRoot = path.join(tempDir, 'bridge');
    bridgeService = new BridgeService({ dbService, customBridgeRoot: bridgeRoot });

    const ctx: MainIpcContext = {
      manager,
      rendererDir,
      getMainWindow: () =>
        ({
          isDestroyed: () => false,
          webContents: { mainFrame: trustedFrame },
        } as any),
      getDbService: () => dbService,
      getBridgeService: () => bridgeService,
      getAntigravityManager: () =>
        ({
          detect: vi.fn().mockResolvedValue({
            installed: false,
            executablePath: null,
            version: null,
            supportedModes: ['default'],
            supportsStreaming: false,
            supportsResumption: false,
            readiness: 'not_installed',
          }),
        } as any),
      getOrchestrator: () => null,
      getGitService: () => null,
      getReconciliationService: () => null,
    };

    registerCoreIpc(ctx);
  });

  afterEach(() => {
    try {
      dbService.close();
    } catch {
      // ignore
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('validates real Git repositories, plain directories, regular files, missing paths, and null bytes', async () => {
    const validateDir = handlers.get('projects:validateDirectory')!;
    expect(validateDir).toBeDefined();

    // Missing path
    const missing = await validateDir(trustedEvent, path.join(tempDir, 'missing-dir'));
    expect(missing.valid).toBe(false);
    expect(missing.exists).toBe(false);
    expect(missing.error).toMatch(/Directory does not exist/i);

    // Null byte rejected
    const nullByte = await validateDir(trustedEvent, '/tmp/bad\0path');
    expect(nullByte.valid).toBe(false);
    expect(nullByte.error).toMatch(/valid local folder/i);

    // Regular file rejected
    const filePath = path.join(tempDir, 'notes.txt');
    fs.writeFileSync(filePath, 'hello');
    const fileRes = await validateDir(trustedEvent, filePath);
    expect(fileRes.valid).toBe(false);
    expect(fileRes.isDirectory).toBe(false);
    expect(fileRes.error).toMatch(/file, not a directory/i);

    // Non-git valid folder returns warning
    const plainDir = path.join(tempDir, 'plain-dir');
    fs.mkdirSync(plainDir, { recursive: true });
    const plainRes = await validateDir(trustedEvent, plainDir);
    expect(plainRes.valid).toBe(true);
    expect(plainRes.isDirectory).toBe(true);
    expect(plainRes.isGitRepo).toBe(false);
    expect(plainRes.warning).toMatch(/no Git repository/i);

    // Real git repository returns branch and remoteUrl
    const repoDir = path.join(tempDir, 'git-repo');
    fs.mkdirSync(repoDir, { recursive: true });
    execFileSync('git', ['init', '-b', 'main'], { cwd: repoDir });
    execFileSync('git', ['remote', 'add', 'origin', 'https://example.com/acme/repo.git'], { cwd: repoDir });
    const gitRes = await validateDir(trustedEvent, repoDir);
    expect(gitRes.valid).toBe(true);
    expect(gitRes.isGitRepo).toBe(true);
    expect(gitRes.branch).toBe('main');
    expect(gitRes.remoteUrl).toBe('https://example.com/acme/repo.git');
    expect(gitRes.warning).toBeNull();
  });

  it('returns accurate runtime metadata from app:getInfo without fabricated telemetry', async () => {
    const getInfo = handlers.get('app:getInfo')!;
    const info = await getInfo(trustedEvent);
    expect(info.name).toBe('Knot');
    expect(info.version).toBe('1.0.0');
    expect(info.license).toBe('MIT');
    expect(info.sqliteVersion).toBeTruthy();
    expect(info.bridgeRoot).toBe(path.join(tempDir, 'bridge'));
  });

  it('evaluates live prerequisites in environment:check and enforces IPC sender verification', async () => {
    const envCheck = handlers.get('environment:check')!;
    const result = await envCheck(trustedEvent);
    expect(result.items.some((i: any) => i.id === 'os' && i.required)).toBe(true);
    expect(result.items.some((i: any) => i.id === 'filesystem' && i.status === 'ready')).toBe(true);
    expect(result.items.some((i: any) => i.id === 'git')).toBe(true);
    expect(result.items.some((i: any) => i.id === 'desktop_commander' && i.status === 'warning')).toBe(true);
    expect(result.items.some((i: any) => i.id === 'antigravity' && i.status === 'missing')).toBe(true);

    // Spoofed sender rejected cleanly
    await expect(
      Promise.resolve().then(() => envCheck({ senderFrame: { url: 'https://evil.example/' } }))
    ).rejects.toThrow(/Unauthorized IPC sender/i);
  });
});
