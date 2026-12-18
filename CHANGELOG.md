# Changelog

All notable changes to Knot will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0-rc] — Pre-Release Public Candidate

Initial public release candidate prepared across Phases 1–8. *(Prepared under the MIT License pending final owner review, commit review, and tag creation.)*

### Added
- **Unified Conversation-First Workspace:** Resizable project/session sidebar, chronological conversation stream merging user, ChatGPT, Antigravity, and Knot messages with grouped inline agent activity, unified message composer with recipient selector, and collapsible right Execution Inspector (`Tasks`, `Changes`, `Context`, `Activity`).
- **Centralized Settings & 5-Step Onboarding:** Resumable first-run setup flow (`Welcome`, `Environment`, `Connect agents`, `Open a project`, `Start session`) and unified 8-category settings view (`General`, `Agents`, `Connections`, `Projects`, `Appearance`, `Security`, `Diagnostics`, `About`).
- **Project Context Vault:** SQLite-backed project and session context documents with revision history, line diffs, Optimistic Concurrency Control (OCC), markdown materialization, and read-only task contract injection.
- **Task-Boundary Git Inspection:** Read-only Git change detection, attribution provenance (`Git-derived`, `Antigravity-reported`, `Attribution uncertain`), repository drift warnings, secret/binary omission, and unified diff viewer.
- **Security & Process Hardening:** Explicit IPC sender validation across all 71 channels, symlink-resistant path checks, SHA-256 task content hash approval binding, sensitive command approval policies, and secret redaction across logs, traces, and diffs.
- **Reliability & Recovery:** SQLite WAL persistence with transactional migrations and indexes, atomic Compare-And-Swap (`claimNextExecutable`) task queue, startup reconciliation for interrupted tasks/missing artifacts, and bounded child process subtree cleanup.
- **Linux Packaging & Verification:** Reproducible Vite + Electron Builder Linux `AppImage` and `linux-unpacked` builds, ASAR deep verification (`scripts/verify-packaging.mjs`), freedesktop desktop integration (`install-desktop.js` / `uninstall-desktop.js` with non-FUSE fallback), and `THIRD_PARTY_NOTICES.md`.
