# Knot v1.0.0 — Draft Release Notes (Pre-Publish)

> **Note:** Draft only. Do not publish or tag until Phases 1–8 commits and remaining audit/ownership sign-offs in `docs/release-readiness/FINAL-AUDIT.md` are reviewed by the repository maintainer.

## Summary

Knot is a local Linux desktop workspace for coordinating AI development agents (ChatGPT via Desktop Commander Remote MCP and Google Antigravity CLI) alongside local Git inspection, shared versioned context, and human-in-the-loop approval gates.

## Highlights

- **Conversation-first workspace:** Unified sidebar for projects/sessions, shared conversation stream with inline collapsible tool activity, and collapsible right-hand Execution Inspector (`Tasks`, `Changes`, `Context`, `Activity`).
- **Explicit safety boundaries:** Default manual task approval (`approval_required`), non-bypassable sensitive command gates (`git push`, destructive deletes, path escapes, secret access), SHA-256 hash-bound approvals, sandboxed Electron renderer, and automated secret redaction across logs and trace exports.
- **Reliable SQLite & process lifecycle:** WAL-mode `node:sqlite` storage (`knot.sqlite`), atomic single-concurrency FIFO task dispatch, startup state reconciliation, and bounded process cleanup on exit.
- **5-step onboarding & centralized settings:** Environment readiness checks (`git`, `npx`, Desktop Commander, `agy`), connection verification states, and diagnostics tools in `Settings`.
- **Portable Linux AppImage distribution:** Single standalone AppImage (`Knot-1.0.0.AppImage`) verified via `scripts/verify-packaging.mjs` with automatic `APPIMAGE_EXTRACT_AND_RUN=1` compatibility when `libfuse.so.2` is unavailable.

## Verification Artifacts

See `SHA256SUMS.txt` generated during candidate build verification for cryptographic checksums.

## External Prerequisites

Knot does not include bundled AI models. Collaborating with external agents requires:
- **ChatGPT workflow:** Desktop Commander Remote MCP (`npx @wonderwhy-er/desktop-commander@latest remote`, requires Node.js `npx` for Remote MCP execution) paired with a ChatGPT session.
- **Local code execution:** Google Antigravity CLI (`agy`) installed and signed in on your machine.
- **Git inspection:** `git` CLI installed in `PATH`.

## Future Publish Checklist (For Maintainer Only)

1. Confirm repository ownership/author confirmation for the root `LICENSE` (`MIT`, `Copyright (c) 2026 Ronak Yadav`).
2. Monitor `electron-builder` v27 GA to drop the Windows-only `electron-winstaller` / `glob@7.2.3` (`GHSA-c6wh-w8c3-cv3g`) exception.
3. Push vetted release branch / merge cleanly to `main` and enable recommended branch protection rules.
4. Build clean release binaries (`npm run build && npm run package`), verify with `node scripts/verify-packaging.mjs`, and generate `SHA256SUMS.txt`.
5. Create signed annotated Git tag `v1.0.0` and draft GitHub Release attaching `Knot-1.0.0.AppImage` and `SHA256SUMS.txt`.
