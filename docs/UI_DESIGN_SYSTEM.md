# Knot Design System Specification

Authoritative visual and interaction specification for **Knot**. Every renderer component, stylesheet, modal, and future Phase 5+ screen must follow these tokens and primitives. Do not introduce competing color scales, ad-hoc hex values, or decorative effects.

---

## 1. Design Philosophy

Knot is a **native desktop developer tool**, not a website or SaaS dashboard. Aim for the visual restraint, hierarchy, and calm precision of Linear, Zed, and VS Code:

- **Flat, structured surfaces** separated by subtle 1px borders (`#242428` / `#303034`), never nested card cages or heavy shadows.
- **Conversation-first** hierarchy: agent messages, tool activity, and approvals take center stage; execution inspectors and diagnostics stay secondary.
- **Restrained color**: neutral surfaces carry ordinary content; orange (`#FF6E42`) is strictly for brand mark, active indicator, primary CTA, and focus ring.
- **Predictable desktop ergonomics**: consistent control heights, keyboard shortcuts, visible focus rings, Escape dismissal, and reduced-motion respect.
- **Zero decoration**: every visible element must communicate state, structure, or action.

---

## 2. Semantic Color Tokens (`src/renderer/styles/index.css`)

Defined once in `:root` and mapped directly into Tailwind v4 `@theme`. Dark theme only in this phase.

### Surface Hierarchy
| Role | CSS Variable | Tailwind Class | Hex |
|---|---|---|---|
| Application canvas | `--bg-canvas` | `bg-canvas` | `#101012` |
| Sidebar / chrome | `--bg-sidebar` | `bg-sidebar` | `#151517` |
| Elevated surface (controls, dialogs) | `--bg-surface` | `bg-surface` | `#19191C` |
| Hover surface | `--bg-hover` | `bg-hover` | `#222225` |
| Selected surface | `--bg-selected` | `bg-selected` | `#28282C` |

### Borders
| Role | CSS Variable | Tailwind Class | Hex |
|---|---|---|---|
| Subtle divider | `--border-subtle` | `border-border-subtle` | `#242428` |
| Standard border | `--border` | `border-border` | `#303034` |
| Strong / hover border | `--border-strong` | `border-border-strong` | `#3E3E44` |

### Text Hierarchy (WCAG AA Validated)
| Role | CSS Variable | Tailwind Class | Hex | Contrast on `#101012` / `#28282C` |
|---|---|---|---|---|
| Primary text | `--text-primary` | `text-fg` | `#EDEDEF` | `16.26:1` / `12.56:1` (AA) |
| Secondary text | `--text-secondary` | `text-fg-secondary` | `#A1A1AA` | `7.42:1` / `5.73:1` (AA) |
| Muted text | `--text-muted` | `text-fg-muted` | `#8F8F99` | `5.93:1` / `4.58:1` (AA)* |

*\*Adjusted from initial `#85858E` (`4.02:1` on `#28282C`) to `#8F8F99` (`4.58:1`) so muted labels stay WCAG AA compliant even on selected rows.*

### Brand Accent & Semantic Status
| Role | CSS Variable | Tailwind Class | Hex | Usage |
|---|---|---|---|---|
| Brand accent | `--accent` | `bg-accent` / `text-accent` | `#FF6E42` | Brand mark, active indicator, primary CTA, focus ring |
| Accent hover | `--accent-hover` | `hover:bg-accent-hover` | `#FF825C` | Primary CTA hover |
| Accent foreground | `--accent-fg` | `text-accent-fg` | `#101012` | Text on `#FF6E42` (`6.84:1` AA; never white `2.78:1`) |
| Success | `--status-success` | `text-success` / `bg-success` | `#22C55E` | Connected, ready, active, completed, safe (`8.34:1` on canvas) |
| Warning | `--status-warning` | `text-warning` / `bg-warning` | `#F59E0B` | Idle, queued, paused, awaiting approval (`8.85:1` on canvas) |
| Error dot/border | `--status-error` | `bg-error` / `border-error` | `#EF4444` | Error dots and borders |
| Error text | `--status-error-text` | `text-error-text` | `#F87171` | AA error text on `#19191C` (`6.34:1`) and `#28282C` (`5.31:1`)* |
| Destructive CTA | `--destructive` | `bg-destructive` | `#DC2626` | Solid destructive button with `#FFFFFF` (`4.83:1` AA)* |
| Neutral status | `--status-neutral` | `bg-neutral-status` | `#8F8F99` | Disconnected, stopped, cancelled, archived |

*\*Adjusted from `#EF4444` text (`3.90:1` on `#28282C`) and `#FFFFFF` on `#EF4444` (`3.76:1`) to satisfy WCAG AA `>= 4.5:1`.*

---

## 3. Typography

No external font downloads. Rely on crisp local system font stacks:

- **UI sans (`--font-sans`):** `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans', sans-serif`
- **Technical mono (`--font-mono`):** `ui-monospace, SFMono-Regular, 'JetBrains Mono', Menlo, Monaco, Consolas, 'Liberation Mono', monospace`

| Role | Size | Weight | Font |
|---|---|---|---|
| Primary page heading (`h1`) | `18px` | `600` | Sans |
| Section / dialog heading (`h2`) | `14–15px` | `600` | Sans |
| Default body / UI / messages | `13px` | `400–500` | Sans |
| Secondary / compact controls / badges | `12px` | `400–500` | Sans |
| Micro metadata / shortcuts | `11px` | `500` | Sans (`tabular-nums` for counters/times) |
| Code, paths, hashes, commands, logs | `11–12px` | `400–500` | Mono |

Never use monospace or uppercase tracking for ordinary labels, navigation items, descriptions, or conversation messages.

---

## 4. Spacing, Control Sizing & Radii

- **Spacing scale:** `4px`, `8px`, `12px`, `16px`, `24px`, `32px`.
- **Control heights:** `28px` (`h-7`, `sm`), `32px` (`h-8`, `md` default), `36px` (`Tabs` underline), `44px` (`h-11` global header).
- **Border radii:** `4px` (`rounded-[4px]`) chips, badges, checkboxes, kbd hints; `6px` (`rounded-[6px]`) buttons, inputs, selects, rows, containers; `8px` (`rounded-[8px]`) dialogs; `rounded-full` strictly for status dots and switches.
- **Sidebar width:** `224px` (`w-56`) expanded, `56px` (`w-14`) collapsed, single collapse toggle in header.
- **Secondary page container (`PageShell`):** `max-w-5xl w-full mx-auto px-8 py-6`.

---

## 5. Canonical UI Component Library (`src/renderer/components/ui/`)

Import from `@/renderer/components/ui` (or relative `../ui`). Do not duplicate these locally:

- **Actions:** `Button` (`primary | secondary | ghost | danger`, `sm | md`, `loading`), `IconButton` (requires `label` for `aria-label` + tooltip).
- **Inputs:** `Input`, `Textarea`, `Select`, `SearchInput` (with optional `shortcut` keycap and clear action), `Checkbox`, `Switch`.
- **Overlays & Menus:** `Dialog` (`role="dialog"`, Escape close, focus restore), `DropdownMenu` (`role="menu"`, outside click + Escape), `Tooltip`.
- **Navigation & Layout:** `Tabs` (`underline | segmented`), `Separator`, `Toolbar`, `PanelHeader`, `PageShell`, `ScrollArea`, `SessionSelector`.
- **Status & Metadata:** `StatusIndicator` (single inline dot + label for all canonical states), `StatusBadge` (compact bordered badge built on `StatusIndicator` tokens), `Badge` (neutral/semantic metadata), `CopyableMonoChip`, `KeyboardShortcut`.
- **Content:** `CodeBlock`, `MarkdownContent`.
- **Feedback & States:** `Spinner`, `EmptyState`, `LoadingState`, `ErrorState`, `ErrorBanner`, `Toast`.
- **Content:** `CodeBlock`, `MarkdownContent`.

---

## 6. Status System

One visual language maps canonical domain states without modifying backend semantics:

- **Success (`#22C55E`):** `connected`, `live`, `ready`, `safe`, `active`, `running`, `approved`, `completed`, `succeeded`.
- **Warning (`#F59E0B`):** `idle`, `queued`, `paused`, `awaiting_approval`, `needs_attention`, `interrupted`, `warning`.
- **Error (`#EF4444` dot / `#F87171` text):** `failed`, `error`.
- **Neutral (`#8F8F99`):** `disconnected`, `stopped`, `cancelled`, `archived`.

Use one indicator per distinct state; do not stack duplicate colored badges expressing the same status. Use `StatusIndicator` (dot + plain label) for quiet inline status like header connection state.

---

## 7. Icons, Motion & Accessibility

- Use existing `lucide-react` icons at consistent sizes (`12–16px`, stroke `2`). Do not add icons to every label.
- Icon-only buttons require explicit `aria-label` and `title`.
- Hover transitions affect `color`, `background-color`, `border-color`, and `opacity` only (`140ms ease-out`). Never move or scale ordinary buttons on hover.
- Honor `@media (prefers-reduced-motion: reduce)` globally (configured in `index.css`).
- Visible `2px` `#FF6E42` `:focus-visible` outline (`outline-offset: 2px`) on every interactive element.
- Mutually exclusive state-driven buttons (e.g., `Start Remote` / `Stop Remote`) carry explicit React `key` props so colors never morph during async state resolution.

---

## 8. Unified Workspace, Onboarding & Centralized Settings (Phase 5–6 Implemented)

The unified conversation-first desktop shell and secondary flows adhere to these tokens and primitives:
- **First-run onboarding (`OnboardingFlow`):** Minimal, persistent 5-step setup wizard (`Welcome`, `Environment`, `Connect agents`, `Open a project`, `Start session`) with real prerequisite detection and folder validation; skippable and replayable from `Settings -> General`.
- **Top bar (`44px`):** Sidebar collapse toggle (`Ctrl+B`), `Knot` mark & home button, quiet `Project / Session` breadcrumb, and Inspector toggle (`Ctrl+I`).
- **Single resizable sidebar (`#151517`, `180–360px`):** Projects, grouped Sessions with live status dots and hover/focus management menus (`Edit project`, `Rename session`, `Pause`/`Resume`/`Complete`, `Archive`), search (`Ctrl+K`), `+ New session`, and pinned bottom `Settings` button (`Ctrl+,`).
- **Primary conversation canvas (`#101012`):** `ConversationStream` (chronological messages with `74ch` max measure, grouped collapsible inline activity rows, live streaming turn, and prominent inline approval gates) paired with `UnifiedComposer` (recipient selector, `Enter` send, active `Stop` control).
- **Optional right inspector (`#151517`, `360–400px`, collapsed by default):** `Tasks` (`Ctrl+1`), `Changes` (`Ctrl+2`), `Context` (`Ctrl+3`, stacked layout with expandable fullscreen dialog), and `Activity` (`Ctrl+4`).
- **Footer runtime status bar (`28px`):** Verified ChatGPT/Commander connection indicator, Antigravity readiness, and pending task/approval counter.
- **Centralized Settings (`SettingsView`):** Dedicated full-height layout (`<- Settings` + `x` close, `Esc` return) with an 8-category left rail (`General`, `Agents`, `Connections`, `Projects`, `Appearance`, `Security`, `Diagnostics`, `About`) consolidating Desktop Commander lifecycle, ChatGPT Bridge handshake verification, Antigravity worker control, repository trust policies, sanitized diagnostic logs, and build metadata without competing standalone dashboards or modal silos.

---

## 9. Explicit Anti-Patterns (Banned)

- Pure `#000000` backgrounds or hardcoded hex colors outside `index.css` and SVG logo files.
- Decorative gradients, glowing borders, `backdrop-blur` glassmorphism, `animate-ping` halos, particles, magnetic/spotlight/sparkling effects, or gratuitous counters.
- Large rounded corners (`rounded-xl`, `rounded-2xl`) on ordinary panels or controls, or heavy drop shadows (`shadow-lg`/`xl`/`2xl`).
- Nested 3+ bordered boxes ("border-ception") or side-bar accent stripes (`border-l-2`) on rounded cards.
- Styling `SAFE`, `Ready`, `Connected`, or neutral CTAs in red — or styling destructive/stop actions in brand orange (`#FF6E42`).
- White text on `#FF6E42` (`2.78:1` FAIL).
- Unstyled native checkboxes, raw unrendered Markdown, or `opacity-0` hidden primary row actions.
