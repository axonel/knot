# Knot — Phase 6/8 Release Readiness Report: Secondary Screens & Onboarding

## 1. Executive Summary

Phase 6 unified Knot's remaining secondary workflows, connection controls, agent controls, diagnostics, security policy surfaces, project/session management dialogs, and first-run setup under one cohesive desktop experience aligned with the Phase 4 design system and Phase 5 conversation-first workspace.

Key outcomes:
- Replaced fragmented standalone dashboards (`ProjectManager`, `DesktopCommander/ProcessManager`, `Antigravity/AntigravityWorkspace`, `Bridge/BridgeManager`, `ReliabilityModal`, `SecurityModal`, `DirectoryAccessDiagnostic`) with a single dedicated full-height **Settings** interface (`SettingsView`) featuring an 8-category left rail (`General`, `Agents`, `Connections`, `Projects`, `Appearance`, `Security`, `Diagnostics`, `About`).
- Implemented a persistent, resumable, and skippable 5-step **First-Run Onboarding** wizard (`OnboardingFlow`) backed by new sender-validated main-process IPC checks (`projects:validateDirectory`, `environment:check`, `app:getInfo`).
- Fixed UI bugs caught during visual and test verification, including `<Select>` wrapper sizing/chevron alignment, `AgentsSettingsSection` per-session health derivation, `ConnectionsSettingsSection` in-dialog error reporting, `CollaborationWorkspace` unarchive re-selection and `keydown` listener timing, and project/session rename & edit modals.
- Reverified all static quality gates (`typecheck`, `lint`, `build`, `git diff --check`), all 49 Vitest suites (403/403 tests), isolated Linux AppImage + ASAR packaging verification (`120.37 MiB`), and live Electron rendering across `1024×768`, `1280×800`, `1536×864`, and `1920×1080` with `CONSOLE_ERRORS: []`.

---

## 2. Initial Secondary-Interface Audit

Prior to Phase 6, secondary user journeys remained split across incompatible patterns:
1. **Fragmented Settings & Legacy Dashboards:** `SettingsView` rendered four standalone legacy dashboard modules (`Projects`, `Antigravity`, `Desktop Commander`, `ChatGPT Bridge`) alongside separate header-era modal components (`ReliabilityModal`, `SecurityModal`, `DirectoryAccessDiagnostic`) with redundant telemetry cards and nested borders.
2. **Missing First-Run Experience:** Clean installations landed on an empty project list with no prerequisite verification (`git`, `npx`, bridge write permissions, Antigravity CLI readiness), no guided directory validation, and no first-session flow.
3. **Scattered & Incomplete Management Controls:** Renaming sessions, editing existing project paths, restoring archived projects with immediate workspace selection, and configuring persisted appearance/composer preferences were either missing from the workspace sidebar/modals or split across separate views.
4. **Inconsistent Copy & Component Geometry:** Modal headings (`Confirm Process Termination`), static architecture blurbs, and `<Select>` inner-vs-wrapper `w-full` width mismatches visually separated chevrons from select boxes in wide settings rows.

---

## 3. Backend, Preload & Persistence Additions

### New Sender-Validated IPC Channels (`src/main/ipc/registerCoreIpc.ts` + `src/preload/index.ts` + `src/shared/types.ts`)
Total explicitly validated `ipcMain.handle` registrations increased cleanly from **68** to **71**, all invoking `validateIpcSender(ctx, event)` at entry:
1. `projects:validateDirectory`: Validates local directory existence, directory type, read access, Git worktree status, branch name (with `symbolic-ref --short HEAD` fallback for freshly initialized repositories), and `origin` remote via async `execFile` (`shell: false`, 2000ms timeout), rejecting NUL bytes and files.
2. `environment:check`: Evaluates live local prerequisites cleanly distinguishing **Required** (`os`, writable bridge workspace directory) from **Optional** capabilities (`git`, `npx`, Desktop Commander connectivity, Antigravity CLI readiness).
3. `app:getInfo`: Reports real Electron, Chromium, Node.js, SQLite engine version (`SELECT sqlite_version()`), platform/architecture, license (`ISC`), database path, and bridge root without fabricated runtime metadata.

### Persisted Application Preferences (`src/renderer/hooks/useAppPreferences.ts` + `src/renderer/styles/index.css`)
- Persists `defaultRecipient` (`chatgpt` | `antigravity`), `confirmBeforeStoppingAgents`, `density` (`comfortable` | `compact`), `fontScale` (`default` | `large`), `reducedMotion` (`system` | `reduce`), `onboardingCompleted`, and `onboardingStep`.
- Applies `data-density`, `data-font-scale`, and `.reduce-motion` live onto `document.documentElement` with CSS custom property spacing and motion-suppression rules.

---

## 4. First-Run Onboarding Workflow (`src/renderer/components/Onboarding/OnboardingFlow.tsx`)

- **Auto-trigger rule:** Activates automatically on clean installations (`hasLoadedProjects && projects.length === 0 && !preferences.onboardingCompleted && !hasStoredOnboardingDecision() && window.knotApi?.environment?.check`). Returning installations with existing projects automatically bypass onboarding and mark setup complete without disrupting existing user data.
- **5-Step Guided Flow:**
  1. **Welcome:** Plain-language overview of Knot's local workspace and approval boundaries; **Skip setup** or **Skip for now** available immediately.
  2. **Environment check:** Live `environment:check` inspection separating required checks (`Operating system`, `Workspace folder permissions`) from optional capabilities (`Git CLI`, `Node.js / npx`, `Desktop Commander connection`, `Antigravity CLI`) with neutral requirement pills and one-click re-check.
  3. **Connect agents:** Start Desktop Commander or probe Antigravity CLI readiness via `antigravity.detect()`, with optional **Configure later** progression so partial setups are never blocked.
  4. **Open a project:** Native directory picker or path input validated on blur/continue via `projects:validateDirectory`, surfacing explicit errors on missing/non-directory paths and Git branch confirmation on repositories before creating the project.
  5. **Start session:** Creates the initial session and transitions directly into `ConversationStream`.
- **Resumable & Replayable:** `onboardingStep` persists in `localStorage` across restarts/remounts, and users can re-run setup anytime from **Settings → General → Open setup guide**.

---

## 5. Centralized Settings Architecture (`src/renderer/components/Settings/`)

Dedicated full-height view (`<- Settings` return action + `x` close button + `Esc` dismissal) replacing competing workspace headers while active:

| Section | Component | Scope & Capabilities |
|---|---|---|
| **General** | `GeneralSettingsSection.tsx` | Default composer recipient, confirm-before-stopping-agent toggle, setup guide launcher, keyboard shortcuts dialog trigger. |
| **Agents** | `AgentsSettingsSection.tsx` | Unified Antigravity CLI (`Check CLI`, `Start worker`, `Stop agent`, `Interrupt`, `Resume`, execution mode selector, login guidance chip `agy`, collapsible `Advanced details`) and ChatGPT status/navigation using per-section `deriveAntigravityHealth(status)`. |
| **Connections** | `ConnectionsSettingsSection.tsx` | Divided row layout (`Desktop Commander`, `ChatGPT Bridge`, `Antigravity`) matching the target UI; accurate `Stopped` / `Starting` / `Running — unverified` / `Pairing required` / `Connected` / `Failed` distinction; in-modal error reporting (`dialogError`) for Bridge verification challenges and prompt copying; collapsible `Advanced connection diagnostics` (`bridgeRoot`, `Open folder`, `Copy JSON` for `allowedDirectories`, watched session count, PID, Diagnostics link). |
| **Projects** | `ProjectsSettingsSection.tsx` | Project expand/collapse tree, `Show archived` toggle, `+ New project`, `Edit project`, `Archive` / `Restore`, `+ New session`, session `Rename`, `Pause`, `Resume`, `Complete`, and `Archive`. |
| **Appearance** | `AppearanceSettingsSection.tsx` | Interface density (`Comfortable` / `Compact`), text scaling (`Standard (13px)` / `Large (14px)`), motion preference, default sidebar visibility, default inspector visibility, and layout reset. |
| **Security** | `SecuritySettingsSection.tsx` | Live `security.getDiagnostics` breakdown covering project trust policy (with confirmation modal before enabling `trusted` routine auto-approvals), native agent CLI permission preservation, symlink/traversal containment, content-hash approval binding, and process sandbox isolation. |
| **Diagnostics** | `DiagnosticsSettingsSection.tsx` | Runtime health + SQLite WAL status, manual `Run recovery check` (`reconcile()`), redacted Desktop Commander log viewer (`All` / `Output` / `Errors` / `System`, copy, clear), copyable diagnostics summary bundle, and collapsible raw JSON report. |
| **About** | `AboutSettingsSection.tsx` | Accurate version, `ISC` license, repository link, Electron/Node/Chromium/SQLite runtime details, platform/arch, local database chip, and dependency acknowledgments. |

---

## 6. Secondary Interactions, Language & Visual Bug Fixes

- **Workspace Sidebar & Modals (`UnifiedSidebar.tsx`, `WorkspaceModals.tsx`, `CollaborationWorkspace.tsx`):**
  - Added hover/focus `Edit project` action on projects and per-session action menu (`Rename session`, `Pause` / `Resume` / `Complete`, `Archive session`) in `UnifiedSidebar`.
  - Standardized `NewProjectModal` (with inline `validateDirectory` feedback), `EditProjectModal`, `RenameSessionModal`, and `ConfirmActionModal` onto reusable `Dialog` / `Input` / `Button` / `ErrorBanner` primitives.
  - Restored automatic active-project re-selection when unarchiving the sole project (`handleUnarchiveProject`).
  - Eliminated a listener re-attachment race in `CollaborationWorkspace` global shortcuts by stabilizing `window.addEventListener('keydown', ...)` through `keydownHandlerRef`.
- **Secondary Inspector & Modal Cleanup (`StopProcessModal.tsx`, `ContextVaultPanel.tsx`, `ContextVaultModals.tsx`, `ContextRevisionViews.tsx`, `GitDiffViewer.tsx`, `UnifiedTimelinePanel.tsx`):**
  - Replaced verbose labels (`Confirm Process Termination` -> `Confirm process stop`), kept neutral surfaces and semantic tokens, and aligned `DiagnosticsSettingsSection` top-right actions alongside the section title.
- **`Select` Component Alignment Fix (`src/renderer/components/ui/Input.tsx`):**
  - Fixed the `Select` chevron floating far from fixed-width `<Select>` inputs inside flex rows by introducing `containerClassName` on the outer `relative inline-flex` wrapper across `GeneralSettingsSection`, `AgentsSettingsSection`, and `AppearanceSettingsSection`.

---

## 7. Removed Legacy Interfaces

Zero remaining runtime callers were verified via `rg` prior to removal, and all functional/security test assertions were migrated to Phase 6 components:
- `src/renderer/components/ProjectManager/` (`ProjectManager.tsx`, `ProjectList.tsx`, `ProjectDetail.tsx`, `SessionDetail.tsx`, `StatusPill.tsx`)
- `src/renderer/components/DesktopCommander/` (`ProcessManager.tsx`, `DiagnosticLogs.tsx`, `StatusBadge.tsx`) & `src/renderer/components/DesktopCommanderLogo.tsx`
- `src/renderer/components/Antigravity/` (`AntigravityWorkspace.tsx`, `AgentStatusCard.tsx`, `Composer.tsx`, `ConversationTimeline.tsx`)
- `src/renderer/components/Bridge/` (`BridgeManager.tsx`, `BridgeMessagesPanel.tsx`, `ConnectionStatusCard.tsx`, `HandshakeModal.tsx`)
- `src/renderer/components/Workspace/DirectoryAccessDiagnostic.tsx`, `ReliabilityModal.tsx`, `SecurityModal.tsx`

---

## 8. Runtime & Visual Verification Summary

Executed isolated headless Chromium/Electron verification (`--ozone-platform=x11 --no-sandbox` with isolated `app.setPath('userData', tmpUserData)`):
- **New-User Flow:** Auto-launched Step 1 (`Welcome`), executed live prerequisite check (`Environment`), inspected `Connect agents`, validated local project folder with branch confirmation (`Open a project`), created initial session (`Start a session`), and entered `ConversationStream` (`NEW_USER_COMPLETED_INTO_WORKSPACE: true`).
- **Returning-User Flow & Responsive Viewports:** Verified `Settings -> Connections` at `1024×768`, `1280×800`, `1536×864`, and `1920×1080`, all 8 settings panels (`General`, `Agents`, `Connections`, `Projects`, `Appearance`, `Security`, `Diagnostics`, `About`), `Edit project` dialog, and open `GitDiffViewer` modal (`Changes` -> `Diff`) with `CONSOLE_ERRORS: []`.
- Visual inspection of rendered screenshots confirmed:
  - Pixel-accurate `Select` chevrons inside controls, uniform top-right button alignment on `Diagnostics`, neutral `Required`/`Optional` environment badges, flat 1px dividers, semantic green/amber/red status dots, and orange `#FF6E42` active/brand restraint matching `docs/UI_DESIGN_SYSTEM.md`.

### Captured Runtime Screenshots
All captures verified in `.gemini/antigravity/brain/ad79dda0-f470-4c5a-9289-f07db0182ffb/screenshots/`:
- `phase6-onboarding-welcome-1280x800.png`
- `phase6-onboarding-env-1280x800.png`
- `phase6-onboarding-agents-1280x800.png`
- `phase6-onboarding-project-1280x800.png`
- `phase6-onboarding-session-1280x800.png`
- `phase6-settings-connections-1280x800.png`
- `phase6-settings-1024x768.png`, `phase6-settings-1536x864.png`, `phase6-settings-1920x1080.png`
- `phase6-settings-general-1280x800.png`, `phase6-settings-agents-1280x800.png`, `phase6-settings-projects-1280x800.png`, `phase6-settings-appearance-1280x800.png`, `phase6-settings-security-1280x800.png`, `phase6-settings-diagnostics-1280x800.png`, `phase6-settings-about-1280x800.png`
- `phase6-edit-project-modal-1280x800.png`
- `phase6-git-diff-viewer-1280x800.png`

---

## 9. Engineering Verification Results

| Gate / Command | Exit Code | Scope & Result |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | `0` | Clean across `src/` and `tests/`. |
| `npm run lint` (`eslint src tests`) | `0` | Zero warnings, zero errors. |
| `npm run test:ci` | `0` | **49 / 49** test files passed, **403 / 403** tests passed (`antigravity.smoke.test.ts` excluded by default CI script as host-binary integration). |
| `npm run build` | `0` | Renderer (`dist/renderer/assets/index-BB1ia7Eb.js` `718.99 kB` JS / `39.14 kB` CSS), Main (`330.70 kB`), Preload (`7.99 kB` CJS). |
| `git diff --check` | `0` | Zero whitespace/conflict markers. |
| Isolated Candidate AppImage + `verify-packaging.mjs` | `0` | `Knot-1.0.0.AppImage` (`120.37 MiB`), `app.asar` (`1.70 MiB`, 77 files), Electron `45.4.1` / Node `24.22.3` + `node:sqlite` verified, sandboxed preload `window.knotApi` round-trip verified, zero leaked files. |
| `npm run audit:ci` (`node scripts/audit-dependencies.mjs`) | `1` | **0** production runtime advisories; **24** unhandled dev/build-tooling advisories (`glob`, `minimatch`, `tar` transitive dev dependencies) + **1** documented exception (`minimatch` `GHSA-g3hv-75wg-m249`). |
| Live Protected Environment Verification | N/A | Host processes PID `10514` (`release/Knot-1.0.0.AppImage`) and PID `10669` (`desktop-commander@latest remote`) untouched; `~/.config/knot/knot.sqlite` intact (`integrity_check: ok`, `journal_mode: wal`). |

---

## 10. New & Updated Test Coverage

- **Added `tests/phase6CoreIpc.test.ts` (3 tests, Node):** Tests real `registerCoreIpc` handlers (`projects:validateDirectory`, `app:getInfo`, `environment:check`) against temporary Git repositories, non-git directories, regular files, missing paths, null-byte rejection, SQLite version reporting, and unauthorized sender frame rejection.
- **Added `tests/phase6OnboardingAndSettings.test.tsx` (4 tests, jsdom):** End-to-end onboarding progression with invalid vs valid directory feedback, step persistence/resumption across remount, `Skip setup` and replay from Settings, returning-user bypass + preference persistence (`density`, `fontScale`, `reducedMotion`, `defaultRecipient`, `confirmBeforeStoppingAgents`), `Ctrl+,` / `Esc` navigation, session rename, project edit/archive/restore, security trust confirmation, and diagnostics reconciliation + clipboard bundle export.
- **Updated/Migrated Tests:** `tests/desktopCommanderRedesign.test.tsx`, `tests/chatgptBridgeRedesign.test.tsx`, `tests/secondaryViewsOverhaul.test.tsx`, `tests/systemStatus.test.tsx`, `tests/phase2FunctionalRegression.test.tsx`, `tests/ui.test.tsx`, `tests/uiPrimitives.test.tsx`, `tests/applicationFreezeAndLifecycleRegression.test.tsx`, `tests/phase1FoundationRegression.test.ts` (updated expected sender-validated IPC handler count from 68 to 71).

---

## 11. Documentation Updated

- `docs/UI_DESIGN_SYSTEM.md`
- `docs/orchestration-architecture.md`
- `docs/reliability-and-recovery.md`
- `PRODUCT.md`
- `README.md`
- `docs/release-readiness/PHASE-06.md`

---

## 12. Remaining Limitations & Blockers

1. **Upstream Dev-Tooling Audit Findings (Exit 1 in `npm run audit:ci`):** 24 dev/packaging-only advisories (`tar`, `glob`, `minimatch` inside `electron-builder` / tooling trees) remain unresolved upstream without breaking `electron-builder` major compatibility; production runtime advisories remain `0`.
2. **Real Host `agy` Interactive Turn Coverage:** Live hardware test of `tests/antigravity.smoke.test.ts` remains excluded in `npm run test:ci` and requires local `agy` authentication; onboarding/settings verification used real Node/SQLite/Git IPC handlers for filesystem & environment checks and deterministic Electron preload harness fixtures for live UI state transitions.
3. **Renderer Chunk Size Advisory:** Vite reports the main renderer bundle at `718.99 kB` (`> 500 kB`), left for build-optimization work in Phase 7/8 rather than adding code-splitting complexity during Phase 6.

---

## 13. Suggested Local Git Commit Message

```text
feat(ui): complete Phase 6 onboarding, centralized settings, and legacy cleanup

- Add sender-validated projects:validateDirectory, environment:check, and app:getInfo IPCs
- Implement resumable 5-step first-run OnboardingFlow and persistent app preferences
- Consolidate Agent, Connection, Project, Appearance, Security, Diagnostics, and About views into SettingsView
- Add sidebar project editing, session renaming/status actions, and standardized workspace modals
- Fix Select chevron container sizing, Diagnostics header alignment, and keydown listener race
- Remove superseded standalone dashboards and migrate regression coverage to Phase 6 suites
```
