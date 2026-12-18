import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { createDatabaseService, type DatabaseService } from '../src/main/database/index.js';
import { BridgeService } from '../src/main/bridge/bridgeService.js';
import { formatBridgeMessage } from '../src/main/bridge/protocol.js';
import type { BridgeMessageType, MessageSender } from '../src/main/bridge/types.js';
import { Orchestrator } from '../src/main/orchestration/Orchestrator.js';
import { GitService } from '../src/main/git/gitService.js';
import { ReconciliationService } from '../src/main/reliability/reconciliationService.js';
import { computeTaskContentHash } from '../src/main/orchestration/TaskPolicy.js';
import { assertLegalTaskTransition } from '../src/shared/taskStateModel.js';
import type { AntigravityManager } from '../src/main/antigravity/antigravityManager.js';
import type { BridgeEvent } from '../src/shared/types.js';

/**
 * Deterministic stub for AntigravityManager used ONLY inside this workflow harness
 * so we can test real SQLite + real Git + real Filesystem Bridge + real Orchestrator
 * + real ReconciliationService across success, crash, cancel, and unavailability paths.
 *
 * NOTE: Real host `agy` CLI execution is tested separately by `tests/antigravity.smoke.test.ts`.
 */
class StubAntigravityExecutor extends EventEmitter {
  public behavior:
    | ((sessionId: string, prompt: string) => Promise<void>)
    | null = null;
  public running = false;

  public isProcessRunning(_sessionId?: string): boolean {
    return this.running;
  }

  public async start(_sessionId: string): Promise<void> {
    this.running = true;
  }

  public async stop(_sessionId: string): Promise<void> {
    this.running = false;
  }

  public async interrupt(_sessionId: string): Promise<void> {
    this.running = false;
  }

  public async sendMessage(sessionId: string, prompt: string): Promise<void> {
    if (this.behavior) {
      await this.behavior(sessionId, prompt);
    }
  }

  public async cleanup(): Promise<void> {
    this.running = false;
  }
}

async function waitFor(predicate: () => boolean, timeoutMs = 4000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`waitFor timed out after ${timeoutMs}ms`);
}

function initTempGitRepo(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'knot-test@example.com'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Knot Test'], { cwd: dir, stdio: 'ignore' });
  fs.writeFileSync(path.join(dir, 'README.md'), '# Knot Isolated Test Repo\n', 'utf8');
  execFileSync('git', ['add', 'README.md'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: initial commit'], { cwd: dir, stdio: 'ignore' });
}

function writeInboxMessage(
  inboxDir: string,
  filename: string,
  params: {
    id?: string;
    projectId: string;
    sessionId: string;
    sender?: MessageSender;
    recipient?: string;
    type: BridgeMessageType;
    challengeId?: string;
    metadata?: Record<string, unknown>;
    body: string;
  }
): string {
  const content = formatBridgeMessage(
    {
      id: params.id || randomUUID(),
      protocol: 'v1',
      projectId: params.projectId,
      sessionId: params.sessionId,
      sender: params.sender || 'chatgpt',
      recipient: (params.recipient || 'knot') as MessageSender,
      type: params.type,
      challengeId: params.challengeId,
      createdAt: new Date().toISOString(),
      metadata: params.metadata,
    },
    params.body
  );
  const fullPath = path.join(inboxDir, filename);
  const tmpPath = `${fullPath}.tmp.${Date.now()}`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, fullPath);
  return fullPath;
}

describe('Phase 2 Core Workflow & Failure Scenarios (Real SQLite, Git, Bridge, Orchestrator, Reconciliation)', () => {
  let tempDir: string;
  let repoDir: string;
  let bridgeRoot: string;
  let dbPath: string;
  let dbService: DatabaseService;
  let bridgeService: BridgeService;
  let gitService: GitService;
  let executor: StubAntigravityExecutor;
  let orchestrator: Orchestrator;
  let reconciliation: ReconciliationService;
  let bridgeEvents: BridgeEvent[];
  let unsubscribeBridge: (() => void) | undefined;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'knot-phase2-workflow-'));
    repoDir = path.join(tempDir, 'repo');
    bridgeRoot = path.join(tempDir, 'bridge', 'v1');
    dbPath = path.join(tempDir, 'knot-test.sqlite');
    initTempGitRepo(repoDir);

    dbService = createDatabaseService(dbPath);
    bridgeService = new BridgeService({ customBridgeRoot: bridgeRoot, dbService });
    gitService = new GitService(dbService);
    executor = new StubAntigravityExecutor();
    orchestrator = new Orchestrator({
      dbService,
      bridgeService,
      antigravityManager: executor as unknown as AntigravityManager,
      gitService,
    });
    reconciliation = new ReconciliationService({
      dbService,
      bridgeService,
      antigravityManager: executor as unknown as AntigravityManager,
    });
    bridgeEvents = [];
    unsubscribeBridge = bridgeService.onEvent((ev: BridgeEvent) => bridgeEvents.push(ev));
    orchestrator.start();
  });

  afterEach(async () => {
    unsubscribeBridge?.();
    orchestrator.close();
    await bridgeService.close();
    await executor.cleanup();
    dbService.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('executes the end-to-end 13-step collaboration workflow and survives simulated app restart', async () => {
    // Steps 1-4: Open repo, create project/session, initialize bridge workspace, verify handshake
    const project = dbService.projects.create({
      name: 'Workflow Test Repo',
      repositoryPath: repoDir,
      repositoryRemote: 'https://github.com/example/workflow-repo.git',
      trustPolicy: 'approval_required',
    });
    const session = dbService.sessions.create({
      projectId: project.id,
      title: 'Core Workflow Session',
    });
    const paths = bridgeService.initSessionBridge(project.id, session.id);
    const chatgptInbox = paths.inboxDir;
    const knotOutbox = paths.outboxDir;
    expect(fs.existsSync(chatgptInbox)).toBe(true);
    expect(fs.existsSync(knotOutbox)).toBe(true);

    // Confirm handshake round-trip
    const challenge = bridgeService.startConnectionTest(project.id, session.id);
    writeInboxMessage(chatgptInbox, '001-handshake-response.md', {
      projectId: project.id,
      sessionId: session.id,
      sender: 'chatgpt',
      recipient: 'knot',
      type: 'handshake_response',
      challengeId: challenge.challengeId,
      body: `Handshake confirmed. Challenge ID: ${challenge.challengeId}`,
    });
    await waitFor(() => bridgeService.getStatus(session.id).handshakeState === 'verified');
    expect(bridgeService.getStatus(session.id).handshakeState).toBe('verified');

    // Steps 5-7: ChatGPT drops structured task assignment -> Knot validates -> awaits user approval
    writeInboxMessage(chatgptInbox, '002-task-assignment.md', {
      projectId: project.id,
      sessionId: session.id,
      sender: 'chatgpt',
      recipient: 'antigravity',
      type: 'task_assignment',
      metadata: {
        title: 'Add greeting helper module',
        priority: 'high',
        executionMode: 'default',
        acceptanceCriteria: ['Create greeting.ts exporting greet(name)'],
      },
      body: 'Create `greeting.ts` exporting `greet(name: string): string`.',
    });

    await waitFor(() => dbService.tasks.listBySession(session.id).length === 1);
    const createdTask = dbService.tasks.listBySession(session.id)[0];
    expect(createdTask.status).toBe('awaiting_approval');
    expect(createdTask.approvalStatus).toBe('awaiting_approval');

    // Verify awaiting approval cannot be dispatched without explicit user approval
    await expect(orchestrator.getDispatcher().dispatchNext(session.id)).resolves.toBeNull();

    // Steps 8-9: Configure stub executor to write a real file in temp Git repo and emit completion
    executor.behavior = async (sessId) => {
      executor.running = true;
      fs.writeFileSync(
        path.join(repoDir, 'greeting.ts'),
        'export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n',
        'utf8'
      );
      executor.emit('event', {
        sessionId: sessId,
        type: 'turn_completed',
        timestamp: new Date().toISOString(),
        data: { response: 'Created greeting.ts successfully.' },
      });
      executor.running = false;
    };

    const approved = await orchestrator.approveTask(createdTask.id);
    expect(['queued', 'running', 'succeeded']).toContain(approved.status);

    await waitFor(() => dbService.tasks.get(createdTask.id)?.status === 'succeeded');
    const completedTask = dbService.tasks.get(createdTask.id)!;
    expect(completedTask.status).toBe('succeeded');
    expect(completedTask.gitBoundary?.start).toBeDefined();

    // Step 10: Inspect real Git changes via GitService
    const repoStatus = await gitService.getRepoStatus(repoDir);
    expect(repoStatus.untrackedFiles).toContain('greeting.ts');
    const taskDiff = await gitService.getTaskDiff(createdTask.id);
    const greetingDiff = taskDiff.files.find((f) => f.path === 'greeting.ts');
    expect(greetingDiff).toBeDefined();
    expect(greetingDiff?.additions).toBeGreaterThanOrEqual(3);

    // Step 11: Verify result published back to bridge outbox
    await waitFor(() => {
      const files = fs.existsSync(knotOutbox) ? fs.readdirSync(knotOutbox) : [];
      return files.some((f) => f.includes('result') && f.endsWith('.md'));
    });
    const resultFiles = fs.readdirSync(knotOutbox).filter((f) => f.includes('result'));
    expect(resultFiles.length).toBeGreaterThanOrEqual(1);
    const resultContent = fs.readFileSync(path.join(knotOutbox, resultFiles[0]), 'utf8');
    expect(resultContent).toContain('Created greeting.ts successfully.');

    // Step 12: Persist Context Vault document + search timeline events (regression for SQLite "" bug)
    const doc = dbService.context.create({
      projectId: project.id,
      sessionId: session.id,
      scope: 'project',
      category: 'architecture_decisions',
      title: 'Greeting Module Convention',
      contentMarkdown: '# Greeting\nExport pure functions.',
      author: 'user',
    });
    const docV2 = dbService.context.update(doc.id, {
      contentMarkdown: '# Greeting\nExport pure typed functions.',
      expectedRevision: 1,
      changeSummary: 'Require explicit types',
    });
    expect(docV2.currentRevision).toBe(2);

    const searchResults = dbService.events.list({
      sessionId: session.id,
      searchQuery: 'greeting',
    });
    expect(searchResults.length).toBeGreaterThanOrEqual(1);

    // Step 13: Close DB/bridge and reopen to simulate application restart
    orchestrator.close();
    await bridgeService.close();
    dbService.close();

    const reopenedDb = createDatabaseService(dbPath);
    const reopenedBridge = new BridgeService({ customBridgeRoot: bridgeRoot, dbService: reopenedDb });
    const reopenedReconcile = new ReconciliationService({
      dbService: reopenedDb,
      bridgeService: reopenedBridge,
    });
    try {
      const report = await reopenedReconcile.reconcile();
      expect(report.details.errors).toEqual([]);
      expect(reopenedDb.projects.get(project.id)?.name).toBe('Workflow Test Repo');
      expect(reopenedDb.tasks.get(createdTask.id)?.status).toBe('succeeded');
      expect(reopenedDb.messages.listBySession(session.id).length).toBeGreaterThanOrEqual(1);
      expect(reopenedDb.context.get(doc.id)?.currentRevision).toBe(2);

      const diagnostics = await reopenedReconcile.getDiagnostics();
      expect(diagnostics.database.available).toBe(true);
      expect(diagnostics.database.version).toBe(9);
      expect(diagnostics.database.walMode).toBe(true);
      expect(diagnostics.database.busyTimeout).toBe(5000);
      expect(diagnostics.database.path).toBe(dbPath);
    } finally {
      await reopenedBridge.close();
      reopenedDb.close();
    }
  });

  it('handles failure scenarios: agent unavailable, worker crash, retry, cancel, and mid-run restart', async () => {
    const project = dbService.projects.create({
      name: 'Failure Scenarios Repo',
      repositoryPath: repoDir,
      trustPolicy: 'approval_required',
    });
    const session = dbService.sessions.create({
      projectId: project.id,
      title: 'Failures Session',
    });
    bridgeService.initSessionBridge(project.id, session.id);

    // 1. Agent unavailable
    executor.behavior = async () => {
      throw new Error('Antigravity CLI binary not installed');
    };
    const task1 = dbService.tasks.create({
      sessionId: session.id,
      title: 'Unavailable agent task',
      status: 'queued',
      approvalStatus: 'approved',
    });
    await expect(orchestrator.getDispatcher().dispatchNext(session.id)).rejects.toThrow(/not installed/);
    await waitFor(() => dbService.tasks.get(task1.id)?.status === 'failed');
    expect(dbService.tasks.get(task1.id)?.failureReason).toContain('not installed');

    // 2. Retry retains approval when content hash unchanged and succeeds once agent recovers
    executor.behavior = async (sessId) => {
      executor.emit('event', {
        sessionId: sessId,
        type: 'turn_completed',
        timestamp: new Date().toISOString(),
        data: { response: 'Recovered on retry.' },
      });
    };
    const retried = await orchestrator.retryTask(task1.id);
    expect(retried.status).toBe('queued');
    expect(retried.approvalStatus).toBe('approved');
    expect(retried.retryCount).toBe(1);
    await waitFor(() => dbService.tasks.get(task1.id)?.status === 'succeeded');

    // Cancel a queued task cleanly
    const queuedToCancel = dbService.tasks.create({
      sessionId: session.id,
      title: 'Cancel me',
      status: 'queued',
      approvalStatus: 'approved',
    });
    const cancelled = await orchestrator.cancelTask(queuedToCancel.id, 'User stopped task');
    expect(cancelled.status).toBe('cancelled');

    // 3. Worker crashes mid-execution
    const task2 = dbService.tasks.create({
      sessionId: session.id,
      title: 'Crash task',
      status: 'queued',
      approvalStatus: 'approved',
    });
    executor.behavior = async () => {
      throw new Error('SIGSEGV: worker crashed unexpectedly');
    };
    await expect(orchestrator.getDispatcher().dispatchNext(session.id)).rejects.toThrow(/SIGSEGV/);
    await waitFor(() => dbService.tasks.get(task2.id)?.status === 'failed');
    expect(dbService.tasks.get(task2.id)?.failureReason).toContain('SIGSEGV');

    // 4. App restart during execution -> ReconciliationService recovers running task to interrupted
    const task3 = dbService.tasks.create({
      sessionId: session.id,
      title: 'In-flight interrupted task',
      status: 'running',
      approvalStatus: 'approved',
    });
    const report = await reconciliation.reconcile();
    expect(report.details.interruptedTasksRecovered).toContain(task3.id);
    expect(dbService.tasks.get(task3.id)?.status).toBe('interrupted');
    const diagnostics = await reconciliation.getDiagnostics();
    expect(diagnostics.orchestration.interruptedTasksCount).toBe(1);
    expect(diagnostics.status).toBe('degraded');
  });

  it('handles invalid task, duplicate task, permission denials, cross-project isolation, and inaccessible Git repo', async () => {
    const projA = dbService.projects.create({
      name: 'Project A',
      repositoryPath: repoDir,
      trustPolicy: 'trusted',
    });
    const projB = dbService.projects.create({
      name: 'Project B',
      repositoryPath: repoDir,
      trustPolicy: 'approval_required',
    });
    const sessA = dbService.sessions.create({ projectId: projA.id, title: 'Session A' });
    const sessB = dbService.sessions.create({ projectId: projB.id, title: 'Session B' });
    const pathsA = bridgeService.initSessionBridge(projA.id, sessA.id);
    const pathsB = bridgeService.initSessionBridge(projB.id, sessB.id);
    const chatgptInboxA = pathsA.inboxDir;

    // Bridge getStatus must resolve project B paths even after activeProjectId was A (Phase 2 fix!)
    const statusB = bridgeService.getStatus(sessB.id);
    expect(statusB.sessionPaths?.sessionDir).toBe(pathsB.sessionDir);

    // Cross-project context creation rejected
    expect(() =>
      dbService.context.create({
        projectId: projA.id,
        sessionId: sessB.id,
        scope: 'session',
        category: 'notes',
        title: 'Cross-project attempt',
        contentMarkdown: 'Should fail',
      })
    ).toThrow(/does not belong to project/);

    // Invalid task (malformed protocol message missing required fields) -> rejected
    fs.writeFileSync(
      path.join(chatgptInboxA, 'bad-task.md'),
      '---\nnot valid knot protocol\n---\nMissing required header\n',
      'utf8'
    );
    await waitFor(() => bridgeEvents.some((e) => e.type === 'message-rejected'));
    expect(dbService.tasks.listBySession(sessA.id).length).toBe(0);

    // Duplicate task received -> only 1 task created
    const dupId = randomUUID();
    writeInboxMessage(chatgptInboxA, 'dup-1.md', {
      id: dupId,
      projectId: projA.id,
      sessionId: sessA.id,
      sender: 'chatgpt',
      recipient: 'antigravity',
      type: 'task_assignment',
      metadata: { title: 'Run rm -rf /tmp/danger', priority: 'normal' },
      body: 'Execute `rm -rf /tmp/danger`.',
    });
    await waitFor(() => dbService.tasks.listBySession(sessA.id).length === 1);

    // Destructive command stays awaiting_approval even on trusted project!
    const destructiveTask = dbService.tasks.listBySession(sessA.id)[0];
    expect(destructiveTask.status).toBe('awaiting_approval');
    expect(() => assertLegalTaskTransition(destructiveTask.id, 'awaiting_approval', 'running')).toThrow();

    // Deliver identical message again with new filename -> deduplicated
    writeInboxMessage(chatgptInboxA, 'dup-2.md', {
      id: dupId,
      projectId: projA.id,
      sessionId: sessA.id,
      sender: 'chatgpt',
      recipient: 'antigravity',
      type: 'task_assignment',
      metadata: { title: 'Run rm -rf /tmp/danger', priority: 'normal' },
      body: 'Execute `rm -rf /tmp/danger`.',
    });
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(dbService.tasks.listBySession(sessA.id).length).toBe(1);

    // Tampered running task integrity check safely transitions to failed (not illegal awaiting_approval)
    const tamperedTask = dbService.tasks.create({
      sessionId: sessB.id,
      title: 'Original Safe Title',
      description: 'Safe body',
      status: 'running',
      approvalStatus: 'approved',
      approvedContentHash: computeTaskContentHash({ title: 'Original Safe Title', description: 'Safe body' }),
    });
    dbService.db
      .prepare('UPDATE tasks SET title = ? WHERE id = ?')
      .run('TAMPERED TITLE', tamperedTask.id);
    const freshTampered = dbService.tasks.get(tamperedTask.id)!;
    await expect(orchestrator.getDispatcher().executeTask(freshTampered)).rejects.toThrow(/modified after approval/);
    expect(dbService.tasks.get(tamperedTask.id)?.status).toBe('failed');
    expect(dbService.tasks.get(tamperedTask.id)?.approvalStatus).toBe('awaiting_approval');

    // Inaccessible Git repository handled gracefully
    fs.rmSync(repoDir, { recursive: true, force: true });
    await expect(gitService.getRepoStatus(projA.id)).rejects.toThrow();

    // Connection interrupted: session bridge removed -> status reflects sessionPaths: null cleanly
    fs.rmSync(pathsA.sessionDir, { recursive: true, force: true });
    const statusAfterDelete = bridgeService.getStatus(sessA.id);
    expect(statusAfterDelete.sessionPaths).toBeNull();
  });
});
