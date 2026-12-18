import { EventEmitter } from 'node:events';
import { AntigravityProcess } from './antigravityProcess.js';
import { cliDetector } from './cliDetector.js';
import { validateRepositoryPath } from '../git/gitSecurity.js';
import type { DatabaseService } from '../database/index.js';
import type { BridgeService } from '../bridge/bridgeService.js';
import type {
  AntigravityCapabilities,
  AntigravityStatus,
  AntigravityUiEvent,
  AntigravityExecutionMode,
  AntigravityToolCall,
  TaskExecutionDetails,
  Message,
  StartAgentOptions,
} from '../../shared/types.js';

export interface AntigravityManagerOptions {
  dbService: DatabaseService;
  bridgeService: BridgeService;
  customCliPath?: string;
}

export class AntigravityManager extends EventEmitter {
  private activeProcesses = new Map<string, AntigravityProcess>();
  private activeTaskBySession = new Map<string, string>();
  private dbService: DatabaseService;
  private bridgeService: BridgeService;
  private customCliPath?: string;
  private cachedCustomCapabilities: AntigravityCapabilities | null = null;

  constructor(options: AntigravityManagerOptions) {
    super();
    this.dbService = options.dbService;
    this.bridgeService = options.bridgeService;
    this.customCliPath = options.customCliPath;
  }

  private getEffectiveCapabilities(): AntigravityCapabilities {
    if (this.customCliPath) {
      if (!this.cachedCustomCapabilities) {
        this.cachedCustomCapabilities = cliDetector.detect({ customPath: this.customCliPath });
      }
      return this.cachedCustomCapabilities;
    }
    return cliDetector.getLastCapabilities() || cliDetector.detect();
  }

  public async detect(customPath?: string): Promise<AntigravityCapabilities> {
    const caps = cliDetector.detect({ customPath: customPath ?? this.customCliPath });
    if (this.customCliPath && (!customPath || customPath === this.customCliPath)) {
      this.cachedCustomCapabilities = caps;
    }
    return caps;
  }

  public async getStatus(sessionId: string): Promise<AntigravityStatus> {
    const capabilities = this.getEffectiveCapabilities();
    const existing = this.activeProcesses.get(sessionId);
    const persisted = this.dbService.agentSessions.getBySession(sessionId, 'antigravity');

    if (existing) {
      return {
        sessionId,
        state: existing.state,
        pid: existing.pid,
        cliConversationId: existing.cliConversationId,
        workingDirectory: existing.config.workingDirectory,
        executionMode: (existing.config.mode as AntigravityExecutionMode) || 'default',
        model: existing.config.model || null,
        effort: existing.config.effort || null,
        lastStartedAt: existing.lastStartedAt,
        lastExitCode: existing.lastExitCode,
        capabilities,
        currentTurnPending: existing.currentTurnPending,
        lastResult: existing.lastResult,
      };
    }

    return {
      sessionId,
      state: capabilities.installed ? 'stopped' : 'unavailable',
      pid: null,
      cliConversationId: persisted?.cliConversationId || null,
      workingDirectory: persisted?.workingDirectory || '',
      executionMode: (persisted?.executionMode as AntigravityExecutionMode) || 'default',
      model: persisted?.model || null,
      effort: persisted?.effort || null,
      lastStartedAt: persisted?.lastStartedAt || null,
      lastExitCode: persisted?.lastExitCode || null,
      capabilities,
      currentTurnPending: false,
      lastResult: null,
    };
  }

  public async start(sessionId: string, options: StartAgentOptions = {}): Promise<void> {
    // Only invoke CliDetector when caller didn't explicitly supply executablePath
    const explicitPath = options.executablePath;
    const capabilities = explicitPath ? null : this.getEffectiveCapabilities();
    const executablePath = explicitPath || this.customCliPath || capabilities?.executablePath || null;
    if (!executablePath) {
      throw new Error('Antigravity CLI is not installed or executable path not resolved.');
    }

    const session = this.dbService.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const project = this.dbService.projects.get(session.projectId);
    if (!project) {
      throw new Error(`Project not found: ${session.projectId}`);
    }

    const rawWorkingDirectory = project.repositoryPath;
    if (!rawWorkingDirectory) {
      throw new Error(`Project "${project.name}" has no repository path configured.`);
    }

    const workingDirectory = validateRepositoryPath(rawWorkingDirectory);

    let existingProcess = this.activeProcesses.get(sessionId);
    if (existingProcess && existingProcess.state !== 'stopped' && existingProcess.state !== 'error') {
      return;
    }

    const persistedSession = this.dbService.agentSessions.getBySession(sessionId, 'antigravity');
    const resumeId = options.resumeConversationId || persistedSession?.cliConversationId || undefined;

    const processInstance = new AntigravityProcess({
      sessionId,
      workingDirectory,
      executablePath,
      mode: options.mode || (persistedSession?.executionMode as AntigravityExecutionMode) || 'default',
      model: options.model || persistedSession?.model || undefined,
      effort: options.effort || persistedSession?.effort || undefined,
      resumeConversationId: resumeId,
    });

    this.wireProcessEvents(sessionId, processInstance, session.projectId);
    this.activeProcesses.set(sessionId, processInstance);

    // Persist agent session record
    this.dbService.agentSessions.upsert({
      sessionId,
      agentType: 'antigravity',
      workingDirectory,
      executionMode: options.mode || 'default',
      model: options.model || null,
      effort: options.effort || null,
      status: 'starting',
      lastStartedAt: new Date().toISOString(),
    });

    this.dbService.events.append({
      sessionId,
      eventType: 'antigravity_process_started',
      actor: 'antigravity',
      source: 'antigravity_cli',
      provenance: 'knot_observed',
      title: 'Antigravity CLI process started',
      data: {
        workingDirectory,
        mode: options.mode || 'default',
        resuming: !!resumeId,
      },
    });

    try {
      await processInstance.start();
    } catch (err) {
      this.activeProcesses.delete(sessionId);
      this.dbService.agentSessions.updateStatusBySession(sessionId, 'antigravity', 'error');
      throw err;
    }

    this.dbService.agentSessions.updateStatusBySession(sessionId, 'antigravity', 'ready');
  }

  public async sendMessage(sessionId: string, prompt: string): Promise<void> {
    const trimmed = prompt.trim();
    if (!trimmed) {
      throw new Error('Prompt cannot be empty');
    }

    let proc = this.activeProcesses.get(sessionId);
    if (!proc || proc.state === 'stopped' || proc.state === 'error') {
      await this.start(sessionId);
      proc = this.activeProcesses.get(sessionId);
    }

    if (!proc) {
      throw new Error('Failed to start Antigravity process');
    }

    const session = this.dbService.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    // 1. Record user prompt in database
    const userMsg = this.dbService.messages.append({
      sessionId,
      sender: 'user',
      recipient: 'antigravity',
      contentMarkdown: trimmed,
      messageType: 'text',
    });

    this.emitEvent('text_delta', sessionId, {
      type: 'user_prompt',
      messageId: userMsg.id,
      prompt: trimmed,
    });

    // 2. Send to Antigravity CLI process via stream-json
    try {
      const result = await proc.sendMessage(trimmed);

      // 3. Update agent session with cliConversationId if returned
      if (result.conversationId) {
        this.dbService.agentSessions.updateConversationIdBySession(sessionId, 'antigravity', result.conversationId);
      }

      // 4. Publish Antigravity's response through the bridge outbox and persist in SQLite
      if (result.response) {
        await this.bridgeService.publishAgentMessage({
          projectId: session.projectId,
          sessionId,
          sender: 'antigravity',
          recipient: 'chatgpt',
          contentMarkdown: result.response,
          bridgeMessageType: 'message',
          dbMessageType: 'text',
          metadata: {
            conversationId: result.conversationId,
            durationSeconds: result.durationSeconds,
            numTurns: result.numTurns,
          },
        });
      }

      this.dbService.events.append({
        sessionId,
        eventType: 'antigravity_turn_completed',
        actor: 'antigravity',
        source: 'antigravity_cli',
        provenance: 'antigravity_reported',
        title: `Antigravity completed turn (${result.status})`,
        data: {
          status: result.status,
          durationSeconds: result.durationSeconds,
          numTurns: result.numTurns,
          conversationId: result.conversationId,
        },
      });

      this.emitEvent('turn_completed', sessionId, {
        status: result.status,
        response: result.response,
        durationSeconds: result.durationSeconds,
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.dbService.events.append({
        sessionId,
        eventType: 'antigravity_turn_failed',
        actor: 'antigravity',
        source: 'antigravity_cli',
        provenance: 'antigravity_reported',
        severity: 'error',
        title: `Antigravity turn failed: ${errorMsg.slice(0, 100)}`,
        data: { error: errorMsg },
      });

      this.emitEvent('error', sessionId, { error: errorMsg });
      throw err;
    }
  }

  public isProcessRunning(sessionId?: string): boolean {
    if (sessionId) {
      const proc = this.activeProcesses.get(sessionId);
      return Boolean(proc && proc.state !== 'stopped' && proc.state !== 'error');
    }
    for (const proc of this.activeProcesses.values()) {
      if (proc.state !== 'stopped' && proc.state !== 'error') {
        return true;
      }
    }
    return false;
  }

  /**
   * Executes a task assignment turn from the orchestrator.
   * Unlike direct interactive chat via sendMessage, this:
   * 1. Does NOT insert a duplicate user prompt message to the database.
   * 2. Does NOT publish raw intermediate chat messages to outbox.
   * 3. Aggregates tool events (modified files, executed commands, test results, git commits)
   *    and returns structured execution details for the TaskResultPublisher.
   */
  public async executeTaskTurn(
    sessionId: string,
    prompt: string,
    options?: { taskId?: string; timeoutMs?: number }
  ): Promise<{
    response: string;
    durationSeconds?: number;
    numTurns?: number;
    conversationId?: string;
    executionDetails: TaskExecutionDetails;
  }> {
    const trimmed = prompt.trim();
    if (!trimmed) {
      throw new Error('Prompt cannot be empty');
    }

    let proc = this.activeProcesses.get(sessionId);
    if (!proc || proc.state === 'stopped' || proc.state === 'error') {
      await this.start(sessionId);
      proc = this.activeProcesses.get(sessionId);
    }

    if (!proc) {
      throw new Error('Failed to start Antigravity process');
    }

    const session = this.dbService.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    // Accumulate tool events and structured execution telemetry during turn
    const changedFiles = new Set<string>();
    const commandsExecuted: Array<{ command: string; exitCode?: number; output?: string }> = [];
    const testsExecuted: Array<{ command: string; outcome?: 'passed' | 'failed' | 'skipped'; exitCode?: number }> = [];
    let detectedCommitHash: string | undefined;
    const errors: string[] = [];

    const toolListener = ({ tool }: { tool: AntigravityToolCall }) => {
      // 1. Files modified/written/edited
      const toolName = (tool.name || '').toLowerCase();
      const params = tool.parameters || {};
      const filePath = params.TargetFile || params.file_path || params.path || params.filePath;
      if (
        typeof filePath === 'string' &&
        (toolName.includes('write') || toolName.includes('edit') || toolName.includes('replace') || toolName.includes('file'))
      ) {
        changedFiles.add(filePath);
      }

      // 2. Command / test execution
      const command = params.CommandLine || params.command || params.cmd;
      if (typeof command === 'string') {
        const cmdStr = command.trim();
        commandsExecuted.push({
          command: cmdStr,
          output: tool.output ? tool.output.slice(0, 1000) : undefined,
        });

        // Test outcome detection
        const isTest = cmdStr.includes('test') || cmdStr.includes('vitest') || cmdStr.includes('jest') || cmdStr.includes('pytest');
        if (isTest) {
          const isFailure = tool.status === 'error' || tool.output?.toLowerCase().includes('fail');
          testsExecuted.push({
            command: cmdStr,
            outcome: isFailure ? 'failed' : 'passed',
          });
        }

        // Commit hash detection
        if (cmdStr.includes('git commit') && tool.output) {
          const match = tool.output.match(/\[[a-zA-Z0-9_\-./]+\s+([a-f0-9]{7,40})\]/);
          if (match) {
            detectedCommitHash = match[1];
          }
        }
      }

      if (tool.status === 'error' && tool.output) {
        errors.push(`${tool.name}: ${tool.output.slice(0, 300)}`);
      }
    };

    proc.on('tool_event', toolListener);
    if (options?.taskId) {
      this.activeTaskBySession.set(sessionId, options.taskId);
    }

    try {
      const result = await proc.sendMessage(trimmed, { timeoutMs: options?.timeoutMs });

      if (result.conversationId) {
        this.dbService.agentSessions.updateConversationIdBySession(sessionId, 'antigravity', result.conversationId);
      }

      this.dbService.events.append({
        sessionId,
        taskId: options?.taskId,
        eventType: 'antigravity_turn_completed',
        actor: 'antigravity',
        source: 'antigravity_cli',
        provenance: 'antigravity_reported',
        title: `Antigravity completed task turn (${result.status})`,
        data: {
          status: result.status,
          durationSeconds: result.durationSeconds,
          numTurns: result.numTurns,
          conversationId: result.conversationId,
        },
      });

      this.emitEvent('turn_completed', sessionId, {
        status: result.status,
        response: result.response,
        durationSeconds: result.durationSeconds,
      });

      if (result.status !== 'SUCCESS') {
        const failureReason = result.error || `Antigravity execution failed with status: ${result.status}`;
        throw new Error(failureReason);
      }

      const executionDetails: TaskExecutionDetails = {
        summary: result.response || (result.status === 'SUCCESS' ? 'Task execution completed successfully.' : 'Task execution failed.'),
        changedFiles: Array.from(changedFiles),
        commandsExecuted,
        testsExecuted,
        commitHash: detectedCommitHash,
        errors: result.error ? [result.error, ...errors] : errors,
        limitations: [],
      };

      return {
        response: result.response || '',
        durationSeconds: result.durationSeconds,
        numTurns: result.numTurns,
        conversationId: result.conversationId,
        executionDetails,
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.dbService.events.append({
        sessionId,
        taskId: options?.taskId,
        eventType: 'antigravity_turn_failed',
        actor: 'antigravity',
        source: 'antigravity_cli',
        provenance: 'antigravity_reported',
        severity: 'error',
        title: `Antigravity task turn failed: ${errorMsg.slice(0, 100)}`,
        data: { error: errorMsg },
      });

      this.emitEvent('error', sessionId, { error: errorMsg });
      throw err;
    } finally {
      this.activeTaskBySession.delete(sessionId);
      proc.off('tool_event', toolListener);
    }
  }

  public async stop(sessionId: string): Promise<void> {
    const proc = this.activeProcesses.get(sessionId);
    if (!proc) {
      return;
    }

    await proc.stop();
    this.activeProcesses.delete(sessionId);
    this.activeTaskBySession.delete(sessionId);
    this.dbService.agentSessions.updateStatusBySession(sessionId, 'antigravity', 'stopped', proc.lastExitCode ?? 0);

    this.dbService.events.append({
      sessionId,
      eventType: 'antigravity_process_stopped',
      actor: 'antigravity',
      source: 'antigravity_cli',
      provenance: 'knot_observed',
      title: 'Antigravity CLI process stopped',
      data: { exitCode: proc.lastExitCode },
    });

    this.emitEvent('status_changed', sessionId, { state: 'stopped' });
  }

  public async stopAll(): Promise<void> {
    const sessionIds = Array.from(this.activeProcesses.keys());
    for (const sid of sessionIds) {
      try {
        await this.stop(sid);
      } catch {
        // ignore
      }
    }
  }

  /**
   * Gracefully cancels an active task turn for a session.
   * Interrupts with SIGINT first, then escalates to stop (SIGTERM/SIGKILL),
   * rejecting any pending turn and marking the agent session stopped.
   */
  public async cancelTaskTurn(sessionId: string, reason?: string): Promise<void> {
    const proc = this.activeProcesses.get(sessionId);
    if (!proc) {
      return;
    }

    proc.interrupt();
    await proc.stop();
    this.activeProcesses.delete(sessionId);
    this.activeTaskBySession.delete(sessionId);
    this.dbService.agentSessions.updateStatusBySession(sessionId, 'antigravity', 'stopped', proc.lastExitCode ?? 0);

    this.dbService.events.append({
      sessionId,
      eventType: 'antigravity_turn_cancelled',
      actor: 'knot',
      source: 'orchestration_runtime',
      provenance: 'knot_observed',
      title: `Antigravity task turn cancelled: ${reason || 'User cancelled'}`,
      data: { reason },
    });

    this.emitEvent('status_changed', sessionId, { state: 'stopped' });
  }

  public async interrupt(sessionId: string): Promise<void> {
    const proc = this.activeProcesses.get(sessionId);
    if (proc) {
      proc.interrupt();
      this.dbService.events.append({
        sessionId,
        taskId: this.activeTaskBySession.get(sessionId),
        eventType: 'antigravity_interrupted',
        actor: 'user',
        source: 'orchestration_runtime',
        provenance: 'user_recorded',
        severity: 'warn',
        title: 'Antigravity execution interrupted by user',
        data: {},
      });
    }
  }

  public async resume(sessionId: string): Promise<void> {
    const persisted = this.dbService.agentSessions.getBySession(sessionId, 'antigravity');
    await this.start(sessionId, {
      resumeConversationId: persisted?.cliConversationId || undefined,
      mode: (persisted?.executionMode as AntigravityExecutionMode) || 'default',
    });
  }

  public async getHistory(sessionId: string): Promise<Message[]> {
    return this.dbService.messages.listBySession(sessionId, { limit: 100, tail: true });
  }

  public async cleanup(timeoutMs = 3000): Promise<void> {
    const stopPromises: Promise<void>[] = [];
    for (const [sessionId, proc] of this.activeProcesses.entries()) {
      stopPromises.push(
        proc.stop().then(() => {
          this.dbService.agentSessions.updateStatusBySession(sessionId, 'antigravity', 'stopped', 0);
        }).catch((err) => {
          console.error(`[AntigravityManager] Error stopping process for session ${sessionId}:`, err);
        })
      );
    }

    const allStopped = Promise.all(stopPromises);
    let timeoutHandle: NodeJS.Timeout | null = null;
    const timeout = new Promise<void>((resolve) => {
      timeoutHandle = setTimeout(() => {
        for (const proc of this.activeProcesses.values()) {
          try {
            proc.interrupt();
          } catch {
            // ignore
          }
        }
        resolve();
      }, timeoutMs);
      timeoutHandle.unref?.();
    });

    try {
      await Promise.race([allStopped, timeout]);
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
    }
    this.activeProcesses.clear();
    this.activeTaskBySession.clear();
  }

  private wireProcessEvents(sessionId: string, proc: AntigravityProcess, _projectId: string): void {
    proc.on('state_changed', ({ state }) => {
      this.dbService.agentSessions.updateStatusBySession(sessionId, 'antigravity', state, proc.lastExitCode ?? null);
      this.emitEvent('status_changed', sessionId, { state, pid: proc.pid });
    });

    proc.on('init', (initEvent) => {
      if (initEvent.conversationId) {
        this.dbService.agentSessions.updateConversationIdBySession(sessionId, 'antigravity', initEvent.conversationId);
      }
      this.dbService.events.append({
        sessionId,
        eventType: 'antigravity_init',
        actor: 'antigravity',
        source: 'antigravity_cli',
        provenance: 'antigravity_reported',
        title: 'Antigravity session initialized',
        data: {
          conversationId: initEvent.conversationId,
          cwd: initEvent.cwd,
          permissionMode: initEvent.permissionMode,
        },
      });
    });

    proc.on('text_delta', (data) => {
      this.emitEvent('text_delta', sessionId, data);
    });

    proc.on('tool_event', ({ tool, stepIndex }) => {
      const activeTaskId = this.activeTaskBySession.get(sessionId);
      const eventType = tool.status === 'done' ? 'tool_completed' : tool.status === 'denied' ? 'tool_denied' : 'tool_started';
      const severity = tool.status === 'denied' ? 'warn' : 'info';
      const title = `Antigravity tool ${tool.status}: ${tool.name || 'operation'}`;
      this.dbService.events.append({
        sessionId,
        taskId: activeTaskId,
        eventType: `antigravity_${eventType}`,
        actor: 'antigravity',
        source: 'antigravity_cli',
        provenance: 'antigravity_reported',
        severity,
        title,
        data: { tool, stepIndex, taskId: activeTaskId },
      });

      this.emitEvent(eventType as any, sessionId, { tool, stepIndex });
    });

    proc.on('auth_required', (detail) => {
      this.dbService.agentSessions.updateStatusBySession(sessionId, 'antigravity', 'authentication_required');
      this.dbService.events.append({
        sessionId,
        eventType: 'antigravity_auth_required',
        actor: 'antigravity',
        source: 'antigravity_cli',
        provenance: 'knot_observed',
        severity: 'warn',
        title: 'Antigravity authentication required',
        data: { detail },
      });
      this.emitEvent('auth_required', sessionId, { detail });
    });
  }

  private emitEvent(type: AntigravityUiEvent['type'], sessionId: string, data: Record<string, unknown>): void {
    const event: AntigravityUiEvent = {
      type,
      sessionId,
      timestamp: new Date().toISOString(),
      data,
    };
    this.emit('event', event);
  }
}
