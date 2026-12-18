# Security Policy

## Supported Versions

Knot is preparing its initial `1.0.x` public release on Linux (`x64`). Security fixes apply to the active release branch (`1.0.x`).

## Reporting a Vulnerability

Please **do not** open public GitHub issues for suspected security vulnerabilities, sandbox escapes, IPC bypasses, path traversal bugs, or credential leaks.

Report suspected vulnerabilities privately through GitHub Private Vulnerability Reporting on the repository:

- `https://github.com/axonel/knot/security/advisories/new`

When reporting an issue, please include:
1. A clear description of the vulnerability and affected component (`main`, `preload`, `bridge`, `git`, `orchestration`, `renderer`, or packaging).
2. Steps or a minimal proof of concept to reproduce the issue.
3. The potential impact and any suggested remediation if known.

## Security Model Overview

Knot relies on defense-in-depth boundaries detailed in [`docs/security-threat-model.md`](docs/security-threat-model.md):

- **Renderer Isolation:** `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, strict CSP, and explicit sender frame verification (`validateIpcSender`) on every IPC handler.
- **Filesystem Bridge Limitations:** `sender: chatgpt` headers inside the local filesystem bridge represent transport attribution rather than cryptographic authentication. Any local process able to write to your bridge directory can author inbound messages; therefore all tasks undergo validation, symlink rejection (`lstat`), 256 KB caps, and approval policy enforcement.
- **Approval & Integrity Controls:** Projects default to `approval_required`; sensitive operations always require explicit human approval even in `trusted` mode. Approvals are SHA-256 hash-bound to task content and invalidated if edited or retried with changed instructions.
- **External Agents:** Knot never launches Google Antigravity CLI with `--dangerously-skip-permissions` or `--always-proceed`, disables shell interpolation (`shell: false`), and keeps child working directories confined to registered repository roots.

## Dependency Auditing

Production dependencies are audited automatically by `scripts/audit-dependencies.mjs` with zero-tolerance for runtime advisories. Any dev-tooling exception must carry a documented impact justification and expiration date.
