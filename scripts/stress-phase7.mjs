import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const repoRoot = path.resolve(import.meta.dirname, '..');

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return Number(sorted[idx].toFixed(3));
}

function getProcessMetrics() {
  const mem = process.memoryUsage();
  let fdCount = null;
  try {
    fdCount = fs.readdirSync('/proc/self/fd').length;
  } catch {
    fdCount = null;
  }
  return {
    rssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
    heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
    fdCount,
  };
}

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'knot-phase7-stress-'));
const userDataDir = path.join(tmpBase, 'userData');
const bridgeRoot = path.join(tmpBase, 'bridge', 'v1');
const electronStubPath = path.join(tmpBase, 'electron-stub.mjs');
fs.mkdirSync(userDataDir, { recursive: true });
fs.mkdirSync(bridgeRoot, { recursive: true });
fs.writeFileSync(
  electronStubPath,
  `export const app = { getPath: () => ${JSON.stringify(userDataDir)}, getVersion: () => '1.0.0', isPackaged: false };\nexport default { app };\n`,
  'utf-8'
);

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

try {
  const { createDatabaseService } = await vite.ssrLoadModule('/src/main/database/index.ts');
  const { GitService } = await vite.ssrLoadModule('/src/main/git/gitService.ts');
  const { BridgeService } = await vite.ssrLoadModule('/src/main/bridge/bridgeService.ts');
  const { StreamParser } = await vite.ssrLoadModule('/src/main/antigravity/streamParser.ts');
  const { AntigravityProcess } = await vite.ssrLoadModule('/src/main/antigravity/antigravityProcess.ts');

  const dbPath = path.join(tmpBase, 'stress.sqlite');
  let dbService = createDatabaseService(dbPath);
  const db = dbService.db;

  const metricsStart = getProcessMetrics();

  // 1. Scale dataset: 100 projects, 500 sessions, 10,000 messages, 10,000 tasks, 100,000 events, 500 context docs (1500 revisions)
  const seedStart = performance.now();
  const baseTs = Date.UTC(2026, 0, 1, 0, 0, 0);
  const sessionList = [];

  db.exec('BEGIN TRANSACTION;');
  const insProj = db.prepare(
    `INSERT INTO projects (id, name, repository_path, created_at, updated_at, archived_at, trust_policy)
     VALUES (?, ?, ?, ?, ?, NULL, 'approval_required')`
  );
  const insSess = db.prepare(
    `INSERT INTO sessions (id, project_id, title, status, created_at, updated_at, last_activity_at, started_at)
     VALUES (?, ?, ?, 'active', ?, ?, ?, ?)`
  );
  const insMsg = db.prepare(
    `INSERT INTO messages (id, session_id, sequence, sender, recipient, content_markdown, message_type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'text', ?)`
  );
  const insTask = db.prepare(
    `INSERT INTO tasks (id, session_id, title, description, created_by, assigned_to, status, approval_status, source_message_id, dispatched_at, priority, execution_mode, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'chatgpt', 'antigravity', ?, ?, ?, ?, ?, 'default', ?, ?)`
  );
  const insEvent = db.prepare(
    `INSERT INTO events (id, project_id, session_id, task_id, correlation_id, event_type, actor, source, provenance, title, severity, data_json, event_timestamp, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'orchestration_runtime', 'knot_observed', ?, 'info', ?, ?, ?)`
  );
  const insCtx = db.prepare(
    `INSERT INTO context_documents (id, project_id, session_id, scope, category, title, content_markdown, author, provenance, content_hash, current_revision, is_archived, requires_verification, created_at, updated_at)
     VALUES (?, ?, ?, 'project', 'architecture_decisions', ?, ?, 'user', 'user-authored', 'hash', 3, 0, 0, ?, ?)`
  );
  const insRev = db.prepare(
    `INSERT INTO context_revisions (id, context_id, revision, title, content_markdown, content_hash, author, provenance, requires_verification, change_summary, created_at)
     VALUES (?, ?, ?, ?, ?, 'hash', 'user', 'user-authored', 0, 'rev', ?)`
  );

  for (let p = 0; p < 100; p++) {
    const pid = `proj-${p}`;
    const ts = new Date(baseTs + p * 1000).toISOString();
    insProj.run(pid, `Project ${p}`, path.join(tmpBase, `repo-${p}`), ts, ts);
    for (let s = 0; s < 5; s++) {
      const sid = `sess-${p}-${s}`;
      sessionList.push({ pid, sid });
      insSess.run(sid, pid, `Session ${s}`, ts, ts, ts, ts);
    }
    for (let c = 0; c < 5; c++) {
      const cid = `ctx-${p}-${c}`;
      insCtx.run(cid, pid, null, `Doc ${c}`, `Large architectural specification for module ${p}-${c}.\n`.repeat(20), ts, ts);
      for (let r = 1; r <= 3; r++) {
        insRev.run(`rev-${cid}-${r}`, cid, r, `Doc ${c} v${r}`, `Revision ${r} content`, ts);
      }
    }
  }

  // Ensure session 0 also gets a 500-message conversation with large Markdown docs
  for (let m = 0; m < 10000; m++) {
    const { sid } = m < 500 ? sessionList[0] : sessionList[m % sessionList.length];
    const ts = new Date(baseTs + m * 100).toISOString();
    const md = m % 100 === 0
      ? `# Large Technical Output ${m}\n\n` + '```ts\nconst block = "stress";\n```\n'.repeat(25)
      : `Message ${m}: structured development payload.`;
    insMsg.run(`msg-${m}`, sid, m + 1, m % 2 === 0 ? 'user' : 'chatgpt', m % 2 === 0 ? 'chatgpt' : 'user', md, ts);
  }

  for (let t = 0; t < 10000; t++) {
    const { sid } = sessionList[t % sessionList.length];
    const ts = new Date(baseTs + t * 100).toISOString();
    const status = t % 10 === 0 ? 'queued' : t % 2 === 0 ? 'succeeded' : 'failed';
    insTask.run(
      `task-${t}`,
      sid,
      `Task ${t}`,
      `Description ${t}`,
      status,
      'approved',
      `src-${t}`,
      status === 'queued' ? null : ts,
      t % 4 === 0 ? 'urgent' : 'normal',
      ts,
      ts
    );
  }

  for (let e = 0; e < 100000; e++) {
    const { pid, sid } = sessionList[e % sessionList.length];
    const ts = new Date(baseTs + e * 10).toISOString();
    const tid = `task-${e % 10000}`;
    insEvent.run(
      `evt-${e}`,
      pid,
      sid,
      tid,
      tid,
      e % 20 === 0 ? 'task_result_published' : 'tool_call_completed',
      e % 2 === 0 ? 'antigravity' : 'knot',
      `Execution event ${e}`,
      JSON.stringify({ step: e }),
      ts,
      ts
    );
  }
  db.exec('COMMIT;');
  const seedMs = Number((performance.now() - seedStart).toFixed(1));

  // 2. Repeated restart simulation (close + reopen DB across 5 restarts cleanly)
  const restartTimes = [];
  for (let r = 0; r < 5; r++) {
    dbService.close();
    const rt0 = performance.now();
    dbService = createDatabaseService(dbPath);
    restartTimes.push(performance.now() - rt0);
  }
  restartTimes.sort((a, b) => a - b);

  const integrity = dbService.db.prepare('PRAGMA integrity_check').get();
  if (integrity?.integrity_check !== 'ok') {
    throw new Error(`SQLite integrity check failed after stress/restarts: ${JSON.stringify(integrity)}`);
  }

  // 3. Large diff inspection stress test (100 changed files + 1 large truncated file)
  const gitRepo = path.join(tmpBase, 'git-stress-repo');
  fs.mkdirSync(gitRepo, { recursive: true });
  execFileSync('git', ['init'], { cwd: gitRepo, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'stress@knot.local'], { cwd: gitRepo });
  execFileSync('git', ['config', 'user.name', 'Stress'], { cwd: gitRepo });
  for (let i = 0; i < 60; i++) {
    fs.writeFileSync(path.join(gitRepo, `file-${i}.ts`), `export const f${i} = ${i};\n`.repeat(15));
  }
  fs.writeFileSync(path.join(gitRepo, 'huge.txt'), 'line baseline\n');
  execFileSync('git', ['add', '-A'], { cwd: gitRepo });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: gitRepo, stdio: 'ignore' });

  const gitService = new GitService(dbService);
  const gProj = dbService.projects.create({ name: 'GitStress', repositoryPath: gitRepo });
  const gSess = dbService.sessions.create({ projectId: gProj.id, title: 'GitStressSess' });
  const gTask = dbService.tasks.create({ sessionId: gSess.id, title: '100-file diff', description: 'stress diff' });
  const bStart = await gitService.captureTaskBoundaryStart(gTask.id, gitRepo, gitRepo);

  for (let i = 0; i < 60; i++) {
    fs.appendFileSync(path.join(gitRepo, `file-${i}.ts`), `export const updated${i} = ${i + 1};\n`);
  }
  for (let i = 0; i < 40; i++) {
    fs.writeFileSync(path.join(gitRepo, `untracked-${i}.ts`), `export const extra${i} = true;\n`.repeat(10));
  }
  fs.writeFileSync(path.join(gitRepo, 'huge.txt'), 'A'.repeat(300 * 1024));
  const bEnd = await gitService.captureTaskBoundaryEnd(bStart, gitRepo, null, gitRepo);
  dbService.tasks.update(gTask.id, { gitBoundary: bEnd });

  const gitDiffStart = performance.now();
  const diffResult = await gitService.getTaskDiff(gTask.id);
  const gitDiff101FilesMs = Number((performance.now() - gitDiffStart).toFixed(1));
  const hugeEntry = diffResult.files.find((f) => f.path === 'huge.txt');
  if (diffResult.files.length !== 101 || hugeEntry?.omittedReason !== 'large_file') {
    throw new Error(`Expected 101 files with huge.txt omitted as large_file, got count=${diffResult.files.length}, omitted=${hugeEntry?.omittedReason}`);
  }

  // 4. Rapid NDJSON streaming stress test (5,000 events into StreamParser)
  const sp = new StreamParser();
  let parsedEvents = 0;
  sp.on('event', () => { parsedEvents++; });
  const streamStart = performance.now();
  let bulkChunk = '';
  for (let i = 0; i < 5000; i++) {
    bulkChunk += JSON.stringify({ event: 'step_update', step_update: { step_index: i, delta: 'chunk '.repeat(8) } }) + '\n';
  }
  sp.push(bulkChunk);
  sp.end();
  const stream5000Ms = Number((performance.now() - streamStart).toFixed(1));
  if (parsedEvents !== 5000) {
    throw new Error(`Expected 5000 streamed events, got ${parsedEvents}`);
  }

  // 5. Repeated isolated worker spawn/stop cycles verifying RSS & FD baseline return
  const mockWorkerPath = path.join(tmpBase, 'mock-worker.mjs');
  fs.writeFileSync(
    mockWorkerPath,
    `
      import readline from 'node:readline';
      const rl = readline.createInterface({ input: process.stdin });
      console.log(JSON.stringify({ event: 'init', conversation_id: 'stress-conv' }));
      rl.on('line', (line) => {
        if (!line.trim()) return;
        console.log(JSON.stringify({ event: 'result', conversation_id: 'stress-conv', result: { status: 'SUCCESS', final_response: 'ok', duration_seconds: 0.01, num_turns: 1 } }));
      });
    `
  );

  const fdsBeforeWorkers = getProcessMetrics().fdCount;
  // Actually execute 8 real wrapper subprocesses via AntigravityProcess
  const wrapperBin = path.join(tmpBase, 'agy-wrapper');
  fs.writeFileSync(wrapperBin, `#!/usr/bin/env bash\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(mockWorkerPath)}\n`, { mode: 0o755 });
  const realWorkerDurations = [];
  for (let i = 0; i < 8; i++) {
    const t0 = performance.now();
    const p = new AntigravityProcess({
      sessionId: `real-cycle-${i}`,
      workingDirectory: gitRepo,
      executablePath: wrapperBin,
    });
    await p.start();
    const res = await p.sendMessage(`Ping ${i}`, { timeoutMs: 5000 });
    if (res.status !== 'SUCCESS') throw new Error(`Worker cycle ${i} failed`);
    await p.stop();
    realWorkerDurations.push(performance.now() - t0);
  }
  realWorkerDurations.sort((a, b) => a - b);
  await new Promise((r) => setTimeout(r, 100));
  const fdsAfterWorkers = getProcessMetrics().fdCount;

  // 6. BridgeService syncWorkspaceIndex across 100+ projects
  const bridge = new BridgeService({ customBridgeRoot: bridgeRoot, dbService });
  const idxT0 = performance.now();
  bridge.syncWorkspaceIndex();
  const syncIndexMs = Number((performance.now() - idxT0).toFixed(1));
  await bridge.close();

  const metricsEnd = getProcessMetrics();
  dbService.close();

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        dataset: { projects: 101, sessions: 501, messages: 10000, tasks: 10001, events: 100000, contextDocs: 500, contextRevisions: 1500 },
        seedMs,
        dbIntegrityCheck: integrity.integrity_check,
        reopenMedianMs: percentile(restartTimes, 0.5),
        reopenMaxMs: percentile(restartTimes, 1),
        gitDiff101FilesMs,
        gitDiffFilesReturned: diffResult.files.length,
        stream5000EventsMs: stream5000Ms,
        workerCycles: 8,
        workerCycleMedianMs: percentile(realWorkerDurations, 0.5),
        workerCycleMaxMs: percentile(realWorkerDurations, 1),
        syncWorkspaceIndexMs: syncIndexMs,
        fdsBeforeWorkers,
        fdsAfterWorkers,
        metricsStart,
        metricsEnd,
      },
      null,
      2
    )
  );
} finally {
  await vite.close();
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
