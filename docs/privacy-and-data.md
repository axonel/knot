# Privacy, Local Storage & Data Handling

Knot runs locally on your Linux desktop and does not ship telemetry, analytics, crash-reporting beacons, or automatic background update checks.

## What Knot Stores Locally

All application state lives inside standard XDG user directories and is never written into the application bundle (`app.asar`) or your repository source tree:

| Data | Default Linux Location | Environment Override | Permissions / Format |
|---|---|---|---|
| **SQLite database** (`knot.sqlite`, WAL/SHM) | `~/.config/knot/knot.sqlite` | `XDG_CONFIG_HOME`, `--user-data-dir`, fallback `$XDG_DATA_HOME/knot/` | Owner-only (`0600` POSIX files inside `0700` dir) |
| **ChatGPT Bridge workspace** | `~/.config/knot/bridge/v1/` | `KNOT_BRIDGE_ROOT`, `XDG_CONFIG_HOME`, `--user-data-dir` | Local Markdown & JSON protocol files |
| **Runtime & launcher logs** | `~/.local/state/knot/logs/` | `XDG_STATE_HOME` | Plain text with secret redaction and 1 MiB rotation |
| **UI layout preferences** | Electron Chromium `localStorage` under `userData` | `XDG_CONFIG_HOME`, `--user-data-dir` | Non-secret panel sizes and onboarding flags |

## What Knot Never Collects or Stores

- Knot has no telemetry, usage tracking, or remote analytics endpoints.
- Knot does **not** store OpenAI, Anthropic, Google, GitHub, or Desktop Commander credentials inside `knot.sqlite`.
- Authentication tokens detected during pre-export/log redaction (AWS keys, GitHub/GitLab PATs, Slack tokens, Gemini/OpenAI keys, JWTs, Bearer headers, PEM private keys) are replaced with `[REDACTED_*]` placeholders before entering logs, diagnostic exports, or timeline traces.
- Sensitive repository files (`.env*`, `*.pem`, `*.key`, `id_rsa*`, `credentials.json`, `secrets.*`) have their contents omitted automatically in the Git diff inspector.

## Data Shared With External Agents

Knot is a local coordinator for external tools that you choose to configure and run:

1. **Desktop Commander Remote & ChatGPT:**
   - When you start Desktop Commander Remote and configure `allowedDirectories`, ChatGPT can inspect allowed project directories and read/write session bridge files (`workspace-index.md`, `context-manifest.md`, `outbox/knot/`, `inbox/chatgpt/`).
   - Outbound messages and task results written into `outbox/knot/` and `conversation.md` remain local on disk until read by ChatGPT through your active Desktop Commander Remote session.
2. **Google Antigravity CLI (`agy`):**
   - When you start an agent session or approve a task, Knot invokes your local `agy` binary inside the selected project repository directory without auto-approval bypass flags (`--dangerously-skip-permissions` and `--always-proceed` are never passed).
   - Only task descriptions and context documents explicitly referenced by `contextReferences` are included in prompts.

## Preserving and Deleting User Data on Uninstall

Running `npm run uninstall:desktop` or deleting the AppImage removes launcher binaries, desktop entries, and application icons **without deleting your database, bridge files, conversation history, or projects**.

If you want to permanently delete all local Knot application data, run:

```bash
rm -rf ~/.config/knot ~/.local/state/knot ~/.local/share/knot
```

(If you customized `XDG_CONFIG_HOME`, `XDG_STATE_HOME`, `XDG_DATA_HOME`, or `KNOT_BRIDGE_ROOT`, remove those locations instead.) Your Git repositories remain untouched in their original locations.
