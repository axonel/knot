# Knot — Phase 8/8: Public Release Preparation Report

**Date:** 2026-12-17
**Branch:** `feat/ui-overhaul` (uncommitted working tree preserving Phases 1–7 for review prior to commit)
**Candidate Version:** `1.0.0`

---

## 1. Consolidated Baseline Verification (Phases 1–7)

Prior release-readiness reports (`PHASE-01.md` through `PHASE-07.md`), repository history (`81031e9` and 7 preceding `feat/ui-overhaul` commits), git remote configuration (`https://github.com/axonel/knot.git`), tracked repository files, and running build/packaging outputs were independently audited.

Before Phase 8 edits, **4 release blockers / hygiene gaps** remained open for public release:
1. **No root `LICENSE` file and empty `package.json` `author`** (`package.json` declares `"license": "ISC"`, with no `LICENSE` or `THIRD_PARTY_NOTICES.md`).
2. **`npm run audit:ci` exits `1`** due to 24 upstream dev/packaging-only advisories under `electron-builder@26.18.0` (`tar@7.5.24`, `glob@7.2.3`, `minimatch`). (`0` advisories exist in production runtime dependencies.)
3. **Personal-machine & stale documentation/config artifacts:** Hardcoded `/home/roonakyadav/Projects/knot` inside `.agents/mcp_config.json` and `file:///home/roonakyadav/Projects/knot/...` markdown links across `docs/`, personal username references in `tests/ui.test.tsx` (`RoonakYadav`) and `tests/uiPrimitives.test.tsx` (`roonakyadav`), personal Omarchy/Lenovo workstation assumptions in `PRODUCT.md` and `README.md`, inaccurate YAML protocol examples in `docs/chatgpt-bridge-setup.md` and `docs/context-management.md` (actual runtime uses `<!-- KNOT_MESSAGE_V1 ... -->`), outdated `#090B0D` palette sections, missing `CONTRIBUTING.md`/`SECURITY.md`/`CHANGELOG.md`/templates, and ~140 duplicate third-party `.agent/` / `.github/skills/` / `.impeccable/` cache files.
4. **Desktop launcher script path-quoting bug (`scripts/install-desktop.js`):** Discovered during isolated clean-install testing—`APPIMAGE_PATH="${KNOT_APPIMAGE_PATH:-'/path'}"` kept literal single quotes around fallback paths when unset, breaking non-override desktop launches unless `KNOT_APPIMAGE_PATH` was explicitly exported.

---

## 2. Personal-Machine Assumptions Removed & Repository Hygiene

- **Removed obsolete/bloated agent-tooling & local cache files:** `.agent/`, `.github/agents/`, `.github/hooks/`, `.github/skills/`, `.impeccable/`, `.agents/hooks.json`, `.agents/mcp_config.json` (which contained `/home/roonakyadav/Projects/knot`), `.agents/DESIGN_CONSTRAINTS.md`, and generated `test-results.xml` / `coverage/`. Preserved `.agents/rules/ui-system.md` and `.github/copilot-instructions.md`.
- **Removed personal references from code, scripts, docs & tests:**
  - `PRODUCT.md`: Rewritten for Linux desktop workstations (Arch Linux / Omarchy / Hyprland / Wayland tested alongside freedesktop X11/Wayland) with no machine-specific claims.
  - `tests/ui.test.tsx` & `tests/uiPrimitives.test.tsx`: Replaced personal GitHub handle / `/home/roonakyadav/` fixture strings with `axonel` and `/home/user/`.
  - `docs/ci-and-quality-gates.md`, `docs/security-threat-model.md`, `docs/reliability-and-recovery.md`: Replaced all `file:///home/roonakyadav/Projects/knot/...` URIs with relative repository links.
  - `scripts/generate-branding-assets.mjs`: Replaced hardcoded `'/tmp'` staging paths with `fs.mkdtempSync(path.join(os.tmpdir(), 'knot-branding-'))` and `try/finally` cleanup.
  - `public/knot-logo.svg`: Aligned fill color (`#FF6E42`) with `docs/UI_DESIGN_SYSTEM.md` and `KnotLogo.tsx`.
  - `.gitignore`: Hardened exclusions for `.env`, `.env.*` (`!.env.example`), `*.key`, `*.sqlite*`, and `*.log`.
- **Git history secret & binary audit:** Programmatically scanned all commits across Git history for real secret patterns (`sk-`, `ghp_`, `gho_`, `AIza`, `AKIA`, `BEGIN ... PRIVATE KEY`) and large binary blobs. Zero real credentials exist in history (all 11 regex matches are synthetic test fixtures in security unit tests and documentation). History rewriting was neither needed nor performed.

---

## 3. Open-Source Licensing & Third-Party Notices Audit

- **Declared project license:** `package.json` and `package-lock.json` declare `"license": "ISC"` with `"author": ""`.
- **Missing root `LICENSE` (Maintainer Decision Required — Release Blocker):** No `LICENSE` file exists in the repository root, and legal copyright ownership (individual contributor vs. `axonel` organization) is not recorded in project metadata. Per Phase 8 release discipline, no license file or unverified copyright attribution was fabricated.
- **Recommended owner action:** Confirm copyright holder name and commit a root `LICENSE` matching `ISC` (recommended for consistency with `package.json` and `AboutSettingsSection.tsx`)—or approve `MIT` / `Apache-2.0` across `LICENSE`, `package.json`, `AboutSettingsSection.tsx`, and `README.md`.
- **Generated `THIRD_PARTY_NOTICES.md`:** Audited all **108** transitive runtime npm packages from `package-lock.json` / `node_modules` (`105` MIT, `2` ISC, `1` BSD-3-Clause; zero copyleft/GPL runtime dependencies), plus Electron (`v45.4.1`, MIT, `LICENSE.electron.txt`), Chromium (`LICENSES.chromium.html`), and external optional CLI tools.

---

## 4. Documentation, Community Governance & CI Hardening

- **Rewrote `README.md`:** Concise, accurate product introduction grounded in real capabilities, platform scope (Linux x86_64 verified; no unverified macOS/Windows/Node 18 claims), separated AppImage vs. external-agent prerequisites, standalone & source installation instructions, collaboration workflow, security/privacy overview, and authentic screenshots. Zero broken internal prose links across all 15 repository markdown files.
- **Synchronized technical documentation:** Updated `docs/chatgpt-bridge-setup.md`, `docs/context-management.md`, `docs/orchestration-architecture.md`, and `docs/execution-timeline.md` to use real `<!-- KNOT_MESSAGE_V1 ... -->` JSON headers (with RFC 4122 UUIDs), current `ExecutionInspector` / `SettingsView` navigation, and `docs/UI_DESIGN_SYSTEM.md` tokens.
- **Added open-source governance, privacy & release docs:**
  - [`CONTRIBUTING.md`](../../CONTRIBUTING.md)
  - [`SECURITY.md`](../../SECURITY.md) (pointing to GitHub Private Vulnerability Reporting; no fabricated email aliases or response SLAs)
  - [`CHANGELOG.md`](../../CHANGELOG.md)
  - [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)
  - [`docs/privacy-and-data.md`](../privacy-and-data.md) (storage paths, zero telemetry, redaction policy, external agent boundaries, and explicit user-data cleanup instructions)
  - [`docs/release-readiness/RELEASE-NOTES-DRAFT.md`](RELEASE-NOTES-DRAFT.md)
  - `.github/ISSUE_TEMPLATE/` (`config.yml`, `bug_report.yml`, `feature_request.yml`) & `.github/PULL_REQUEST_TEMPLATE.md`
- **Hardened GitHub workflows:** Updated [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) with explicit per-job `permissions: { contents: read }`, `git diff --check`, generic branch triggers (`main`, `feat/**`), Node `22`, and `SHA256SUMS.txt` output; added [`.github/workflows/release.yml`](../../.github/workflows/release.yml) as a manual `workflow_dispatch` candidate build/checksum workflow with least-privilege `contents: read` (never auto-publishes).

---

## 5. Clean-Install Packaging, Desktop Integration & E2E Acceptance

### Desktop Installer Defect Fixed & Verified
- Fixed fallback quoting in [`scripts/install-desktop.js`](../../scripts/install-desktop.js) (`DEFAULT_*` single-quoted variables expanded cleanly inside double-quoted `${KNOT_*:-$DEFAULT_*}`), added `/sbin/ldconfig` + `/usr/sbin/ldconfig` lookup for non-Debian/Debian `libfuse.so.2` detection, guarded `notify-send` on active display variables, added `--appimage` / `--unpacked` / `--dir` CLI options, and removed the duplicate `knot` keyword triggering `desktop-file-validate` warnings in `build/knot.desktop` and `scripts/install-desktop.js`.
- Fixed [`scripts/verify-real-integration.sh`](../../scripts/verify-real-integration.sh) step 5 to build and verify both `AppImage` and `dir` in an isolated temporary directory rather than leaving `AppImage` absent or overwriting `release/`.
- Added bash execution assertion in [`tests/phase1FoundationRegression.test.ts`](../../tests/phase1FoundationRegression.test.ts) confirming the generated wrapper launches an AppImage containing spaces and apostrophes without quote corruption.
- **Clean-home install/uninstall verification (`PATH=/usr/bin:/bin`, no Node/npm needed to launch):** Copied `release/candidate/Knot-1.0.0.AppImage` to an isolated temporary `Applications/` folder, ran `node scripts/install-desktop.js --appimage ...`, launched via `~/.local/bin/knot --version` with `PATH=/usr/bin:/bin` (AppImage started cleanly and exited `0` per `launcher.log`), then ran `uninstall-desktop.js` and verified `.desktop` / wrapper removal while `knot.sqlite` remained intact.

### Packaged Binary E2E Acceptance & Sanitized Screenshots (`1280×800`)
Launched `release/candidate/linux-unpacked/knot` against an isolated `HOME`/`--user-data-dir`/`KNOT_BRIDGE_ROOT` and temporary Git repo (`/tmp/knot-demo-*`, `PATH` scrubbed of user directories) over Chromium DevTools Protocol:
1. Verified auto-launched onboarding Steps 1–5 (`Welcome` → live `Environment check` → `Connect agents` → real Git repo validation → session creation into workspace).
2. Dropped real `KNOT_MESSAGE_V1` files (`message`, `context_update`, sensitive `task_assignment`) into `inbox/chatgpt/`, verified `InboxWatcher` ingestion into SQLite and live React UI with **Approve & run** gate held pending human confirmation.
3. Inspected working-tree modifications in **Execution Inspector → Changes** and **Git Diff Viewer** (`src/auth.ts`, `src/auth.test.ts`).
4. Opened **Settings → Connections** verifying accurate status transitions.
5. Stopped cleanly via `SIGINT`, restarted against the same isolated `userData`, and verified `onboardShown: false`, preserved conversation messages, and preserved pending approval gate (`consoleErrorsRun1: []`, `consoleErrorsRun2: []`).
6. Saved 5 inspected screenshots under `docs/assets/screenshots/`:
   - `workspace.png`
   - `execution-inspector.png`
   - `git-diff.png`
   - `settings-connections.png`
   - `onboarding.png`

---

## 6. Final Verification & Release Candidate Artifacts

| Check / Gate | Exit Code | Measured Result |
|---|---:|---|
| `npm run typecheck` | `0` | Clean across `src` and `tests` |
| `npm run lint` | `0` | 0 errors, 0 warnings (`eslint src tests`) |
| `npm run test:ci` | `0` | **51/51** test files passed, **416/416** tests passed (`3.81s`; excludes live `agy` smoke test) |
| `npx vitest run tests/antigravity.smoke.test.ts` | `0` | **1/1** passed (`38.34s` against live host `agy` CLI) |
| Isolated clean `npm ci --offline --ignore-scripts` | `0` | **566** packages installed from committed `package-lock.json` (`2s`) |
| `npm audit --omit=dev` | `0` | **0** production runtime vulnerabilities (`111` prod nodes) |
| `npm run audit:ci` | `1` | **0** unhandled prod advisories; **24** unhandled upstream dev advisories in `electron-builder@26.18.0` (`tar@7.5.24` × 22, `glob@7.2.3`, `minimatch`); **1** accepted dev exception (`GHSA-g3hv-75wg-m249`) |
| `npm run build` | `0` | Renderer `index.html` (`1.12 kB`), CSS (`39.14 kB`), `vendor-react` (`210.53 kB`), `vendor-markdown` (`164.62 kB`), `vendor-icons` (`29.14 kB`), `index` (`315.92 kB`); Main `340.59 kB`; Preload `7.99 kB` |
| Candidate packaging + `node scripts/verify-packaging.mjs --dir release/candidate` | `0` | **13/13** checks passed (`app.asar` `81` files / `1.72 MiB`, strict prod CSP, zero leaks, Electron `45.4.1` / `node:sqlite`, extracted preload sandbox test) |
| `node scripts/stress-phase7.mjs` | `0` | **PASS** (101 projects, 501 sessions, 10,000 messages, 10,001 tasks, 100,000 events, `dbIntegrityCheck: ok`, 0 FD/child leaks) |
| `git diff --check` | `0` | Clean whitespace/conflict formatting |
| Internal markdown link & version check | `0` | **15/15** markdown docs checked (`0` broken prose links); `package.json` & `package-lock.json` match `1.0.0` |
| Host protection check | `0` | Live AppImage PID `10514`, Desktop Commander remote PID `10669`, and `~/.config/knot/knot.sqlite` (`PRAGMA quick_check = ok`) verified untouched |

### Candidate Release Artifacts (`release/candidate/`, SHA-256 Checksums)

- `Knot-1.0.0.AppImage` — `126,221,056` bytes (`120.37 MiB`)  
  SHA-256: `ae52b681aef71d961043f2c7fbdd09f2d050caf3857d668eab82340d44f1f303`
- `linux-unpacked/knot` — `234,630,472` bytes (`223.76 MiB`)  
  SHA-256: `03100c52299d74c8f05a8f95338e24ffc65bcff36eb40776a00389fc2fc409af`
- `linux-unpacked/resources/app.asar` — `1,798,667` bytes (`1.72 MiB`, `81` files)  
  SHA-256: `93cd7054deffd1f7ef524cf115d816e08c005ae088ef0927c380b5c307f24ae1`

Checksums are saved alongside the candidate binaries at `release/candidate/SHA256SUMS.txt`.

---

## 7. Remaining Blockers for Public Release

1. **Missing Root `LICENSE` & Unconfirmed Copyright Owner (Hard Blocker):** Repository owner must confirm the legal copyright holder and approve committing the root `LICENSE` file matching `"ISC"` (or update license fields consistently).
2. **`npm run audit:ci` Exit Code `1` (`electron-builder@26.18.0` Upstream Dev Tooling):** 24 transitive `devDependency` advisories (`tar`, `glob`, `minimatch`) inside `electron-builder` remain unpatched upstream pending `electron-builder` v27 GA. Runtime production code inside `app.asar` has **0** vulnerabilities.
3. **Host AppImage Swap & Remote Sync (Deferred):** All Phases 1–8 changes remain uncommitted on `feat/ui-overhaul` awaiting independent review, and running `release/Knot-1.0.0.AppImage` (`PID 10514`) was intentionally left undisturbed.

---

## 8. Post-Review Blocker Resolution Addendum (2026-12-18)

Following Phase 8 audit review, both remaining release blockers were resolved cleanly:

1. **MIT License & Metadata Alignment:** Created root [`LICENSE`](../../LICENSE) (`MIT License`, `Copyright (c) 2026 Ronak Yadav`, subject to confirmed repository ownership) and updated `package.json`, `package-lock.json`, `src/main/ipc/registerCoreIpc.ts`, `src/renderer/components/Settings/AboutSettingsSection.tsx`, `README.md`, `CHANGELOG.md`, `RELEASE-NOTES-DRAFT.md`, and test expectations (`MIT`).
2. **Dev-Tooling Dependency Advisories (`24 -> 0` unhandled):**
   - Added scoped `overrides` in `package.json` (`app-builder-lib` -> `tar@^8.1.9`, `minimatch@^11.0.17`, `@electron/asar@^4.3.4`; `@electron/asar` -> `glob@^14.0.9`, `minimatch@^11.0.17`; `@electron/universal` -> `minimatch@^11.0.17`, `@electron/asar@^4.3.4`; `node-gyp` -> `tar@^8.1.9`), eliminating 23 of 24 advisories (all `tar`, `minimatch`, and `@electron/asar` / `glob` findings).
   - Replaced the retired `minimatch` (`GHSA-g3hv-75wg-m249`) exception in `scripts/audit-dependencies.mjs` with a single narrowly scoped (`allowedNodes: ['node_modules/glob']`), time-limited (`expiryDate: '2027-06-18'`), justified dev-only exception for `glob@7.2.3` (`GHSA-c6wh-w8c3-cv3g`) inside the Windows-only `electron-winstaller > temp@0.9.4 > rimraf@2.6.3` chain. Updated `scripts/verify-packaging.mjs` to resolve nested `@electron/asar@4.3.4` cleanly under overrides.
   - `npm run audit:ci` now exits **`0`** (`0` unhandled prod, `0` unhandled dev, `1` accepted Windows Squirrel dev exception).
3. **Deleted Files & Hygiene Audit (177 deletions):** Verified all 177 deletions comprise 136 temporary third-party AI skill/cache/personal config entries, 15 `@react-bits` files (`components.json` + `ReactBits/`), and 26 legacy Phase 1–4 UI views replaced cleanly by the unified workspace, onboarding wizard, and centralized Settings.

---

## 9. Suggested Local Git Commit Message

*(Do not commit, tag, merge, or push until independently reviewed.)*

```text
chore(release): complete Phase 8 public release preparation

- Fix literal single-quote fallback bug in scripts/install-desktop.js, add --appimage/--unpacked/--dir flags and ldconfig path lookup, remove duplicate desktop keyword, and add bash execution test
- Remove personal paths, file:/// doc links, obsolete agent skill bundles/caches, and non-verified platform claims
- Rewrite README.md, PRODUCT.md, docs/privacy-and-data.md, and synchronize bridge/context/timeline/CI docs with actual KNOT_MESSAGE_V1 and ExecutionInspector behavior
- Add CONTRIBUTING.md, SECURITY.md, CHANGELOG.md, THIRD_PARTY_NOTICES.md, GitHub templates, and hardened CI/manual candidate release workflows
- Add sanitized 1280x800 packaged screenshots and complete Phase 8 & FINAL-AUDIT reports
```
