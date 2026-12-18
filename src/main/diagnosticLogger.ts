import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { sanitizeLogOutput, sanitizeObject } from './logSanitizer.js';

export interface DiagnosticLoggerOptions {
  logDir?: string;
  logFileName?: string;
  maxSizeBytes?: number;
  maxBackups?: number;
}

export class DiagnosticLogger {
  private logDir: string;
  private logFilePath: string;
  private maxSizeBytes: number;
  private maxBackups: number;

  constructor(options: DiagnosticLoggerOptions = {}) {
    const stateHome = process.env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state');
    this.logDir = options.logDir || path.join(stateHome, 'knot', 'logs');
    this.logFilePath = path.join(this.logDir, options.logFileName || 'main.log');
    this.maxSizeBytes = options.maxSizeBytes || 1024 * 1024; // 1 MB
    this.maxBackups = options.maxBackups || 5;

    this.ensureLogDir();
  }

  public getLogPath(): string {
    return this.logFilePath;
  }

  public getLogDir(): string {
    return this.logDir;
  }

  private ensureLogDir(): void {
    try {
      if (!fs.existsSync(this.logDir)) {
        fs.mkdirSync(this.logDir, { recursive: true });
      }
    } catch (err) {
      console.error('[Knot Logger] Failed to create log directory:', err);
    }
  }

  private rotateLogsIfNeeded(): void {
    try {
      if (!fs.existsSync(this.logFilePath)) {
        return;
      }

      const stat = fs.statSync(this.logFilePath);
      if (stat.size >= this.maxSizeBytes) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupPath = path.join(this.logDir, `main-${timestamp}.log.bak`);
        fs.renameSync(this.logFilePath, backupPath);

        // Prune older backups beyond maxBackups
        const allFiles = fs.readdirSync(this.logDir);
        const backupFiles = allFiles
          .filter((f) => f.startsWith('main-') && f.endsWith('.log.bak'))
          .map((f) => path.join(this.logDir, f))
          .sort((a, b) => {
            return fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs;
          });

        if (backupFiles.length > this.maxBackups) {
          const filesToDelete = backupFiles.slice(this.maxBackups);
          for (const f of filesToDelete) {
            try {
              fs.unlinkSync(f);
            } catch {
              // ignore deletion errors
            }
          }
        }
      }
    } catch (err) {
      console.error('[Knot Logger] Error during log rotation:', err);
    }
  }

  public write(level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG', message: string, meta?: unknown): void {
    const timestamp = new Date().toISOString();
    const safeMessage = sanitizeLogOutput(message);
    let safeMeta: unknown = undefined;
    let formattedMeta = '';
    if (meta !== undefined) {
      if (meta instanceof Error) {
        safeMeta = meta;
        formattedMeta = ` | Stack: ${sanitizeLogOutput(meta.stack || meta.message)}`;
      } else if (typeof meta === 'object' && meta !== null) {
        try {
          safeMeta = sanitizeObject(meta);
          formattedMeta = ` | Data: ${sanitizeLogOutput(JSON.stringify(safeMeta))}`;
        } catch {
          safeMeta = '[Unserializable]';
          formattedMeta = ` | Data: [Unserializable]`;
        }
      } else {
        safeMeta = typeof meta === 'string' ? sanitizeLogOutput(meta) : meta;
        formattedMeta = ` | ${sanitizeLogOutput(String(meta))}`;
      }
    }

    const logLine = `[${timestamp}] [${level}] ${safeMessage}${formattedMeta}\n`;

    // Also write sanitized output to terminal console
    const consoleMeta = meta instanceof Error ? sanitizeLogOutput(meta.stack || meta.message) : (safeMeta ?? '');
    if (level === 'ERROR') {
      console.error(`[Knot] [${level}] ${safeMessage}`, consoleMeta);
    } else if (level === 'WARN') {
      console.warn(`[Knot] [${level}] ${safeMessage}`, consoleMeta);
    } else {
      console.log(`[Knot] [${level}] ${safeMessage}`, consoleMeta);
    }

    try {
      this.ensureLogDir();
      this.rotateLogsIfNeeded();
      fs.appendFileSync(this.logFilePath, logLine, { encoding: 'utf-8', mode: 0o600 });
    } catch (err) {
      console.error('[Knot Logger] Failed to write to log file:', err);
    }
  }

  public info(message: string, meta?: unknown): void {
    this.write('INFO', message, meta);
  }

  public warn(message: string, meta?: unknown): void {
    this.write('WARN', message, meta);
  }

  public error(message: string, meta?: unknown): void {
    this.write('ERROR', message, meta);
  }

  public debug(message: string, meta?: unknown): void {
    this.write('DEBUG', message, meta);
  }
}

export const logger = new DiagnosticLogger();
