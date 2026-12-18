# Knot — Phase 2/8: Functional Completeness Report

**Date:** 2026-12-17  
**Branch:** `feat/ui-overhaul` (uncommitted working tree combining Phase 1 and Phase 2 changes for independent review)  
**Repository:** `/home/roonakyadav/Projects/knot`

> [!NOTE]
> Phase 1 changes remain uncommitted in the working tree as requested. This report records Phase 2 audit findings, defect fixes, real vs. stubbed integration evidence, and remaining limitations.

---

## 1. Complete Feature Inventory & Verification Status

Every existing subsystem and feature is classified as **`working`**, **`broken`**, **`incomplete`**, or **`unverified`**.

| Subsystem | Feature | Status | Verification Evidence |
| :--- | :--- | :--- | :--- |
| **Application Lifecycle** | First launch & SQLite v8 schema creation | `working` | Isolated packaged Electron smoke (`knot.sqlite`, `integrity_check: ok`, `journal_mode: wal`, schema v8) |
| | Single-instance lock (`requestSingleInstanceLock`) | `unverified` | Code inspected in `src/main/index.ts`; second-instance launch not tested against user instance to avoid interfering with running AppImage (PID `10514`) |
| | Graceful shutdown & zero orphan children | `working` | Isolated Electron smoke exited `code: 0, signal: null` on `SIGINT`; `tests/subprocessLifecycle.test.ts` passed |
| | Startup failure error page (`getErrorHtml`) | `working` | Code audited & HTML-escaped in Phase 1; unit-covered in Phase 1 regression tests |
| | Window resizing & auto-collapse sidebar | `working` | `tests/responsiveDesktopLayout.test.tsx` passed (1920↔960px) |
| | Keyboard shortcuts (`1`/`2`/`3`, `Ctrl+B`, `Ctrl+Enter`, `Esc`, `?`) | `working` | `tests/keyboardShortcuts.test.tsx` passed; typing-target guard verified |
| **Projects & Sessions** | Create, list, select, archive/unarchive projects | `working` | `tests/projectSession.test.ts`, `tests/phase2CoreWorkflow.test.ts`, `ProjectList`/`ProjectDetail` |
| | Edit project metadata (name/path/remote) | `incomplete` | Backend & IPC `projects:update` exist and work; no UI edit form wired in `ProjectDetail.tsx` |
| | Trust policy configuration (`approval_required` / `trusted`) | `working` | `SecurityModal.tsx` calls `projects.updateTrustPolicy`; verified by `securityRegressionUI.test.tsx` and `phase2CoreWorkflow.test.ts` |
| | Local directory browser (`projects:selectDirectory`) | `working` | IPC audited; modal error feedback added in `CollaborationWorkspace.tsx` |
| | Create, switch, pause, resume, complete, archive sessions | `working` | `tests/projectSession.test.ts`, `ProjectDetail.tsx`, `SessionDetail.tsx` |
| | Rename session title | `incomplete` | Backend & IPC `sessions:updateTitle` exist; no UI rename control wired in `SessionDetail.tsx` |
| | Dynamic active repo pill in top bar | `working` | Fixed hardcoded `axonel/knot`; verified in `phase2FunctionalRegression.test.tsx` and `tests/ui.test.tsx` |
| **Desktop Commander** | Start / stop / status / diagnostic logs | `working` | `tests/desktopCommanderManager.test.ts` + `ProcessManager` deadlock fix verified in `phase2FunctionalRegression.test.tsx` |
| | Pairing required / unverified / verified status accuracy | `working` | Fixed `deriveDesktopCommanderHealth` to distinguish `Pairing Required`, `Unverified`, and verified `Running` |
| | Credential/token redaction in logs | `working` | Phase 1 `logSanitizer.ts` + `tests/security.test.ts` + `tests/phase1FoundationRegression.test.ts` |
| | Live remote pairing with ChatGPT cloud over active DC | `unverified` | Active DC remote process (PID `10669`) was intentionally left untouched; live end-to-end ChatGPT cloud write not triggered |
| **Antigravity Integration** | Host `agy` CLI detection & readiness | `working` | Detected `/home/roonakyadav/.local/bin/agy` (`1.5.32`) |
| | Real CLI session start, prompt streaming, SQLite persistence & bridge outbox publish | `working` | Real live smoke test `tests/antigravity.smoke.test.ts` **PASSED** (39.7s, exit `0`) |
| | Mode selection, interrupt, stop, resume | `working` | `tests/antigravity.test.ts` & `AntigravityWorkspace.tsx`; mode allowlist hardened in Phase 1 |
| | Session-scoped live event tracking & tool status display | `working` | Fixed `useSystemStatus.tsx` & `AntigravityWorkspace.tsx` & `ConversationTimeline.tsx` |
| | Prompt preservation on send failure | `working` | Fixed `Composer.tsx` + `AntigravityWorkspace.tsx`; verified in `phase2FunctionalRegression.test.tsx` |
| **ChatGPT Bridge** | Bridge workspace initialization & directory isolation | `working` | Fixed `bridgeService.getStatus()` cross-project lookup; verified in `phase2CoreWorkflow.test.ts` |
| | Handshake challenge & response round-trip | `working` | Verified via real filesystem bridge + `InboxWatcher` in `phase2CoreWorkflow.test.ts` |
| | Bidirectional message delivery & single-writer `conversation.md` | `working` | Verified in `phase2CoreWorkflow.test.ts` & `liveBridgeIntegration.test.ts` |
| | Outbound message filter consistency | `working` | Fixed `BridgeMessagesPanel.tsx` to include `antigravity` messages matching `Outbound (N)` |
| | Duplicate message prevention & malformed message rejection | `working` | Verified in `phase2CoreWorkflow.test.ts` (duplicate task deduplicated; malformed file rejected) |
| | `context-created` / `context-conflict` typed events | `working` | Added to `BridgeEventType`; removed `as any` casts in `bridgeService.ts` |
| | Rejected events persistence across app restarts | `incomplete` | `BridgeMessagesPanel` `"Rejected"` tab reads in-memory `recentEvents` only (resets on reload/session switch) |
| **Collaboration Workspace** | Shared conversation feed & activity panel | `working` | Fixed `ChatGptActivityPanel` to include `chatgpt_verification`; scoped bridge event listeners by `sessionId` |
| | Task ingestion, approval policy, queue, dispatch, cancel, retry, result publication | `working` | Verified end-to-end in `phase2CoreWorkflow.test.ts` (real SQLite/Bridge/Orchestrator, stubbed executor) |
| | Hash-bound tampering protection & revocation | `working` | Fixed illegal `running -> awaiting_approval` revocation transition in `TaskDispatcher.ts` |
| | `interrupted` / `needs_attention` badges & Retry on `interrupted` | `working` | Fixed `AntigravityExecutionPanel.tsx` & `StatusPill.tsx` |
| | Undo countdown banner (`cancel` / `reject`) | `working` | Fixed stale `activeSessionTasks` closure via `tasksBySessionRef` in `CollaborationWorkspace.tsx` |
| | Legal task state action gating in `SessionDetail` | `working` | Fixed `SessionDetail.tsx` using `canTransitionTask` + approval check |
| | Vault unresolved conflict badge count | `working` | Fixed `CollaborationWorkspace.tsx` passing `project.id` instead of `session.id` |
| | Archived project list consistency across views | `incomplete` | `CollaborationWorkspace` lists active projects (`includeArchived=false`), whereas `AntigravityWorkspace` and `BridgeManager` pass `true` intentionally so historical sessions remain inspectable |
| **Context Vault** | Create, edit, archive/restore, revisions & diff view | `working` | Verified in `tests/contextRepository.test.ts` & `phase2CoreWorkflow.test.ts` |
| | Conflict detection & resolution | `working` | Added cross-project session validation, non-empty category validation on update, and `changes === 0` check on `resolveConflict` |
| | Live bridge event refresh & empty-state revision reset | `working` | Fixed `ContextVaultPanel.tsx` subscriptions, revision reset, and error banner |
| | Context manifest inspection in UI | `incomplete` | Backend `context:getManifest` works and syncs to bridge files; no standalone manifest viewer in UI |
| **Git Integration** | Repo status, task diff, untracked file diff, binary/sensitive omission | `working` | Verified against real temporary Git repo in `phase2CoreWorkflow.test.ts` & `gitInspectionService.test.ts` |
| | Safe handling when Git repo becomes inaccessible | `working` | Verified in `phase2CoreWorkflow.test.ts` |
| **Timeline & Diagnostics** | Chronological event ordering & attribution | `working` | Fixed `eventRepository.append()` to return `sanitizedData`; deterministic `reconciliationRepository` tie-breaker |
| | Timeline full-text search query | `working` | Fixed crashing SQLite double-quote bug (`COALESCE(data_json, "")` → `COALESCE(data_json, '')`) |
| | 7-stage task trace & Markdown/JSON export | `working` | Fixed `interrupted` / cancelled-awaiting-approval stage statuses in `eventRepository.getTaskTrace()` |
| | Reliability diagnostics & state reconciliation | `working` | Fixed hardcoded `dbVersion=7`, `path=':default:'`, `walMode=true`, `busyTimeout=5000`; now reads real SQLite `PRAGMA`s and `schema_migrations` |
| | Security diagnostics & trust policy copy | `working` | Fixed inaccurate retry approval copy in `SecurityModal.tsx`; removed machine-specific labels in `ReliabilityModal`, `KeyboardShortcutsModal`, `StopProcessModal` |

---

## 2. Confirmed Defects & Root Causes Fixed in Phase 2

### Critical & High-Severity Backend Defects
1. **Crashing Timeline search in Node 24 `node:sqlite`** — [`eventRepository.ts`](file:///home/roonakyadav/Projects/knot/src/main/database/repositories/eventRepository.ts#L308) used double quotes `COALESCE(data_json, "")`, throwing `ERR_SQLITE_ERROR: no such column: ""` on every non-empty `searchQuery`. Fixed to single quotes `''`.
2. **Unsanitized event return payload** — [`eventRepository.ts`](file:///home/roonakyadav/Projects/knot/src/main/database/repositories/eventRepository.ts#L223) returned raw `data.data` instead of `sanitizedData` after persisting the sanitized version. Fixed to return `sanitizedData`.
3. **Incorrect task-trace stage statuses** — [`eventRepository.ts`](file:///home/roonakyadav/Projects/knot/src/main/database/repositories/eventRepository.ts#L515-L558) left cancelled-while-awaiting-approval tasks in `'active'` and `interrupted` tasks in `'pending'`. Fixed to `'skipped'` and `'failed'` respectively.
4. **Cross-project session attachment & silent conflict resolution** — [`contextRepository.ts`](file:///home/roonakyadav/Projects/knot/src/main/database/repositories/contextRepository.ts) did not verify `session.project_id === input.projectId` on `create()`, did not reject empty trimmed `category` on `update()`, and silently succeeded on nonexistent `conflictId` in `resolveConflict()`. All three fixed.
5. **Wrong-project bridge paths after switching projects** — [`bridgeService.ts`](file:///home/roonakyadav/Projects/knot/src/main/bridge/bridgeService.ts#L276-L285) only looked up `sess.projectId` when `!this.activeProjectId`, leaving stale `activeProjectId` pointing at a different project. Now always resolves `sess.projectId` for `targetSessionId`.
6. **Illegal state transition on tampered running task** — [`TaskDispatcher.ts`](file:///home/roonakyadav/Projects/knot/src/main/orchestration/TaskDispatcher.ts#L88-L99) attempted to transition a `running` task directly to `awaiting_approval` when integrity verification failed, throwing `Illegal task transition` and stranding the task in `'running'`. Fixed to transition `'running'` tampered tasks to `'failed'` while revoking approval fields.
7. **Hardcoded reliability diagnostics** — [`reconciliationService.ts`](file:///home/roonakyadav/Projects/knot/src/main/reliability/reconciliationService.ts#L365-L470) initialized `dbVersion = 7` and returned hardcoded `path: ':default:'`, `walMode: true`, and `busyTimeout: 5000`. Now queries real `PRAGMA database_list`, `PRAGMA journal_mode`, `PRAGMA busy_timeout`, and `MAX(version)`.
8. **Missing typed bridge events** — [`types.ts`](file:///home/roonakyadav/Projects/knot/src/shared/types.ts#L472-L486) omitted `'context-created'` and `'context-conflict'`, forcing `as any` casts in `bridgeService.ts`. Added both event types and removed the casts.
9. **Non-deterministic reconciliation ordering** — [`reconciliationRepository.ts`](file:///home/roonakyadav/Projects/knot/src/main/database/repositories/reconciliationRepository.ts#L80-L94) ordered only by `reconciled_at DESC`; added `rowid DESC` tie-breaker.

### Confirmed Renderer / UX / State-Sync Defects
10. **Hardcoded `axonel/knot` repo pill** — [`Header.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Header.tsx) always displayed `axonel/knot` regardless of active project. Added dynamic `activeRepoLabel` and `formatProjectRepoLabel()` in [`useSystemStatus.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/hooks/useSystemStatus.tsx), falling back to `'No Project'`.
11. **Vault conflict badge always `0`** — [`CollaborationWorkspace.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Workspace/CollaborationWorkspace.tsx) passed `selectedSessionRef.current.id` to `context.listConflicts()` (which expects `projectId`), ignored `context-created`/`context-conflict` bridge events, checked a stale `activeSessionTasks` closure inside `useTaskUndoManager`, and swallowed modal/selectSession/undo errors to `console.error`. All fixed with visible inline error banners and `tasksBySessionRef`.
12. **Cross-session & misleading subsystem health** — [`useSystemStatus.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/hooks/useSystemStatus.tsx) accepted `antigravity.onEvent` for any session, didn't refetch on `trackedSessionId` changes, and reported `label: 'Running'` / `dotTone: 'healthy'` even when `connectionVerified === false` or `pairing_required`. Fixed.
13. **Broken `"Verification"` activity filter** — [`ChatGptActivityPanel.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Workspace/ChatGptActivityPanel.tsx) queried only `chatgpt_activity`, omitting `chatgpt_verification`. Updated to `['chatgpt_activity', 'chatgpt_verification']` and scoped bridge event listeners by `sessionId`.
14. **Missing `interrupted`/`needs_attention` task handling & silent errors** — [`AntigravityExecutionPanel.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Workspace/AntigravityExecutionPanel.tsx) showed `'Queued'` for both states, hid `Retry` for `interrupted`, leaked `streamEvents` across session switches, and swallowed approve/retry/undo errors. Fixed with accurate badges, `Retry` support, reset on session change, and visible `role="alert"` error banner.
15. **Button deadlock in Desktop Commander** — [`ProcessManager.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/DesktopCommander/ProcessManager.tsx) kept `actionPending = true` permanently if `stopDesktopCommander()` returned `{ success: true, message: 'Process is already stopped' }` with no `statusChange` event; `handleClearLogs()` also lacked try/catch. Fixed by re-fetching status and clearing `actionPending` when settled.
16. **Mismatched Bridge outbound filter** — [`BridgeMessagesPanel.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Bridge/BridgeMessagesPanel.tsx) counted `m.sender !== 'chatgpt'` in `Outbound (N)` but excluded `antigravity` from the filtered list. Fixed to match.
17. **Double fetch & silent errors in BridgeManager / AntigravityWorkspace / ContextVaultPanel / SharedConversationPanel / ConnectionStatusCard / HandshakeModal / DiagnosticLogs / ProjectManager / ProjectDetail** — Removed redundant initial `sessions.list` fetch in `BridgeManager`, fixed `loadProjects` dependency loop and inaccurate `"Running tool: ..."` label for completed/denied tools in `AntigravityWorkspace`, fixed `Composer` clearing prompt on send failure, fixed `"Thinking..."` badge when only streaming in `ConversationTimeline`, added `bridge.onEvent` subscriptions and revision clearing in `ContextVaultPanel`, cleared `sessionTasks` when `session` is null in `UnifiedTimelinePanel`, and surfaced real error states across all listed views/modals.
18. **Illegal task state buttons & missing `interrupted` pill** — [`SessionDetail.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/ProjectManager/SessionDetail.tsx) showed `Start`/`Complete`/`Fail` buttons even when illegal (`awaiting_approval`); gated with `canTransitionTask` + approval check. Added `'interrupted'` styling in [`StatusPill.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/ProjectManager/StatusPill.tsx).
19. **Hardcoded/inaccurate modal copy** — Removed `v7` / `5000ms` fallback fabrication and `Display: Wayland / Hyprland` in [`ReliabilityModal.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Workspace/ReliabilityModal.tsx), corrected retry approval description in [`SecurityModal.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Workspace/SecurityModal.tsx) to match `TaskQueue.retryTask()`, and removed hardcoded `Omarchy Linux` labels in [`KeyboardShortcutsModal.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Workspace/KeyboardShortcutsModal.tsx) and [`StopProcessModal.tsx`](file:///home/roonakyadav/Projects/knot/src/renderer/components/Safety/StopProcessModal.tsx).

### Existing Test Updated
- [`tests/ui.test.tsx`](file:///home/roonakyadav/Projects/knot/tests/ui.test.tsx#L564): Updated the single assertion that locked in the old hardcoded `'axonel/knot'` header placeholder (when no project existed) to assert `header-repo-pill` shows `'No Project'`.

---

## 3. Regression & Integration Tests Added

1. **[`tests/phase2CoreWorkflow.test.ts`](file:///home/roonakyadav/Projects/knot/tests/phase2CoreWorkflow.test.ts)** (3 comprehensive integration tests, `node` runner):
   - **Real subsystems exercised:** SQLite (`node:sqlite` + all 8 migrations), temporary Git repo (`git init` + `GitService`), real filesystem bridge + `InboxWatcher` + `BridgeService`, real `Orchestrator` + `TaskQueue` + `TaskDispatcher` + `TaskResultPublisher`, real `ReconciliationService`.
   - **Stubbed component (explicitly separated from live smoke):** `StubAntigravityExecutor` replaces only the `agy` CLI subprocess for deterministic completion, failure, crash, and unavailability simulation.
   - Covers all 13 core workflow steps + simulated DB/bridge close-and-reopen restart + all failure scenarios (agent unavailable, worker crash, retry with hash retention, cancel queued task, restart mid-execution → `interrupted`, invalid protocol task rejected, duplicate task deduplicated, destructive command forced to `awaiting_approval` even on `trusted` project, tampered running task safely revoked to `failed`, cross-project context isolation, `bridgeService.getStatus()` cross-project lookup, timeline search SQLite regression, inaccessible Git repo, missing bridge session dir).
2. **[`tests/phase2FunctionalRegression.test.tsx`](file:///home/roonakyadav/Projects/knot/tests/phase2FunctionalRegression.test.tsx)** (11 UI regression tests, `jsdom` runner):
   - Covers dynamic `Header` repo pill, `deriveDesktopCommanderHealth` (`Pairing Required` / `Unverified`), session-scoped `useSystemStatus` + refetch on switch, `CollaborationWorkspace` passing `project.id` to `context.listConflicts`, `ChatGptActivityPanel` dual eventType query, `AntigravityExecutionPanel` badges/Retry/error banner, `ProcessManager` stop deadlock fix, `BridgeMessagesPanel` outbound filter parity, `BridgeManager` single `sessions.list` fetch + error banner, `AntigravityWorkspace` completed-tool label + `Composer` prompt retention on failure, `StatusPill` `interrupted`, `SessionDetail` legal action gating, and modal copy accuracy.

---

## 4. Verification Results & Exact Exit Codes

| Command / Check | Exit Code | Result |
| :--- | :---: | :--- |
| `npm run typecheck` | `0` | Clean TypeScript check across `src` and `tests` |
| `npm run lint` (`eslint src tests`) | `0` | 0 errors, 0 warnings |
| `npm run test:ci` | `0` | **45/45 test files, 411/411 tests passed** (incl. 14 new Phase 2 tests; excludes live `agy` smoke) |
| `npx vitest run tests/antigravity.smoke.test.ts` (**REAL host `agy` 1.5.32**) | `0` | **1/1 passed** in 39.7s — live `agy` streamed `KNOT_ANTIGRAVITY_CONNECTED`, persisted to SQLite, published to bridge outbox |
| `npm run audit:ci` | `1` | **Unresolved upstream blocker (unchanged from Phase 1):** `0` prod unhandled, `1` accepted dev exception (`GHSA-g3hv-75wg-m249`), `24` unhandled dev-only `electron-builder@26.18.0` advisories (`tar@7.5.24` × 22, `glob@7.2.3`, `minimatch`) |
| `npm run build` | `0` | Renderer (`806.76 kB` JS / `67.30 kB` CSS), main (`327.04 kB`), preload (`7.74 kB`) built cleanly |
| `git diff --check` | `0` | Zero whitespace/conflict markers |
| Candidate packaging (`release/candidate`, `electron-builder --publish never --linux AppImage dir -c.directories.output=release/candidate`) | `0` | `Knot-1.0.0.AppImage` (`120.39 MiB`), `app.asar` (`1.81 MiB`, 77 files) |
| `node scripts/verify-packaging.mjs --dir release/candidate` | `0` | **13/13 checks passed** (incl. sandboxed preload check from `app.asar` & `node:sqlite`) |
| Isolated Electron smoke (`release/candidate/linux-unpacked/knot --user-data-dir=<temp>`) | `0` | Alive after 6s, `knot.sqlite` created (`integrity_check: ok`, schema `v8`, `journal_mode: wal`), zero JS/app errors, graceful `SIGINT` shutdown (`code: 0, signal: null`) |
| Protected host state check | `0` | PID `10514` (running AppImage) and PID `10669` (Desktop Commander remote) still running; `~/.config/knot/knot.sqlite` intact (`integrity_check: ok`, `wal`, schema `v8`) |

> [!NOTE]
> One non-fatal Chromium/Wayland log line appeared during the isolated Electron smoke test: `'--ozone-platform=wayland' is not compatible with Vulkan. Consider switching to '--ozone-platform=x11' or disabling Vulkan`.

---

## 5. Real vs. Mocked Testing Summary

- **Real integration verified:**
  - Host `agy` CLI (`1.5.32`) end-to-end turn streaming, SQLite persistence, and bridge outbox file creation (`tests/antigravity.smoke.test.ts`).
  - Temporary Git repository (`git init`, `GitService.getRepoStatus`, `GitService.getTaskDiff`).
  - SQLite (`node:sqlite`, all 8 migrations, WAL mode, busy_timeout `5000`, `PRAGMA` diagnostics, close/reopen restart persistence).
  - Filesystem bridge (`BridgeService`, `InboxWatcher`, atomic rename, handshake round-trip, malformed rejection, deduplication, result publication).
  - Packaged Electron `45.4.1` binary launch, DB initialization, and graceful `SIGINT` shutdown in an isolated temporary directory.
- **Mocked / stubbed verification:**
  - `tests/phase2CoreWorkflow.test.ts` uses `StubAntigravityExecutor` for deterministic crash/unavailability/recovery simulation.
  - All UI component tests (`tests/*.test.tsx`) mock `window.knotApi` in `jsdom`.
  - Live ChatGPT cloud → active Desktop Commander Remote write was **not** executed against the user's active session.

---

## 6. Remaining Limitations & Unresolved Blockers

### Unresolved Release Blocker
- **`npm run audit:ci` exits `1`** with `0` production advisories and `24` unhandled dev/build-tooling advisories in `electron-builder@26.18.0` (`tar@7.5.24` × 22, `glob@7.2.3`, `minimatch`). Unchanged from Phase 1; pending upstream `electron-builder` v27 GA.

### Known Non-Blocking Limitations
1. **Project edit & session rename UI missing** — `projects:update` and `sessions:updateTitle` IPC endpoints exist, but UI forms are not wired yet (`incomplete`).
2. **Rejected bridge events are in-memory only** — `BridgeMessagesPanel` `"Rejected"` tab resets on reload or session switch.
3. **No standalone Context Vault manifest viewer in UI** — `context:getManifest` is active for bridge sync only.
4. **Archived project visibility differs intentionally** — `CollaborationWorkspace` lists active projects only, while `AntigravityWorkspace` and `BridgeManager` include archived projects.
5. **Second-instance lock & live Desktop Commander cloud pairing not exercised live** — avoided interfering with active PID `10514` and PID `10669`.
6. **Vite renderer bundle warning** — `dist/renderer/assets/index-*.js` is `806.76 kB` (>500 kB chunk warning; code-splitting deferred).
7. **Chromium Wayland/Vulkan notice** — harmless non-fatal GPU stderr line on this Wayland host.

---

## 7. Suggested Local Git Commit Message

*(Do not commit until independently reviewed.)*

```text
fix(phase-2): resolve functional defects across repos, bridge, orchestration, and renderer

- Fix SQLite double-quote crash in EventRepository.list() searchQuery and return sanitized event payloads
- Fix task trace stage status for cancelled-awaiting-approval and interrupted tasks
- Enforce session-to-project ownership and non-empty category validation in ContextRepository; error on missing conflictId
- Fix BridgeService.getStatus() resolving wrong project paths after switching projects
- Fix TaskDispatcher revocation transition when a running task fails content integrity verification
- Query real SQLite PRAGMAs and schema version in ReconciliationService.getDiagnostics()
- Add context-created/context-conflict to BridgeEventType and remove as-any casts
- Replace hardcoded axonel/knot header pill with dynamic activeRepoLabel and fix Vault conflict badge projectId bug
- Scope useSystemStatus events to trackedSessionId, refetch on switch, and accurately surface Pairing Required / Unverified DC states
- Fix ChatGptActivityPanel verification filter, AntigravityExecutionPanel interrupted/needs_attention badges & error banners, ProcessManager stop deadlock, BridgeMessagesPanel outbound filter, BridgeManager double fetch, Composer prompt retention, SessionDetail legal transitions, and modal copy accuracy
- Add Phase 2 core workflow integration tests and 11 UI functional regression tests
- Document complete feature inventory and verification evidence in docs/release-readiness/PHASE-02.md
```
