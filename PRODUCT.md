# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Software developers and engineers coordinating autonomous AI agents (specifically ChatGPT as orchestrator and Google Antigravity as executor) on a local Linux developer workstation.

## Product Purpose

Knot is a dedicated standalone Linux desktop developer environment for autonomous AI agent collaboration. It provides unified orchestration, process management, a local filesystem communication bridge, and safety verification for independent AI agents to share context, inspect files, execute tasks, and inspect git diffs.

## Positioning

Unlike cloud-only orchestration platforms, web SaaS dashboards, or browser wrappers, Knot is a dedicated local desktop developer tool running directly on the developer's personal Omarchy Linux workstation (Lenovo laptop running Arch Linux with Hyprland on Wayland). It coordinates a 3-participant hierarchy: ChatGPT acts as the high-level planner and decision-maker (via Desktop Commander Remote MCP over a local filesystem bridge), Google Antigravity acts as the local implementation worker (via persistent `stream-json` CLI), and Knot serves as the desktop runtime, safety policy engine, local SQLite audit vault, and single-concurrency FIFO task manager.

## Operating Context

- Standalone desktop application window running via Electron (React + Tailwind CSS), installed and launched as a native Linux application (`knot.desktop` and AppImage).
- Target Machine: Personal Lenovo laptop running Arch Linux with the Omarchy Linux distribution.
- Desktop Environment & Compositor: Hyprland on Wayland, adhering to desktop window tiling, floating dimensions, and rapid keyboard navigation.
- Interacts directly with local developer tools: git CLI, `agy` (Google Antigravity CLI), SQLite (`node:sqlite`), and Desktop Commander Remote MCP.
- Operates under strict local filesystem boundaries (`app.getPath('userData')/bridge/v1/`).

## Capabilities and Constraints

- Dedicated standalone desktop application window — strictly NOT a website, SaaS platform, browser-based application, or web dashboard.
- Zero browser-oriented layouts: no website headers, promotional banners, browser navigation controls, or web hero sections.
- Exclusively targeted at the developer's personal Omarchy Linux workstation; no mobile responsiveness compromises or premature cross-OS distractions during this phase.
- Dense, engineering-focused desktop ergonomics: optimized for high information density, deep process inspection, split-panel workflows, keyboard shortcuts, and desktop resizing behaviors.
- Single-instance process management for child workers (Desktop Commander Remote, Antigravity CLI) with PID tracking and clean shutdown lifecycle hooks (`before-quit`).
- Local persistent SQLite database (`knot.sqlite`) with WAL journaling, strict foreign keys, and monotonic message sequencing.
- Bidirectional filesystem bridge (`KNOT_MESSAGE_V1` protocol) connecting ChatGPT and Knot without requiring API keys or DOM scraping.
- Persistent streaming Antigravity integration (`agy --input-format stream-json --output-format stream-json`) with session isolation and strict refusal of auto-approve flags.
- Task safety policies: auto-approval for safe development operations, explicit interactive user approval required for high-risk commands (e.g. `git push`, deletions).
- Task-boundary Git change inspection with read-only commands and secret/binary redaction.
- Versioned Project Context Vault with Optimistic Concurrency Control (OCC).
- Canonical design system & color tokens governed by `docs/UI_DESIGN_SYSTEM.md` (Warm Obsidian / Zinc Scale surfaces `#09090B`–`#1E1E24`, Knot Ember `#FF6E42` brand accent, semantic status `#22C55E` / `#F59E0B` / `#EF4444` / `#71717A`).
- Strictly preserves existing functionality, process management, filesystem bridge, security policies, and application architecture.

## Brand Commitments

- Name: Knot (repository: `axonel/knot`).
- Geometric knot logo symbolizing two independent agents collaborating across an intertwined real-time connection.
- Palette & Tokens: Defined in `docs/UI_DESIGN_SYSTEM.md` (Knot Ember `#FF6E42` brand accent, Warm Obsidian / Zinc Scale surfaces `#09090B`–`#1E1E24`, `#F4F4F5` primary text).
- Voice: Precise, dense, technical, safety-conscious developer tooling; zero marketing fluff, clear operational telemetry.

## Evidence on Hand

- Full implementation codebase in `src/` (Electron main process, preload, and React renderer with Antigravity, Bridge, DesktopCommander, and Workspace components).
- Formal architectural documentation in `docs/` (`orchestration-architecture.md`, `chatgpt-bridge-setup.md`, `context-management.md`, `execution-timeline.md`, `security-threat-model.md`, `reliability-and-recovery.md`, `ci-and-quality-gates.md`).
- Established SVG logo asset at `public/knot-logo.svg` and multi-resolution PNG icons in `build/icons/`.
- Native Linux desktop integration scripts (`scripts/install-desktop.js`, `scripts/uninstall-desktop.js`) targeting `~/.local/share/applications/` and `~/.local/share/icons/`.

## Product Principles

1. **Dedicated Linux Desktop Tool**: Knot is a standalone engineering desktop workstation utility for Omarchy Linux / Hyprland on Wayland, never a website, SaaS dashboard, or browser-packaged webpage.
2. **Dense, Operational Craft**: High data density, instant keyboard ergonomics, and clear visual hierarchy built for Linux developer workflows rather than consumer marketing or mobile responsive compromises.
3. **Safety and Explicit Boundaries**: Never bypass permissions silently. AI agent execution is quarantined, logged, and held for human approval whenever actions are destructive or irreversible.
4. **Structured Single-Writer Protocol**: Interactions between ChatGPT, Antigravity, and Knot adhere to typed markdown/JSON protocols with atomic transactions and deterministic ordering.
5. **Verifiable Auditability & Provenance**: Every task, prompt, tool execution, and git diff has provenance badges and immutable records in local SQLite.
