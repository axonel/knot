import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Navigation & External URL Security Guards
 * Prevents arbitrary navigation within the Electron window and restricts
 * external URLs opened via system browser to trusted web schemes (http/https).
 */

export interface UrlValidationResult {
  allowed: boolean;
  reason?: string;
  sanitizedUrl?: string;
}

const ALLOWED_EXTERNAL_SCHEMES = new Set(['http:', 'https:']);

function isWithinDir(targetPath: string, rootDir: string): boolean {
  const rel = path.relative(rootDir, targetPath);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

function resolveRealOrAbs(p: string): string {
  const abs = path.resolve(p);
  return fs.existsSync(abs) ? fs.realpathSync(abs) : abs;
}

/**
 * Validates whether an external link requested by the renderer is safe to open
 * via the user's default system browser (shell.openExternal).
 * Strictly rejects dangerous schemes (javascript:, file:, data:, vbscript:, custom protocols).
 */
export function validateExternalUrl(rawUrl: string): UrlValidationResult {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { allowed: false, reason: 'URL must be a non-empty string' };
  }

  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_EXTERNAL_SCHEMES.has(parsed.protocol)) {
      return {
        allowed: false,
        reason: `Disallowed URL scheme: "${parsed.protocol}". Only "http:" and "https:" are permitted for external opening.`,
      };
    }
    return { allowed: true, sanitizedUrl: parsed.href };
  } catch {
    return { allowed: false, reason: 'Malformed or unparseable URL' };
  }
}

/**
 * Validates internal navigation attempts inside the Electron BrowserWindow (will-navigate).
 * Allows only the exact trusted Vite development server origin (including localhost/127.0.0.1
 * alias on the same port and protocol) or local file:// bundle inside allowedFileRoot.
 * Blocks all external navigation attempts.
 */
export function validateNavigationUrl(
  navigationUrl: string,
  devServerUrl?: string,
  allowedFileRoot?: string
): UrlValidationResult {
  if (!navigationUrl || typeof navigationUrl !== 'string') {
    return { allowed: false, reason: 'Navigation URL must be a non-empty string' };
  }

  try {
    const parsed = new URL(navigationUrl);

    // 1. In development, allow exact dev server origin (matching protocol + port)
    if (devServerUrl) {
      const devParsed = new URL(devServerUrl);
      const sameProtocolAndPort =
        parsed.protocol === devParsed.protocol &&
        parsed.port === devParsed.port;
      const isLocalAlias =
        sameProtocolAndPort &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
        (devParsed.hostname === 'localhost' || devParsed.hostname === '127.0.0.1');

      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        (parsed.origin === devParsed.origin || isLocalAlias)
      ) {
        return { allowed: true, sanitizedUrl: parsed.href };
      }
    }

    // 2. In production or local file loads, restrict file: URLs to allowedFileRoot when specified
    if (parsed.protocol === 'file:') {
      if (allowedFileRoot) {
        const targetPath = resolveRealOrAbs(fileURLToPath(parsed));
        const rootPath = resolveRealOrAbs(allowedFileRoot);
        if (!isWithinDir(targetPath, rootPath)) {
          return {
            allowed: false,
            reason: `File navigation blocked outside application renderer directory: "${targetPath}"`,
          };
        }
      }
      return { allowed: true, sanitizedUrl: parsed.href };
    }

    return {
      allowed: false,
      reason: `External navigation blocked to untrusted origin: "${parsed.origin}"`,
    };
  } catch {
    return { allowed: false, reason: 'Malformed navigation URL' };
  }
}
