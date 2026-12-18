# Knot: ChatGPT-Led Multi-Agent Orchestration Architecture

This document specifies the technical architecture, communication protocols, queue lifecycle, safety execution policies, and user interface of **Knot's Orchestration Engine**.

> **Setup Guide**: For practical Desktop Commander MCP configuration, permission snippets, inbound/outbound Markdown schemas, and troubleshooting, see the dedicated [ChatGPT Bridge Setup & Protocol Specification](chatgpt-bridge-setup.md).

---

## 1. The 3-Participant Model

Knot establishes a multi-agent developer workspace connecting a user's web-based ChatGPT session to local repository code and Google Antigravity CLI execution. There are exactly three primary participants:

```
┌─────────────────────────────────────────────────────────────┐
│                 ChatGPT (The Orchestrator)                  │
│  - Sole planner & decision maker                            │
│  - Inspects code & reviews PRs via Desktop Commander MCP    │
│  - Formulates & assigns tasks to Antigravity                │
│  - Verifies results & plans next project milestones         │
└──────────────────────────────┬──────────────────────────────┘
                               │ Reads/Writes Markdown via
                               │ Desktop Commander Remote MCP
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                  Knot (The Workspace & Runtime)             │
│  - Local Electron app & persistent SQLite database          │
│  - Real-time workspace registry (workspace-index.md)        │
│  - Persistent FIFO Antigravity task queue                   │
│  - Safety policy engine (safe auto-approve vs sensitive gate)│
│  - Atomic outbox task result publisher                      │
│  - Canonical single-writer conversation log                 │
│  - 3-Panel Collaboration UI                                 │
└──────────────────────────────┬──────────────────────────────┘
                               │ Dispatches prompt & captures
                               │ NDJSON event stream
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 Antigravity (The Executor)                  │
│  - Focused implementation worker (Google Antigravity CLI)   │
│  - Executes tasks strictly inside project repository        │
│  - Reports tool actions, edits, test outcomes, and summary  │
│  - Never plans next steps or overrides project direction    │
└─────────────────────────────────────────────────────────────┘
```

### Roles and Boundaries

1. **ChatGPT — The Orchestrator**:
   - ChatGPT is the **sole planning and decision-making agent**.
   - Inspects project code directly using Desktop Commander Remote MCP tools (`read_file`, `list_directory`, `search_files`).
   - Reviews GitHub PRs and issues via existing browser connectors.
   - Breaks work into isolated, actionable implementation tasks.
   - Reports background progress (`activity`) and delegates tasks (`task_assignment`).
   - Reviews Antigravity's task completion reports and verifies code diffs and test suites.
   - Never directly modifies project code files when delegating to Antigravity; all code modifications are performed by the Executor.

2. **Antigravity — The Executor**:
   - Antigravity is the **implementation worker** running on the local machine.
   - Runs with its working directory strictly bound to the target project's repository.
   - Receives standardized task contracts from Knot containing objectives, constraints, and acceptance criteria.
   - Modifies files, runs test suites, and generates concise completion reports.
   - Never independently plans project milestones or manages GitHub repositories.

3. **Knot — The Workspace & Orchestration Runtime**:
   - Provides the local execution environment, process manager, and SQLite persistence.
   - Monitors the filesystem bridge mailbox (`app.getPath('userData')/bridge/v1/`).
   - Maintains a real-time global registry (`workspace-index.md`).
   - Ingests task assignments, validates protocols, and prevents duplicate deliveries.
   - Manages a persistent SQLite task queue with per-session isolation and FIFO priority sorting.
   - Enforces safety policies: auto-approves safe development tasks, gates sensitive operations for user confirmation.
   - Dispatches tasks to Antigravity and captures streaming NDJSON telemetry.
   - Publishes deterministic task results (`task-<id>-result.md`) to the outbox and appends canonical conversation records.

---

## 2. Desktop Commander MCP Configuration

ChatGPT interacts with the Knot filesystem bridge and the user's project repositories using **Desktop Commander Remote MCP**.

### Permissions Configuration

To enable full orchestration capability, Desktop Commander must be configured with access to **both**:
1. Knot's Bridge Root directory (`<bridgeRoot>`).
2. The Project's Repository directory (`<repositoryPath>`).

#### Example `allowedDirectories` Configuration:

```json
{
  "allowedDirectories": [
    "/home/username/.config/Knot/bridge/v1",
    "/home/username/Projects/my-app"
  ]
}
```

In Knot, users can copy this exact JSON snippet directly from **Settings -> Connections -> Advanced connection diagnostics**.

---

## 3. Bridge Filesystem Protocols

All inter-agent communication occurs via standardized Markdown files with structured JSON headers.

### Directory Structure

```text
bridge/
└── v1/
    ├── bridge-instructions.md   <-- Instructions for ChatGPT Orchestrator
    ├── workspace-index.md       <-- Real-time registry of projects, sessions, tasks
    ├── projects/
    │   └── <project-id>/
    │       └── sessions/
    │           └── <session-id>/
    │               ├── inbox/
    │               │   └── chatgpt/       <-- ChatGPT drops inbound messages & tasks
    │               ├── processed/
    │               │   └── chatgpt/       <-- Accepted messages moved here
    │               ├── rejected/
    │               │   └── chatgpt/       <-- Malformed messages + .error.json diagnostic
    │               ├── outbox/
    │               │   └── knot/          <-- Outbound responses & task-<id>-result.md
    │               └── conversation.md    <-- Authoritative conversation log
    └── README.md
```

### Protocol Types

#### 1. Task Assignment (`type: "task_assignment"`)
ChatGPT delegates an implementation task to Antigravity by writing to `inbox/chatgpt/<uuid>.md`:

```markdown
<!-- KNOT_MESSAGE_V1
{
  "id": "c1f7b029-d50c-4ad9-906d-e490ad312384",
  "protocol": "v1",
  "projectId": "p-1001",
  "sessionId": "s-2002",
  "sender": "chatgpt",
  "recipient": "antigravity",
  "type": "task_assignment",
  "createdAt": "2026-11-24T12:00:00.000Z",
  "metadata": {
    "title": "Fix token expiration edge case in auth module",
    "priority": "high",
    "executionMode": "default",
    "acceptanceCriteria": [
      "Unit tests pass for expired tokens",
      "No regression in login flow"
    ]
  }
}
-->

# Fix token expiration edge case

## Objective
Update the auth token expiration check to handle expired tokens gracefully without throwing unhandled exceptions.

## Acceptance Criteria
- [ ] Unit tests pass for expired tokens
- [ ] No regression in login flow

## Constraints
- Modify only src/main/auth.ts and tests/auth.test.ts
- Run `npm test tests/auth.test.ts` to verify
```

#### 2. Orchestration Activity (`type: "activity"`)
ChatGPT reports research, code inspection, or PR reviews without creating tasks or polluting `conversation.md`:

```markdown
<!-- KNOT_MESSAGE_V1
{
  "id": "e2a4c108-b80c-4573-a81d-e591cf381921",
  "protocol": "v1",
  "projectId": "p-1001",
  "sessionId": "s-2002",
  "sender": "chatgpt",
  "recipient": "knot",
  "type": "activity",
  "createdAt": "2026-11-24T12:05:00.000Z",
  "metadata": {
    "category": "repo_inspection",
    "reference": "src/main/auth.ts"
  }
}
-->

# Repository Inspection: Token Validation Logic
Inspected token validation logic in `src/main/auth.ts`. Discovered that expired tokens return undefined instead of rejecting with `ERR_TOKEN_EXPIRED`.
```

Valid activity categories:
- `repo_inspection`
- `code_review`
- `pr_review`
- `planning`
- `verification`
- `other`

Activity events are stored in the SQLite `events` table as `chatgpt_activity` events and rendered inside Knot's grouped conversation activity rows and **Execution Inspector → Activity**.

#### 3. Task Result (`task-<taskId>-result.md`)
When Antigravity completes a task, Knot writes a deterministic result file to `outbox/knot/task-<taskId>-result.md`:

```markdown
<!-- KNOT_MESSAGE_V1
{
  "id": "d3810283-4a12-4211-9a71-f92182910245",
  "protocol": "v1",
  "projectId": "p-1001",
  "sessionId": "s-2002",
  "sender": "knot",
  "recipient": "chatgpt",
  "type": "task_result",
  "createdAt": "2026-11-24T12:10:00.000Z",
  "metadata": {
    "taskId": "task-uuid-1234",
    "status": "succeeded",
    "filesChanged": ["src/main/auth.ts", "tests/auth.test.ts"],
    "summary": "Updated token expiry check and added unit tests."
  }
}
-->

# Task Result: Fix token expiration edge case in auth module

- **Task ID**: `task-uuid-1234`
- **Status**: `succeeded`
- **Completed At**: `2026-11-24T12:10:00.000Z`

## Summary
Updated token expiry check and added unit tests.

## Files Changed
- `src/main/auth.ts`
- `tests/auth.test.ts`
```

#### 4. Real-time Workspace Index (`workspace-index.md`)
Knot maintains an atomic, up-to-date registry of all projects, sessions, active workers, and tasks at `<bridgeRoot>/workspace-index.md`:

```markdown
# Knot Workspace Index

Generated: 2026-11-24T12:10:00.000Z

## Projects & Sessions

### Alpha Project
- **Project ID**: `p-1001`
- **Repository Path**: `/home/user/Projects/alpha`
- **Sessions**:
  - `s-2002`: **Auth Orchestration** (active)
    - Worker Status: `ready`
    - Tasks (1 total, 0 queued, 0 running, 1 succeeded)
      - `[succeeded]` Fix token expiration edge case in auth module (priority: high)
```

---

## 4. Persistent Task Queue & Execution Policies

### Queue Lifecycle State Machine

```
                      ┌──────────────────────┐
                      │ Ingested from Inbox  │
                      └──────────┬───────────┘
                                 │
                   Policy: Is task sensitive?
                   ┌─────────────┴─────────────┐
          Safe     │                           │ Sensitive
                   ▼                           ▼
          ┌────────────────┐          ┌───────────────────┐
          │     queued     │          │ awaiting_approval │
          └────────┬───────┘          └─────────┬─────────┘
                   │                            │
                   │               User Action: │
                   │         ┌──────────────────┴──────────────────┐
                   │         │                                     │
                   │         ▼ Approve                             ▼ Reject
                   │  ┌──────────────┐                     ┌───────────────┐
                   └──►   approved   │                     │   cancelled   │
                      └──────┬───────┘                     └───────────────┘
                             │
                             ▼ Concurrency Gate (1 active task per session)
                      ┌──────────────┐
                      │   running    │
                      └──────┬───────┘
                             │
            Execution Outcome│
            ┌────────────────┴────────────────┐
            │                                 │
            ▼ Succeeded                       ▼ Failed
     ┌──────────────┐                  ┌──────────────┐
     │  succeeded   │                  │    failed    │
     └──────────────┘                  └──────┬───────┘
                                              │ User Action: Retry
                                              ▼
                                       ┌──────────────┐
                                       │    queued    │
                                       └──────────────┘
```

### Safety Execution Policies & Trust Boundaries

Knot inspects every task assignment's title, body, and acceptance criteria against deterministic security heuristics and project trust modes:

| Category | Indicators / Patterns | Action in `approval_required` (Default) | Action in `trusted` (Opt-In) |
|---|---|---|---|
| **Ordinary / Safe Tasks (`safe`)** | Project-local file edits, unit tests, linters, documentation, formatting | Placed in `awaiting_approval` requiring user approval | Auto-approved and queued for dispatch |
| **Sensitive Operations (`sensitive`)** | `git push`, remote merges, deployments, package releases, `rm -rf`, database drops, secrets, `.env` access | **Always requires explicit user approval** | **Always requires explicit user approval** |
| **Ambiguous Operations (`ambiguous`)** | Unclassified, opaque, or broad requests | **Always requires explicit user approval** | **Always requires explicit user approval** |

#### Cryptographic Content Hash Binding & Invalidation
- **Deterministic SHA-256 Hashing**: A task's canonical content (`title\n---\ndescription\n---\nacceptanceCriteria`) is hashed to generate `contentHash`.
- **Approval Binding**: When approved by the user, `approvedContentHash` is permanently stamped.
- **Tampering Invalidation**: If an approved task's instructions are modified before dispatch, `TaskRepository.update` automatically invalidates approval, resetting `status` to `awaiting_approval`.
- **Pre-Dispatch Verification**: `TaskDispatcher.executeTask` recomputes the content hash and compares it against `approvedContentHash`. Any mismatch blocks execution and revokes approval.
- **Non-Silent Retries**: Retrying a task whose instructions were materially altered requires explicit user re-approval.

#### Antigravity Native Permission Safeguards
- Knot strictly preserves Antigravity's native permission model.
- Knot **NEVER** passes `--dangerously-skip-permissions`, `--always-proceed`, or simulated keyboard confirmations.
- Working directories are strictly validated to reside within the registered project repository root via `validateRepositoryPath`. Working in root `/`, home `~`, or outside project bounds is blocked.
- IPC handlers strip any client-supplied executable paths to prevent arbitrary binary execution.

#### Concurrency and FIFO Guarantees
- Concurrency limit is strictly **1 active task per session**.
- Tasks are ordered by Priority (`urgent` > `high` > `normal` > `low`) and then FIFO (`created_at ASC`).
- When a task completes, the next eligible approved task in the session queue is dispatched automatically.
- Upon application restart, in-flight tasks left in `running` state are safely transitioned to `failed` or `interrupted` with diagnostic reason preserved (`Interrupted by application restart...`), avoiding unsafe duplicate execution while enabling explicit user inspection or retry.

---

## 5. Conversation-First Unified Workspace UI

The Knot workspace provides one unified, conversation-first desktop shell implemented in `CollaborationWorkspace.tsx`:

1. **Top Bar (`TopBar.tsx`, 44px):**
   - Left sidebar collapse toggle (`Ctrl+B`), Knot logo & return-to-workspace trigger, quiet `Project / Session` breadcrumb, and right Execution Inspector toggle (`Ctrl+I`, with pending-approval dot when collapsed).
2. **Unified Sidebar (`UnifiedSidebar.tsx`, resizable 180–360px):**
   - Combines registered Projects, grouped Sessions with live approval/running dots, quick `+ New session` actions, collapsible `Ctrl+K` filter, project menu (`New session`, `Manage projects`, `Archive project`), and pinned `Settings` footer.
3. **Center Canvas — Conversation Stream & Unified Composer (`ConversationStream.tsx` + `UnifiedComposer.tsx`):**
   - Chronological primary feed merging canonical messages (You, ChatGPT, Antigravity, Knot) with grouped collapsible inline agent activity, live Antigravity streaming turns, and prominent inline security approval gates (`TaskApprovalPreview`, `Approve & run`, `Reject`).
   - Single canonical multiline composer with recipient selector (`chatgpt` / `antigravity`), truthful outbox/readiness hints, `Enter` submission, active `Stop` cancellation, and inline error banners.
4. **Optional Right Execution Inspector (`ExecutionInspector.tsx`, 360–400px, collapsed by default):**
   - Four clean tabs (`Ctrl+1`–`Ctrl+4`): **Tasks** (`AntigravityExecutionPanel`), **Changes** (repository branch/status + task diffs -> `GitDiffViewer`), **Context** (stacked `ContextVaultPanel` + expandable `Dialog`), and **Activity** (`UnifiedTimelinePanel`).
5. **Bottom Status Bar (`StatusBar.tsx`, 28px) & Centralized Settings (`SettingsView.tsx`):**
   - Compact status bar strictly separating verified connectivity (`ChatGPT connected` only when both Desktop Commander `connectionVerified` and Bridge `handshakeState === 'verified'`) from process presence, paired with Antigravity readiness and task/approval counts. Clicking status items or `Settings` (`Ctrl+,`) opens centralized configuration for Projects, Antigravity, Desktop Commander, ChatGPT Bridge, Reliability, Security Policy, and Keyboard Shortcuts.

---

## 6. Task-Linked Git Change Inspection & Diff Viewer

Knot includes a read-only Git change inspection engine and modal diff viewer that lets developers review the exact code changes produced by an Antigravity task execution.

### Architectural Invariants & Safety Guarantees

1. **Strictly Read-Only Execution**:
   - Git inspection is 100% read-only.
   - Whitelisted Git commands: `git rev-parse`, `git status --porcelain=v1`, `git diff`, `git log`, `git cat-file`.
   - Modifying commands (`git add`, `commit`, `push`, `pull`, `checkout`, `switch`, `reset`, `rebase`, `merge`, `clean`) are strictly blocked at the service boundary.
   - All Git processes are invoked via `child_process.spawn` with explicit argument arrays, `shell: false`, a 10-second timeout, and a 5 MB maximum output buffer.

2. **Security & Boundary Validation**:
   - **Repository Root Containment**: Validates that target repositories are registered project directories. Absolute paths outside project bounds are rejected.
   - **Path Traversal Protection**: Rejects file paths containing `..`, null bytes, or directory traversal sequences.
   - **Symlink Escape Prevention**: Evaluates canonical paths using `fs.realpathSync` to prevent symlinks from escaping repository boundaries.
   - **Commit Hash Validation**: Validates hashes against strict hex regex (`^[0-9a-fA-F]{4,40}$`) to prevent argument injection.

3. **Task Boundary Snapshots**:
   - **Start Baseline**: At task dispatch (`TaskDispatcher.dispatch`), Knot captures a snapshot of the repository: HEAD commit, branch, working-tree clean/dirty state, and lists of existing staged, unstaged, and untracked files.
   - **Completion Snapshot**: When Antigravity completes a task, Knot verifies whether a new commit was made, captures the ending HEAD commit, and records the final working-tree state.
   - **Database Persistence**: The complete boundary snapshot is persisted in SQLite table `tasks` under `git_boundary_json` (Migration 004).

4. **Task Attribution Confidence & Provenance**:
   - Knot calculates attribution confidence based on repository state at task dispatch and completion:
     - **High Confidence**: Clean working tree at task dispatch, and verified commit or uncommitted changes cleanly attributable to the task.
     - **Medium Confidence**: Clean working tree at start, but changes remain in uncommitted working tree alongside other edits.
     - **Low / Uncertain**: Dirty working tree existed prior to task dispatch, or the repository has drifted since task completion.
   - **File Provenance Labels**:
     - `Git-derived`: Discovered directly from verified Git commit diffs or working-tree status.
     - `Antigravity-reported`: Matches files explicitly reported in Antigravity's completion summary.
     - `Attribution uncertain`: Pre-existing uncommitted files at dispatch, or files modified after completion.

5. **Repository Drift Detection**:
   - When inspecting a previously completed task, Knot compares the current repository HEAD and working-tree state with the task's completion snapshot.
   - If HEAD has moved or subsequent edits have occurred, a prominent warning banner is displayed: *"Repository state moved: HEAD or working tree has changed since this task completed. Current diff may reflect subsequent edits."*

6. **Sensitive File & Binary Omission Policy**:
   - **Sensitive Files**: Changed files matching sensitive patterns (`.env*`, `*.pem`, `*.key`, `id_rsa*`, `credentials.json`, `secrets.*`, passwords, tokens) have their raw diff suppressed. The viewer displays: *"Diff omitted: File may contain sensitive credentials or secrets."*
   - **Binary Files**: Files containing null bytes or binary magic headers are detected and their diff suppressed: *"Diff omitted: Binary file detected."*
   - **Large Files**: Diffs exceeding the display threshold (250 KB / 5,000 lines) are suppressed with: *"Diff omitted: File exceeds display threshold."*

7. **User Interface & Visual Design**:
   - Built with Knot's flat dark desktop design system (`docs/UI_DESIGN_SYSTEM.md`).
   - Accessible from **Execution Inspector → Changes** (`Ctrl+2`), inline **Diff** / **Changes** buttons on task items, and **Settings → Diagnostics** trace links.
   - Displays task title, branch, short verified commit hash with one-click copy button, and attribution confidence badge.
   - Split layout: searchable changed files sidebar with filter chips (All, Added, Modified, Deleted, Uncertain), and unified diff viewer with line numbers, additions/deletions counters, and syntax-highlighted hunk lines.

---

## 7. Project Context Vault & Session Continuity

Knot includes a persistent, versioned context-management system that ensures ChatGPT retains project continuity across session boundaries without requiring manual re-explanation of architecture, domain models, or technical constraints.

> **Architectural Invariant**:
> **Knot must NOT generate AI summaries, make decisions, plan tasks, or determine what information ChatGPT needs.**
> ChatGPT is the sole author and decision-maker for project context. Knot's role is strictly limited to schema validation, optimistic concurrency control, SQLite versioning, disk materialization, task contract injection, and visual presentation.

For complete details, see [Project Context Vault Specification](context-management.md).

### 7.1 Architecture & Workflow

```text
┌─────────────────────────────────────────────────────────────┐
│                 ChatGPT (The Orchestrator)                  │
│  - Inspects context-manifest.md and context/*.md            │
│  - Authors ADRs, constraints, and session handoffs          │
│  - Submits updates via context_update bridge messages       │
│  - References context IDs & revisions in task assignments   │
└──────────────────────────────┬──────────────────────────────┘
                               │ Markdown Bridge (context_update)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                  Knot (The Workspace Runtime)               │
│  - Validates payload schema & expectedRevision (OCC)        │
│  - Persists current documents & immutable revision history  │
│  - Detects & isolates concurrency conflicts in SQLite       │
│  - Materializes markdown docs & atomic context-manifest.md  │
│  - Injects referenced context into Antigravity task contract│
│  - Renders Context Vault Panel in Collaboration Workspace   │
└──────────────────────────────┬──────────────────────────────┘
                               │ Read-Only Context Injection
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 Antigravity (The Executor)                  │
│  - Receives read-only context in task dispatch contract     │
│  - Strictly bound to project repository implementation      │
│  - Cannot modify or overwrite context vault records         │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 Core Capabilities & Guarantees

1. **Two Distinct Scopes**:
   - **Project Scope (`scope: "project"`)**: Durable context that outlives individual sessions (e.g., `architecture_decisions`, `technical_constraints`, `domain_concepts`, `coding_standards`). Materialized to `projects/<projectId>/context/<contextId>.md`.
   - **Session Scope (`scope: "session"`)**: Context tied to a specific session (e.g., `session_handoff`, next steps, WIP notes). Materialized to `projects/<projectId>/sessions/<sessionId>/context/<contextId>.md`.

2. **Optimistic Concurrency Control (OCC)**:
   - When ChatGPT updates a document, it supplies `expectedRevision`.
   - If `expectedRevision` matches the current SQLite revision, the document is safely updated and revision history incremented.
   - If a collision occurs (stale revision), the existing document is preserved intact without mutation. The conflict details are recorded in `context_conflicts` and an alert banner is displayed in the Knot desktop UI.

3. **Deterministic Context Manifest**:
   - Knot atomically writes `projects/<projectId>/context-manifest.md` on every update, cataloging active documents with relative links and category badges.
   - Linked directly from `workspace-index.md` so ChatGPT can immediately discover project knowledge upon opening the repository.

4. **Task Contract Context Injection**:
   - In `task_assignment` frontmatter, ChatGPT can specify `metadata.contextReferences: [{ id: "...", revision: ... }]`.
   - Knot validates that referenced documents belong to the active project and are non-archived.
   - Knot injects the requested context directly into the task prompt sent to Antigravity under `## Attached Project & Session Context (Read-Only)`.
   - Documents not explicitly referenced by ChatGPT are never injected. Antigravity cannot modify context documents.

5. **Context Vault User Interface**:
   - Integrated into **Execution Inspector → Context** (`Ctrl+3`) with an expandable fullscreen dialog for extended reading and editing.
   - Features active session handoff summary cards, unresolved conflict alerts, category filters, real-time search, and Markdown rendering.
   - Includes full revision history timeline and line-by-line diff comparison powered by `diffLines`.
   - Styled with Knot's flat dark semantic tokens defined in `docs/UI_DESIGN_SYSTEM.md`.

---

## 8. Unified Execution Timeline & Audit Trail

Knot maintains an append-only, chronological, project-aware activity and execution timeline that records the full multi-agent development lifecycle.

For the comprehensive specification, see 👉 **[Unified Execution Timeline & Audit Trail](execution-timeline.md)**.

### Highlights

1. **Strict Provenance vs. Independent Observation**:
   - Reported activities from ChatGPT (`chatgpt_reported`) and Antigravity (`antigravity_reported`) are explicitly labeled and distinguished from independently observed runtime events (`knot_observed`) and Git-verified states (`git_verified`).
2. **Three Timeline Scopes**:
   - **Project Scope**: Cross-session history, context revisions, and global development milestones.
   - **Session Scope**: Inbound/outbound bridge activity, task lifecycle transitions, and active streaming.
   - **Task Trace Scope**: Focused deep audit of a single task partitioned into 7 lifecycle stages (`assignment`, `queue`, `approval`, `execution`, `git`, `completion`, `verification`).
3. **Secret Redaction & Export**:
   - Task traces can be exported as Markdown or JSON, with sensitive secrets (bearer tokens, API keys, private keys, passwords) automatically scrubbed via centralized sanitization.
4. **Visual Inspection**:
   - Integrated into **Execution Inspector → Activity** (`Ctrl+4`) via `UnifiedTimelinePanel` (`docs/UI_DESIGN_SYSTEM.md`).

---

## 9. Runtime Reliability, State Reconciliation & Recovery

Knot guarantees predictable behavior and data integrity across process crashes, unexpected halts, and out-of-order filesystem events.

For the comprehensive specification, see 👉 **[Runtime Reliability & Recovery](reliability-and-recovery.md)**.

### Highlights

1. **Strict Legal Transition Enforcement**:
   - Task state transitions are strictly governed by `LEGAL_TASK_TRANSITIONS`. Invalid state mutations throw errors before execution.
2. **At-Most-Once Execution (Atomic CAS)**:
   - `claimNextExecutable` executes an atomic SQL Compare-and-Swap claim (`status = 'queued' AND approval_status = 'approved' -> status = 'running'`). No two workers can ever claim or execute the same task.
3. **Automated State Reconciliation**:
   - Automatically executed on startup and available on-demand via IPC.
   - Recovers in-flight tasks trapped in `running` to `interrupted`, logging an audit trail event while preserving approval gates. Does not auto-re-execute without user retry.
   - Detects on-disk context file loss and re-materializes files from canonical SQLite records.
   - Detects on-disk context drift via SHA-256 and alerts without overwriting canonical database records.
   - Re-materializes missing task result markdown files in `outbox/knot/`.
   - Re-processes un-ingested files in `inbox/chatgpt/`.
4. **Bounded Process Termination**:
   - Child processes receive graceful shutdown signals (`stdin.end()`, `SIGTERM`) with a 3000ms bounded timeout before fallback `SIGKILL`.
5. **Interactive Runtime Diagnostics**:
   - **Settings -> Diagnostics** (`DiagnosticsSettingsSection`) exposes live subsystem health, redacted Desktop Commander logs, diagnostics summary copy, and manual state reconciliation.

---

## 10. Source Module Boundaries

Following Phase 3 stabilization and cleanup, the codebase is organized into four strictly separated layers (zero cross-layer runtime violations, zero runtime circular dependencies):

- **`src/main/` (Privileged Electron main process):**
  - `index.ts`: Single-instance lock, service composition, event forwarding, and graceful shutdown lifecycle.
  - `window.ts`: Sandboxed `BrowserWindow` creation (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `preload/index.cjs`), navigation/CSP guards, and escaped error fallback pages.
  - `ipc/context.ts`: Shared `MainIpcContext`, `validateIpcSender`, `isPathAllowedForOpen`, and typed service accessor guards.
  - `ipc/registerCoreIpc.ts` & `ipc/registerCollaborationIpc.ts`: All 71 explicitly validated IPC handlers partitioned into core local runtime and collaboration subsystems.
  - `database/`, `bridge/`, `antigravity/`, `orchestration/`, `git/`, `reliability/`, `security/`: Domain services and SQLite repositories. `database/migrations/types.ts` isolates migration interfaces from migration registration.
- **`src/preload/` (Typed IPC bridge):**
  - `index.ts`: Minimal `contextBridge.exposeInMainWorld('knotApi', ...)` wrapper matching all 71 main-process IPC channels 1:1.
- **`src/shared/` (Common contracts & state models):**
  - `types.ts`, `taskStateModel.ts`, `logSanitizer.ts`, `bridgeProtocol.ts`: Shared types, legal task transition rules, secret redaction, and bridge message validation.
- **`src/renderer/` (Presentation & UI state):**
  - `hooks/useWorkspaceData.ts`: Workspace project/session/task/context loading, bridge/orchestration subscriptions, and task action handlers.
  - `hooks/useAppPreferences.ts`: Persistent user preferences (`defaultRecipient`, `confirmBeforeStoppingAgents`, `density`, `fontScale`, `reducedMotion`, `onboardingCompleted`, `onboardingStep`) and document-level display attribute syncing.
  - `hooks/useClipboard.ts`: Centralized safe clipboard helper with automatic timer cleanup.
  - `hooks/useSystemStatus.tsx`: Single source of truth for agent/bridge/commander health derivation.
  - `components/ui/`: Reusable primitives (`Button`, `IconButton`, `Input`, `Textarea`, `Select`, `SearchInput`, `Checkbox`, `Switch`, `Dialog`, `DropdownMenu`, `Tooltip`, `Tabs`, `Separator`, `StatusIndicator`, `StatusBadge`, `Badge`, `EmptyState`, `LoadingState`, `ErrorState`, `Spinner`, `Toast`, `ScrollArea`, `Toolbar`, `PanelHeader`, `PageShell`, `SessionSelector`, `KeyboardShortcut`, `CodeBlock`, `MarkdownContent`, `CopyableMonoChip`, `ErrorBanner`).
  - `components/Onboarding/`: Persistent 5-step first-run onboarding wizard (`OnboardingFlow`).
  - `components/Settings/`: Centralized 8-category settings interface (`SettingsView`, `GeneralSettingsSection`, `AgentsSettingsSection`, `ConnectionsSettingsSection`, `ProjectsSettingsSection`, `AppearanceSettingsSection`, `SecuritySettingsSection`, `DiagnosticsSettingsSection`, `AboutSettingsSection`).
  - `components/Workspace/`: Unified conversation-first shell (`CollaborationWorkspace`, `TopBar`, `UnifiedSidebar`, `ConversationStream`, `UnifiedComposer`, `ExecutionInspector`, `StatusBar`, `WorkspaceModals`, `ContextVaultPanel`, `ContextVaultModals`, `ContextRevisionViews`, `UnifiedTimelinePanel`, `TimelineTaskTraceView`, `timelineHelpers`, `AntigravityExecutionPanel`, `TaskExecutionCards`, `GitDiffViewer`, `DiffHunkView`, `KeyboardShortcutsModal`).




