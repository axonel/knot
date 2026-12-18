# Contributing to Knot

Thank you for your interest in contributing to Knot.

## Prerequisites

- **OS:** Linux (primary tested environment: Arch Linux, Hyprland/Wayland, and X11; x86_64)
- **Node.js:** `>= 22.13.0` (required for built-in `node:sqlite`)
- **npm:** `>= 10`
- **Git:** `git` CLI available in `PATH`
- **Optional for live integration testing:** Google Antigravity CLI (`agy`)

## Local Development Setup

```bash
git clone https://github.com/axonel/knot.git
cd knot
npm ci
npm run dev
```

For headless environments where `xvfb` is installed, GUI/Electron checks can run under `xvfb-run`.

## Codebase Layout

```text
src/
├── main/           # Privileged Electron main process (SQLite, bridge, orchestration, git, process lifecycle)
├── preload/        # Minimal contextBridge IPC surface (`window.knotApi`, compiled to CommonJS)
├── shared/         # Shared domain types, task state machine, log sanitizer, bridge protocol parser
└── renderer/       # React UI (Onboarding, Unified Workspace, Execution Inspector, Settings, UI primitives)
tests/              # Vitest unit, security, reliability, performance, and UI tests
scripts/            # Build, audit, packaging verification, desktop installer, stress/soak harnesses
docs/               # Architecture, threat model, reliability, design system, and CI documentation
```

Notice the strict boundary rules:
- `src/renderer` has **no** direct Node or filesystem access; all privileged actions cross typed `src/preload/index.ts` → `src/main/ipc/` handlers protected by `validateIpcSender`.
- All UI styling, colors, spacing, and primitives must adhere strictly to [`docs/UI_DESIGN_SYSTEM.md`](docs/UI_DESIGN_SYSTEM.md) and `.agents/rules/ui-system.md`.
- Preserve existing approval gates, symlink checks, hash verification, and secret redaction. Never pass `--dangerously-skip-permissions` or `--always-proceed` to child agents.

## Quality Checks Required for Pull Requests

Run these checks locally before opening a PR:

```bash
npm run typecheck
npm run lint
npm run test:ci
npm run audit:ci
npm run build
git diff --check
```

When changing packaging, preload, or build configs, also run an isolated candidate package verification:

```bash
npx electron-builder --publish never --linux AppImage dir -c.directories.output=release/candidate
node scripts/verify-packaging.mjs --dir release/candidate
```

If you have `agy` installed locally and want to test live CLI execution:

```bash
npx vitest run tests/antigravity.smoke.test.ts
```

## Making Changes

- Add regression tests for bug fixes and security changes.
- Keep documentation (`README.md`, `docs/`) updated when behavior or user workflows change.
- Never commit secrets, personal filesystem paths, `.env` files, or local databases.
- Avoid introducing unnecessary runtime dependencies without license and security review.
