# Knot UI Design System & Engineering Contract

All UI edits in this repository MUST strictly follow this document. Do not invent ad-hoc colors, borders, or layout wrappers outside these tokens.

## 1. Aesthetic Direction
- **Target Craft:** Linear, Raycast, Ghostty, Vercel Dashboard — calm, high-density, low-noise developer workstation.
- **Hierarchy via Surface Luminance, Not Borders:** Never nest 3+ bordered boxes inside each other ("border-ception"). Use background surface steps to separate layers, keeping borders hairline and low-contrast.
- **Banned Patterns:** Pure `#000000` backgrounds, neon/purple gradients, unstyled native `<input type="checkbox">`, raw unrendered Markdown strings, decorative status pills that aren't backed by live state, and red styling for healthy/neutral states.

## 2. Color Tokens (Strict Separation of Brand vs. Semantic)

### Surfaces (Warm Obsidian / Zinc Scale)
- `--bg-canvas`: `#09090B` (app root background)
- `--bg-surface-1`: `#111113` (sidebar, top bar, primary panes)
- `--bg-surface-2`: `#16161A` (cards, message containers, inputs)
- `--bg-surface-3`: `#1E1E24` (hover states, active pills, dropdowns)

### Borders
- `--border-subtle`: `rgba(255, 255, 255, 0.06)` (default structural dividers & cards)
- `--border-default`: `rgba(255, 255, 255, 0.11)` (inputs, interactive controls)
- `--border-strong`: `rgba(255, 255, 255, 0.20)` (focus / active rings)

### Text
- `--text-primary`: `#F4F4F5` (headings, active labels, message body)
- `--text-secondary`: `#A1A1AA` (descriptions, inactive nav, metadata)
- `--text-muted`: `#71717A` (timestamps, placeholders, secondary hints)

### Brand Accent (Knot Ember)
- `--accent-primary`: `#FF6E42`
- `--accent-muted`: `rgba(255, 110, 66, 0.14)`
- **Usage Rule:** Use `--accent-primary` ONLY for the brand mark, active sidebar indicator, active tab underline, focus rings, and at most ONE primary CTA button per screen. NEVER use it for status dots, "SAFE" badges, or error states.

### Semantic Status (Zero Exceptions)
- **Healthy / Live / Ready / Connected / Safe:** `#22C55E` (dot/text) on `rgba(34, 197, 94, 0.12)` bg
- **Warning / Idle / Pending / Unverified:** `#F59E0B` (dot/text) on `rgba(245, 158, 11, 0.12)` bg
- **Error / Failed / Disconnected / Destructive CTA:** `#EF4444` (dot/text) on `rgba(239, 68, 68, 0.12)` bg
- **Neutral / Stopped / Cancelled / Archived:** `#71717A` (dot/text) on `rgba(113, 113, 122, 0.14)` bg

## 3. Typography & Density
- **UI Font:** Inter / system-ui (`13px` default body, `14px` card title, `18px` page title, `11px` uppercase `tracking-wider` section labels).
- **Mono Font:** JetBrains Mono / Geist Mono for paths, git branches, commit hashes, UUIDs, logs, and timestamps. Always apply `font-variant-numeric: tabular-nums` to timestamps and counters.
- **Path & UUID Discipline:** Never render full absolute paths (`/home/.../.config/knot/bridge/v1/projects/<uuid>`) or raw 36-char UUIDs in primary headers. Display a short label (`knot / Live Handoff Test`) and tuck full paths/UUIDs into a compact copyable monospace chip or tooltip.

## 4. Layout Geometry (One Consistent App Shell)
- **Sidebar:** Fixed `224px` width (`56px` collapsed). Exactly ONE collapse toggle in the sidebar header (remove duplicate footer collapse rail).
- **Global Top Bar:** `44px` height. Left: Breadcrumb (`Knot / <View>`). Right: Repo pill + ONE unified live connection status pill. Move OS/compositor info (`Wayland / Hyprland`) out of the top bar into Diagnostics/About.
- **Secondary View Container (`PageShell`):** Every non-workspace view (`Projects & Sessions`, `Antigravity`, `Desktop Commander`, `ChatGPT Bridge`) MUST use the exact same `PageShell` component: left-aligned inside `max-w-5xl w-full mx-auto px-8 py-6`, consistent page header (`title`, `subtitle`, right-aligned action slot). No view may invent its own page width or alignment.
- **Workspace View:** Full-bleed viewport (`h-[calc(100vh-44px)]`) with collapsible side rails separated by `1px` hairline dividers (`--border-subtle`), NOT floating rounded cages.

## 5. Single-Source Component Rules
- **One `<StatusBadge />`:** Accepts strictly typed states: `'live' | 'ready' | 'safe' | 'idle' | 'warning' | 'error' | 'stopped' | 'cancelled'`.
- **One `<SessionSelector />`:** Shared project/session dropdown used identically across Workspace, Antigravity, and ChatGPT Bridge.
- **One `<MarkdownContent />`:** Renders real Markdown (headings, bold, inline code, fenced code blocks with copy button, lists, links). Never dump raw `#` or `**` into the DOM.
- **One `<MessageFeed />`:** The canonical conversation lives in Workspace. Runtime tabs (Antigravity, ChatGPT Bridge) show runtime status, config, and diagnostic logs — NOT duplicated chat feeds.
- **Electron Chrome:** Set `autoHideMenuBar: true` (or frameless titlebar) in Electron `BrowserWindow` so the default gray `File Edit View Window` bar does not clutter the dark workspace.