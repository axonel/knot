# Knot Release Readiness — Phase 3/8: Architecture & Code Cleanup

**Date:** 2026-12-17  
**Branch:** `feat/ui-overhaul` (uncommitted alongside Phase 1 & Phase 2 for independent review)  
**Scope:** Dead-code removal, oversized module decomposition, architectural boundary verification, single-source helper consolidation, and structural readiness for Phase 4 UI redesign (no visual redesign performed).

---

## 1. Initial Architectural Findings

Pre-Phase-3 audit measured against the Phase 2 baseline:

- **Source size:** `121` files, `35,532` lines (`src/**/*.{ts,tsx,css}`).
- **Decorative bloat & dead assets:**
  - `src/renderer/components/ReactBits/` contained `14` files (`~276 KB`, including unused `Dock.tsx` 1,235 lines, `Particles.tsx` 957, `ElectricBorder.tsx` 850, `Waves.tsx` 782, `TiltedCard.tsx` 693).
  - `components.json` existed solely for `@react-bits`.
  - Decorative `<Magnet>`, `<CountUp>`, and `<SpotlightCard>` wrappers remained in `UndoNotificationBanner.tsx`, `ContextVaultPanel.tsx`, and `UnifiedTimelinePanel.tsx`.
  - Dead `@keyframes shiny-text` and `.animate-shiny-text` CSS remained in `src/renderer/styles/index.css`.
- **Unused dev dependencies:** `autoprefixer` and `postcss` were listed in `devDependencies` (Tailwind v4 uses `@tailwindcss/vite`).
- **Oversized monoliths:**
  - `src/renderer/components/Workspace/CollaborationWorkspace.tsx`: `1,401` lines
  - `src/main/index.ts`: `1,240` lines (mixed lifecycle, `BrowserWindow` creation, error HTML, and all 68 IPC handlers)
  - `src/renderer/components/Workspace/ContextVaultPanel.tsx`: `1,178` lines
  - `src/renderer/components/Workspace/UnifiedTimelinePanel.tsx`: `1,057` lines
  - `src/renderer/components/Workspace/AntigravityExecutionPanel.tsx`: `624` lines
  - `src/renderer/components/Workspace/GitDiffViewer.tsx`: `592` lines
- **Circular dependencies (import graph DFS):** `3` cycles:
  1. `src/main/database/migrations/index.ts` ↔ `007-reliability-hardening.ts`
  2. `src/shared/types.ts` ↔ `src/shared/taskStateModel.ts` (type-only)
  3. `src/main/antigravity/antigravityManager.ts` ↔ `src/main/bridge/bridgeService.ts` (type-only)
- **Duplicated UI behavior:**
  - `navigator.clipboard.writeText` duplicated across `9` renderer components with inconsistent error handling and uncleaned `setTimeout` timers.
  - Inline crimson `role="alert"` error banners duplicated across `9+` renderer components.
- **Hidden test coupling:**
  - `tests/preloadPackagingRegression.test.ts` read `src/main/index.ts` directly as raw text for `BrowserWindow` security assertions.
  - `tests/chatgptBridgeRedesign.test.tsx` test 6 clicked `test-connection-btn` after `toBeInTheDocument()` instead of `toBeEnabled()`, causing a race condition under parallel CI execution.
- **Boundaries already clean:** `0` cross-layer import violations and exact `68/68` IPC handler parity (`src/main` ↔ `src/preload/index.ts`).

---

## 2. Before and After Architecture

```mermaid
flowchart LR
  subgraph Main["src/main (Privileged)"]
    MIndex["index.ts (237 lines)<br/>Lifecycle, DI & event loop"]
    MWin["window.ts<br/>BrowserWindow & CSP/nav guards"]
    MIPC["ipc/<br/>context.ts, registerCoreIpc.ts,<br/>registerCollaborationIpc.ts (68 handlers)"]
    MSvc["Services & SQLite<br/>(migrations/types.ts breaks cycle)"]
    MIndex --> MWin
    MIndex --> MIPC
    MIndex --> MSvc
    MIPC --> MSvc
  end
  subgraph Shared["src/shared"]
    STypes["types.ts, taskStateModel.ts,<br/>logSanitizer.ts, bridgeProtocol.ts"]
  end
  subgraph Preload["src/preload"]
    PIdx["index.ts -> index.cjs (68 invokes)"]
  end
  subgraph Renderer["src/renderer"]
    Hooks["hooks/<br/>useWorkspaceData.ts, useClipboard.ts,<br/>useSystemStatus.tsx"]
    UI["components/ui/<br/>PageShell, StatusBadge, ErrorBanner,<br/>CopyableMonoChip, MarkdownContent, Checkbox"]
    WS["components/Workspace/<br/>Toolbar, Modals, Cards, DiffHunkView,<br/>ContextVaultModals, ContextRevisionViews,<br/>TimelineTaskTraceView, timelineHelpers"]
    Hooks --> WS
    UI --> WS
  end
  Renderer --> Preload --> MIPC
  Main --> Shared
  Preload --> Shared
  Renderer --> Shared
```

---

## 3. Refactored Modules

### Main Process
- **`src/main/index.ts`** (`1,240` → `237` lines, `-80.9%`): Retains single-instance lock, service instantiation, unified `orchestrator.on(...)` forwarding loop, graceful shutdown, and window lifecycle hooks.
- **`src/main/window.ts`** *(new)*: Extracted `resolveIconPath`, `escapeHtml`, `getErrorHtml`, `showErrorPage`, and `createMainWindow` with strict `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, and `preload/index.cjs`.
- **`src/main/ipc/context.ts`** *(new)*: Shared `MainIpcContext`, `validateIpcSender`, `isPathAllowedForOpen`, and typed `require*` service guards.
- **`src/main/ipc/registerCoreIpc.ts`** *(new)*: Core runtime handlers (Desktop Commander, projects, sessions, messages, tasks, events). Removed local `validate` alias in favor of direct `validateIpcSender(ctx, event)` calls.
- **`src/main/ipc/registerCollaborationIpc.ts`** *(new)*: Collaboration handlers (bridge, antigravity, orchestration, git, context with `syncContextAndLog`, reliability, security).
- **`src/main/database/migrations/types.ts`** *(new)*: Isolated migration interface from `migrations/index.ts` and `007-reliability-hardening.ts`, breaking the migration import cycle.

### Renderer Workspace & Shared Primitives
- **`src/renderer/hooks/useWorkspaceData.ts`** *(new)*: Extracted data loading, bridge/orchestration event subscriptions, and task actions from `CollaborationWorkspace.tsx`.
- **`src/renderer/hooks/useClipboard.ts`** *(new)*: Centralized safe `navigator.clipboard?.writeText` helper with `copied`/`copiedKey` state and automatic timer cleanup on unmount.
- **`src/renderer/components/ui/ErrorBanner.tsx`** *(new, exported from `ui/index.ts`)*: Shared `role="alert"` inline error alert with Warm Obsidian crimson tokens, optional `compact` mode, and `dismissLabel`.
- **`CollaborationWorkspace.tsx`** (`1,401` → `656` lines, `-53.2%`): Extracted `WorkspaceToolbar.tsx` and `WorkspaceModals.tsx` (`NewProjectModal`, `NewSessionModal`) plus `useWorkspaceData.ts`.
- **`ContextVaultPanel.tsx`** (`1,178` → `880` lines, `-25.3%`): Extracted `ContextVaultModals.tsx` (`ContextFormModal`, `ContextArchiveModal`) and `ContextRevisionViews.tsx` (`ContextHistoryView`, `ContextDiffView`). Preserved SHA-12 metadata, conditional change summaries, and current-revision highlighting.
- **`UnifiedTimelinePanel.tsx`** (`1,057` → `604` lines, `-42.8%`): Extracted `timelineHelpers.tsx` and `TimelineTaskTraceView.tsx` (`TimelineTaskTraceView`, `TimelineExportModal`).
- **`AntigravityExecutionPanel.tsx`** (`624` → `365` lines, `-41.5%`): Extracted `TaskExecutionCards.tsx` (`getTaskStatusBadge`, `ActiveTaskCard`, `TaskQueueItem`).
- **`GitDiffViewer.tsx`** (`592` → `421` lines, `-28.9%`): Extracted `DiffHunkView.tsx` (`renderChangeTypeIcon`, `renderFileProvenanceBadge`, `DiffHunkView`).

### Tests Updated for Refactored Module Layout & Race Fix
- `tests/phase1FoundationRegression.test.ts`: Scans `src/main/index.ts` and all `src/main/ipc/*.ts` files, asserting all `68` IPC handlers invoke `validateIpcSender`.
- `tests/preloadPackagingRegression.test.ts`: Verifies `BrowserWindow` preload/sandbox invariants in `src/main/window.ts` while continuing to verify `dist/main/index.js` directly and prohibiting `preload/index.js` across both source files.
- `tests/chatgptBridgeRedesign.test.tsx`: Awaits `expect(testBtn).toBeEnabled()` instead of `toBeInTheDocument()` in test 6, eliminating a parallel-load click race.

---

## 4. Removed Files & Dependencies

- **Deleted directory:** `src/renderer/components/ReactBits/` (`14` files: `ClickSpark.tsx`, `CountUp.tsx`, `Dock.tsx`, `ElectricBorder.tsx`, `GlareHover.tsx`, `GradualBlur.tsx`, `Magnet.tsx`, `Noise.tsx`, `Particles.tsx`, `ShinyText.tsx`, `SpotlightCard.tsx`, `TiltedCard.tsx`, `Waves.tsx`, `index.ts`).
- **Deleted config:** `components.json` (only referenced `@react-bits`).
- **Removed dead CSS:** `@keyframes shiny-text` and `.animate-shiny-text` from `src/renderer/styles/index.css`.
- **Uninstalled unused `devDependencies`:** `autoprefixer`, `postcss` (`-9` lockfile packages via `npm uninstall -D autoprefixer postcss`).
- **Preserved intentionally:** `.agents/rules/ui-system.md` (active standing rule), `.agent/skills/impeccable/` (active skill), license metadata, and all runtime dependencies (`9` prod deps unchanged).

---

## 5. Consolidated State & Duplicated Logic

- **Clipboard operations:** Migrated all `9` components to `useClipboard` (`UnifiedTimelinePanel`, `GitDiffViewer`, `CopyableMonoChip`, `MarkdownContent`, `AgentStatusCard`, `BridgeMessagesPanel`, `DiagnosticLogs`, `DirectoryAccessDiagnostic`, `ConnectionStatusCard`, `HandshakeModal`). Direct `navigator.clipboard` references dropped from `9` files to **`1`** (`src/renderer/hooks/useClipboard.ts`).
- **Inline error banners:** Migrated `CollaborationWorkspace`, `AntigravityExecutionPanel`, `UnifiedTimelinePanel`, `WorkspaceModals`, `ContextVaultPanel`, `ContextVaultModals`, `ConnectionStatusCard`, `HandshakeModal`, `BridgeManager`, `SharedConversationPanel`, and `ProjectManager` to `ErrorBanner`. Raw `role="alert"` markup dropped to **`1`** file (`src/renderer/components/ui/ErrorBanner.tsx`).
- **IPC security guards:** Centralized in `src/main/ipc/context.ts` with uniform `validateIpcSender(ctx, event)` across all `68` handlers.
- **Orchestrator event forwarding:** Replaced repetitive per-event listeners in `src/main/index.ts` with a single typed loop over `['task_created', 'task_completed', 'task_failed', 'task_status_changed']`.
- **System health / task transitions:** Retained single sources of truth in `useSystemStatus.tsx` and `shared/taskStateModel.ts`.

---

## 6. Architectural Decisions & Rationale

1. **Cohesive extraction over fragmentation:** Extracted files map to clear responsibilities (IPC registration, window security, workspace data hook, modals, diff/history subviews) rather than arbitrary line-count splits.
2. **Zero new runtime dependencies:** Reused React hooks and existing Tailwind tokens; no Redux/Zustand added.
3. **Preserve behavior and tests:** No security checks, approval gates, or test assertions were weakened. `ContextRevisionViews` preserves SHA-12 and conditional change summary rendering; `ErrorBanner` accepts `dismissLabel` to keep accessible labels intact.
4. **Defer visual redesign to Phase 4:** Removed decorative animation bloat while keeping existing layouts and Warm Obsidian tokens unchanged.
5. **Minimal documentation updates:** Updated `docs/orchestration-architecture.md` (Section 10: Source Module Boundaries) and `docs/ci-and-quality-gates.md` (accurate lint/test counts, `dist/preload/index.cjs`, and ASAR-level `verify-packaging.mjs` checks).

---

## 7. Before and After Metrics

| Metric | Pre-Phase-3 (Phase 2 end) | Post-Phase-3 | Change |
|---|---:|---:|---:|
| `src/` files (`ts`/`tsx`/`css`) | 121 | 123 | +2 (removed 14 ReactBits, added 16 cohesive modules) |
| `src/` total lines | 35,532 | 28,730 | **−6,802 (−19.1%)** |
| `src/main/index.ts` lines | 1,240 | 237 | **−1,003 (−80.9%)** |
| `CollaborationWorkspace.tsx` lines | 1,401 | 656 | **−745 (−53.2%)** |
| `ContextVaultPanel.tsx` lines | 1,178 | 880 | **−298 (−25.3%)** |
| `UnifiedTimelinePanel.tsx` lines | 1,057 | 604 | **−453 (−42.8%)** |
| `AntigravityExecutionPanel.tsx` lines | 624 | 365 | **−259 (−41.5%)** |
| `GitDiffViewer.tsx` lines | 592 | 421 | **−171 (−28.9%)** |
| `dependencies` / `devDependencies` | 9 / 20 | 9 / 18 | **−2 devDeps** |
| Cross-layer import violations | 0 | 0 | Maintained |
| Circular imports (all / runtime) | 3 / 0 | 2 / 0 | **−1 cycle (0 runtime)** |
| IPC handler parity (main / preload) | 68 / 68 | 68 / 68 | Maintained |
| Files calling `navigator.clipboard` | 9 | 1 | **−8 duplicates** |
| Files defining raw `role="alert"` | 6+ | 1 | **Centralized in `ErrorBanner`** |
| Renderer JS bundle (`dist/renderer`) | 806.76 kB | 787.38 kB | **−19.38 kB (−2.4%)** |
| Renderer CSS bundle (`dist/renderer`) | 67.30 kB | 47.36 kB | **−19.94 kB (−29.6%)** |
| Main bundle (`dist/main/index.js`) | 327.04 kB | 323.08 kB | **−3.96 kB (−1.2%)** |
| Preload bundle (`dist/preload/index.cjs`) | 7.74 kB | 7.74 kB | Unchanged |
| Candidate `app.asar` | 1.81 MiB | 1.77 MiB | **−0.04 MiB** |
| Candidate AppImage | 120.39 MiB | 120.37 MiB | **−0.02 MiB** (681.16 MiB pre-Phase-1) |
| Automated CI tests (`test:ci`) | 45 suites / 411 tests | 45 suites / 411 tests | All passing |

Unreferenced `src/` file check returned only ambient declaration files: `src/renderer/types/css.d.ts` and `src/renderer/types/electron.d.ts`.

---

## 8. Verification Results

| Check / Command | Exit Code | Result |
|---|---:|---|
| `npm run typecheck` | `0` | Clean (`tsc --noEmit`) |
| `npm run lint` | `0` | 0 errors, 0 warnings (`eslint src tests`) |
| `npm run test:ci` | `0` | **45/45 suites, 411/411 tests passed** (incl. `phase1FoundationRegression`, `preloadPackagingRegression`, `chatgptBridgeRedesign`) |
| `npm run build` | `0` | Renderer `787.38 kB` JS / `47.36 kB` CSS; main `323.08 kB`; preload `7.74 kB` |
| `git diff --check` | `0` | Clean (no whitespace/conflict markers) |
| `npm run audit:ci` | `1` | `0` prod unhandled, `1` accepted dev exception (`GHSA-g3hv-75wg-m249`), `24` unhandled upstream dev-only advisories (`electron-builder@26.18.0`) |
| Isolated candidate package (`release/candidate`) + `node scripts/verify-packaging.mjs --dir release/candidate` | `0` | **13/13 checks passed** (`Knot-1.0.0.AppImage` `120.37 MiB`, `app.asar` `1.77 MiB`, `77` files, `1.75 MiB` uncompressed) |
| Isolated Electron smoke test (`release/candidate/linux-unpacked/knot --user-data-dir=<temp>`) | `0` | Created `knot.sqlite` (`ok`, `wal`, schema `v8`), loaded from `app.asar`, clean `SIGINT` exit (`exitCode: 0, signal: null`). Non-fatal Wayland/Vulkan notice observed on stderr. |
| Protected host processes & DB check | — | PID `10514` (`Knot-1.0.0.AppImage`) and PID `10669` (`desktop-commander remote`) intact; `~/.config/knot/knot.sqlite` (`ok`, `wal`, schema `8`) untouched. |

---

## 9. Remaining Technical Debt

- **Remaining large modules (candidates for focused future splits if modified):**
  - `src/shared/types.ts` (`1,102` lines) — could split by domain (`bridge`, `context`, `task`, `git`, `reliability`).
  - `src/main/bridge/bridgeService.ts` (`959` lines)
  - `src/main/git/gitService.ts` (`802` lines)
  - `src/renderer/components/ProjectManager/SessionDetail.tsx` (`662` lines)
  - `src/renderer/hooks/useSystemStatus.tsx` (`653` lines)
  - `src/main/antigravity/antigravityManager.ts` (`646` lines)
  - `src/main/database/repositories/eventRepository.ts` (`642` lines)
- **Type-only import cycles (2 remaining):**
  - `src/shared/types.ts` ↔ `src/shared/taskStateModel.ts`
  - `src/main/antigravity/antigravityManager.ts` ↔ `src/main/bridge/bridgeService.ts`
- **Documentation & open-source polish (Phase 4 / Phase 8):**
  - `README.md` still shows the older Blackout/Signal `#000000` palette table rather than `docs/UI_DESIGN_SYSTEM.md`.
  - `PRODUCT.md` and `.agents/DESIGN_CONSTRAINTS.md` still contain personal-workstation references (`Omarchy`/`Hyprland`).
  - `.impeccable/` contains local tool config/critique cache; evaluate exclusion from public repo prior to open-source release.
- **React `act(...)` stderr warnings** in `tests/chatgptBridgeRedesign.test.tsx` (test-harness noise, non-failing).
- **Non-fatal Chromium notice** on Wayland + Vulkan (`--ozone-platform=wayland` is not compatible with Vulkan).
- **Windows packaging notice:** `electron-winstaller@5.4.0` not yet in npm `allowScripts` (irrelevant to Linux builds).

---

## 10. Unresolved Blockers

- **`npm run audit:ci` exits `1`:** `24` unhandled **dev-only** advisories in `electron-builder@26.18.0` (`tar@7.5.24` × 22, `glob@7.2.3`, `minimatch`). Production runtime exposure remains **`0` unhandled advisories**. Pending upstream `electron-builder` v27 GA; do not suppress or force incompatible upgrades.

---

## 11. Suggested Local Git Commit Message

```text
refactor(arch): remove dead UI bloat, split monoliths, and consolidate helpers (Phase 3)

- Remove unused ReactBits components (14 files), components.json, dead shiny-text CSS,
  and unused devDependencies (autoprefixer, postcss)
- Extract src/main/index.ts (1,240 -> 237 lines) into src/main/window.ts and
  src/main/ipc/{context,registerCoreIpc,registerCollaborationIpc}.ts while preserving
  all 68 validated IPC handlers and sandboxed BrowserWindow invariants
- Break migration import cycle via src/main/database/migrations/types.ts
- Split CollaborationWorkspace, ContextVaultPanel, UnifiedTimelinePanel,
  AntigravityExecutionPanel, and GitDiffViewer into cohesive hooks and subcomponents
- Centralize clipboard and inline alert handling in useClipboard and ErrorBanner
- Update regression tests (preloadPackagingRegression, phase1FoundationRegression,
  chatgptBridgeRedesign click-readiness race) and architecture/CI docs
- Document Phase 3 metrics and verification in docs/release-readiness/PHASE-03.md
```
