# Knot — Phase 1/8: Foundation & Stabilization

**Branch:** `feat/ui-overhaul` (8 commits ahead of `origin/HEAD` at `75dc868`)
**Date:** 2026-12-17
**Scope:** Technical foundation, dependency security audit remediation, build/packaging hygiene, static quality, and security boundary hardening. No UI redesign, no commits/pushes/merges/releases, and no modifications to the currently running installed AppImage or active Desktop Commander connection.

---

## 1. Initial Findings & Baseline Verification

Independent verification confirmed and refined the starting baseline:

| Check | Baseline Result | Verified Detail |
| --- | --- | --- |
| `npm run typecheck` | Exit `0` | Clean under TypeScript 6.0.3 |
| `npm run lint` | Exit `0` (1 warning) | `src/renderer/components/ReactBits/SpotlightCard.tsx:94:3` (`grain` unused). `package.json` linted `src` only, omitting `tests` even though `eslint.config.js` targets both. |
| `npm run test:ci` | Exit `0` | 42 test files, 385 tests passed |
| `npm run audit:ci` | Exit `1` | 14 advisory report entries, 3 accepted exceptions (2 silently masked!), 28 unhandled findings (26 falsely labeled `PRODUCTION_VULNERABILITY`) |
| `npm audit --omit=dev` | Exit `0` | **0 production vulnerabilities** (112 prod / 514 dev deps reported by npm) |
| Existing `release/Knot-1.0.0.AppImage` | `714,245,078` bytes (`681.16 MiB`) | Bundled `expressvpn-linux-universal-14.3.1.15429_release.run` (186.09 MiB) **3 times** + `Vivid Orange Interlocking Knot Logo.png` (0.53 MiB) **3 times** + ~36 MiB of already-bundled renderer `node_modules` |
| Existing `release/Knot-1.0.0.AppImage.bak` | `130,222,412` bytes (`124.19 MiB`) | Stale backup file in `release/` |
| Existing SQLite DB (`~/.config/knot/knot.sqlite`) | `integrity_check: ok` | WAL mode, read-only verified via `node:sqlite` |
| Live processes | Active | AppImage PID `10514`, Desktop Commander remote PID `10669` (left untouched) |
| Git delta vs `origin/HEAD` | `8` commits ahead | 4 pre-existing uncommitted files (`src/renderer/App.tsx`, `vite.config.ts`, `vite.main.config.ts`, `vite.preload.config.ts`) preserved and reviewed |
| Host / Electron runtime | Node `v26.15.0` / npm `11.21.3` | Electron `45.4.1` bundles Node `24.22.3`, Chrome `156.0.8078.100`, `node:sqlite` available (`hasSqlite: true`) |

---

## 2. Root Causes Discovered

### 2.1 Dependency Audit & Misclassification
1. **Broken dev-vs-prod classifier (`scripts/audit-dependencies.mjs`):** `isDevOnlyPackage()` traversed `vulnData.effects` and checked `node.includes('/<devPkg>/')`. Because `npm audit --json` leaves `effects: []` on hoisted leaf nodes (e.g., `cross-spawn`, `tar`) and omits `dev: true`, **26 dev-only advisories** (3 `cross-spawn` Critical/High, 23 `tar` High/Moderate) fell through to `return false` and were misclassified as `PRODUCTION_VULNERABILITY`.
2. **Exception over-matching bug (`scripts/audit-dependencies.mjs`):** `DOCUMENTED_AUDIT_EXCEPTIONS` matched `exc.packageName === pkgName || exc.id === advisoryId`. Matching by `packageName` alone silently swallowed **2 unreviewed `minimatch` advisories** (`GHSA-c859-jr93-m5j4` moderate and `GHSA-3924-r96c-gp9w` low) under the single `GHSA-g3hv-75wg-m249` exception.
3. **Weak audit error handling:** `auditJson.error` or missing `auditJson.vulnerabilities` was not rejected explicitly.

### 2.2 Packaging Bloat & Weak Verification
1. **Triple asset duplication:** `vite.main.config.ts` and `vite.preload.config.ts` previously inherited `public/`, copying `public/icons/expressvpn-linux-universal-14.3.1.15429_release.run` (186.09 MiB × 3 = **558.27 MiB**) and `public/icons/Vivid Orange Interlocking Knot Logo.png` (0.53 MiB × 3 = **1.59 MiB**) into `dist/main`, `dist/preload`, and `dist/renderer`. The pre-existing uncommitted `publicDir: false` edits stopped duplication; `Vivid Orange Interlocking Knot Logo.png` was still in `public/icons/` despite only being used by `scripts/generate-branding-assets.mjs`.
2. **Unused renderer `node_modules` shipped in `app.asar`:** `dist/main/index.js` only imports `chokidar` (which depends on `readdirp`) and `diff` at runtime. Electron-builder packaged all `dependencies` (`lucide-react` 25.41 MiB, `react-dom` 7.69 MiB including dev/server bundles, `tailwind-merge`, `react`, `react-markdown`, `remark-gfm`, etc. — **6,248 files** total) plus `node_modules/diff/**/*.d.ts.map` source maps.
3. **Shallow packaging verifier (`scripts/verify-packaging.mjs`):** Previously validated `dist/preload/index.cjs` and `dist/main/index.js` on disk rather than extracting and verifying files inside `app.asar`, skipped `node_modules` during leak scanning, missed installers/databases/source maps/backups/oversized files, only checked the first `.AppImage` found, and hardcoded `release/`.
4. **Hardening gaps in `vite.config.ts` & `electron-builder.json`:** The uncommitted public asset guard did not explicitly reject symlinks (`lstatSync`), dotfiles, or a missing `public/` directory. Production `index.html` retained dev-only `ws://localhost:* http://localhost:*` in CSP `connect-src`. `electron-builder.json` carried a stale `"synopsis": "Desktop Commander Process Manager"`.

### 2.3 Security Boundary Defects
1. **Missing IPC sender validation (`src/main/index.ts`):** 35+ IPC handlers (`sessions:*`, `messages:*`, `tasks:*`, `events:*`, `bridge:status/initSessionBridge/sendMessage/startConnectionTest/getInstructions`, `orchestration:list-tasks/list-queued/get-running-task/dispatch-next`, `git:*`, `context:*`, `projects:selectDirectory`, `reliability:getDiagnostics`) omitted `validateIpcSender(event)`. Additionally, `bridge:*` handlers did not enforce `validateCrossProjectAccess`, `antigravity:detect` did not restrict `customPath`, `antigravity:start` spread unvalidated `options`, and `getErrorHtml()` interpolated `title`/`details` unescaped into `data:text/html`.
2. **IPC sender & path-open bypasses (`src/main/security/ipcSecurity.ts`):** `validateIpcSender` allowed `event.senderFrame: null/undefined` when `trustedMainFrame` was provided, and accepted any `localhost` port in production. `isPathAllowedForOpen` used `path.resolve` without `fs.realpathSync`, allowing symlinks inside `bridgeRoot` or a repo to escape to `/etc` or `~/.ssh`.
3. **Navigation guard gaps (`src/main/security/navigationSecurity.ts`):** Allowed navigation to any `localhost`/`127.0.0.1` port in dev and any `file://` path on disk in production.
4. **Unredacted diagnostic logs & circular-object crash (`src/main/diagnosticLogger.ts`, `src/main/logSanitizer.ts`):** `DiagnosticLogger` wrote unsanitized messages/metadata/stacks with default file permissions. `sanitizeObject` lacked a `WeakSet` cycle guard, and the classic GitHub token regex used `{36}` instead of `{36,}`.
5. **Git inspection exposure (`src/main/git/gitSecurity.ts`, `src/main/git/gitService.ts`):** `validateRelativeFilePath` skipped symlink checks when a target file did not yet exist and ignored backslash traversal (`..\`). `GitService.runGit` allowed `'branch'` with mutating flags (`-d`, `-D`, etc.) because `FORBIDDEN_GIT_COMMANDS` listed `'branch -d'` as a single string; `git` did not disable `core.fsmonitor` or external diff drivers. `formatUntrackedFileDiff` read untracked paths with `fs.readFileSync` without `lstatSync` symlink rejection.
6. **Bridge & orchestration cross-tenant gaps (`src/main/bridge/workspace.ts`, `src/main/bridge/bridgeService.ts`, `src/main/orchestration/taskIngestion.ts`, `src/main/orchestration/Orchestrator.ts`):** `resolveSessionPaths` and `writeContextManifest` did not validate `projectId`/`sessionId`/`doc.id` against traversal; `handleInboundAccepted` and `ingestTaskAssignment` did not verify `session.projectId === projectId`; `context_update` could overwrite another project's context document; `task_control` (`cancel`/`retry`) did not verify the target task belonged to `sessionId`.
7. **Broken `TaskPolicy` boundary regex (`src/main/orchestration/TaskPolicy.ts`):** `\b(\.\.\/|\/etc\/|\/var\/|\/usr\/|\/root|~\/)\b` failed to match after whitespace/start-of-string because `.`, `/`, and `~` are non-word characters, allowing tasks like `"Edit ../outside/secret.ts"` or `"Modify ~/.ssh/config"` to auto-approve in `trusted` mode.

### 2.4 Static Quality, Desktop Scripts & Runtime Defects
1. **ESLint warning:** Unused `grain` destructured prop in `SpotlightCard.tsx`.
2. **False-positive connection signal (`src/main/desktopCommanderManager.ts`):** `lower.includes('connected')` matched `'disconnected'`, `'not connected'`, and `'unconnected'`, falsely setting `connectionVerified = true`. `cleanup()` did not clear its timeout handle.
3. **Antigravity runtime hardening (`src/main/antigravity/antigravityProcess.ts`, `antigravityManager.ts`, `cliDetector.ts`):** Unvalidated `mode` and leading-`-` CLI flag arguments, non-canonicalized `os.homedir()` comparison, un-cleared startup/cleanup timers, `stop()` hanging on already-exited children, and dead `|| true` flags in `CliDetector`.
4. **Transaction rollback error masking (`src/main/database/connection.ts`, `migrations/index.ts`):** Unwrapped `ROLLBACK;` could mask the original error if SQLite already rolled back.
5. **Desktop installer/uninstaller shell safety (`scripts/install-desktop.js`, `uninstall-desktop.js`, `generate-branding-assets.mjs`):** Replaced `execSync` interpolation with `execFileSync` arrays, fixed `import.meta.url` entrypoint matching for relative/spaced paths, single-quoted shell paths in the generated launcher wrapper, added `KNOT_APPIMAGE_PATH`/`KNOT_UNPACKED_PATH`/`KNOT_PROJECT_DIR` overrides, escaped `.desktop` `Exec=`, replaced `ls -tp` rotation with safe glob sorting, and replaced Omarchy-specific log messaging with freedesktop-neutral text.
6. **Electron 45 deprecation & Node engine declaration:** Updated `console-message` handler in `src/main/index.ts` to Electron 45's event-object signature, bumped Vite main/preload target from `node20` to `node22`, and declared `"engines": { "node": ">=22.13.0" }`.

---

## 3. Changes Implemented & Files Changed

Pre-existing uncommitted changes preserved and reviewed:
- `src/renderer/App.tsx` (removed global `ClickSpark` wrapper)
- `vite.config.ts` (extended public asset guard + production CSP hardener)
- `vite.main.config.ts` (`publicDir: false` preserved + `target: 'node22'`)
- `vite.preload.config.ts` (`publicDir: false` preserved + `target: 'node22'`)

Moved:
- `public/icons/Vivid Orange Interlocking Knot Logo.png` → `build/source/Vivid Orange Interlocking Knot Logo.png`

Modified:
- `package.json`, `package-lock.json` (`engines.node >=22.13.0`, `lint` covers `src tests`, scoped override `app-builder-lib.semver: ^7.8.6`, updated `cross-spawn@7.1.2`, `minimatch@11.0.13`, `tar@7.5.24`)
- `electron-builder.json` (fixed stale `synopsis`, excluded bundled renderer `node_modules` while keeping `chokidar`/`readdirp`/`diff`, excluded `**/*.map` and `**/*.d.ts`)
- `scripts/audit-dependencies.mjs` (lockfile graph reachability classifier, strict packageName+advisoryId exception matching, explicit audit error checking)
- `scripts/verify-packaging.mjs` (`--dir` / `RELEASE_DIR` support, deep `app.asar` extraction & validation, byte-for-byte bundle checks, CSP & asset ref checks, dependency hygiene checks, full `app.asar` + unpacked leak scan, packaged `node:sqlite` check, sandboxed preload execution using preload extracted from `app.asar`)
- `scripts/generate-branding-assets.mjs` (updated source asset path + `execFileSync`)
- `scripts/install-desktop.js`, `scripts/install-desktop.d.ts`, `scripts/uninstall-desktop.js` (`execFileSync`, safe quoting, env overrides, safe rotation, `pathToFileURL`, freedesktop wording)
- `src/renderer/components/ReactBits/SpotlightCard.tsx` (`grain: _grain = 0`)
- `src/main/index.ts` (sender validation on every IPC handler, `validateCrossProjectAccess` on `bridge:*`, `customPath` guard on `antigravity:detect`, explicit option allowlist on `antigravity:start`, escaped `getErrorHtml`, `rendererDir` & `devServerUrl` passed to guards, Electron 45 `console-message` params)
- `src/main/security/ipcSecurity.ts`, `src/main/security/navigationSecurity.ts`
- `src/main/diagnosticLogger.ts`, `src/main/logSanitizer.ts`
- `src/main/git/gitSecurity.ts`, `src/main/git/gitService.ts`
- `src/main/bridge/workspace.ts`, `src/main/bridge/bridgeService.ts`
- `src/main/orchestration/taskIngestion.ts`, `src/main/orchestration/Orchestrator.ts`, `src/main/orchestration/TaskPolicy.ts`
- `src/main/desktopCommanderManager.ts`
- `src/main/antigravity/antigravityManager.ts`, `src/main/antigravity/antigravityProcess.ts`, `src/main/antigravity/cliDetector.ts`
- `src/main/database/connection.ts`, `src/main/database/migrations/index.ts`

Added:
- `tests/phase1FoundationRegression.test.ts` (12 regression tests covering every security, policy, logger, git, bridge, orchestration, IPC handler coverage, process manager, and desktop launcher fix)
- `docs/release-readiness/PHASE-01.md` (this report)

---

## 4. Dependency Security Audit Results

| Metric | Before | After |
| --- | --- | --- |
| `npm audit --omit=dev` | `0` vulnerabilities | **`0` vulnerabilities** |
| Lockfile reachability | Heuristic (`effects` + partial path match) | Exact BFS (`111` prod nodes, `525` dev-only nodes) |
| Production advisories (unhandled) | `26` (all misclassified dev deps) | **`0`** |
| `cross-spawn` | `7.0.6` (3 Critical/High) | **`7.1.2` (Fixed)** |
| `minimatch` (top-level ESLint/@ts-eslint) | `11.0.9` (1 Low: `GHSA-3924-r96c-gp9w`) | **`11.0.13` (Fixed)** |
| `app-builder-lib > semver` | `7.7.4` (1 Moderate: `GHSA-rfgr-cjwv-66j6`) | **`7.8.6` (Fixed via scoped override)** |
| `tar` | `7.5.23` (23 High/Moderate) | **`7.5.24` (`GHSA-ph3c-p786-j4rp` fixed; 22 remain)** |
| Accepted dev-tooling exceptions | `3` (2 silently masked via packageName match) | **`1`** (`GHSA-g3hv-75wg-m249`, exact ID+package match, expires `2027-05-30`) |
| Unhandled dev-tooling advisories | `28` | **`24`** (honestly reported; exit `1` maintained) |

### Remaining Unresolved Dev-Tooling Advisories (Not Bundled in Runtime App)
All 24 remaining advisories are strictly `lockfile-dev-only` transitive dependencies of `electron-builder@26.18.0` (never shipped in `app.asar`):
1. **`tar@7.5.24` (22 advisories: 21 High, 1 Moderate)** — requires `tar >= 8.0.2` (major bump requiring `node >= 22`, adopted upstream in `electron-builder@27.0.0-alpha.17`, which is not yet GA).
2. **`glob@7.2.3` (`GHSA-c6wh-w8c3-cv3g`, Moderate)** — via `@electron/asar@3.4.1` and `electron-builder-squirrel-windows > electron-winstaller > temp > rimraf@2.6.3`. Requires `glob >= 15.0.0`, incompatible with callback-based `promisify(glob_1.glob)` in `@electron/asar@3.4.1`.
3. **`minimatch@9.0.9` / `10.2.6` (`GHSA-c859-jr93-m5j4`, Moderate)** — via `@electron/universal@2.0.3` and `app-builder-lib@26.18.0`. Previously masked by the package-name matcher bug; requires `minimatch >= 11.0.8` (major bump adopted in `electron-builder@27.0.0-alpha.17`).

*Additional npm notice:* `electron-winstaller@5.4.0` (Windows-only optional/transitive packaging dep of `electron-builder`) reports an install script (`node ./script/select-7z-arch.js`) not listed in npm `allowScripts`.

---

## 5. Verification Command Results

| Command | Exit Code | Key Output |
| --- | --- | --- |
| `npm run typecheck` | `0` | Zero TypeScript errors |
| `npm run lint` (`eslint src tests`) | `0` | 0 errors, 0 warnings |
| `npm run test:ci` | `0` | 43/43 test files, **397/397 tests passed** (includes 12 new Phase 1 regression tests) |
| `npm audit --omit=dev` | `0` | `found 0 vulnerabilities` |
| `node scripts/audit-dependencies.mjs` | `1` | 0 prod unhandled, 1 accepted dev exception, 24 un-remediable dev-tooling advisories (expected honest failure pending `electron-builder` v27 GA) |
| `npm run build` | `0` | Renderer (`dist/renderer/index.html` 0.78 kB, CSS 67.22 kB, JS 798.05 kB), Main (`325.93 kB`), Preload (`7.74 kB`) |
| Reproducibility check (2 clean `npm run build` runs) | `0` | Byte-for-byte identical SHA-256 across all 14 `dist/` files |
| Public asset guard negative test (`.run`, dotfile, symlink) | `0` | All 3 rejected cleanly; clean `public/` accepted |
| `npx electron-builder --publish never --linux AppImage dir -c.directories.output=release/candidate` | `0` | Isolated candidate built without touching running `release/Knot-1.0.0.AppImage` |
| `node scripts/verify-packaging.mjs --dir release/candidate` | `0` | All 13 checks passed (ASAR integrity, byte match, CSP, dep hygiene, leak scan, `node:sqlite`, sandboxed preload from `app.asar`) |
| `./release/candidate/linux-unpacked/knot --version` | `0` | `Knot v1.0.0` |
| `git diff --check` | `0` | Zero whitespace/conflict-marker issues |
| Read-only SQLite `PRAGMA integrity_check` | `0` | `ok` (user DB untouched) |

*Note on `npm run package` / `node scripts/verify-packaging.mjs`:* Bare `npm run package` writes directly to `release/Knot-1.0.0.AppImage`, which is currently running as PID `10514`. Candidate packaging and verification were executed against `release/candidate` instead to avoid interrupting the running application or Desktop Commander.

---

## 6. Before / After Artifact Sizes

| Artifact | Before (`release/`) | After (`release/candidate/`) | Delta |
| --- | --- | --- | --- |
| `Knot-1.0.0.AppImage` | `714,245,078` bytes (`681.16 MiB`) | `126,229,354` bytes (`120.38 MiB`) | **-588,015,724 bytes (-82.3%)** |
| `linux-unpacked/resources/app.asar` | `628,414,877` bytes (`599.30 MiB`, 6,248 entries) | `1,887,534` bytes (`1.80 MiB`, 77 file entries) | **-626,527,343 bytes (-99.7%)** |
| `linux-unpacked/` (total) | `915,252,018` bytes (`872.85 MiB`) | `288,724,675` bytes (`275.35 MiB`) | **-626,527,343 bytes (-68.5%)** |

---

## 7. Remaining Blockers & Follow-Ups

1. **`electron-builder` v26 dev-tooling advisories (Release Gate Blocker for green `audit:ci`):** 24 dev-only advisories (`tar@7.5.24` × 22, `glob@7.2.3` × 1, `minimatch@9.0.9/10.2.6` × 1) remain unhandled until `electron-builder` v27 reaches GA (currently `27.0.0-alpha.17`, which upgrades `tar` to `^8`, `minimatch` to `^11`, `@electron/asar` to `^4`, and `@electron/universal` to `^3`). Runtime production dependencies have **0** vulnerabilities.
2. **Replacing installed AppImage (Deferred by instruction):** `release/Knot-1.0.0.AppImage` (PID `10514`) and stale `release/Knot-1.0.0.AppImage.bak` were left untouched. Once the user is ready to restart Knot, swap in `release/candidate/Knot-1.0.0.AppImage` and remove the `.bak` file.
3. **Renderer bundle chunk warning:** Vite reports `dist/renderer/assets/index-*.js` is `798.05 kB` (> `500 kB` threshold). Non-blocking; can be code-split in a later phase.
4. **Git sync & commit:** 8 commits remain unpushed vs `origin/HEAD`, and Phase 1 edits are intentionally left uncommitted for independent review.
5. **Minor pre-existing items noted for later phases:** `TaskPolicy.evaluate()` defaults `projectTrustPolicy === undefined` to auto-approve ordinary tasks (preserved because `tests/taskIngestion.test.ts` asserts this; `ingestTaskAssignment` defaults to `'approval_required'`). `ReconciliationService.getDiagnostics()` hardcodes `activeProcessesCount = 1`, `walMode: true`, and `busyTimeout: 5000`.

---

## 8. Acceptance Criteria Status

- [x] Repository audited end-to-end (main, preload, renderer, scripts, configs, CI, DB, security).
- [x] Production dependencies verified free of vulnerabilities (`npm audit --omit=dev` = 0).
- [x] Audit script accurately classifies lockfile reachability and rejects packageName-only masking.
- [x] Compatible dependency patches applied (`cross-spawn`, `minimatch` v11, `semver` via scoped override, `tar` 7.5.24).
- [x] Remaining un-remediable dev-tooling advisories documented transparently without fabricated exceptions.
- [x] Renderer assets included exactly once; `dist/main` contains only `index.js`; `dist/preload` contains only `index.cjs`.
- [x] Public asset guard rejects forbidden extensions, dotfiles, and symlinks.
- [x] Packaging verifier inspects `app.asar` contents, runtime deps, leak patterns, `node:sqlite`, and extracted sandboxed preload.
- [x] Production builds verified byte-for-byte reproducible from lockfile.
- [x] Isolated candidate AppImage and unpacked Linux build verified without disturbing running AppImage or Desktop Commander.
- [x] Desktop installer/uninstaller safe against path quoting/injection and free of hardcoded Omarchy wording.
- [x] TypeScript (`0` errors), ESLint (`0` errors, `0` warnings across `src` and `tests`), `git diff --check` (`0`), and Vitest (`397/397` passed).
- [x] Security boundaries audited, confirmed defects fixed, and regression tests added.
- [ ] Full green `npm run audit:ci` — blocked upstream on `electron-builder` v27 GA (dev-tooling only).
