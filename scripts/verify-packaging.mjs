#!/usr/bin/env node

/**
 * Packaging, ASAR Integrity & Preload Verification Script
 *
 * Validates Linux build outputs produced by electron-builder (supports --dir <path>
 * or RELEASE_DIR env var so candidate artifacts can be verified without disturbing
 * an installed/running application):
 * 1. Checks that exactly one .AppImage exists and exceeds expected size (> 10 MiB).
 * 2. Warns on stale .bak files in the release directory.
 * 3. Checks that linux-unpacked executable exists and is executable.
 * 4. Checks that resources/app.asar exists and verifies its INTERNAL contents:
 *    - package.json points main to dist/main/index.js
 *    - dist/main contains only index.js, pointing to preload/index.cjs (not index.js),
 *      and matches the local build output byte-for-byte.
 *    - dist/preload contains only index.cjs, is valid pure CommonJS calling
 *      require("electron") and exposeInMainWorld("knotApi", ...), and matches
 *      the local build output byte-for-byte.
 *    - dist/renderer/index.html uses strict production CSP (no localhost HMR),
 *      all referenced local assets exist inside app.asar, and no assets are duplicated
 *      into dist/main or dist/preload.
 *    - Required externalized runtime dependencies (chokidar, readdirp, diff) are present
 *      while bundled renderer-only dependencies (lucide-react, react, react-dom, etc.)
 *      are excluded.
 *    - Zero forbidden leaks (credentials, installers, databases, caches, source maps,
 *      dev artifacts, or oversized files > 5 MiB) exist inside app.asar (including
 *      node_modules) or in linux-unpacked.
 * 5. Executes the preload extracted directly from app.asar inside a sandboxed
 *    Electron BrowserWindow and verifies window.knotApi IPC round-tripping.
 * 6. Verifies node:sqlite (DatabaseSync) is available in the packaged binary runtime.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import electronPath from 'electron';

async function loadAsarModule() {
  try {
    const mod = await import('@electron/asar');
    return mod.default || mod;
  } catch {
    const require = createRequire(import.meta.url);
    const appBuilderPkgPath = require.resolve('app-builder-lib/package.json');
    const appBuilderRequire = createRequire(appBuilderPkgPath);
    const asarEntry = appBuilderRequire.resolve('@electron/asar');
    const mod = await import(pathToFileURL(asarEntry).href);
    return mod.default || mod;
  }
}

function resolveReleaseDir(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dir' && argv[i + 1]) {
      return path.resolve(argv[i + 1]);
    }
    if (argv[i].startsWith('--dir=')) {
      return path.resolve(argv[i].slice('--dir='.length));
    }
  }
  return path.resolve(process.env.RELEASE_DIR || 'release');
}

const releaseDir = resolveReleaseDir(process.argv.slice(2));
const unpackedDir = path.join(releaseDir, 'linux-unpacked');
const asarPath = path.join(unpackedDir, 'resources', 'app.asar');

console.log(`📦 Starting Linux packaging, ASAR integrity & preload verification (${releaseDir})...`);

const errors = [];
const warnings = [];
const successes = [];

const ASAR_FORBIDDEN_PATTERNS = [
  { regex: /(?:^|\/)\.env(?:\..+)?$/i, label: 'environment file' },
  { regex: /\.pem$/i, label: 'PEM key/cert' },
  { regex: /\.key$/i, label: 'private key' },
  { regex: /\.(?:pfx|p12|pkcs12)$/i, label: 'keystore/certificate' },
  { regex: /(?:^|\/)id_(?:rsa|ed25519|ecdsa|dsa)(?:\.pub)?$/i, label: 'SSH key' },
  { regex: /(?:^|\/)(?:credentials|auth|token|client_secrets)\.json$/i, label: 'credential file' },
  { regex: /(?:^|\/)secrets\.ya?ml$/i, label: 'secrets YAML' },
  { regex: /\.(?:run|deb|rpm|dmg|exe|msi|AppImage|bin)$/i, label: 'installer/binary payload' },
  { regex: /\.(?:sqlite|sqlite3|db)(?:-(?:wal|shm|journal))?$/i, label: 'database file' },
  { regex: /\.bak$/i, label: 'backup file' },
  { regex: /\.log$/i, label: 'log file' },
  { regex: /\.map$/i, label: 'source map' },
  { regex: /(?:^|\/)(?:test-results\.xml|coverage|\.git)(?:\/|$)/i, label: 'dev/test artifact' },
  { regex: /Vivid Orange Interlocking Knot Logo\.png$/i, label: 'unoptimized master branding source' },
  { regex: /(?:^|\/)\.(?!$)/, label: 'hidden dotfile' },
];

const UNPACKED_FORBIDDEN_PATTERNS = [
  /^\.env(\..+)?$/i,
  /\.pem$/i,
  /\.key$/i,
  /\.(?:pfx|p12|pkcs12)$/i,
  /^id_(?:rsa|ed25519|ecdsa|dsa)(?:\.pub)?$/i,
  /^(?:credentials|auth|token|client_secrets)\.json$/i,
  /^secrets\.ya?ml$/i,
  /\.(?:run|deb|rpm|dmg|exe|msi|AppImage)$/i,
  /\.(?:sqlite|sqlite3|db)(?:-(?:wal|shm|journal))?$/i,
  /\.bak$/i,
  /\.log$/i,
  /\.map$/i,
];

const MAX_ASAR_ENTRY_BYTES = 5 * 1024 * 1024; // 5 MiB per file inside app.asar
const REQUIRED_RUNTIME_DEPS = ['chokidar', 'readdirp', 'diff'];
const BUNDLED_RENDERER_DEPS = ['lucide-react', 'react', 'react-dom', 'tailwind-merge', 'react-markdown', 'remark-gfm', 'clsx'];

// 1. Verify release directory exists
if (!fs.existsSync(releaseDir)) {
  console.error('❌ Release directory does not exist:', releaseDir);
  process.exit(1);
}

// 2. Verify AppImage artifact(s)
const releaseFiles = fs.readdirSync(releaseDir);
const appImageFiles = releaseFiles.filter((f) => f.endsWith('.AppImage'));
const backupFiles = releaseFiles.filter((f) => f.endsWith('.bak'));

if (backupFiles.length > 0) {
  warnings.push(`Stale backup file(s) found in release directory: ${backupFiles.join(', ')}`);
}

if (appImageFiles.length === 0) {
  errors.push('No .AppImage artifact found in release directory.');
} else if (appImageFiles.length > 1) {
  errors.push(`Expected exactly 1 .AppImage artifact in ${releaseDir}, found ${appImageFiles.length}: ${appImageFiles.join(', ')}`);
} else {
  const appImageFile = appImageFiles[0];
  const appImagePath = path.join(releaseDir, appImageFile);
  const stats = fs.statSync(appImagePath);
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
  if (stats.size < 10 * 1024 * 1024) {
    errors.push(`AppImage artifact ${appImageFile} is suspiciously small: ${sizeMB} MiB (< 10 MiB).`);
  } else {
    successes.push(`AppImage found: ${appImageFile} (${sizeMB} MiB)`);
  }
}

// 3. Verify unpacked executable
const executablePath = path.join(unpackedDir, 'knot');
if (!fs.existsSync(executablePath)) {
  errors.push(`Unpacked binary executable not found at: ${executablePath}`);
} else {
  try {
    fs.accessSync(executablePath, fs.constants.X_OK);
    const stats = fs.statSync(executablePath);
    const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
    successes.push(`Unpacked executable found and executable: knot (${sizeMB} MiB)`);
  } catch (err) {
    errors.push(`Unpacked binary ${executablePath} lacks execute permissions: ${err.message}`);
  }
}

// 4. Verify resources/app.asar existence
if (!fs.existsSync(asarPath)) {
  errors.push(`Packaged app.asar not found at: ${asarPath}`);
} else {
  const stats = fs.statSync(asarPath);
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
  if (stats.size < 100 * 1024) {
    errors.push(`app.asar is suspiciously small: ${sizeMB} MiB (< 0.1 MiB).`);
  } else {
    successes.push(`app.asar archive exists: (${sizeMB} MiB)`);
  }
}

// 5. Inspect ASAR archive contents thoroughly
let extractedPreloadContent = null;
try {
  const asar = await loadAsarModule();

  if (fs.existsSync(asarPath)) {
    const rawList = asar.listPackage(asarPath);
    const normalizedEntries = rawList.map((entry) => entry.replace(/^\/+/, ''));
    const entrySet = new Set(normalizedEntries);

    const fileEntries = [];
    for (const rel of normalizedEntries) {
      try {
        const meta = asar.statFile(asarPath, rel);
        if (meta && !meta.files) {
          fileEntries.push({ rel, size: typeof meta.size === 'number' ? meta.size : 0 });
        }
      } catch {
        // Directory or special entry
      }
    }

    const totalUncompressedMB = (fileEntries.reduce((acc, e) => acc + e.size, 0) / (1024 * 1024)).toFixed(2);
    successes.push(`ASAR inventory scanned: ${fileEntries.length} file(s), ${totalUncompressedMB} MiB uncompressed.`);

    // 5a. package.json main entry inside ASAR
    if (!entrySet.has('package.json')) {
      errors.push('Packaged app.asar is missing package.json.');
    } else {
      const pkg = JSON.parse(asar.extractFile(asarPath, 'package.json').toString('utf-8'));
      if (pkg.main !== 'dist/main/index.js') {
        errors.push(`Packaged package.json main is "${pkg.main}", expected "dist/main/index.js".`);
      } else {
        successes.push('Packaged app.asar package.json main points to dist/main/index.js.');
      }
    }

    // 5b. dist/main must contain ONLY dist/main/index.js (no duplicated public assets)
    const mainFiles = fileEntries.map((e) => e.rel).filter((r) => r.startsWith('dist/main/'));
    if (mainFiles.length !== 1 || mainFiles[0] !== 'dist/main/index.js') {
      errors.push(`Unexpected files in packaged dist/main/: [${mainFiles.join(', ')}] (expected only dist/main/index.js).`);
    } else {
      const asarMainBuf = asar.extractFile(asarPath, 'dist/main/index.js');
      const asarMainText = asarMainBuf.toString('utf-8');
      const localMainPath = path.resolve('dist/main/index.js');

      if (asarMainText.includes('preload/index.js')) {
        errors.push('Packaged app.asar dist/main/index.js incorrectly references preload/index.js.');
      } else if (!asarMainText.includes('preload/index.cjs')) {
        errors.push('Packaged app.asar dist/main/index.js does not reference preload/index.cjs.');
      } else if (fs.existsSync(localMainPath) && !asarMainBuf.equals(fs.readFileSync(localMainPath))) {
        errors.push('Packaged app.asar dist/main/index.js differs from local dist/main/index.js.');
      } else {
        successes.push('Packaged app.asar dist/main/index.js verified (exclusive file, preload/index.cjs ref, matches build).');
      }
    }

    // 5c. dist/preload must contain ONLY dist/preload/index.cjs (pure CommonJS)
    const preloadFiles = fileEntries.map((e) => e.rel).filter((r) => r.startsWith('dist/preload/'));
    if (preloadFiles.length !== 1 || preloadFiles[0] !== 'dist/preload/index.cjs') {
      errors.push(`Unexpected files in packaged dist/preload/: [${preloadFiles.join(', ')}] (expected only dist/preload/index.cjs).`);
    } else {
      const asarPreloadBuf = asar.extractFile(asarPath, 'dist/preload/index.cjs');
      extractedPreloadContent = asarPreloadBuf;
      const preloadText = asarPreloadBuf.toString('utf-8');
      const localPreloadPath = path.resolve('dist/preload/index.cjs');

      const hasRequireElectron = /require\(["']electron["']\)/.test(preloadText);
      const hasExposeKnotApi = /exposeInMainWorld\(["']knotApi["']/.test(preloadText);
      const hasIllegalImport = /^\s*import\s+[^;]+from/m.test(preloadText);
      const hasIllegalExport = /^\s*export\s+(default|\{|\*)/m.test(preloadText);

      if (!hasRequireElectron) {
        errors.push('Packaged app.asar preload does not require("electron").');
      } else if (!hasExposeKnotApi) {
        errors.push('Packaged app.asar preload does not call exposeInMainWorld("knotApi", ...).');
      } else if (hasIllegalImport || hasIllegalExport) {
        errors.push('Packaged app.asar preload contains unbundled ES import/export statements.');
      } else if (fs.existsSync(localPreloadPath) && !asarPreloadBuf.equals(fs.readFileSync(localPreloadPath))) {
        errors.push('Packaged app.asar dist/preload/index.cjs differs from local dist/preload/index.cjs.');
      } else {
        const sizeKB = (asarPreloadBuf.length / 1024).toFixed(2);
        successes.push(`Packaged app.asar dist/preload/index.cjs verified (${sizeKB} KiB, pure CJS, matches build).`);
      }
    }

    // 5d. dist/renderer/index.html, CSP, and asset reference integrity
    if (!entrySet.has('dist/renderer/index.html')) {
      errors.push('Packaged app.asar is missing dist/renderer/index.html.');
    } else {
      const indexHtml = asar.extractFile(asarPath, 'dist/renderer/index.html').toString('utf-8');
      if (/ws:\/\/localhost|http:\/\/localhost/i.test(indexHtml)) {
        errors.push('Packaged dist/renderer/index.html still contains dev-only localhost entries in CSP.');
      }
      const assetRefs = [...indexHtml.matchAll(/(?:src|href)=["'](\.\/[^"']+)["']/g)].map((m) =>
        path.posix.normalize(path.posix.join('dist/renderer', m[1]))
      );
      const missingRefs = assetRefs.filter((ref) => !entrySet.has(ref));
      if (missingRefs.length > 0) {
        errors.push(`Packaged dist/renderer/index.html references missing ASAR asset(s): ${missingRefs.join(', ')}`);
      } else {
        successes.push(`Packaged dist/renderer/index.html verified (strict prod CSP, ${assetRefs.length} asset ref(s) resolved).`);
      }
    }

    // 5e. Runtime vs bundled renderer dependency hygiene
    for (const dep of REQUIRED_RUNTIME_DEPS) {
      if (!normalizedEntries.some((r) => r.startsWith(`node_modules/${dep}/`))) {
        errors.push(`Required runtime dependency "${dep}" is missing from packaged app.asar/node_modules.`);
      }
    }
    const leakedBundledDeps = BUNDLED_RENDERER_DEPS.filter((dep) =>
      normalizedEntries.some((r) => r.startsWith(`node_modules/${dep}/`))
    );
    if (leakedBundledDeps.length > 0) {
      errors.push(`Already-bundled renderer dependency(ies) bloated app.asar/node_modules: ${leakedBundledDeps.join(', ')}`);
    } else {
      successes.push(`ASAR dependency hygiene verified: required [${REQUIRED_RUNTIME_DEPS.join(', ')}] present, bundled renderer deps excluded.`);
    }

    // 5f. Forbidden leak and oversized entry scan across ALL files in app.asar (including node_modules)
    const asarLeaks = [];
    const oversizedEntries = [];
    for (const { rel, size } of fileEntries) {
      for (const rule of ASAR_FORBIDDEN_PATTERNS) {
        if (rule.regex.test(rel)) {
          asarLeaks.push(`${rel} (${rule.label})`);
          break;
        }
      }
      if (size > MAX_ASAR_ENTRY_BYTES) {
        oversizedEntries.push(`${rel} (${(size / (1024 * 1024)).toFixed(2)} MiB)`);
      }
    }
    if (asarLeaks.length > 0) {
      errors.push(`Forbidden file(s) found inside app.asar:\n${asarLeaks.slice(0, 30).map((l) => `     - ${l}`).join('\n')}${asarLeaks.length > 30 ? `\n     ... and ${asarLeaks.length - 30} more` : ''}`);
    } else {
      successes.push('ASAR leak scan passed: zero credentials, installers, DBs, source maps, or dev artifacts inside app.asar.');
    }
    if (oversizedEntries.length > 0) {
      errors.push(`Oversized file(s) (> 5 MiB) found inside app.asar: ${oversizedEntries.join(', ')}`);
    }
  }
} catch (err) {
  errors.push(`Failed to inspect app.asar contents: ${err.message}`);
}

// 6. Scan unpacked directory (excluding Electron runtime internals) for forbidden leaks
function scanUnpacked(dir) {
  const leaks = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    for (const pattern of UNPACKED_FORBIDDEN_PATTERNS) {
      if (pattern.test(entry.name)) {
        leaks.push(path.relative(unpackedDir, fullPath));
        break;
      }
    }
    if (entry.isDirectory()) {
      leaks.push(...scanUnpacked(fullPath));
    }
  }
  return leaks;
}

if (fs.existsSync(unpackedDir)) {
  const leaks = scanUnpacked(unpackedDir);
  if (leaks.length > 0) {
    errors.push(`Forbidden file(s) found in linux-unpacked:\n${leaks.map((l) => `     - ${l}`).join('\n')}`);
  } else {
    successes.push('Clean unpacked directory verified: zero leaked credentials, installers, DBs, backups, or maps.');
  }
}

// 7. Runtime verification: verify node:sqlite works in the packaged binary runtime
if (fs.existsSync(executablePath)) {
  const sqliteCheck = spawnSync(
    executablePath,
    ['-e', 'const { DatabaseSync } = require("node:sqlite"); const db = new DatabaseSync(":memory:"); console.log("__SQLITE_OK__:" + JSON.stringify({ node: process.versions.node, electron: process.versions.electron, ok: Boolean(db.prepare("SELECT 1 AS v").get().v === 1) })); db.close();'],
    {
      encoding: 'utf-8',
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      timeout: 15000,
    }
  );
  const sqliteLine = (sqliteCheck.stdout || '').split('\n').find((l) => l.startsWith('__SQLITE_OK__:'));
  if (!sqliteLine) {
    errors.push(`Packaged binary node:sqlite check failed: ${sqliteCheck.stderr || sqliteCheck.stdout || 'Unknown error'}`);
  } else {
    const info = JSON.parse(sqliteLine.slice('__SQLITE_OK__:'.length));
    if (!info.ok) {
      errors.push('Packaged binary node:sqlite SELECT 1 returned unexpected result.');
    } else {
      successes.push(`Packaged runtime verified: Electron ${info.electron} / Node ${info.node} with node:sqlite operational.`);
    }
  }
}

// 8. Runtime verification: execute preload extracted from app.asar in a sandboxed Electron BrowserWindow
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'knot-pkg-verify-'));
const tempPreloadPath = path.join(tempDir, 'preload.cjs');
const tempTestScript = path.join(tempDir, 'preload-test.cjs');

try {
  if (extractedPreloadContent) {
    fs.writeFileSync(tempPreloadPath, extractedPreloadContent);
  } else {
    const fallbackPreload = path.resolve('dist/preload/index.cjs');
    if (fs.existsSync(fallbackPreload)) {
      fs.copyFileSync(fallbackPreload, tempPreloadPath);
    } else {
      throw new Error('No preload script available to test.');
    }
  }

  const testScriptContent = `
const { app, BrowserWindow, ipcMain } = require('electron');

ipcMain.handle('desktop-commander:status', () => ({ state: 'stopped', pid: null }));
ipcMain.handle('desktop-commander:start', () => ({ state: 'running', pid: 99999 }));

app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({
      show: false,
      webPreferences: {
        preload: ${JSON.stringify(tempPreloadPath)},
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    await win.loadURL('data:text/html,<html><body><h1>Preload Test</h1></body></html>');

    const checkResult = await win.webContents.executeJavaScript(\`
      ({
        hasKnotApi: Boolean(window.knotApi),
        hasGetStatus: typeof window.knotApi?.getStatus === 'function',
        hasStartCommander: typeof window.knotApi?.startDesktopCommander === 'function',
        hasProjects: Boolean(window.knotApi?.projects),
        hasBridge: Boolean(window.knotApi?.bridge),
        hasAntigravity: Boolean(window.knotApi?.antigravity),
        hasOrchestration: Boolean(window.knotApi?.orchestration),
        hasNodeRequire: typeof window.require !== 'undefined',
        hasProcess: typeof window.process !== 'undefined',
      })
    \`);

    const statusCallResult = await win.webContents.executeJavaScript('window.knotApi.getStatus()');

    console.log('__PRELOAD_GATE_OUTPUT__:' + JSON.stringify({ ...checkResult, statusCallResult }));
    app.quit();
  } catch (err) {
    console.error('__PRELOAD_GATE_ERROR__:', err);
    process.exit(1);
  }
});
`;

  fs.writeFileSync(tempTestScript, testScriptContent);
  const runnerElectron = electronPath || executablePath;
  const res = spawnSync(runnerElectron, ['--no-sandbox', tempTestScript], {
    encoding: 'utf-8',
    env: { ...process.env, DISPLAY: process.env.DISPLAY || ':99' },
    timeout: 15000,
  });

  const marker = '__PRELOAD_GATE_OUTPUT__:';
  const outLine = (res.stdout || '').split('\n').find((l) => l.startsWith(marker));

  if (!outLine) {
    if (res.status !== 0 && (!process.env.DISPLAY || res.stderr?.includes('DISPLAY') || res.stderr?.includes('OzonePlatform'))) {
      warnings.push('Skipped sandboxed BrowserWindow preload check (headless environment without DISPLAY).');
    } else {
      errors.push(`Preload execution failed: ${res.stderr || res.stdout || 'Unknown error'}`);
    }
  } else {
    const payload = JSON.parse(outLine.slice(marker.length));
    if (!payload.hasKnotApi) {
      errors.push('window.knotApi was NOT exposed in sandboxed renderer window.');
    } else if (!payload.hasGetStatus || !payload.hasStartCommander || !payload.hasProjects || !payload.hasBridge || !payload.hasAntigravity || !payload.hasOrchestration) {
      errors.push(`Expected API namespaces missing on window.knotApi: ${JSON.stringify(payload)}`);
    } else if (payload.hasNodeRequire || payload.hasProcess) {
      errors.push(`Sandbox/isolation breach: renderer exposed Node globals (require=${payload.hasNodeRequire}, process=${payload.hasProcess}).`);
    } else if (!payload.statusCallResult || payload.statusCallResult.state !== 'stopped') {
      errors.push('window.knotApi.getStatus() did not return expected response from IPC handler.');
    } else {
      successes.push('Sandboxed preload execution verified (from app.asar): window.knotApi callable, Node globals isolated.');
    }
  }
} catch (err) {
  errors.push(`Failed to run Electron preload verification test: ${err.message}`);
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}

// Print results
console.log('\n--- Packaging Verification Results ---');
for (const s of successes) {
  console.log(`✅ ${s}`);
}
for (const w of warnings) {
  console.warn(`⚠️  ${w}`);
}

if (errors.length > 0) {
  console.error(`\n❌ Packaging verification FAILED with ${errors.length} error(s):`);
  for (const e of errors) {
    console.error(`   - ${e}`);
  }
  process.exit(1);
}

console.log('\n🎉 All packaging, ASAR integrity, and preload verification checks PASSED!\n');
process.exit(0);
