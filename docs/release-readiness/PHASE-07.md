# Knot — Phase 7/8 Release Readiness Report: Reliability, Performance & Stress Testing

## 1. Executive Summary

Phase 7 validated Knot against real-world concurrency, subprocess failure, database scale, renderer DOM growth, Linux desktop compatibility, and sustained load using isolated temporary workspaces and non-destructive candidate packaging.

Key outcomes:
- Fixed **12 confirmed reliability, lifecycle, cancellation-race, and performance defects** across main-process subprocess management, task orchestration, SQLite indexing/transactions, Git inspection, IPC defaults, and renderer conversation scaling.
- Eliminated the full-table scan in `EventRepository.getTaskTrace()` on 100,000-event datasets (**`13.473 ms` → `0.170 ms` median**, **79.3x faster**) and removed temporary B-tree sorting in `BridgeService.getStatus()` latest result lookups (**`3.365 ms` → `0.007 ms` median**, **480x faster**) via additive non-destructive SQLite migration `009-performance-indexes.ts`.
- Reduced multi-file `GitService.getTaskDiff()` inspection latency on 50 changed files (**`98.24 ms` → `62.19 ms` median**, **36.7% faster**) via bounded concurrent diff execution while handling 101-file stress diffs (with 300 KB oversized file redaction) in **`110.7 ms`**.
- Resolved the silent long-conversation truncation bug where sessions exceeding 50 messages or 100 events missed newer messages/events in `ConversationStream`, and added 120-entry chronological windowing with historical expansion and `React.memo` row/Markdown memoization.
- Added reproducible stress (`scripts/stress-phase7.mjs`) and sustained soak (`scripts/soak-phase7.mjs`) harnesses plus 13 new automated Phase 7 tests (`tests/phase7FailureRecovery.test.ts` and `tests/phase7RendererPerformance.test.tsx`).
- Verified all **51 CI test files (416/416 tests)**, live host `agy` smoke test (`tests/antigravity.smoke.test.ts`, **1/1 passed in `39.00s`**), isolated candidate AppImage packaging (`120.37 MiB`), and native Hyprland Wayland + X11 compatibility without disturbing running host processes (`PID 10514`, `PID 10669`) or `~/.config/knot/knot.sqlite`.

---

## 2. Environment, Hardware & Baseline Methodology

- **Host OS & Kernel:** Linux `7.3.6-17-omarchy #1 SMP PREEMPT_DYNAMIC` (`Omarchy 4.6.1`, Arch Linux derivative)
- **Desktop Compositor / Display Stack:** Hyprland (`XDG_CURRENT_DESKTOP=Hyprland`, `WAYLAND_DISPLAY=wayland-1`, `DISPLAY=:0`, DPR `1.25`)
- **Hardware:** `16` CPU cores, `15 GiB` RAM
- **Runtime Toolchain:** Node `v26.15.0` (app packaged runtime: Electron `45.4.1`, Chromium `156.0.8078.100`, Node `24.22.3`, SQLite `3.54.1`)
- **Host Binaries Present:** `/usr/bin/git`, `/home/roonakyadav/.local/bin/agy`, `npm`/`npx`
- **Isolation Guarantees:** All benchmarks, failure injections, stress/soak runs, and candidate AppImage launches used fresh directories under `os.tmpdir()` (`--user-data-dir`, `XDG_CONFIG_HOME`, `XDG_DATA_HOME`, `KNOT_BRIDGE_ROOT`) and isolated `release/candidate/` output. User database `~/.config/knot/knot.sqlite`, installed `release/Knot-1.0.0.AppImage` (`PID 10514`), and active `desktop-commander@latest remote` (`PID 10669`) remained untouched throughout.

---

## 3. Confirmed Reliability, Lifecycle & Performance Defects Fixed

| Area | Root Cause Identified | Implemented Fix & File |
|---|---|---|
| **Hung Worker Escalation** | `AntigravityProcess.sendMessage()` cleared `_currentTurnPending = false` on timeout before `turnEscalationTimer` fired; additionally `child.killed` becomes `true` immediately when `SIGINT` is sent even if the child ignores `SIGINT`, causing `stop()` and timers to treat hung processes as exited. | Replaced `child.killed` liveness checks with `isChildAlive()` (`exitCode === null && signalCode === null`), tracked `turnSeq`/`timedOutTurnSeq`, unref'd timers, and ensured escalation reliably calls `stop()` → `SIGTERM`/`SIGKILL` (`src/main/antigravity/antigravityProcess.ts`). |
| **Late Post-Timeout Frames & `stop()` Rejection Window** | Dying worker emitting a `result` frame after turn timeout could transition state back to `ready` and emit a spurious `'result'`; rejecting `pendingTurnReject` before `stop()` finished `child.once('exit')` left a window for Node unhandled rejections. | Ignored late `result` frames when `timedOutTurnSeq === turnSeq` or stopping/stopped; moved turn-abort settlement cleanly to process exit / `finish()` tick while preserving `'Turn aborted: process stopping'` when `_state === 'stopping'` (`src/main/antigravity/antigravityProcess.ts`). |
| **Stream Buffer Slicing** | `StreamParser.push()` re-sliced `this.buffer` on every newline inside multi-line chunks ($O(n^2)$ allocations on large bursts). | Tracked cursor `start` across loop iterations and sliced `this.buffer` once per chunk (`src/main/antigravity/streamParser.ts`). |
| **Failed Start Process Map Leak & CLI Stderr Leak** | Failed `processInstance.start()` left stale failed process objects in `activeProcesses`; `CliDetector` ran `agy --help` inheriting parent stderr, printing CLI usage help on Electron stderr; `customCliPath` support for isolated test runners needed explicit caching so `options.executablePath` mock fixtures were not probed with `--version`/`--help`. | Cleaned `activeProcesses` and marked `'error'` on failed `start()`, cached `customCliPath` capabilities only when no explicit `options.executablePath` is passed (`src/main/antigravity/antigravityManager.ts`), and added `stdio: ['ignore', 'pipe', 'pipe']` in `CliDetector.detect()` (`src/main/antigravity/cliDetector.ts`). |
| **Cancel / Dispatcher / Publisher Races & Listener Leaks** | Sending `SIGINT` via `cancelTaskTurn()` caused `TaskDispatcher.executeTask()` to reject with `Process exited prematurely with code SIGINT` before `cancelTask()` transitioned DB status, misclassifying cancelled tasks as `'failed'`; concurrent `cancelTask()` or `publish()` calls could race; `Orchestrator.close()` did not detach listeners. | Added `inFlightCancellations` coalescing and `dispatcher.markCancelling()`/`clearCancelling()`, updated `TaskDispatcher` catch path to check cancellation intent (`src/main/orchestration/TaskDispatcher.ts`), added per-task `inFlightPublishes` deduplication and fresh DB re-reads in `TaskResultPublisher.publish()`, and detached listeners defensively in `Orchestrator.close()` (`src/main/orchestration/Orchestrator.ts`). |
| **Wrapper Child Subtree Cleanup** | Terminating `DesktopCommanderManager` only signaled the direct launcher PID (`npx`), leaving child descendants possible on Linux; timers were not `.unref()`'d. | Added `signalOwnedSubtree()` walking `/proc/<pid>/task/*/children` strictly under the owned child PID before signaling the child, and `.unref()`'d `startupTimer`/`shutdownTimer` (`src/main/desktopCommanderManager.ts`). |
| **Renderer Crash Recovery** | `render-process-gone` and `unresponsive` events in `BrowserWindow` only logged diagnostics without recovery. | Added bounded auto-reload recovery (up to 2 crashes per 30 seconds before displaying an escaped fallback error page) and `'responsive'` logging (`src/main/window.ts`). |
| **SQLite Transaction & Long-Session Truncation** | `MessageRepository.append()` used raw `BEGIN`/`COMMIT`/`ROLLBACK` instead of `withTransaction()`; IPC `messages:list` (default 50 ASC) and session `events:list` (default 100 ASC) silently truncated sessions once conversations grew past 50 messages or 100 events. | Switched `MessageRepository.append()` to `withTransaction()`, added `order` and `tail` pagination options (`src/shared/types.ts`, `messageRepository.ts`, `eventRepository.ts`), and defaulted IPC session list calls without explicit options to `{ limit: 200, tail: true }` (`src/main/ipc/registerCoreIpc.ts`). |
| **SQLite Full Scans & Bridge N+1 Queries** | `getTaskTrace()` used unindexed `OR (data_json LIKE ...)` causing full table scans; timeline `DESC` queries and `latestPublishedResult` used temporary B-tree sorts; `BridgeService.syncWorkspaceIndex()` executed $O(P \times S)$ sequential SQL queries; `GitService.getTaskDiff()` ran sequential per-file `git diff` spawns and assumed `boundary.start` was always present. | Added `009-performance-indexes.ts`, rewrote `getTaskTrace()` with an indexed `UNION`, added `SessionRepository.listAll()` / `TaskRepository.listAll()` for 3-query workspace index sync (`src/main/bridge/bridgeService.ts`), guarded partial `gitBoundary`, extracted `populateEntryDiff()`, and parallelized per-file diffs with concurrency `8` (`src/main/git/gitService.ts`). |
| **Renderer Scaling & Chunk Size** | `useWorkspaceData` fetched project sessions/tasks sequentially ($O(P \times S)$ IPC waterfall); `ConversationStream` mounted unbounded message lists and re-rendered every Markdown row on live deltas; Vite emitted a 719 KB single JS bundle. | Batched workspace loading in parallel chunks of `8` with lazy per-session task fetch on selection (`src/renderer/hooks/useWorkspaceData.ts`), memoized `MarkdownContent` (`React.memo`) and conversation/activity rows, added 120-entry chronological windowing with session-switch reset (`ConversationStream.tsx`), removed redundant workspace reloads per agent turn (`CollaborationWorkspace.tsx`), and split vendor chunks (`vite.config.ts`). |

---

## 4. Before vs. After Performance Profile

### 4.1 Backend SQLite, Bridge & Git Benchmarks (Isolated 100-Project Stress Dataset)
Dataset size: **100 projects, 500 sessions, 10,000 messages, 10,000 tasks, 100,000 events, 500 context docs** (`stress.sqlite`). Reported across 25 iterations (median / p95), except Git (7–10 iterations) and `syncWorkspaceIndex` (10 iterations).

| Benchmark | Before (Median / P95) | After (Median / P95) | Improvement & Query Plan Change |
|---|---|---|---|
| `events.getTaskTrace` (100k events) | `13.473 ms` / `13.730 ms` | `0.170 ms` / `0.226 ms` | **79.3x faster**; `SCAN events` → `MERGE (UNION)` using `idx_events_task_id_ts` & `idx_events_correlation_id` |
| `bridge.latestPublishedResult` (100k events) | `3.365 ms` / `3.556 ms` | `0.007 ms` / `0.008 ms` | **480x faster**; eliminated `TEMP B-TREE` via `idx_events_session_type_created` |
| `bridge.latestDispatchedTask` (10k tasks) | `0.009 ms` / `0.016 ms` | `0.006 ms` / `0.008 ms` | Eliminated `TEMP B-TREE` via partial index `idx_tasks_session_dispatched` |
| `events.listBySession` (`DESC`, limit 100) | `0.240 ms` / `0.281 ms` | `0.260 ms` / `0.304 ms` | Eliminated `TEMP B-TREE FOR LAST 2 TERMS` via `idx_events_project_order` / `idx_events_session_order` |
| `events.searchQuery` (100k events, session) | `0.258 ms` / `0.278 ms` | `0.214 ms` / `0.230 ms` | **17.1% faster** |
| `messages.listBySession` (limit 100) | `0.039 ms` / `0.056 ms` | `0.038 ms` / `0.057 ms` | Indexed `idx_messages_session_seq` |
| `context.search` (500 docs) | `0.060 ms` / `0.075 ms` | `0.059 ms` / `0.068 ms` | Stable sub-millisecond |
| `syncWorkspaceIndex` (100p / 500s / 10k tasks) | `45.212 ms` / `49.747 ms` | `35.611 ms` / `38.848 ms` | **21.2% faster**; reduced 601 SQL queries → **3 SQL queries** |
| `GitService.getTaskDiff` (30 mod + 20 untracked) | `98.237 ms` / `100.998 ms` | `62.185 ms` / `63.624 ms` | **36.7% faster** via bounded concurrency (`8`) |
| `GitService.getRepoStatus` (50 changed files) | `8.026 ms` / `9.163 ms` | `8.204 ms` / `8.927 ms` | Single porcelain `-z` invocation |

### 4.2 Electron Process, Bundle & Workspace Benchmarks (Isolated Runtime)

| Metric | Before | After | Notes |
|---|---|---|---|
| **Renderer Primary JS Chunk** | `718.99 kB` (`199.63 kB` gzip) | `315.92 kB` (`75.77 kB` gzip) | Eliminated Vite >500 kB chunk warning via `vendor-react` (`210.53 kB`), `vendor-markdown` (`164.62 kB`), `vendor-icons` (`29.14 kB`) |
| **Renderer CSS / Main / Preload** | `39.14 kB` / `330.70 kB` / `7.99 kB` | `39.14 kB` / `340.59 kB` / `7.99 kB` | Strict CSP hardened HTML (`1.12 kB`) |
| **Packaged AppImage Size** | `120.37 MiB` (post-Phase 1/6; pre-Phase 1 was `682 MiB`) | `120.37 MiB` | `app.asar`: `1.72 MiB` (`81` files, `1.70 MiB` uncompressed) |
| **Cold Electron TTI** (empty onboarding) | `273.2 ms` | `281.4 ms` | Target `< 5s` met (`~0.28s`) |
| **Warm Electron TTI** | `235.2 ms` (`DCL 57.4 ms`) | `229.6 ms` (`DCL 43.4 ms`) | Target `< 2s` met (`~0.23s`) |
| **Warm Workspace Reload (8p, 200 msgs)** | `242.6 ms` (`50` msgs shown — truncated!) | `216.8 ms` (`120` latest msgs shown + expand button, `1,639` DOM nodes) | Fixed silent >50 message truncation while bounding initial DOM nodes |
| **Idle CPU Usage (6s tree average / peak)** | `0.30%` avg / `0.60%` max | `0.39%` avg / `1.76%` max | Minimal idle CPU; target `< 5%` met |
| **Electron Process Tree RSS (idle, incl. node wrapper `54.3 MB`)** | `868.3 MB` (`~814 MB` Electron procs: GPU `256.6 MB`, Main `178.2 MB`, Renderer `113.7 MB`) | `871.4 MB` (`~817 MB` Electron procs: GPU `255.9 MB`, Main `178.9 MB`, Renderer `116.8 MB`) | Stable baseline across 8 Chromium/Electron child processes |
| **Packaged Binary Startup (`node:sqlite` + IPC) / Project Switch** | Baseline unmeasured | `423.8 ms` cold-seeded TTI / `50.9 ms` project switch | Measured on live Wayland (`Hyprland`, DPR `1.25`) |

---

## 5. Stress Testing & 3-Minute Sustained Stability Soak

### 5.1 Scale Stress Test (`node scripts/stress-phase7.mjs`, exit `0`)
Executed against an isolated temporary workspace with **101 projects, 501 sessions, 10,000 messages, 10,001 tasks, 100,000 timeline events, 500 Context Vault docs, 1,500 revisions, and 101 changed Git files** (60 modified, 40 untracked, 1 × 300 KB oversized file):
- Database seed time: `1741 ms`
- Repeated close/reopen DB cycles (`5` restarts): **`0.452 ms` median**, `0.890 ms` max; `PRAGMA integrity_check`: **`ok`**
- `GitService.getTaskDiff` across **101 files** (with automatic `large_file` omission for 300 KB payload): **`110.7 ms`**
- `StreamParser` burst ingestion of **5,000 NDJSON events**: **`4.7 ms`**
- Repeated real child worker spawn → turn → stop cycles (`8` cycles): **`23.057 ms` median**, `27.384 ms` max
- `BridgeService.syncWorkspaceIndex` across full dataset: **`40.1 ms`**
- Resource stability across worker cycles: open file descriptors remained identical before/after (`fdsBeforeWorkers: 118` → `fdsAfterWorkers: 118`), V8 heap finished at `39.4 MB` (below initial `40.6 MB`).

### 5.2 Sustained Collaboration Soak (`node scripts/soak-phase7.mjs --duration-seconds=180`, exit `0`)
Ran continuously for **`180 s`** (3 minutes, `18` telemetry intervals every `10 s`) exercising real `node:sqlite` WAL transactions, inbox drops, `Orchestrator` dispatch, real subprocess execution, cancellations, worker non-zero exit crash recovery, `GitService.getTaskDiff`, Context Vault optimistic concurrency updates, and session switching:
- **Total cycles completed:** **`1,020`** (`778` succeeded, `129` cancelled, `113` non-zero crash recovery cycles)
- **Post-soak `PRAGMA integrity_check`:** **`ok`**
- **Event listeners:** Peak `AntigravityManager` `'event'` listener count stayed constant at **`1`**, returning to **`0`** after `orchestrator.close()`
- **V8 Heap:** Sawtooth GC cycles between `25.0 MB` and `52.0 MB`, settling cleanly to **`30.9 MB`** at shutdown (zero sustained heap leak)
- **Process RSS & FDs:** Active RSS stabilized cleanly from `224.3 MB` → `281.4 MB` across 1,020 WAL/child cycles; open FDs remained bounded (`121–127` active, returning to **`115`** post-shutdown); post-close child count: **`0`**.
- **Limitation note:** A full 30-minute soak (`--duration-seconds=1800`) was not executed within single-turn time bounds; `scripts/soak-phase7.mjs` supports `1800s` default execution for release CI/maintainer runs.

---

## 6. Real Integrations vs. Simulated/Mocked Coverage

| Verification Scope | Integration Kind | Result & Scope Details |
|---|---|---|
| `npx vitest run tests/antigravity.smoke.test.ts` | **Real Integration** (host `agy` CLI + real SQLite + real Bridge outbox) | **1/1 passed** (`39.00s`); connected to `/home/roonakyadav/.local/bin/agy`, streamed response, persisted messages, and verified signed outbox Markdown. |
| Isolated Git + SQLite + Bridge (`tests/phase7FailureRecovery.test.ts`, `tests/phase2CoreWorkflow.test.ts`, `tests/gitInspectionService.test.ts`, `scripts/stress-phase7.mjs`) | **Real SQLite + Real Git CLI + Real Chokidar + Real Child Processes** (`mock-agy` / wrapper binaries for deterministic worker fault injection) | All assertions passed (`51/51` files, `416/416` tests in `test:ci`). Live worker crashes, `SIGINT` ignore escalation, deleted repos, malformed `git_boundary_json`, legacy `v1 → v9` DB upgrades, and secret/IPC security boundaries exercised directly. |
| Linux Desktop & Candidate AppImage Runtime (`release/candidate/linux-unpacked/knot`, `release/candidate/Knot-1.0.0.AppImage`) | **Real Packaged Electron Runtime** on native Hyprland Wayland & X11 | Verified Hyprland native Wayland window (`class: "knot"`, `xwayland: false`, size `1512×818`, DPR `1.25`), X11 (`--ozone-platform=x11`) launch, clean `SIGINT` shutdown (`0` orphaned children on unpacked binary), single-instance second-launch exit (`0`), clipboard write (`navigator.clipboard.writeText`), empty-`PATH` missing prerequisite checks, and isolated desktop launcher install + `desktop-file-validate`. |

---

## 7. Quality Gate & Security Audit Results

| Command | Exit Code | Exact Observed Result |
|---|---|---|
| `npm run typecheck` | `0` | Clean TypeScript compilation (`tsc --noEmit`). |
| `npm run lint` | `0` | Zero ESLint errors or warnings across `src` and `tests`. |
| `npm run test:ci` | `0` | **51/51 test files, 416/416 tests passed** (`3.75s`), zero failures, zero unhandled rejections. |
| `npx vitest run tests/antigravity.smoke.test.ts` | `0` | **1/1 live host `agy` smoke test passed** (`39.00s`). |
| `npm run build` | `0` | Renderer (`dist/renderer`), Main (`340.59 kB`), and Preload (`7.99 kB` CJS) built cleanly with zero oversized-chunk warnings. |
| `node scripts/verify-packaging.mjs --dir release/candidate` | `0` | AppImage (`120.37 MiB`), unpacked binary (`223.76 MiB`), `app.asar` (`1.72 MiB`, `81` files), `node:sqlite`, sandboxed `preload`, and leak scan passed. |
| `node scripts/stress-phase7.mjs` | `0` | 101p/501s/10k msgs/10k tasks/100k events + 101-file diff + 5k stream burst + 8 worker cycles passed. |
| `node scripts/soak-phase7.mjs --duration-seconds=180` | `0` | 180s continuous soak, 1,020 cycles, `PRAGMA integrity_check = ok`, 0 listener/FD/child leaks. |
| `npm run audit:ci` (`node scripts/audit-dependencies.mjs`) | `1` | **0** production runtime advisories (`111` nodes); **24** unhandled upstream dev/packaging-only advisories (`tar@7.5.24`, `glob@7.2.3`, `minimatch`) inside `electron-builder@26.18.0` + `1` documented dev exception (`GHSA-g3hv-75wg-m249`). |
| `git diff --check` | `0` | Clean whitespace/conflict-marker check across working tree. |

---

## 8. Remaining Limitations & Open Blockers

1. **Upstream `electron-builder` v26 Dev-Tooling Advisories (Release Blocker for Green `audit:ci`):** `npm run audit:ci` exits `1` due to `24` dev/packaging-only advisories in `electron-builder@26.18.0` transitive dependencies (`tar`, `glob`, `minimatch`), which are excluded from `app.asar`. Production runtime dependencies remain at **`0` vulnerabilities**.
2. **Extended 30-Minute Soak Duration:** Live sustained soak was observed for **180 seconds (1,020 cycles)** rather than a full 1,800-second wall-clock run; run `node scripts/soak-phase7.mjs --duration-seconds=1800` during release sign-off for full 30-minute confirmation.
3. **AppImage `APPIMAGE_EXTRACT_AND_RUN=1` Signal Forwarding:** When FUSE2 is unavailable and AppImage executes via extracted Type-2 runtime shim (`APPIMAGE_EXTRACT_AND_RUN=1`), sending `SIGINT` to the outer AppImage shim PID leaves child Chromium processes running if the outer C shim exits immediately without forwarding `SIGINT`; shutting down cleanly via the window close/quit lifecycle (`app.quit()`) or running the extracted `knot` binary terminates all 8 child processes with `0` orphans.
4. **Active Host Remote Preservation:** Live Desktop Commander interactive pairing against host `PID 10669` and replacement of installed `release/Knot-1.0.0.AppImage` (`PID 10514`) remain intentionally deferred to avoid severing the active remote session.

---

## 9. Suggested Local Git Commit Message

```text
fix(reliability,perf): harden process lifecycle, cancel races, SQLite indexes, and conversation scaling (Phase 7)
```
