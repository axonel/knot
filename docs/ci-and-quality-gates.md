# CI Pipeline, Security Regression & Quality Gates

This document defines the automated Continuous Integration (CI) pipeline, regression testing standards, and merge quality gates for **Knot**.

---

## 1. Overview & Principles

Knot coordinates local Electron runtime services, SQLite persistence, filesystem communication bridges, and local agent processes (`agy` Antigravity CLI and Desktop Commander MCP).

To ensure every commit and pull request remains stable, predictable, and hardened against security regressions, all changes must pass an automated quality gate before merging.

### Core Principles
1. **Deterministic & Headless:** Standard CI runs in clean, isolated GitHub Actions environments (`ubuntu-latest`) without requiring live external network services, API keys, or private credentials.
2. **Clear Separation of Environments:** Real developer-machine dependencies (host `agy` binary, running MCP servers, interactive user dialogs) are strictly isolated into dedicated smoke scripts (`scripts/verify-real-integration.sh`) and excluded from CI runs.
3. **Fail-Closed Security Gates:** Dependency vulnerabilities, path traversal attempts, unauthorized IPC calls, and cross-project leaks immediately fail the pipeline.

---

## 2. GitHub Actions CI Pipeline Architecture

The CI workflow is defined in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (plus manual release candidate checksums in [`.github/workflows/release.yml`](../.github/workflows/release.yml)) and executes on:
- Pull requests targeting `main`.
- Pushes to `main` and `feat/**` branches.
- Manual execution via `workflow_dispatch`.

```mermaid
flowchart TD
    Trigger["Push / PR / Manual Dispatch"] --> Gate1["Job A: Static Validation\n- npm run typecheck\n- npm run lint\n- node scripts/audit-dependencies.mjs"]
    Trigger --> Gate2["Job B: Automated Tests\n- vitest run (excl. smoke)\n- JUnit XML report\n- Coverage v8 report"]
    Gate1 --> Gate3["Job C: Production Build\n- npm run build\n- Entrypoint bundle verification"]
    Gate2 --> Gate3
    Gate3 --> Gate4["Job D: Linux Packaging\n- npm run pack\n- scripts/verify-packaging.mjs\n- AppImage artifact upload"]
```

### Required CI Jobs

| Job | Name | Tooling / Script | Key Verifications |
|---|---|---|---|
| **Job A** | `static-validation` | `tsc --noEmit`<br>`eslint src tests`<br>`scripts/audit-dependencies.mjs` | Full TypeScript type checking, ESLint static analysis, and dependency vulnerability audit. |
| **Job B** | `test-suite` | `vitest run`<br>`@vitest/coverage-v8` | Unit, integration, reliability, and security regression suite across all 51 test files (416 tests, excluding host-only smoke test). Exports JUnit XML and coverage reports. |
| **Job C** | `production-build` | `vite build` | Production Vite bundles for renderer (`dist/renderer/index.html`), main process (`dist/main/index.js`), and CommonJS preload (`dist/preload/index.cjs`). |
| **Job D** | `linux-packaging` | `electron-builder`<br>`scripts/verify-packaging.mjs` | Builds Linux AppImage and directory; verifies binary execution permissions, `app.asar` contents, and scans for credential leaks or unintended artifacts. |

---

## 3. Dependency Security Auditing

Automated dependency auditing is executed by [`scripts/audit-dependencies.mjs`](../scripts/audit-dependencies.mjs).

### Audit Policies
1. **Production Dependencies:** **Zero-tolerance policy.** Any vulnerability reported in production dependencies (`package.json` `dependencies`) immediately fails the build. No exceptions are permitted.
2. **Build / Dev Tooling Dependencies:** Any dev dependency vulnerability will fail the build unless it has been explicitly reviewed, documented, and registered with a justification, tooling context, and expiration date in `DOCUMENTED_AUDIT_EXCEPTIONS`.

### Current Audit Posture & Documented Exception
- **Production dependencies:** **0 vulnerabilities** (`npm audit --omit=dev`).
- **Remediated via scoped overrides (`package.json`):** `app-builder-lib > semver` (`^7.8.6`), `app-builder-lib > tar` (`^8.1.9`), `node-gyp > tar` (`^8.1.9`), `app-builder-lib > minimatch`, `@electron/asar > minimatch`, `@electron/universal > minimatch`, and `glob@7.2.3 > minimatch` (`^11.0.17`), `app-builder-lib > @electron/asar` & `@electron/universal > @electron/asar` (`^4.3.4`), and `@electron/asar > glob` (`^14.0.9`), eliminating 23 of the 24 upstream `electron-builder@26.18.0` dev-tooling advisories (all `tar`, `minimatch`, and ASAR `glob` findings) while keeping `package-lock.json` compatible with both `npm 10` (Node 22 LTS) and `npm 11`.
- **Remaining Explicit Exception (`GHSA-c6wh-w8c3-cv3g`):** `glob@7.2.3` (`moderate`, absolute `ignore` pattern bypass when `root`/`cwd` contains braces) under `electron-builder > app-builder-lib > electron-builder-squirrel-windows > electron-winstaller > temp@0.9.4 > rimraf@2.6.3`.
  - **Scope & Risk:** `lockfile-dev-only` Windows Squirrel packaging chain; never bundled into `app.asar` and never executed on Linux builds. Even inside `temp@0.9.4`, `rimrafSync` only cleans `os.tmpdir()` directories without passing glob `ignore` patterns.
  - **Remediation Blocker:** `temp@0.9.4` calls callback-based `rimraf@2` APIs incompatible with `glob >= 9`; awaiting `electron-builder` v27.
  - **Review Expiration:** `2027-06-18` (narrowly scoped to `node_modules/glob`).

---

## 4. Packaging Verification Gate

Packaging verification validates either `release/` (default) or an isolated candidate directory via `--dir <path>`:
1. **AppImage Artifact:** Verifies that `Knot-1.0.0.AppImage` exists and has non-zero size (> 10 MB).
2. **Unpacked Binary:** Verifies that `linux-unpacked/knot` exists, is an executable binary, and possesses POSIX `+x` permissions.
3. **Application Archive & ASAR Deep Scan:** Verifies `resources/app.asar` exists (> 1 MB), extracts its header file listing, and checks that renderer assets appear once and no installers, databases, source maps, `.d.ts`, or credential files entered the archive.
4. **Secret Leak Detection:** Recursively inspects the unpacked distribution directory to guarantee no `.env`, `*.pem`, `*.key`, `id_rsa`, or credential files are packaged.

---

## 5. Running Quality Gates Locally

Before opening a pull request or pushing changes, run each gate locally:

```bash
# 1. Typecheck
npm run typecheck

# 2. Linting
npm run lint

# 3. Dependency Security Audit
node scripts/audit-dependencies.mjs

# 4. Automated Tests (Fast)
npm test

# 5. Automated Tests with Coverage & JUnit XML
npm run test:coverage
npm run test:ci

# 6. Production Bundle Build
npm run build

# 7. Linux Packaging & Artifact Verification
npm run package:dir
node scripts/verify-packaging.mjs

# 8. Scale Stress & Sustained Stability Soak (Isolated Temp Workspace)
node scripts/stress-phase7.mjs
node scripts/soak-phase7.mjs --duration-seconds=1800
```

---

## 6. Real Developer-Machine Integration Testing

Real local machine integration tests verify integrations that require a live developer workstation environment:
- Real Google Antigravity CLI binary (`agy`) in PATH.
- Real Git repository configurations.
- Live bridge communication.

To execute the local integration suite:
```bash
./scripts/verify-real-integration.sh
```

This script:
1. Verifies local Node.js and Git toolchains.
2. Detects whether `agy` is installed and reports its version (`agy --version`).
3. Executes `tests/antigravity.smoke.test.ts` against the live binary (skipping cleanly if uninstalled).
4. Runs full bundle build and packaging checks.

---

## 7. Troubleshooting & Remediation Playbook

### When Typecheck Fails (`npm run typecheck`)
- Inspect the output compiler diagnostics for mismatched types between `src/shared/types.ts` and the main/renderer code.
- Avoid using `any` casts; ensure interface definitions are strictly maintained across the preload boundary.

### When Lint Fails (`npm run lint`)
- Run `npx eslint src --fix` to address mechanical stylistic issues.
- Fix unused imports and undeclared variables.

### When Tests Fail (`npm test`)
- Run the failing test in isolation:
  ```bash
  npx vitest run tests/<failingTest>.test.ts
  ```
- Ensure database instances use unique temporary paths or `:memory:` with proper `afterEach` teardown.

### When Dependency Audit Fails (`node scripts/audit-dependencies.mjs`)
- If the vulnerability is in a **production** dependency: Run `npm update <pkg>` or replace the library immediately.
- If the vulnerability is in a **dev** dependency:
  - Attempt `npm update <pkg>`.
  - If blocked by upstream tooling, conduct a security review to confirm it does not affect the production runtime, then document an exception in `scripts/audit-dependencies.mjs` with an expiration date.

### When Packaging Fails (`node scripts/verify-packaging.mjs`)
- Check `electron-builder.json` to verify that `files` only includes `dist/**/*` and `package.json`.
- Ensure no secret files (`.env`, `.pem`) were placed inside `dist/`.

---

## 8. GitHub Branch Protection Status & Recommended Rules

### Current Status Audit (Observed via GitHub API)
- **Target Branch (`main`):** Not yet created on remote (`HTTP 404: Branch not found`).
- **Feature Branch (`feat/threadline-branding-desktop-commander-manager`):** Exists as default remote branch, but **branch protection is not currently active** (`HTTP 404: Branch not protected`).

### Recommended Branch Protection Rules for Knot
When enabling branch protection in GitHub repository settings (`Settings > Branches > Add branch protection rule` for `main` and release branches):

1. **Require a pull request before merging:**
   - Require at least 1 approving review.
   - Dismiss stale pull request approvals when new commits are pushed.
2. **Require status checks to pass before merging:**
   - Require branches to be up to date before merging.
   - Enforce the following 4 required checks matching CI job names:
     - `Static Validation (Typecheck, Lint & Security Audit)`
     - `Automated Unit & Security Regression Tests`
     - `Production Bundle Build & Asset Verification`
     - `Linux AppImage Packaging & Integrity Gate`
3. **Require linear history:**
   - Enforce squash or rebase merges to maintain a clean git log.
4. **Do not allow bypassing the above settings:**
   - Enforce protections for repository administrators as well.

---

## 9. Definition of Done (DoD) for Pull Requests

A pull request is considered **Done** and eligible for merge only when:
- [ ] TypeScript compiles cleanly with zero errors (`npm run typecheck`).
- [ ] ESLint passes with zero warnings or errors (`npm run lint`).
- [ ] All 51 automated test files and 416 tests pass cleanly (`npm run test:ci`).
- [ ] Dependency security audit passes with zero unreviewed vulnerabilities (`node scripts/audit-dependencies.mjs`).
- [ ] Production build succeeds and all entrypoint bundles are verified (`npm run build`).
- [ ] Linux packaging succeeds and passes integrity and leak verification (`node scripts/verify-packaging.mjs`).
- [ ] Any new feature, security control, or bug fix is accompanied by regression tests.
- [ ] Documentation (`README.md`, threat model, reliability guides) is kept in sync with code changes.
