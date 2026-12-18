# Knot

<p align="left">
  <img src="public/knot-logo.svg" alt="Knot" width="56" height="56" />
</p>

**Knot is a local Linux desktop workspace for coordinating external AI coding agents—ChatGPT and Google Antigravity—with shared context, explicit human approval gates, and inspectable Git results.**

![Knot collaboration workspace showing conversation history and inline approval gates](docs/assets/screenshots/workspace.png)

---

## What Knot Does

Knot sits between your planning assistant and your local code execution worker so neither runs unchecked:

- **Planning (ChatGPT via Desktop Commander Remote MCP):** Inspects allowed directories, discusses approaches, records architectural decisions in the Context Vault, and submits structured `task_assignment` files across a local filesystem mailbox (`KNOT_MESSAGE_V1`).
- **Execution (Google Antigravity CLI, `agy`):** Runs locally inside the selected Git repository without auto-approval bypass flags, streaming tool actions and responses into Knot.
- **Control Plane (Knot):** Persists projects, sessions, conversations, task queues, context revisions, and telemetry in a local SQLite database, enforces human approval gates before sensitive operations run, and captures read-only Git diffs after execution.

Knot is **not** a standalone AI model, cloud-hosted service, or replacement for ChatGPT or Google Antigravity. It coordinates external tools you install and authorize on your workstation, and agent workflows require internet access when communicating with ChatGPT or Antigravity.

---

## Why Knot Exists

Coordinating a browser-based planner alongside a terminal coding agent usually means copying prompts back and forth by hand, losing shared context between sessions, and risking unreviewed shell commands. Knot keeps planning, execution, approvals, context documents, and Git diffs in one keyboard-driven Linux desktop application with an explicit local audit trail.

---

## Core Capabilities

- **Conversation-First Workspace:** Unified project/session sidebar (`Ctrl+B`), shared conversation stream merging user, ChatGPT, Antigravity, and Knot activity, single message composer with recipient targeting, and a collapsible **Execution Inspector** (`Ctrl+I`) for **Tasks**, **Changes**, **Context**, and **Activity**.
- **Explicit Approval & Integrity Gates:** New projects default to `approval_required`, holding every task until approved in the UI. Opt-in `trusted` mode still forces manual approval for sensitive operations (`git push`, merges, package publishes, deployments, destructive deletions, credential paths, and outside-repo paths). Approvals bind via SHA-256 hash to task title, description, and acceptance criteria.
- **Project Context Vault:** Durable project context (`architecture_decisions`, `technical_constraints`, `domain_concepts`, `coding_standards`) and ephemeral session handoffs persisted in SQLite with revision history, line diffs, Optimistic Concurrency Control (OCC), and read-only task injection.
- **Read-Only Git Inspection:** Captures repository snapshots before and after task dispatch, shows attribution confidence, and inspects staged, unstaged, untracked, and committed diffs while automatically omitting `.env*`, private keys, binaries, and files larger than 250 KB.
- **Centralized Settings & First-Run Onboarding:** Built-in 5-step setup flow checks OS, permissions, `git`, Node/`npx`, Desktop Commander status, and `agy` readiness, alongside unified settings for connections, security policies, diagnostics, and runtime details.

<details>
<summary>Additional Workspace Views (Execution Inspector, Git Diff Viewer, Settings, Onboarding)</summary>

| Execution Inspector (`Changes` tab) | Task Git Diff Viewer |
|---|---|
| ![Execution Inspector](docs/assets/screenshots/execution-inspector.png) | ![Git Change Inspection](docs/assets/screenshots/git-diff.png) |

| Centralized Settings (`Connections`) | First-Run Setup (`Environment check`) |
|---|---|
| ![Settings Connections](docs/assets/screenshots/settings-connections.png) | ![Onboarding Environment Check](docs/assets/screenshots/onboarding.png) |

*(Screenshots captured from the packaged Linux application against a temporary sample repository.)*

</details>

---

## Supported Platforms

- **Verified OS:** Linux (`x86_64`), tested on Arch Linux (including Omarchy) under Hyprland/Wayland and X11.
- **Formats:** Standalone `Knot-<version>.AppImage` and `linux-unpacked` executable.
- **Other Platforms:** macOS and Windows are not built, tested, or supported in `1.0.0`.

---

## Prerequisites

### Running the Packaged AppImage

- **Linux desktop environment** (Wayland or X11).
- **FUSE2 (`libfuse.so.2`)** for standard AppImage mounting, or set `APPIMAGE_EXTRACT_AND_RUN=1` (handled automatically when using `scripts/install-desktop.js`).
- *Node.js and npm are not required simply to launch the Knot desktop window.*

### External Agent & Tool Prerequisites

Configure only the external tools you plan to use:

- **Git CLI (`git`)** — required for repository validation and Git change inspection.
- **Node.js `>= 22.13.0` (`npx`)** — required to run Desktop Commander Remote (`npx @wonderwhy-er/desktop-commander@latest remote`) when connecting ChatGPT.
- **Google Antigravity CLI (`agy`)** — required for local automated task execution (`agy --version` / interactive authentication via `agy`).

---

## Installation

### Option 1: Standalone Linux AppImage

Download `Knot-1.0.0.AppImage` and its matching `SHA256SUMS.txt` from Releases (once published), verify the checksum, make it executable, and run it:

```bash
sha256sum -c SHA256SUMS.txt --ignore-missing
chmod +x Knot-1.0.0.AppImage
./Knot-1.0.0.AppImage
```

If your distribution does not include `libfuse2`, run:

```bash
APPIMAGE_EXTRACT_AND_RUN=1 ./Knot-1.0.0.AppImage
```

### Option 2: Desktop Launcher Integration (Source Checkout + AppImage)

From a cloned repository checkout, install a `.desktop` entry, XDG hicolor icons, and `~/.local/bin/knot` wrapper pointing to your AppImage:

```bash
npm run install:desktop -- --appimage /path/to/Knot-1.0.0.AppImage
```

To remove launcher shortcuts, desktop entry, and icons later without deleting your projects, database, or conversation history:

```bash
npm run uninstall:desktop
```

See [Privacy, Local Storage & Data Handling](docs/privacy-and-data.md) for explicit local data removal instructions.

### Option 3: Build from Source

```bash
git clone https://github.com/axonel/knot.git
cd knot
npm ci
npm run build
npm start
```

---

## Quick Start & Collaboration Workflow

1. **Launch Knot** — New installations open the 5-step onboarding guide to inspect prerequisites (`git`, `npx`, `agy`, and local folder permissions).
2. **Open a Project Repository** — Select a local project folder and start your first collaboration session.
3. **Connect Agents (`Settings → Connections`)** — Start Desktop Commander Remote (completing device pairing if prompted), grant Desktop Commander `allowedDirectories` access to your Bridge Root and project folder, verify the ChatGPT Bridge handshake, and confirm `agy` readiness.
4. **Plan with ChatGPT** — Use the unified composer (`ChatGPT`) or your ChatGPT session to explore the repo, update Context Vault records, and write `task_assignment` files.
5. **Review & Approve** — Inspect queued tasks inline inside the conversation; sensitive or default-gated operations require clicking **Approve & run** (`Ctrl+Enter`) before dispatch.
6. **Monitor Execution & Inspect Diffs** — Watch live Antigravity output inline or in the **Execution Inspector** (`Ctrl+I`), then open **Diff** (`Ctrl+2`) to review working-tree or commit changes before continuing.
7. **Resume Anytime** — Projects, conversations, task history, and Context Vault versions persist across restarts in `~/.config/knot/knot.sqlite`.

---

## Security & Privacy Model

- **Sandboxed Renderer:** `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, production Content Security Policy, external link validation, and sender frame verification (`validateIpcSender`) on every IPC handler.
- **Untrusted Bridge Inputs:** Inbound bridge files are checked via `fs.lstat` before opening (symlinks rejected), capped at 256 KB, validated for RFC 4122 UUIDs, and scoped to the target project and session. The `sender: chatgpt` header is transport metadata, not cryptographic authentication.
- **No Auto-Approve Bypass:** Knot never passes `--dangerously-skip-permissions` or `--always-proceed` to `agy` and never executes markdown instructions in a shell (`shell: false`).
- **Local-Only Data & Redaction:** No analytics or telemetry. Secrets, bearer tokens, private key blocks, and sensitive repository files (`.env*`, `*.key`, `*.pem`, credentials) are redacted from logs, exported traces, and Git diff views.

Read the full specifications:
- [Security Policy](SECURITY.md)
- [Security Threat Model](docs/security-threat-model.md)
- [Privacy, Local Storage & Data Handling](docs/privacy-and-data.md)

---

## Development & Architecture

```bash
npm run dev          # Launch Vite HMR dev server + Electron
npm run typecheck    # Run TypeScript checks across src/ and tests/
npm run lint         # Run ESLint across src/ and tests/
npm run test:ci      # Run automated Vitest suite (excl. live agy smoke test)
npm run audit:ci     # Run lockfile-aware dependency security audit
npm run build        # Build production renderer, main, and preload bundles
```

Additional documentation:
- [Orchestration Architecture](docs/orchestration-architecture.md)
- [ChatGPT Bridge Protocol Setup](docs/chatgpt-bridge-setup.md)
- [Project Context Vault](docs/context-management.md)
- [Unified Execution Timeline](docs/execution-timeline.md)
- [Runtime Reliability & Recovery](docs/reliability-and-recovery.md)
- [UI Design System](docs/UI_DESIGN_SYSTEM.md)
- [CI & Quality Gates](docs/ci-and-quality-gates.md)

---

## Contributing & Releases

- [Contributing Guide](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)
- [Third-Party Notices](THIRD_PARTY_NOTICES.md)

---

## License

Knot is licensed under the [MIT License](LICENSE) (`Copyright (c) 2026 Ronak Yadav`, subject to confirmed repository ownership). See [Third-Party Notices](THIRD_PARTY_NOTICES.md) for bundled open-source dependency attributions.
