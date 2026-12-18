import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DatabaseService } from '../database/index.js';

/**
 * Minimal interface representing Electron's IPC event sender frame
 */
export interface MinimalIpcEvent {
  processId?: number;
  frameId?: number;
  senderFrame?: {
    url?: string;
  } | null;
}

export interface IpcSenderValidationOptions {
  devServerUrl?: string;
  rendererDir?: string;
}

function canonicalizePathWithExistingAncestor(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  const missingSegments: string[] = [];
  let cursor = resolved;

  while (true) {
    try {
      const real = fs.realpathSync(cursor);
      return missingSegments.length > 0
        ? path.join(real, ...missingSegments.reverse())
        : real;
    } catch {
      const parent = path.dirname(cursor);
      if (parent === cursor) {
        return resolved;
      }
      missingSegments.push(path.basename(cursor));
      cursor = parent;
    }
  }
}

function isWithinDirectory(candidatePath: string, rootDir: string): boolean {
  const rel = path.relative(rootDir, candidatePath);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

/**
 * Validates that an IPC call originated from the trusted main window and trusted frame/origin.
 * Throws an Error if unauthorized.
 */
export function validateIpcSender(
  event: MinimalIpcEvent,
  trustedMainFrame?: unknown | null,
  options?: IpcSenderValidationOptions
): void {
  // If trusted main frame is specified, strictly require a matching non-null senderFrame
  if (trustedMainFrame !== undefined && trustedMainFrame !== null) {
    if (!event.senderFrame || event.senderFrame !== trustedMainFrame) {
      throw new Error('Forbidden: Unauthorized IPC sender frame.');
    }
  }

  // Validate frame origin if a URL is attached to the sender frame
  if (event.senderFrame?.url) {
    try {
      const parsed = new URL(event.senderFrame.url);

      if (parsed.protocol === 'file:') {
        if (options?.rendererDir) {
          const targetFile = canonicalizePathWithExistingAncestor(fileURLToPath(parsed));
          const canonicalRenderer = canonicalizePathWithExistingAncestor(options.rendererDir);
          if (!isWithinDirectory(targetFile, canonicalRenderer)) {
            throw new Error(`Forbidden: Unauthorized IPC sender file path "${targetFile}".`);
          }
        }
        return;
      }

      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        if (options?.devServerUrl) {
          const devParsed = new URL(options.devServerUrl);
          const sameProtocolAndPort =
            parsed.protocol === devParsed.protocol &&
            parsed.port === devParsed.port;
          const isDevLocalAlias =
            sameProtocolAndPort &&
            (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
            (devParsed.hostname === 'localhost' || devParsed.hostname === '127.0.0.1');

          if (parsed.origin !== devParsed.origin && !isDevLocalAlias) {
            throw new Error(`Forbidden: Unauthorized IPC sender origin "${parsed.origin}".`);
          }
          return;
        }

        // In production (when rendererDir is configured without devServerUrl), reject all http/https senders
        if (options?.rendererDir) {
          throw new Error(`Forbidden: Unauthorized IPC sender origin "${parsed.origin}".`);
        }

        const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
        if (!isLocalHost) {
          throw new Error(`Forbidden: Unauthorized IPC sender origin "${parsed.origin}".`);
        }
        return;
      }

      throw new Error(`Forbidden: Unauthorized IPC sender origin "${parsed.origin}".`);
    } catch (err: unknown) {
      if (err instanceof Error && err.message.startsWith('Forbidden:')) {
        throw err;
      }
      throw new Error('Forbidden: Malformed IPC sender frame URL.');
    }
  }
}

/**
 * Validates whether a requested directory path is permitted for opening via the system file manager.
 * Strictly confines opened paths to either the Knot bridge root or a registered project repository directory,
 * resolving symlinks to prevent directory escape.
 */
export function isPathAllowedForOpen(
  dirPath: string,
  bridgeRoot?: string | null,
  repoPaths: (string | null | undefined)[] = []
): boolean {
  if (!dirPath || typeof dirPath !== 'string' || dirPath.includes('\0')) return false;
  const canonicalTarget = canonicalizePathWithExistingAncestor(dirPath);

  // 1. Allow within bridge root
  if (bridgeRoot) {
    const canonicalBridge = canonicalizePathWithExistingAncestor(bridgeRoot);
    if (isWithinDirectory(canonicalTarget, canonicalBridge)) {
      return true;
    }
  }

  // 2. Allow within registered project repositories
  for (const repoPath of repoPaths) {
    if (repoPath) {
      const canonicalRepo = canonicalizePathWithExistingAncestor(repoPath);
      if (isWithinDirectory(canonicalTarget, canonicalRepo)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Verifies that a target session belongs to the specified parent project.
 * Prevents cross-project unauthorized resource access.
 */
export function validateCrossProjectAccess(
  projectId: string,
  sessionId: string,
  dbService: DatabaseService
): void {
  if (!projectId || !sessionId) {
    throw new Error('Forbidden: Missing projectId or sessionId in authorization check.');
  }

  const session = dbService.sessions.get(sessionId);
  if (!session) {
    throw new Error(`Session not found: "${sessionId}".`);
  }

  if (session.projectId !== projectId) {
    throw new Error(
      `Forbidden: Cross-project access attempt. Session "${sessionId}" does not belong to project "${projectId}".`
    );
  }
}

/**
 * Verifies that a target task belongs to the specified session.
 * Prevents cross-session task manipulation.
 */
export function validateCrossSessionTaskAccess(
  sessionId: string,
  taskId: string,
  dbService: DatabaseService
): void {
  if (!sessionId || !taskId) {
    throw new Error('Forbidden: Missing sessionId or taskId in authorization check.');
  }

  const task = dbService.tasks.get(taskId);
  if (!task) {
    throw new Error(`Task not found: "${taskId}".`);
  }

  if (task.sessionId !== sessionId) {
    throw new Error(
      `Forbidden: Cross-session access attempt. Task "${taskId}" belongs to session "${task.sessionId}", not "${sessionId}".`
    );
  }
}
