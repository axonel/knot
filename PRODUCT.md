# Knot — Product Overview

## Users

Software developers coordinating AI coding workflows on Linux desktop workstations using ChatGPT (via Desktop Commander Remote MCP) and Google Antigravity CLI (`agy`).

## Purpose

Knot is a local desktop workspace for coordinating AI agents during software development. It connects ChatGPT and Antigravity through a unified conversation-first interface with local task queuing, explicit human approval gates, shared versioned context, and read-only Git diff inspection.

Knot does **not** run its own AI model and is not a replacement for ChatGPT or Google Antigravity. It coordinates external agents you already run, enforcing clear boundaries between planning, execution, and human review.

## Operating Environment

- **Primary verified OS:** Linux (tested on Arch Linux / Omarchy with Hyprland on Wayland and X11; packages shipped as Linux AppImage and unpacked Linux binary).
- **External agent dependencies:** Google Antigravity CLI (`agy`) and Desktop Commander Remote (`npx @wonderwhy-er/desktop-commander@latest remote`) + Git (`git`). Network connectivity is required by external AI services when actively collaborating with ChatGPT or Antigravity.
- **Data storage:** Local user-owned SQLite database (`knot.sqlite` in WAL mode) and filesystem bridge (`bridge/v1/`) under Electron's user data directory (`~/.config/knot/` on standard Linux setups, overridable via `XDG_CONFIG_HOME` / `KNOT_BRIDGE_ROOT` / `--user-data-dir`).

## Core Capabilities & Boundaries

- **Conversation-First Workspace:** Unified sidebar, chronological shared conversation stream, single message composer (`ChatGPT` or `Antigravity` recipient), and collapsible right-hand `ExecutionInspector` (`Tasks`, `Changes`, `Context`, `Activity`).
- **Task Queue & Safety Policy:** Single-concurrency FIFO execution per project/session. Default `approval_required` policy holds every task for explicit user approval; opt-in `trusted` policy still forces manual approval on sensitive commands (`git push`, force flags, destructive deletions, path escapes, credentials). Approvals bind via SHA-256 hash to task title/description/criteria.
- **Antigravity safeguards:** Never passes `--dangerously-skip-permissions` or `--always-proceed`, spawns with `shell: false`, and confines working directory to the registered project repository root.
- **Project Context Vault:** SQLite-backed project and session context documents with version history, line diffs, Optimistic Concurrency Control (OCC), and read-only task contract injection.
- **Read-Only Git Inspection:** Captures task-boundary repository snapshots and renders unified diffs while omitting `.env*`, keys, binaries, and large files (`>250 KB`).
- **Local Privacy & Secret Redaction:** Zero telemetry or analytics. Tokens, API keys, passwords, and private key blocks are redacted prior to log/event persistence and trace export.
- **Visual Identity:** Flat dark desktop design system defined in [`docs/UI_DESIGN_SYSTEM.md`](docs/UI_DESIGN_SYSTEM.md).
