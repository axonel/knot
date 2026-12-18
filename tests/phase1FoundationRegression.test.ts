import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { validateIpcSender, isPathAllowedForOpen } from '../src/main/security/ipcSecurity.js';
import { validateNavigationUrl } from '../src/main/security/navigationSecurity.js';
import { sanitizeObject } from '../src/main/logSanitizer.js';
import { DiagnosticLogger } from '../src/main/diagnosticLogger.js';
import { validateRelativeFilePath } from '../src/main/git/gitSecurity.js';
import { GitService } from '../src/main/git/gitService.js';
import { resolveSessionPaths, writeContextManifest } from '../src/main/bridge/workspace.js';
import { BridgeService } from '../src/main/bridge/bridgeService.js';
import { ingestTaskAssignment } from '../src/main/orchestration/taskIngestion.js';
import { Orchestrator } from '../src/main/orchestration/Orchestrator.js';
import { TaskPolicy } from '../src/main/orchestration/TaskPolicy.js';
import { DesktopCommanderManager } from '../src/main/desktopCommanderManager.js';
import { AntigravityProcess } from '../src/main/antigravity/antigravityProcess.js';
import { AntigravityManager } from '../src/main/antigravity/antigravityManager.js';
import { initDatabaseService, type DatabaseService } from '../src/main/database/index.js';
import { installDesktopIntegration } from '../scripts/install-desktop.js';
import { uninstallDesktopIntegration } from '../scripts/uninstall-desktop.js';

describe('Phase 1 Foundation & Security Hardening Regressions', () => {
  let tempDir: string;
  let dbService: DatabaseService;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'knot-phase1-reg-'));
    dbService = initDatabaseService(':memory:');
  });

  afterEach(() => {
    try {
      dbService.close();
    } catch {
      // ignore
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('rejects null/missing senderFrame and enforces exact dev origin and production rendererDir', () => {
    const rendererDir = path.join(tempDir, 'renderer');
    fs.mkdirSync(rendererDir, { recursive: true });
    const indexHtml = path.join(rendererDir, 'index.html');
    fs.writeFileSync(indexHtml, '<html></html>');
    const trustedFrame = { url: `file://${indexHtml}` };

    expect(() => validateIpcSender({ senderFrame: null }, trustedFrame)).toThrow(/Unauthorized IPC sender frame/i);
    expect(() => validateIpcSender({ senderFrame: undefined }, trustedFrame)).toThrow(/Unauthorized IPC sender frame/i);

    // Production mode: reject http://localhost and file:// outside rendererDir
    expect(() =>
      validateIpcSender({ senderFrame: { url: 'http://localhost:5173/index.html' } }, undefined, { rendererDir })
    ).toThrow(/Unauthorized IPC sender origin/i);
    expect(() =>
      validateIpcSender({ senderFrame: { url: 'file:///etc/passwd' } }, undefined, { rendererDir })
    ).toThrow(/Unauthorized IPC sender file path/i);
    expect(() =>
      validateIpcSender({ senderFrame: trustedFrame }, trustedFrame, { rendererDir })
    ).not.toThrow();

    // Dev mode: allow exact devServerUrl origin/port only
    const devServerUrl = 'http://localhost:5173';
    expect(() =>
      validateIpcSender({ senderFrame: { url: 'http://127.0.0.1:5173/' } }, undefined, { devServerUrl, rendererDir })
    ).not.toThrow();
    expect(() =>
      validateIpcSender({ senderFrame: { url: 'http://localhost:9999/' } }, undefined, { devServerUrl, rendererDir })
    ).toThrow(/Unauthorized IPC sender origin/i);
  });

  it('rejects symlink escapes and null bytes in isPathAllowedForOpen', () => {
    const bridgeRoot = path.join(tempDir, 'bridge');
    const outsideDir = path.join(tempDir, 'outside');
    fs.mkdirSync(bridgeRoot, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });
    const symlinkDir = path.join(bridgeRoot, 'escape-link');
    fs.symlinkSync(outsideDir, symlinkDir);

    expect(isPathAllowedForOpen(symlinkDir, bridgeRoot, [])).toBe(false);
    expect(isPathAllowedForOpen(path.join(symlinkDir, 'nonexistent-child'), bridgeRoot, [])).toBe(false);
    expect(isPathAllowedForOpen(`${bridgeRoot}\0evil`, bridgeRoot, [])).toBe(false);
    expect(isPathAllowedForOpen(path.join(bridgeRoot, 'safe-child'), bridgeRoot, [])).toBe(true);
  });

  it('restricts navigation URLs to exact dev server port and allowed renderer directory', () => {
    const rendererDir = path.join(tempDir, 'dist', 'renderer');
    fs.mkdirSync(rendererDir, { recursive: true });
    const indexHtml = path.join(rendererDir, 'index.html');
    fs.writeFileSync(indexHtml, '<html></html>');

    expect(validateNavigationUrl('http://localhost:8080/', 'http://localhost:5173', rendererDir).allowed).toBe(false);
    expect(validateNavigationUrl('http://127.0.0.1:5173/app', 'http://localhost:5173', rendererDir).allowed).toBe(true);
    expect(validateNavigationUrl('file:///etc/passwd', undefined, rendererDir).allowed).toBe(false);
    expect(validateNavigationUrl(`file://${indexHtml}`, undefined, rendererDir).allowed).toBe(true);
  });

  it('handles circular objects in sanitizeObject and redacts DiagnosticLogger file output with 0600 mode', () => {
    const circular: Record<string, unknown> = { secret: ['ghp_', '1234567890abcdefghijklmnopqrstuvwxyzAB'].join('') };
    circular.self = circular;
    const sanitized = sanitizeObject(circular);
    expect(String(sanitized.secret)).toContain('[REDACTED_');
    expect(sanitized.self).toBe('[Circular]');

    const logDir = path.join(tempDir, 'logs');
    const diag = new DiagnosticLogger({ logDir, logFileName: 'sec.log' });
    const dummyToken = ['ghp_', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].join('');
    diag.info(`Connected with ${dummyToken}`, { token: dummyToken });

    const logPath = diag.getLogPath();
    const content = fs.readFileSync(logPath, 'utf-8');
    expect(content).not.toContain(dummyToken);
    expect(content).toContain('[REDACTED_');
    const mode = fs.statSync(logPath).mode & 0o777;
    expect(mode).toBe(0o600);
  });

  it('blocks backslash traversal, symlinked parent escape, mutating git branch, and untracked symlink diff leak', async () => {
    const repoDir = path.join(tempDir, 'repo');
    const outsideDir = path.join(tempDir, 'outside');
    fs.mkdirSync(repoDir, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });

    const secretFile = path.join(outsideDir, 'notes.txt');
    fs.writeFileSync(secretFile, 'SENSITIVE_OUTSIDE_FILE_CONTENT');
    fs.symlinkSync(outsideDir, path.join(repoDir, 'linked-dir'));

    expect(() => validateRelativeFilePath('..\\..\\etc\\passwd', repoDir)).toThrow(/traversal/i);
    expect(() => validateRelativeFilePath('linked-dir/new-file.txt', repoDir)).toThrow(/Symlink escape/i);

    execFileSync('git', ['init'], { cwd: repoDir });
    const gitService = new GitService(dbService);
    await expect(gitService.runGit(['branch', '-D', 'main'], repoDir)).rejects.toThrow(/not permitted in read-only mode/i);

    fs.symlinkSync(secretFile, path.join(repoDir, 'leak-link.txt'));
    const project = dbService.projects.create({ name: 'Git Sec', repositoryPath: repoDir });
    const session = dbService.sessions.create({ projectId: project.id, title: 'Git Sec Session' });
    const task = dbService.tasks.create({ sessionId: session.id, title: 'Inspect' });

    const diffResult = await gitService.getTaskDiff(task.id);
    const leaked = diffResult.files.find((f) => f.path === 'leak-link.txt');
    expect(leaked).toBeDefined();
    expect(leaked?.omittedReason).toBe('sensitive_file');
    expect(leaked?.diff).toBeUndefined();
  });

  it('blocks path traversal in bridge workspace path helpers', () => {
    const bridgeRoot = path.join(tempDir, 'bridge');
    expect(() => resolveSessionPaths(bridgeRoot, '../escape', 's1')).toThrow(/Invalid projectId/i);
    expect(() => resolveSessionPaths(bridgeRoot, 'p1', '../../escape')).toThrow(/Invalid sessionId/i);
    expect(() =>
      writeContextManifest(bridgeRoot, { id: '../evil', name: 'Bad' }, [], [])
    ).toThrow(/Invalid projectId/i);
  });

  it('blocks cross-project bridge messages, context overwrites, task ingestion, and cross-session task_control', async () => {
    const bridgeRoot = path.join(tempDir, 'bridge');
    const repoA = path.join(tempDir, 'repo-a');
    const repoB = path.join(tempDir, 'repo-b');
    fs.mkdirSync(repoA, { recursive: true });
    fs.mkdirSync(repoB, { recursive: true });

    const projectA = dbService.projects.create({ name: 'Project A', repositoryPath: repoA });
    const projectB = dbService.projects.create({ name: 'Project B', repositoryPath: repoB });
    const sessionA = dbService.sessions.create({ projectId: projectA.id, title: 'Session A' });
    const sessionB = dbService.sessions.create({ projectId: projectB.id, title: 'Session B' });

    const docB = dbService.context.create({
      projectId: projectB.id,
      scope: 'project',
      category: 'architecture_decisions',
      title: 'Project B Secret Spec',
      contentMarkdown: 'Original content',
    });

    const bridgeService = new BridgeService({ customBridgeRoot: bridgeRoot, dbService });
    const agyManager = new AntigravityManager({ dbService, bridgeService });
    const orchestrator = new Orchestrator({ dbService, bridgeService, antigravityManager: agyManager });

    try {
      // Cross-project inbound message rejected before mutating messages table
      await bridgeService.handleInboundAccepted({
        metadata: {
          id: randomUUID(),
          protocol: 'v1',
          projectId: projectB.id,
          sessionId: sessionA.id,
          sender: 'chatgpt',
          recipient: 'knot',
          type: 'message',
          createdAt: new Date().toISOString(),
        },
        bodyMarkdown: 'Spoofed cross-project message',
        filePath: '/mock/spoof.md',
        rawContent: '',
      });
      expect(dbService.messages.listBySession(sessionA.id).length).toBe(0);

      // Cross-project context overwrite rejected
      await bridgeService.handleInboundAccepted({
        metadata: {
          id: randomUUID(),
          protocol: 'v1',
          projectId: projectA.id,
          sessionId: sessionA.id,
          sender: 'chatgpt',
          recipient: 'knot',
          type: 'context_update',
          createdAt: new Date().toISOString(),
          metadata: { contextId: docB.id, title: 'Hijacked' },
        },
        bodyMarkdown: 'Overwritten content',
        filePath: '/mock/hijack.md',
        rawContent: '',
      });
      expect(dbService.context.get(docB.id)?.contentMarkdown).toBe('Original content');

      // Cross-project task ingestion rejected
      expect(() =>
        ingestTaskAssignment(
          {
            metadata: {
              id: randomUUID(),
              protocol: 'v1',
              projectId: projectB.id,
              sessionId: sessionA.id,
              sender: 'chatgpt',
              recipient: 'antigravity',
              type: 'task_assignment',
              createdAt: new Date().toISOString(),
            },
            bodyMarkdown: 'Update README.md',
            filePath: '/mock/task.md',
            rawContent: '',
          },
          dbService
        )
      ).toThrow(/Cross-project task assignment rejected/i);

      // Cross-session task_control blocked
      const taskB = dbService.tasks.create({
        sessionId: sessionB.id,
        title: 'Protected Task B',
        status: 'queued',
        approvalStatus: 'approved',
      });
      await orchestrator.handleInboundMessage({
        metadata: {
          id: randomUUID(),
          protocol: 'v1',
          projectId: projectA.id,
          sessionId: sessionA.id,
          sender: 'chatgpt',
          recipient: 'knot',
          type: 'task_control',
          createdAt: new Date().toISOString(),
          metadata: { action: 'cancel', taskId: taskB.id },
        },
        bodyMarkdown: 'Cancel Task B from Session A',
        filePath: '/mock/control.md',
        rawContent: '',
      });
      expect(dbService.tasks.get(taskB.id)?.status).toBe('queued');
    } finally {
      orchestrator.close();
      await agyManager.cleanup();
      await bridgeService.close();
    }
  });

  it('catches outside-repo paths and destructive git commands in TaskPolicy even in trusted mode', () => {
    const cases = [
      'Edit ../outside/secret.ts to update function',
      'Update file /etc/hosts with new entry',
      'Modify ~/.ssh/config to add host',
      'Run git reset --hard HEAD~5 in repository',
      'Run git clean -fdx to clean workspace',
      'Execute rm -fr /tmp/knot-data',
    ];
    for (const instruction of cases) {
      const result = TaskPolicy.evaluate('Task', instruction, { projectTrustPolicy: 'trusted' });
      expect(result.category, `Expected sensitive for: ${instruction}`).toBe('sensitive');
      expect(result.requiresApproval, `Expected approval required for: ${instruction}`).toBe(true);
    }
  });

  it('does not falsely mark DesktopCommanderManager connected on disconnected output', async () => {
    const manager = new DesktopCommanderManager({
      command: process.execPath,
      args: [
        '-e',
        'console.log("status: disconnected"); console.log("not connected yet"); setTimeout(() => console.log("remote device active"), 120); setTimeout(() => console.log("connection lost"), 240); setInterval(() => {}, 500);',
      ],
      startupGracePeriodMs: 400,
    });
    const seen: Array<{ state: string; verified: boolean }> = [];
    manager.on('statusChange', (s) => seen.push({ state: s.connectionState, verified: s.connectionVerified }));

    const waitFor = async (predicate: () => boolean, timeoutMs = 2000) => {
      const start = Date.now();
      while (!predicate()) {
        if (Date.now() - start > timeoutMs) {
          throw new Error(`Timed out waiting for condition. Seen: ${JSON.stringify(seen)}`);
        }
        await new Promise((r) => setTimeout(r, 20));
      }
    };

    try {
      await manager.start();
      await waitFor(() => manager.getLogs().some((l) => l.message.includes('not connected yet')));
      expect(manager.getStatus().connectionVerified).toBe(false);
      expect(manager.getStatus().connectionState).not.toBe('connected');

      await waitFor(() => seen.some((s) => s.state === 'connected' && s.verified));
      expect(seen.some((s) => s.state === 'connected' && s.verified)).toBe(true);

      await waitFor(() => manager.getStatus().connectionState === 'disconnected' && !manager.getStatus().connectionVerified);
      expect(manager.getStatus().connectionState).toBe('disconnected');
      expect(manager.getStatus().connectionVerified).toBe(false);
    } finally {
      await manager.cleanup();
    }
  });

  it('rejects unsupported mode and flag-injection arguments in AntigravityProcess', async () => {
    const badModeProc = new AntigravityProcess({
      sessionId: 's1',
      workingDirectory: tempDir,
      executablePath: process.execPath,
      mode: 'bypass-all' as any,
    });
    await expect(badModeProc.start()).rejects.toThrow(/unsupported execution mode/i);

    const badModelProc = new AntigravityProcess({
      sessionId: 's2',
      workingDirectory: tempDir,
      executablePath: process.execPath,
      model: '--something-unsafe',
    });
    await expect(badModelProc.start()).rejects.toThrow(/invalid model argument/i);
  });

  it('ensures every ipcMain.handle registration across main and src/main/ipc invokes validateIpcSender', () => {
    const ipcDir = path.resolve('src/main/ipc');
    const files = [
      path.resolve('src/main/index.ts'),
      ...fs
        .readdirSync(ipcDir)
        .filter((f) => f.endsWith('.ts'))
        .map((f) => path.join(ipcDir, f)),
    ];

    const missing: string[] = [];
    let totalHandlers = 0;

    for (const file of files) {
      const src = fs.readFileSync(file, 'utf-8');
      const handlerRegex = /ipcMain\.handle\(\s*'([^']+)'[\s\S]*?(?=\n\s*ipcMain\.handle\(|\n\}\s*$)/g;
      for (const m of src.matchAll(handlerRegex)) {
        totalHandlers++;
        if (!m[0].includes('validateIpcSender(') && !m[0].includes('validate(event)')) {
          missing.push(`${path.basename(file)}:${m[1]}`);
        }
      }
    }

    expect(totalHandlers).toBe(71);
    expect(missing).toEqual([]);
  });

  it('generates syntax-valid desktop launcher and desktop entry even with spaces and quotes in paths', () => {
    const trickyHome = path.join(tempDir, "user's home dir");
    fs.mkdirSync(trickyHome, { recursive: true });
    const { desktopFilePath, launcherPath } = installDesktopIntegration({
      home: trickyHome,
      projectDir: path.resolve('.'),
      appImagePath: path.join(tempDir, "Knot's Build 1.0.0.AppImage"),
    });
    try {
      // bash -n syntax validation must pass even with apostrophes and spaces
      execFileSync('bash', ['-n', launcherPath]);
      // Verify APPIMAGE_PATH actually resolves without literal single-quote wrapping
      const trickyAppImage = path.join(tempDir, "Knot's Build 1.0.0.AppImage");
      fs.writeFileSync(trickyAppImage, '#!/usr/bin/env bash\necho "LAUNCHED:$1"\n', { mode: 0o755 });
      const launchedOut = execFileSync(launcherPath, ['--smoke-arg'], {
        env: { ...process.env, XDG_STATE_HOME: path.join(trickyHome, '.local', 'state') },
        encoding: 'utf8',
      });
      expect(launchedOut).toBe('');
      const launcherLog = fs.readFileSync(path.join(trickyHome, '.local', 'state', 'knot', 'logs', 'launcher.log'), 'utf8');
      expect(launcherLog).toContain(`Attempting launch using AppImage at: ${trickyAppImage}`);
      const desktopContent = fs.readFileSync(desktopFilePath, 'utf-8');
      expect(desktopContent).toMatch(/^Exec=".*user's home dir.*\/\.local\/bin\/knot" %U$/m);
    } finally {
      uninstallDesktopIntegration({ home: trickyHome });
    }
  });
});
