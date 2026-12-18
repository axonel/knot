# Knot Release Readiness — Phase 5/8: Workspace Redesign

**Date:** 2026-12-17  
**Branch:** `feat/ui-overhaul` (uncommitted alongside Phases 1–4 for independent review)  
**Scope:** Fundamental UX overhaul replacing Knot's competing multi-sidebar / multi-panel SaaS dashboard shell with a minimal, conversation-first unified desktop shell while preserving all security, orchestration, database, and design-system guarantees established in Phases 1–4.

---

## 1. Initial UX Problems

Baseline inspection of the Phase 4 build (`after-v3-workspace-1280x800.png` through `after-v3-workspace-1920x1080.png`) and component tree identified the following structural and interaction flaws:

- **Competing navigation chrome:** Two permanent sidebars stacked side-by-side (left `Sidebar` switching top-level views *and* inner `WorkspaceSidebarTree` picking projects/sessions), plus a redundant global `Header` *and* `WorkspaceToolbar` row of mode tabs (`Conversation`, `Vault`, `Timeline`) and utility buttons (`Activity`, `Execution`, `Focus`, `...`).
- **Fragmented primary workflow:** Users had to scan 3 permanent horizontal panes (`ChatGptActivityPanel` + `SharedConversationPanel` + `AntigravityExecutionPanel`) simultaneously; at `1024×768` and `1280×800`, the primary conversation column was squeezed between permanent panels.
- **No unified message composer in the workspace:** Sending instructions to ChatGPT vs. Antigravity required jumping between `Antigravity/Composer` (`Antigravity` settings tab) or separate toolbar paths rather than staying in the active conversation.
- **Split status signaling:** Connection health (`Desktop Commander`, `ChatGPT Bridge`, `Antigravity`), active project repo, and task status were repeated across the header badge, sidebar status dots, panel subtitles, and status cards.
- **Startup lifecycle issue caught during Phase 5 testing:** `useWorkspaceData` included `sessionPaths` state inside `selectSession`'s dependency array and `SystemStatusProvider` issued an independent `projects.list(false)` discovery call on mount, causing duplicate initial `projects.list` IPC calls and mid-startup listener re-subscriptions (`applicationFreezeAndLifecycleRegression.test.tsx`).

---

## 2. Before-and-After Information Architecture

```text
BEFORE (Phase 4 Shell — 4 competing chrome regions)
┌───────────┬────────────┬─────────────┬─────────────────┬──────────────┐
│ Top Header (Project repo badge, Global Connection badge)                │
├───────────┼────────────┼─────────────┼─────────────────┼──────────────┤
│ Global    │ Workspace  │ ChatGPT     │ Shared          │ Antigravity  │
│ Nav Rail  │ Sidebar    │ Activity    │ Conversation    │ Execution    │
│ (224px)   │ Tree       │ Panel       │ + Toolbar       │ Panel        │
│           │            │ (Permanent) │                 │ (Permanent)  │
└───────────┴────────────┴─────────────┴─────────────────┴──────────────┘

AFTER (Phase 5 Unified Shell — Conversation-first desktop IDE)
┌─────────────────────────────────────────────────────────────────────────┐
│ TopBar (44px): [Sidebar Toggle] [Knot]    repo / Session   [Inspector] │
├──────────────────┬───────────────────────────────────┬──────────────────┤
│ UnifiedSidebar   │ ConversationStream                │ Execution        │
│ (180–360px)      │ - Messages (You, ChatGPT,         │ Inspector        │
│ - Projects       │   Antigravity, Knot)              │ (Optional,       │
│ - Sessions       │ - Grouped collapsible activity    │  collapsed by    │
│ - Filter (Ctrl+K)│ - Live Antigravity stream         │  default,        │
│ - + New session  │ - Explicit inline approval gates  │  360–400px)      │
│                  │ - Failed/interrupted notices      │ Tabs:            │
│                  │ ┌───────────────────────────────┐ │ Tasks | Changes  │
│                  │ │ UnifiedComposer               │ │ Context | Activity│
│ Settings (Ctrl+,)│ │ Recipient (ChatGPT/Agy) | Stop│ │                  │
├──────────────────┴───────────────────────────────────┴──────────────────┤
│ StatusBar (28px): ● ChatGPT connected  ● Antigravity ready   1 active   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. New Interaction Model

- **Conversation-first landing:** Knot opens directly onto the active project and session conversation (`ConversationStream`) with the optional `ExecutionInspector` collapsed by default.
- **Single resizable sidebar (`UnifiedSidebar`):** Combines project hierarchy, grouped session switching (with pending-approval warning dots and active-running green dots), inline `+ New session`, collapsible `Ctrl+K` filtering, secondary project actions (`DropdownMenu`), and a pinned `Settings` entry at the bottom.
- **Unified composer (`UnifiedComposer`):** One persistent multiline input at the bottom of the conversation stream with explicit recipient selection (`ChatGPT` vs. `Antigravity`), grounded connectivity hints (`Writes to session outbox (ChatGPT not verified yet)`, `Antigravity CLI not installed`, `Antigravity authentication required`), draft preservation on error with inline `ErrorBanner`, `Enter` submission (`Shift+Enter` newline), and a `Stop` action (`composer-cancel-btn`) during active execution.
- **Natural inline activity & non-negotiable approval gates:** Non-echo runtime and ChatGPT activity events merge chronologically into grouped flat cards (`details` collapsed by default; expanded details render full Markdown plus structured metadata). Tasks in `awaiting_approval` surface directly inline via `TaskApprovalPreview` (`Approve & run` / `Reject` using the 3-second undo window), while failed/interrupted/cancelled tasks expose `Changes` and `Retry` inline.
- **Collapsible right Execution Inspector (`ExecutionInspector`):** Available on demand (`Ctrl+I` / `Ctrl+J`, or `Ctrl+1`..`Ctrl+4`) hosting **Tasks**, **Changes** (branch/status + task diffs -> `GitDiffViewer`), **Context** (stacked `ContextVaultPanel` + expandable fullscreen `Dialog`), and **Activity** (`UnifiedTimelinePanel`).
- **Centralized Settings (`SettingsView`):** Houses `Projects`, `Antigravity`, `Desktop Commander`, and `ChatGPT Bridge` configuration views alongside quick triggers for `Reliability`, `Security Policy`, and `Keyboard Shortcuts`.
- **Single compact runtime footer (`StatusBar`):** Accurately distinguishes process liveness from verified connectivity (`ChatGPT connected` appears only when both Desktop Commander `connectionVerified` is true and ChatGPT Bridge `handshakeState === 'verified'`).
- **Persistent desktop preferences & responsive narrowing:** Widths, collapse state, inspector open/tab state, and selected composer recipient persist in `localStorage` (`knot.ui.*`); narrow windows auto-collapse secondary surfaces (`<1080px` closes inspector, `<900px` collapses sidebar).

---

## 4. Removed Redundant Interfaces

The following legacy Phase 1–4 chrome and duplicate workspace components were permanently removed from production code (leaving zero competing workspace shells in `src/`):

- `src/renderer/components/Header.tsx` (replaced by compact `TopBar.tsx`)
- `src/renderer/components/Sidebar.tsx` (merged into `UnifiedSidebar.tsx` + `SettingsView.tsx`)
- `src/renderer/components/Workspace/WorkspaceToolbar.tsx` (replaced by `TopBar.tsx` + `ExecutionInspector.tsx` tabs)
- `src/renderer/components/Workspace/WorkspaceSidebarTree.tsx` (merged into `UnifiedSidebar.tsx`)
- `src/renderer/components/Workspace/ChatGptActivityPanel.tsx` (superseded by chronological inline activity groups in `ConversationStream.tsx` and the `Activity` inspector tab)
- `src/renderer/components/Workspace/SharedConversationPanel.tsx` (superseded by `ConversationStream.tsx` + `UnifiedComposer.tsx`)
- `src/renderer/components/BrandLogo.tsx` (redundant 2-line re-export shim for `KnotLogo.tsx`)

---

## 5. Reorganized Functionality

| Capability | Previous Location | Phase 5 Location |
|---|---|---|
| Project & session tree, create session, archive project | Global `Sidebar` + `WorkspaceSidebarTree` | Unified inside `UnifiedSidebar` (`DropdownMenu` + `+ New session`) |
| Shared messages + ChatGPT activity | Separate `SharedConversationPanel` + `ChatGptActivityPanel` columns | Chronologically merged in `ConversationStream` (grouped collapsible details) |
| Instruction sending (ChatGPT / Antigravity) | Separate Bridge panel & `Antigravity/Composer` tab | Single `UnifiedComposer` below conversation |
| Pending approvals & failure retries | Right `AntigravityExecutionPanel` only | Prominent inline gates + notices in `ConversationStream`, mirrored in `ExecutionInspector -> Tasks` |
| Git repo status & task diffs | Modal reachable only via `AntigravityExecutionPanel` / Timeline | `ExecutionInspector -> Changes` + inline `Diff` / `Changes` buttons -> `GitDiffViewer` |
| Context Vault & Revision history | Full-canvas toolbar tab switch (`Vault`) | `ExecutionInspector -> Context` (compact vertical stack) + fullscreen expand `Dialog` |
| Detailed timeline & task traces | Full-canvas toolbar tab switch (`Timeline`) | `ExecutionInspector -> Activity` (`UnifiedTimelinePanel`) |
| Agent setup (`Projects`, `Antigravity`, `Commander`, `Bridge`) | Top-level left sidebar pages | Centralized `SettingsView` reachable from `Sidebar -> Settings`, `StatusBar` clicks, or `Ctrl+,` |
| Diagnostics & Policies (`Reliability`, `Security`, `Shortcuts`) | Buried under workspace overflow `...` menu | `SettingsView` nav + `?` shortcut modal |

### Lifecycle & UI Bug Fixes Implemented

- **`src/renderer/hooks/useWorkspaceData.ts` & `useSystemStatus.tsx`:** Replaced `sessionPaths` state dependency inside `selectSession` with `sessionPathsRef`, added `discoverInitialSession={false}` for workspace-hosted mounts, and added a fallback `SystemStatusProvider` guard in `CollaborationWorkspace.tsx` so initial startup fetches `projects.list` once instead of four times and avoids mid-init subscription teardown.
- **`src/renderer/components/Workspace/ConversationStream.tsx`:** Surfaced human-readable `event.data.summary` headlines and monospace `event.data.reference` paths in collapsed inline activity cards (instead of showing generic `'ChatGPT activity reported'` titles while hiding summaries in raw JSON), preserved `max-w-[74ch]` message prose width, and added clean multi-line wrapping.
- **`src/renderer/components/Workspace/ExecutionInspector.tsx` & `ContextVaultPanel.tsx`:** Removed `overflow-x-auto` clipping from `Tabs` so the `#FF6E42` active underline renders crisply; added `compact` vertical stacked mode to `ContextVaultPanel` inside the 360px inspector so identifiers no longer split mid-word in narrow side-by-side columns; preserved the two-column layout in the expanded `Context Vault` dialog.
- **`src/renderer/components/Workspace/UnifiedTimelinePanel.tsx`:** Wrapped `Actor` and `Category` filter bars (`flex-wrap`) inside the inspector to eliminate horizontal scrolling.
- **`src/renderer/components/Settings/SettingsView.tsx` & `KeyboardShortcutsModal.tsx`:** Expanded inner settings rail from `w-48` to `w-56` so `'Desktop Commander'` and `'Keyboard Shortcuts'` render without ellipsis truncation; updated `KeyboardShortcutsModal` to match the real Phase 5 shortcuts (`Ctrl+B`, `Ctrl+I`/`J`, `Ctrl+K`, `Ctrl+,`, `Ctrl+1..4`, `Enter`, `Shift+Enter`, `Ctrl+Enter`, `Esc`, `?`).

---

## 6. Before-and-After Workflow Interaction Counts

End-to-end developer loop: open Knot -> verify agent readiness -> select project/session -> send instruction to Antigravity -> review & approve sensitive task -> inspect Git changes -> continue conversation with ChatGPT -> check Bridge settings.

| Workflow Step | Before (Phase 4) Interactions | After (Phase 5) Interactions | Delta / Improvement |
|---|---|---|---|
| Verify agent & bridge connectivity | 2–3 clicks (check header pill, navigate Bridge/Antigravity tabs for details) | **0** (at-a-glance `StatusBar`) or **1 click** to open targeted Settings section | `-2` clicks |
| Switch project & session | 2+ clicks (expand workspace tree in 2nd sidebar, click session) | **1 click** directly in unified sidebar | `-1` click |
| Send instruction to Antigravity & then ChatGPT | 3+ clicks (navigate to `Antigravity` sidebar tab -> compose; or manually drop bridge message) | **1** selector switch + `Enter` inline in `UnifiedComposer` (in same workspace) | Eliminates full-page tab hops |
| Review & approve pending sensitive task | Focus right rail + expand details (`1` click or `Ctrl+Enter`) | Immediately inline in `ConversationStream` (**1 click** `Approve & run` or `Ctrl+Enter`) | Zero rail hunting even with inspector collapsed |
| Inspect session Git changes | Navigate Timeline/Task card -> open Diff modal (`2–3` clicks) | `Ctrl+2` (or `1` Inspector click + `Changes` tab -> `Diff`) | Direct dedicated `Changes` tab |
| Open Settings & return to conversation | Click left nav tab (`1`), then `Workspace` (`1`), potentially losing sub-tab focus | Click `Settings` (or `Ctrl+,`), then `← Workspace` breadcrumb (`data-testid="settings-return-btn"`) keeping active session selected | Unified contextual return |

---

## 7. Runtime & Visual Verification

Production bundle built (`npm run build`) and launched inside headless X11 Electron (`Electron 45.4.1`) via `/home/roonakyadav/.gemini/antigravity/brain/ad79dda0-f470-4c5a-9289-f07db0182ffb/scratch/capture-phase5.cjs` using an isolated temporary `userData` directory (`/tmp/knot-phase5-capture-*`, cleaned after capture) and representative mock IPC state (2 projects, 3 sessions, Markdown + code block conversation, grouped inline activity, live streaming delta, pending sensitive approval, failed task with Retry/Diff, Git repo status + diffs, Context Vault documents + revisions, connected vs disconnected telemetry).

### Captured Screenshots (`/home/roonakyadav/.gemini/antigravity/brain/ad79dda0-f470-4c5a-9289-f07db0182ffb/screenshots/`)

- **Baseline before Phase 5 (Phase 4 final build):** `after-v3-workspace-1024x768.png`, `after-v3-workspace-1280x800.png`, `after-v3-workspace-1536x864.png`, `after-v3-workspace-1920x1080.png`, `after-v3-projects-1280x800.png`, `after-v3-antigravity-1280x800.png`, `after-v3-commander-1280x800.png`, `after-v3-bridge-1280x800.png`
- **Phase 5 Primary & Responsive Viewports (inspected visually):**
  - `phase5-workspace-1280x800.png` (`1280×800`, default `ChatGPT` recipient, Inspector collapsed)
  - `phase5-workspace-1024x768.png` (`1024×768`)
  - `phase5-workspace-1536x864.png` (`1536×864`)
  - `phase5-workspace-1920x1080.png` (`1919×1079` content / `1920×1080`)
- **Phase 5 Interactive & Feature States (`1280×800`, inspected visually):**
  - `phase5-inspector-tasks-1280x800.png`
  - `phase5-inspector-changes-1280x800.png`
  - `phase5-inspector-context-1280x800.png`
  - `phase5-inspector-activity-1280x800.png`
  - `phase5-streaming-1280x800.png`
  - `phase5-settings-1280x800.png`
  - `phase5-disconnected-1280x800.png`

### Defects Caught During First Visual Review & Fixed Before Final Capture

1. `Tabs` active `#FF6E42` bottom border was clipped inside `ExecutionInspector` by `overflow-x-auto` (`-mb-px` conflict) — fixed by removing `overflow-x-auto` on `Tabs`.
2. `ContextVaultPanel` rendered two `~180px` columns inside the `360px` inspector, splitting code identifiers mid-word (`ALLOWED_ORI / GINS`) and clipping toolbar buttons — fixed by introducing `compact` vertical stacked mode inside `ExecutionInspector`.
3. `UnifiedTimelinePanel` `Actor` / `Category` rows horizontally scrolled inside the `360px` inspector — fixed via `flex-wrap`.
4. `SettingsView` `w-48` sidebar truncated `"Desktop Commander"` and `"Keyboard Shortcuts"` — widened to `w-56`.

### End-to-End Renderer Interaction Check (Live Chromium DOM + Preload Bridge)

Verified in Electron with **zero renderer console errors** (`CONSOLE_ERRORS: []`):
- Submitted `"Summarize the security changes."` to `ChatGPT` -> recorded outbound `bridge:sendMessage`.
- Switched `<select data-testid="composer-recipient">` to `antigravity` and submitted `"Run unit tests in auth module."` -> recorded `antigravity:sendMessage` + `messages` transcript growth (`messageCount: 5`).
- Clicked `inline-approve-btn-task-approve` -> invoked `orchestration:approveTask('task-approve')`.

---

## 8. Accessibility Verification

- **Semantic controls & ARIA:** `UnifiedSidebar` (`aria-expanded`, `aria-current="page"`), `ExecutionInspector` (`Tabs` `role="tablist"` / `aria-selected`), `ConversationStream` inline approval gates (`aria-label="Approval required for ..."`), `IconButton` enforced accessible `aria-label` + `title`, `KeyboardShortcutsModal` (`role="dialog"`, `aria-modal="true"`, focus restore on close).
- **Keyboard navigation & safety invariants (`tests/keyboardShortcuts.test.tsx`, `tests/safetyGuardrails.test.tsx`):**
  - `Ctrl+B` toggles sidebar, `Ctrl+I` / `Ctrl+J` toggles inspector, `Ctrl+1..4` jumps inspector tabs, `Ctrl+K` focuses sidebar filter, `Ctrl+,` opens Settings, `?` toggles shortcuts modal.
  - Hierarchical `Esc` dismisses top modals / diff viewer before collapsing open inspector.
  - `isEditableTarget` suppresses global shortcuts inside inputs/textareas/selects.
  - `Ctrl+Enter` approves strictly when `status === 'awaiting_approval'`, suppresses `e.repeat`, and blocks approval while a scheduled 3-second rejection undo is pending.
- **WCAG AA Design Tokens preserved:** `#101012` / `#151517` / `#19191C` surfaces with `#EDEDEF`, `#A1A1AA`, `#8F8F99` text and `#FF6E42` paired only with `#101012` foreground (`6.84:1`).

---

## 9. Functional & Integration Verification

- **Unit + UI + Integration Test Suite (`npm run test:ci`):** **`47` test files passed (`47`), `420` tests passed (`420`), exit `0`**:
  - Real SQLite + bridge + orchestrator end-to-end tests (`tests/phase2CoreWorkflow.test.ts`), real spawned NDJSON subprocess lifecycle (`tests/subprocessLifecycle.test.ts`), security & approval guardrails (`tests/safetyGuardrails.test.tsx`), freeze/lifecycle loop protection (`tests/applicationFreezeAndLifecycleRegression.test.tsx`), Phase 5 workspace coverage (`tests/phase5Workspace.test.tsx`: 9 tests covering unified shell, truthful unverified-Commander guard, recipient switching, `Enter` submit, draft retention on failure, inline approval binding, inspector toggle & tab persistence, narrow viewport auto-collapse, sidebar `Ctrl+K` filter + remount persistence, live streaming + `Stop` cancel + Retry, empty project state).
  - *Note on `antigravity.smoke.test.ts`:* Excluded by default in `package.json` `test:ci` (`--exclude "**/antigravity.smoke.test.ts"`) because it requires a live external `agy` session.
- **Isolated Candidate Packaging (`release/candidate`):**
  - Built candidate `AppImage` (`120.38 MiB`) + `linux-unpacked` executable (`223.76 MiB`) + `app.asar` (`1.75 MiB`, `77` files) using `--config.directories.output=release/candidate` and verified with `node scripts/verify-packaging.mjs --dir release/candidate` (ASAR integrity, strict CSP, clean leak scan, Electron `45.4.1` / Node `24.22.3` `node:sqlite`, sandboxed preload `window.knotApi` round-trip all PASSED; `release/candidate` removed after verification).
- **Host Isolation Verified:**
  - Live `release/Knot-1.0.0.AppImage` (`PID 10514`) and `desktop-commander@latest remote` (`PID 10669`) untouched.
  - User SQLite `~/.config/knot/knot.sqlite` intact (`PRAGMA integrity_check = ok`, `journal_mode = wal`, `schema_migrations` version `8`).

---

## 10. Automated Quality Gate Results

| Command | Result | Scope / Notes |
|---|---|---|
| `npm run typecheck` | **Exit `0`** | Zero errors across `src` and `tests` |
| `npm run lint` | **Exit `0`** | Zero ESLint errors or warnings across `src` and `tests` |
| `npm run test:ci` | **Exit `0`** | `47/47` test files passed, `420/420` tests passed |
| `npm run build` | **Exit `0`** | Renderer (`index.html` + CSS `41.16 kB` + JS `779.41 kB`), Main (`323.08 kB`), Preload (`7.74 kB`) |
| `git diff --check` | **Exit `0`** | Clean whitespace and diff formatting |
| `node scripts/verify-packaging.mjs --dir release/candidate` | **Exit `0`** | Isolated candidate AppImage, ASAR, CSP, `node:sqlite`, and preload checks passed |
| `npm run audit:ci` | **Exit `1`** | `0` unhandled runtime advisories; `24` unhandled + `1` accepted dev-only tooling advisories (`glob`, `minimatch`, `tar` via `electron-builder`) — unchanged pre-existing upstream Phase 1–4 blocker |

---

## 11. Remaining Limitations & Blockers

1. **Upstream dev-tooling advisories (`npm run audit:ci` exit `1`):** `24` unhandled moderate/high dev-only advisories (`glob`, `minimatch`, `tar` inside `electron-builder`) remain unpatched upstream without breaking `electron-builder`; zero unhandled production runtime advisories exist.
2. **Settings / Agent Setup UX deferred to Phase 6:** Existing functional Settings panels (`ProcessManager`, `BridgeManager`, `AntigravityWorkspace`, `ProjectManager`) are unified under `SettingsView` and preserved intact, awaiting Phase 6 connection-management & diagnostics UX refinement.
3. **Visual screenshot IPC simulation:** The headless Electron capture harness verifies the real production Vite renderer bundle inside sandboxed Chromium against mocked `window.knotApi` IPC data so the running host AppImage (`PID 10514`), Desktop Commander remote (`PID 10669`), and user SQLite database remain undisturbed; full backend SQLite/bridge/orchestrator flows are covered separately by `tests/phase2CoreWorkflow.test.ts` and `tests/subprocessLifecycle.test.ts`.
4. **Workspace git state:** Phases 1–5 changes remain uncommitted in the working tree awaiting independent review before commit.

---

## 12. Suggested Local Git Commit Message

```text
feat(ui): Phase 5 conversation-first unified workspace redesign

- Replace dual navigation rails and permanent 3-pane workspace with a single
  unified shell (TopBar, resizable UnifiedSidebar, ConversationStream,
  UnifiedComposer, optional collapsible ExecutionInspector, StatusBar, SettingsView)
- Merge canonical messages, grouped collapsible inline agent activity, live
  streaming updates, and explicit inline security approval gates
- Consolidate single-source SystemStatusProvider & useWorkspaceData lifecycle
  refs to eliminate duplicate startup projects.list fetches
- Add compact ContextVaultPanel stacking, wrapped UnifiedTimelinePanel filters,
  persistent localStorage panel prefs, responsive collapse, and Phase 5 shortcuts
- Remove obsolete Header, Sidebar, WorkspaceToolbar, WorkspaceSidebarTree,
  ChatGptActivityPanel, SharedConversationPanel, and BrandLogo shim
- Update docs and add Phase 5 workspace tests & isolated Electron verification
```
