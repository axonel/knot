import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { migration001 } from '../src/main/database/migrations/001-initial-schema.js';
import { runMigrations } from '../src/main/database/migrations/index.js';
import { createDatabaseService } from '../src/main/database/index.js';
import { BridgeService } from '../src/main/bridge/bridgeService.js';
import { formatBridgeMessage } from '../src/main/bridge/protocol.js';
import { AntigravityManager } from '../src/main/antigravity/antigravityManager.js';
import { AntigravityProcess } from '../src/main/antigravity/antigravityProcess.js';
import { StreamParser } from '../src/main/antigravity/streamParser.js';
import { DesktopCommanderManager } from '../src/main/desktopCommanderManager.js';
import { GitService } from '../src/main/git/gitService.js';
import { Orchestrator } from '../src/main/orchestration/Orchestrator.js';
import { sanitizeLogOutput } from '../src/main/logSanitizer.js';
import { validateIpcSender } from '../src/main/security/ipcSecurity.js';

async function waitFor(predicate: () => boolean, timeoutMs = 4000, intervalMs = 25): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`waitFor timed out after ${timeoutMs}ms`);
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

function createScriptWrapper(dir: string, name: string, scriptBody: string): string {
  const scriptFile = path.join(dir, `${name}.mjs`);
  fs.writeFileSync(scriptFile, scriptBody, 'utf-8');
  const wrapper = path.join(dir, `${name}-bin`);
  fs.writeFileSync(
    wrapper,
    `#!/usr/bin/env bash\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(scriptFile)}\n`,
    { mode: 0o755 }
  );
  return wrapper;
}

describe('Phase 7 Reliability, Failure Injection & Recovery Suite', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'knot-p7-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup race
    }
  });

  describe('1. Antigravity Subprocess Timeout Escalation, Late Results & Startup Cleanup', () => {
    it('escalates hung turn timeout into stop() and terminates unresponsive worker process', async () => {
      const pidFile = path.join(tempDir, 'hung-worker.pid');
      const hungBin = createScriptWrapper(
        tempDir,
        'hung-worker',
        `
          import fs from 'node:fs';
          fs.writeFileSync(${JSON.stringify(pidFile)}, String(process.pid), 'utf-8');
          // Ignore SIGINT and stdin EOF to force turnEscalationTimer -> SIGKILL
          process.on('SIGINT', () => {});
          process.stdin.resume();
          console.log(JSON.stringify({ event: 'init', conversation_id: 'hung-1' }));
          setInterval(() => {}, 1000);
        `
      );

      const proc = new AntigravityProcess({
        sessionId: 'sess-timeout',
        workingDirectory: tempDir,
        executablePath: hungBin,
      });

      await proc.start();
      await waitFor(() => fs.existsSync(pidFile));
      const childPid = Number.parseInt(fs.readFileSync(pidFile, 'utf-8'), 10);

      await expect(proc.sendMessage('hang forever', { timeoutMs: 120 })).rejects.toThrow(/timed out/i);

      // Escalation timer fires ~2000ms after timeout and kills the unresponsive child
      await waitFor(() => {
        try {
          process.kill(childPid, 0);
          return false;
        } catch {
          return true;
        }
      }, 6000);

      expect(proc.state).toBe('stopped');
      await proc.stop();
    }, 10000);

    it('ignores late result frames arriving after turn timeout or stop', async () => {
      const lateBin = createScriptWrapper(
        tempDir,
        'late-result',
        `
          console.log(JSON.stringify({ event: 'init', conversation_id: 'late-1' }));
          process.stdin.on('data', () => {
            setTimeout(() => {
              console.log(JSON.stringify({ event: 'result', conversation_id: 'late-1', result: { status: 'SUCCESS', final_response: 'LATE' } }));
            }, 220);
          });
        `
      );

      const proc = new AntigravityProcess({
        sessionId: 'sess-late',
        workingDirectory: tempDir,
        executablePath: lateBin,
      });

      let spuriousResults = 0;
      proc.on('result', () => {
        spuriousResults++;
      });

      await proc.start();
      await expect(proc.sendMessage('slow', { timeoutMs: 80 })).rejects.toThrow(/timed out/i);
      await new Promise((r) => setTimeout(r, 320));

      expect(spuriousResults).toBe(0);
      expect(proc.state).not.toBe('ready');
      await proc.stop();
    });

    it('removes failed start() entries from activeProcesses and marks agent session error', async () => {
      const dbService = createDatabaseService(path.join(tempDir, 'start-fail.sqlite'));
      const bridgeService = new BridgeService({ customBridgeRoot: path.join(tempDir, 'bridge', 'v1'), dbService });
      const failBin = createScriptWrapper(tempDir, 'fail-early', 'process.exit(42);');
      const manager = new AntigravityManager({ dbService, bridgeService, customCliPath: failBin });

      const project = dbService.projects.create({ name: 'StartFail', repositoryPath: tempDir });
      const session = dbService.sessions.create({ projectId: project.id, title: 'S1' });

      await expect(manager.start(session.id)).rejects.toThrow();
      expect(manager.isProcessRunning(session.id)).toBe(false);
      expect(dbService.agentSessions.getBySession(session.id, 'antigravity')?.status).toBe('error');

      await manager.cleanup();
      await bridgeService.close();
      dbService.close();
    });

    it('StreamParser enforces maxBufferSize and cleanly parses multi-thousand line bursts', () => {
      const parser = new StreamParser({ maxBufferSize: 1024 });
      let overflowError: Error | null = null;
      parser.on('error', (err) => {
        overflowError = err;
      });
      parser.push('x'.repeat(2048));
      expect(overflowError).not.toBeNull();

      const bigParser = new StreamParser();
      let events = 0;
      bigParser.on('event', () => {
        events++;
      });
      const payload =
        Array.from({ length: 2000 }, (_, i) => JSON.stringify({ event: 'step_update', step_update: { step_index: i } })).join('\n') +
        '\n';
      bigParser.push(payload);
      bigParser.end();
      expect(events).toBe(2000);
    });
  });

  describe('2. DesktopCommander Subprocess-Tree Termination', () => {
    it('terminates owned child subtree cleanly without disturbing unrelated host PIDs', async () => {
      const descendantPidFile = path.join(tempDir, 'dc-descendant.pid');
      const script = `
        import { spawn } from 'node:child_process';
        import fs from 'node:fs';
        const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
        fs.writeFileSync(${JSON.stringify(descendantPidFile)}, String(child.pid), 'utf-8');
        console.log('Desktop Commander Remote connected');
        setInterval(() => {}, 1000);
      `;
      const scriptFile = path.join(tempDir, 'dc-parent.mjs');
      fs.writeFileSync(scriptFile, script, 'utf-8');

      const manager = new DesktopCommanderManager({
        command: process.execPath,
        args: [scriptFile],
        cwd: tempDir,
        startupGracePeriodMs: 100,
        gracefulShutdownTimeoutMs: 600,
      });

      const startRes = await manager.start();
      expect(startRes.success).toBe(true);
      await waitFor(() => fs.existsSync(descendantPidFile));
      const descendantPid = Number.parseInt(fs.readFileSync(descendantPidFile, 'utf-8'), 10);

      await manager.stop();
      expect(manager.getStatus().state).toBe('Stopped');

      await waitFor(() => {
        try {
          process.kill(descendantPid, 0);
          return false;
        } catch {
          return true;
        }
      });

      // Current test runner process must still be completely unaffected
      expect(() => process.kill(process.pid, 0)).not.toThrow();
    });
  });

  describe('3. Orchestrator Lifecycle, Listener Cleanup & Cancellation Races', () => {
    it('detaches all listeners on Orchestrator.close() cleanly', async () => {
      const dbService = createDatabaseService(path.join(tempDir, 'orch-close.sqlite'));
      const bridgeService = new BridgeService({ customBridgeRoot: path.join(tempDir, 'bridge', 'v1'), dbService });
      const agyManager = new AntigravityManager({ dbService, bridgeService });

      const baseAgyListeners = agyManager.listenerCount('event');
      const orchestrator = new Orchestrator({ dbService, bridgeService, antigravityManager: agyManager });

      expect(agyManager.listenerCount('event')).toBe(baseAgyListeners + 1);
      orchestrator.close();
      expect(agyManager.listenerCount('event')).toBe(baseAgyListeners);

      await agyManager.cleanup();
      await bridgeService.close();
      dbService.close();
    });

    it('resolves concurrent cancelTask() + repeated cancellations idempotently without duplicate results', async () => {
      const repoDir = path.join(tempDir, 'repo');
      fs.mkdirSync(repoDir, { recursive: true });

      const slowBin = createScriptWrapper(
        tempDir,
        'slow-cancel',
        `
          import readline from 'node:readline';
          if (process.argv.includes('--version')) { console.log('1.0.0'); process.exit(0); }
          if (process.argv.includes('--help')) { console.log('--output-format stream-json --conversation'); process.exit(0); }
          const rl = readline.createInterface({ input: process.stdin });
          console.log(JSON.stringify({ event: 'init', conversation_id: 'cancel-conv' }));
          rl.on('line', () => {
            console.log(JSON.stringify({ event: 'step_update', step_update: { step_index: 1, delta: 'started' } }));
          });
        `
      );

      const dbService = createDatabaseService(path.join(tempDir, 'cancel-race.sqlite'));
      const bridgeService = new BridgeService({ customBridgeRoot: path.join(tempDir, 'bridge', 'v1'), dbService });
      const agyManager = new AntigravityManager({ dbService, bridgeService, customCliPath: slowBin });
      const orchestrator = new Orchestrator({ dbService, bridgeService, antigravityManager: agyManager });
      orchestrator.start();

      const proj = dbService.projects.create({ name: 'CancelRace', repositoryPath: repoDir, trustPolicy: 'trusted' });
      const sess = dbService.sessions.create({ projectId: proj.id, title: 'S1' });
      const paths = bridgeService.initSessionBridge(proj.id, sess.id);

      const msgId = randomUUID();
      const payload = formatBridgeMessage(
        {
          id: msgId,
          protocol: 'v1',
          projectId: proj.id,
          sessionId: sess.id,
          sender: 'chatgpt',
          recipient: 'antigravity',
          type: 'task_assignment',
          createdAt: new Date().toISOString(),
          metadata: { title: 'Implement cancel race feature module', priority: 'normal', executionMode: 'default' },
        },
        'Update file sample.ts and write unit tests cleanly.'
      );
      fs.writeFileSync(path.join(paths.inboxDir, `${msgId}.md`), payload, 'utf-8');
      void (bridgeService as unknown as { watcher: { scanInbox: (d: string, ctx: { projectId: string; sessionId: string }) => Promise<void> } }).watcher.scanInbox(
        paths.inboxDir,
        { projectId: proj.id, sessionId: sess.id }
      );

      await waitFor(() => {
        const t = dbService.tasks.getBySourceMessageId(msgId);
        return t?.status === 'running';
      }, 5000);

      const runningTask = dbService.tasks.getBySourceMessageId(msgId)!;

      // Fire overlapping cancellation calls
      const [c1, c2] = await Promise.all([
        orchestrator.cancelTask(runningTask.id, 'First cancel'),
        orchestrator.cancelTask(runningTask.id, 'Second cancel'),
      ]);

      expect(c1.status).toBe('cancelled');
      expect(c2.status).toBe('cancelled');

      const finalTask = dbService.tasks.get(runningTask.id)!;
      expect(finalTask.status).toBe('cancelled');
      expect(finalTask.resultMessageId).toBeTruthy();

      // Outbox must contain at most 1 result message for this task
      const outboxFiles = fs.readdirSync(paths.outboxDir).filter((f) => f.includes(runningTask.id));
      expect(outboxFiles.length).toBeLessThanOrEqual(1);

      orchestrator.close();
      await agyManager.cleanup();
      await bridgeService.close();
      dbService.close();
    }, 10000);
  });

  describe('4. SQLite Migration Upgrade, Long Conversation Pagination & Git Boundary Resilience', () => {
    it('safely upgrades a legacy v1 SQLite database snapshot to v9 with integrity preserved', () => {
      const legacyDbPath = path.join(tempDir, 'legacy-v1.sqlite');
      const raw = new DatabaseSync(legacyDbPath);
      raw.exec('PRAGMA foreign_keys = ON;');
      runMigrations(raw, [migration001]);

      const ts = new Date().toISOString();
      raw.prepare('INSERT INTO projects (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run('p1', 'Legacy Project', ts, ts);
      raw.prepare('INSERT INTO sessions (id, project_id, title, status, created_at, updated_at, last_activity_at, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('s1', 'p1', 'Legacy Session', 'active', ts, ts, ts, ts);
      raw.prepare('INSERT INTO messages (id, session_id, sequence, sender, content_markdown, message_type, created_at) VALUES (?, ?, 1, ?, ?, ?, ?)').run('m1', 's1', 'user', 'Hello from v1', 'text', ts);
      raw.prepare('INSERT INTO events (id, session_id, event_type, actor, created_at) VALUES (?, ?, ?, ?, ?)').run('e1', 's1', 'session_created', 'user', ts);
      raw.close();

      // Reopen via full DatabaseService (migrates v1 -> v9 automatically)
      const upgraded = createDatabaseService(legacyDbPath);
      const check = upgraded.db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
      expect(check.integrity_check).toBe('ok');

      const versionRow = upgraded.db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number };
      expect(versionRow.v).toBe(9);
      expect(upgraded.projects.get('p1')?.name).toBe('Legacy Project');
      expect(upgraded.messages.listBySession('s1')[0]?.contentMarkdown).toBe('Hello from v1');

      const idxList = upgraded.db
        .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name IN ('idx_events_session_order', 'idx_events_session_type_created', 'idx_tasks_session_dispatched')")
        .all() as { name: string }[];
      expect(idxList.map((r) => r.name).sort()).toEqual([
        'idx_events_session_order',
        'idx_events_session_type_created',
        'idx_tasks_session_dispatched',
      ]);

      upgraded.close();
    });

    it('returns newest window in ascending chronological order for long conversations via tail pagination', () => {
      const dbService = createDatabaseService(path.join(tempDir, 'long-conv.sqlite'));
      const proj = dbService.projects.create({ name: 'LongConv', repositoryPath: tempDir });
      const sess = dbService.sessions.create({ projectId: proj.id, title: 'LongSess' });

      for (let i = 1; i <= 125; i++) {
        dbService.messages.append({
          sessionId: sess.id,
          sender: 'user',
          contentMarkdown: `Msg #${i}`,
        });
      }

      const latest50 = dbService.messages.listBySession(sess.id, { limit: 50, tail: true });
      expect(latest50.length).toBe(50);
      expect(latest50[0].sequence).toBe(76);
      expect(latest50[49].sequence).toBe(125);
      expect(latest50[49].contentMarkdown).toBe('Msg #125');

      dbService.close();
    });

    it('handles partial/malformed git_boundary_json and deleted repository gracefully', async () => {
      const repoDir = path.join(tempDir, 'git-edge');
      fs.mkdirSync(repoDir, { recursive: true });
      execFileSync('git', ['init'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.email', 'edge@knot.local'], { cwd: repoDir });
      execFileSync('git', ['config', 'user.name', 'Edge'], { cwd: repoDir });
      fs.writeFileSync(path.join(repoDir, 'a.ts'), 'export const a = 1;\n');
      execFileSync('git', ['add', '-A'], { cwd: repoDir });
      execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir, stdio: 'ignore' });
      fs.appendFileSync(path.join(repoDir, 'a.ts'), 'export const b = 2;\n');

      const dbService = createDatabaseService(path.join(tempDir, 'git-edge.sqlite'));
      const proj = dbService.projects.create({ name: 'GitEdge', repositoryPath: repoDir });
      const sess = dbService.sessions.create({ projectId: proj.id, title: 'S1' });
      const task = dbService.tasks.create({ sessionId: sess.id, title: 'Partial boundary', description: 'test' });

      // Inject partial boundary JSON missing `start`
      dbService.db.prepare('UPDATE tasks SET git_boundary_json = ? WHERE id = ?').run('{"verifiedCommitHash":null}', task.id);

      const gitService = new GitService(dbService);
      const diff = await gitService.getTaskDiff(task.id);
      expect(diff.attributionConfidence).toBe('low');
      expect(diff.files.some((f) => f.path === 'a.ts')).toBe(true);

      // Delete repository directory mid-session and ensure clear error rather than crash
      fs.rmSync(repoDir, { recursive: true, force: true });
      await expect(gitService.getTaskDiff(task.id)).rejects.toThrow();

      dbService.close();
    });

    it('redacts sensitive secrets in logs and enforces IPC origin boundaries under stress', () => {
      const fakeToken = 'sk-' + '1234567890abcdef1234567890abcdef';
      const sanitized = sanitizeLogOutput(`Authorization: Bearer ${fakeToken} password=supersecret`);
      expect(sanitized).not.toContain(fakeToken);
      expect(sanitized).not.toContain('supersecret');

      expect(() =>
        validateIpcSender({ senderFrame: { url: 'https://evil.example/payload.html' } }, null, {
          rendererDir: '/app/dist/renderer',
        })
      ).toThrow(/Forbidden/);
    });
  });
});
