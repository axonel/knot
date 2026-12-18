import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer } from 'vite';

const repoRoot = path.resolve(import.meta.dirname, '..');

function parseDurationArg() {
  const arg = process.argv.find((a) => a.startsWith('--duration-seconds='));
  if (!arg) return 1800; // Default 30 minutes
  const val = Number.parseInt(arg.split('=')[1], 10);
  return Number.isFinite(val) && val > 0 ? val : 1800;
}

const durationSeconds = parseDurationArg();
const sampleIntervalSeconds = Math.min(10, Math.max(2, Math.floor(durationSeconds / 6)));

function readSelfCpuTicks() {
  try {
    const stat = fs.readFileSync('/proc/self/stat', 'utf-8');
    const closeIdx = stat.lastIndexOf(')');
    const parts = stat.slice(closeIdx + 2).split(' ');
    return Number.parseInt(parts[11], 10) + Number.parseInt(parts[12], 10);
  } catch {
    return 0;
  }
}

function readSelfMetrics() {
  const mem = process.memoryUsage();
  let fdCount = null;
  let childCount = 0;
  try {
    fdCount = fs.readdirSync('/proc/self/fd').length;
  } catch {}
  try {
    const taskDir = '/proc/self/task';
    for (const tid of fs.readdirSync(taskDir)) {
      const childrenFile = path.join(taskDir, tid, 'children');
      if (fs.existsSync(childrenFile)) {
        const tokens = fs.readFileSync(childrenFile, 'utf-8').trim().split(/\s+/).filter(Boolean);
        childCount += tokens.length;
      }
    }
  } catch {}
  return {
    rssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
    heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
    externalMb: Number((mem.external / (1024 * 1024)).toFixed(1)),
    fdCount,
    childCount,
  };
}

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'knot-phase7-soak-'));
const userDataDir = path.join(tmpBase, 'userData');
const bridgeRoot = path.join(tmpBase, 'bridge', 'v1');
const repoDir = path.join(tmpBase, 'soak-repo');
const electronStubPath = path.join(tmpBase, 'electron-stub.mjs');
fs.mkdirSync(userDataDir, { recursive: true });
fs.mkdirSync(bridgeRoot, { recursive: true });
fs.mkdirSync(repoDir, { recursive: true });
fs.writeFileSync(
  electronStubPath,
  `export const app = { getPath: () => ${JSON.stringify(userDataDir)}, getVersion: () => '1.0.0', isPackaged: false };\nexport default { app };\n`,
  'utf-8'
);

execFileSync('git', ['init'], { cwd: repoDir, stdio: 'ignore' });
execFileSync('git', ['config', 'user.email', 'soak@knot.local'], { cwd: repoDir });
execFileSync('git', ['config', 'user.name', 'Soak'], { cwd: repoDir });
fs.writeFileSync(path.join(repoDir, 'app.ts'), 'export let count = 0;\n');
execFileSync('git', ['add', '-A'], { cwd: repoDir });
execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir, stdio: 'ignore' });

const mockWorkerPath = path.join(tmpBase, 'mock-agy-soak.mjs');
fs.writeFileSync(
  mockWorkerPath,
  `
    import readline from 'node:readline';
    import fs from 'node:fs';
    import path from 'node:path';
    if (process.argv.includes('--version')) { console.log('1.0.0'); process.exit(0); }
    if (process.argv.includes('--help')) { console.log('--output-format stream-json --conversation'); process.exit(0); }
    const rl = readline.createInterface({ input: process.stdin });
    const convId = 'soak-conv-' + process.pid;
    console.log(JSON.stringify({ event: 'init', conversation_id: convId }));
    rl.on('line', (line) => {
      if (!line.trim()) return;
      try {
        const parsed = JSON.parse(line);
        const prompt = parsed?.message?.content || '';
        if (prompt.includes('CRASH_ONCE')) {
          process.exit(1);
        }
        if (prompt.includes('SLOW_CANCEL')) {
          console.log(JSON.stringify({ event: 'step_update', step_update: { step_index: 1, delta: 'Working on slow turn...' } }));
          return;
        }
        fs.writeFileSync(path.join(process.cwd(), 'app.ts'), '// ' + Date.now() + '\\nexport let count = 1;\\n');
        console.log(JSON.stringify({ event: 'step_update', step_update: { step_index: 1, delta: 'Executing step' } }));
        console.log(JSON.stringify({ event: 'result', conversation_id: convId, result: { status: 'SUCCESS', final_response: 'Completed soak iteration cleanly.', duration_seconds: 0.02, num_turns: 1 } }));
      } catch (err) {
        process.exit(2);
      }
    });
  `
);
const wrapperBin = path.join(tmpBase, 'agy-soak-wrapper');
fs.writeFileSync(wrapperBin, `#!/usr/bin/env bash\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(mockWorkerPath)}\n`, { mode: 0o755 });

const vite = await createServer({
  root: repoRoot,
  configFile: false,
  logLevel: 'silent',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false },
  resolve: {
    alias: {
      '@': path.resolve(repoRoot, 'src'),
      electron: electronStubPath,
    },
  },
});

const samples = [];
let cycles = 0;
let succeededCycles = 0;
let cancelledCycles = 0;
let crashedCycles = 0;
let listenerPeaks = { agy: 0, orch: 0, bridge: 0 };

try {
  const { createDatabaseService } = await vite.ssrLoadModule('/src/main/database/index.ts');
  const { BridgeService } = await vite.ssrLoadModule('/src/main/bridge/bridgeService.ts');
  const { formatBridgeMessage } = await vite.ssrLoadModule('/src/main/bridge/protocol.ts');
  const { AntigravityManager } = await vite.ssrLoadModule('/src/main/antigravity/antigravityManager.ts');
  const { GitService } = await vite.ssrLoadModule('/src/main/git/gitService.ts');
  const { Orchestrator } = await vite.ssrLoadModule('/src/main/orchestration/Orchestrator.ts');

  const dbPath = path.join(tmpBase, 'soak.sqlite');
  const dbService = createDatabaseService(dbPath);
  const gitService = new GitService(dbService);
  const bridgeService = new BridgeService({ customBridgeRoot: bridgeRoot, dbService });
  const agyManager = new AntigravityManager({ dbService, bridgeService, customCliPath: wrapperBin });
  const orchestrator = new Orchestrator({ dbService, bridgeService, antigravityManager: agyManager, gitService });
  orchestrator.start();

  // Multiple projects + sessions for switching during soak
  const projects = [];
  const sessions = [];
  for (let i = 0; i < 3; i++) {
    const p = dbService.projects.create({ name: `SoakProj-${i}`, repositoryPath: repoDir, trustPolicy: 'trusted' });
    projects.push(p);
    const s = dbService.sessions.create({ projectId: p.id, title: `SoakSess-${i}` });
    sessions.push(s);
    bridgeService.initSessionBridge(p.id, s.id);
    dbService.context.create({
      projectId: p.id,
      scope: 'project',
      category: 'architecture_decisions',
      title: `Soak Context ${i}`,
      contentMarkdown: 'Initial context doc',
    });
  }

  const startMs = Date.now();
  const endMs = startMs + durationSeconds * 1000;
  let nextSampleAt = startMs;
  let prevCpuTicks = readSelfCpuTicks();
  let prevSampleTime = startMs;

  while (Date.now() < endMs) {
    const iter = cycles++;
    const idx = iter % sessions.length;
    const proj = projects[idx];
    const sess = sessions[idx];
    const msgId = randomUUID();
    const paths = bridgeService.initSessionBridge(proj.id, sess.id);

    // Every 7th iteration tests cancellation race; every 9th tests worker crash recovery
    const mode = iter % 9 === 8 ? 'CRASH_ONCE' : iter % 7 === 6 ? 'SLOW_CANCEL' : 'NORMAL';
    const taskContent = formatBridgeMessage(
      {
        id: msgId,
        protocol: 'v1',
        projectId: proj.id,
        sessionId: sess.id,
        sender: 'chatgpt',
        recipient: 'antigravity',
        type: 'task_assignment',
        createdAt: new Date().toISOString(),
        metadata: { title: 'Update app.ts module ' + iter, priority: 'normal', executionMode: 'default' },
      },
      'Implement soak code changes in file app.ts and verify tests mode=' + mode
    );

    const tmpMsgFile = path.join(paths.inboxDir, `${msgId}.md.tmp`);
    const targetMsgFile = path.join(paths.inboxDir, `${msgId}.md`);
    fs.writeFileSync(tmpMsgFile, taskContent, 'utf-8');
    fs.renameSync(tmpMsgFile, targetMsgFile);
    // Trigger scan non-blocking so SLOW_CANCEL can be observed in-flight and cancelled
    void bridgeService.watcher.scanInbox(paths.inboxDir, { projectId: proj.id, sessionId: sess.id });

    // Wait for ingestion into DB
    let ingestedTask = null;
    for (let w = 0; w < 60; w++) {
      ingestedTask = dbService.tasks.getBySourceMessageId(msgId);
      if (ingestedTask) break;
      await new Promise((r) => setTimeout(r, 25));
    }

    if (ingestedTask) {
      if (mode === 'SLOW_CANCEL') {
        await new Promise((r) => setTimeout(r, 40));
        const res = await orchestrator.cancelTask(ingestedTask.id, 'Soak cancellation drill');
        if (res.status === 'cancelled') cancelledCycles++;
      } else {
        for (let w = 0; w < 120; w++) {
          const latest = dbService.tasks.get(ingestedTask.id);
          if (latest && ['succeeded', 'failed', 'cancelled'].includes(latest.status)) {
            if (mode === 'CRASH_ONCE' && latest.status === 'failed') crashedCycles++;
            else if (latest.status === 'succeeded') succeededCycles++;
            break;
          }
          await new Promise((r) => setTimeout(r, 30));
        }
      }

      // Inspect Git diff periodically
      await gitService.getTaskDiff(ingestedTask.id);
    }

    // Update Context Vault doc cleanly using optimistic concurrency
    const docs = dbService.context.list({ projectId: proj.id });
    if (docs.length > 0) {
      const doc = docs[0];
      dbService.context.update(doc.id, {
        contentMarkdown: `Updated soak doc revision at iter ${iter}`,
        expectedRevision: doc.currentRevision,
      });
    }

    listenerPeaks.agy = Math.max(listenerPeaks.agy, agyManager.listenerCount('event'));
    listenerPeaks.orch = Math.max(listenerPeaks.orch, orchestrator.listenerCount('task_completed'));

    const now = Date.now();
    if (now >= nextSampleAt) {
      const cpuTicks = readSelfCpuTicks();
      const dtSec = Math.max(0.1, (now - prevSampleTime) / 1000);
      const cpuPct = Number(((cpuTicks - prevCpuTicks) / dtSec).toFixed(2));
      prevCpuTicks = cpuTicks;
      prevSampleTime = now;
      nextSampleAt = now + sampleIntervalSeconds * 1000;
      samples.push({
        elapsedSec: Math.round((now - startMs) / 1000),
        cycles,
        cpuPct,
        ...readSelfMetrics(),
        agyListeners: agyManager.listenerCount('event'),
      });
    }

    await new Promise((r) => setTimeout(r, 100));
  }

  // Final sample + clean shutdown + post-close verification
  orchestrator.close();
  await agyManager.cleanup();
  await bridgeService.close();

  const integrity = dbService.db.prepare('PRAGMA integrity_check').get();
  dbService.close();
  await new Promise((r) => setTimeout(r, 100));
  const afterShutdown = readSelfMetrics();

  if (succeededCycles === 0 || cancelledCycles === 0 || crashedCycles === 0) {
    throw new Error(
      `Soak test did not exercise all execution paths: succeeded=${succeededCycles}, cancelled=${cancelledCycles}, crashed=${crashedCycles}`
    );
  }

  console.log(
    JSON.stringify(
      {
        status: integrity?.integrity_check === 'ok' ? 'PASS' : 'FAIL',
        durationRequestedSec: durationSeconds,
        elapsedActualSec: Math.round((Date.now() - startMs) / 1000),
        totalCycles: cycles,
        succeededCycles,
        cancelledCycles,
        crashedRecoveryCycles: crashedCycles,
        dbIntegrityCheck: integrity?.integrity_check,
        listenerPeaks,
        postCloseAgyListeners: agyManager.listenerCount('event'),
        postCloseChildCount: afterShutdown.childCount,
        afterShutdown,
        samples,
      },
      null,
      2
    )
  );
} finally {
  await vite.close();
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
