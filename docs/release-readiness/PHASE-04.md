# Knot Release Readiness — Phase 4/8: Design System Rebuild

**Date:** 2026-12-17  
**Branch:** `feat/ui-overhaul` (uncommitted alongside Phases 1–3 for independent review)  
**Scope:** Establish Knot's permanent flat dark desktop design system, semantic CSS/Tailwind tokens, canonical UI component library, full renderer migration, visual Electron inspection across viewports, and authoritative design docs (no Phase 5 workspace restructure performed).

---

## 1. Initial Visual & Codebase Audit

Baseline audit across `63` renderer files plus real rendered Electron captures (`1024×768`, `1280×800`, `1536×864`, `1920×1080`):

- **`2,327` hardcoded hex color occurrences** (`16` unique hex values) scattered across components.
- **Duplicate status systems:** `ui/StatusBadge.tsx`, `DesktopCommander/StatusBadge.tsx`, and `ProjectManager/StatusPill.tsx` implemented separate styling logic.
- **Decorative / AI-slop patterns:** `65` `rounded-xl`, `34` `rounded-full`, `21` `shadow-*`, `16` `backdrop-blur`, `6` `transition-all`, `6` `animate-pulse`, `1` `animate-ping`, `76` `uppercase`, `315` `font-mono`.
- **Visual defects caught in baseline screenshots:**
  - `"Desktop Commander"` clipped right edge of the `224px` sidebar.
  - `KnotLogo` subtitle pushed the `<` collapse button over the top bar `"Knot"` text after tightening padding.
  - `v1.0` badge and `Local Process` pill added redundant chrome.
  - `TaskApprovalPreview` nested 4 bordered boxes and shouted uppercase monospace labels, with `"APPROVAL REQUIRED"` overlapping `"Hide"` in the narrow right pane.
  - `ProjectList` used a dashed SaaS placeholder tile and card grid with filler `"Ready for orchestration"` copy.
  - `ProcessManager` morphed the orange `Start Remote` button into crimson `Stop Remote` mid-transition because both shared a React button node without `key` props.
  - `1024×768` workspace layout squeezed the center conversation feed under ~120px wide (documented for Phase 5 unified sidebar/inspector restructure).

---

## 2. Design Decisions & Contrast Validation

Permanent flat dark palette centered in `src/renderer/styles/index.css` (`:root` + Tailwind v4 `@theme`):

| Token | Hex | AA Contrast Verification |
|---|---|---|
| Canvas (`--bg-canvas`) | `#101012` | Base |
| Sidebar (`--bg-sidebar`) | `#151517` | Base |
| Surface (`--bg-surface`) | `#19191C` | Base |
| Hover (`--bg-hover`) | `#222225` | Base |
| Selected (`--bg-selected`) | `#28282C` | Base |
| Border / subtle / strong | `#303034` / `#242428` / `#3E3E44` | Subtle 1px structural separation |
| Primary text (`--text-primary`) | `#EDEDEF` | `16.26:1` canvas / `12.56:1` selected |
| Secondary text (`--text-secondary`) | `#A1A1AA` | `7.42:1` canvas / `5.73:1` selected |
| Muted text (`--text-muted`) | **`#8F8F99`** | `5.93:1` canvas / **`4.58:1` selected** (adjusted from `#85858E` `4.02:1`) |
| Brand accent (`--accent`) | `#FF6E42` | `#101012` fg **`6.84:1` AA** (white was `2.78:1` FAIL) |
| Success (`--status-success`) | `#22C55E` | `8.34:1` canvas / `6.44:1` selected |
| Warning (`--status-warning`) | `#F59E0B` | `8.85:1` canvas / `6.84:1` selected |
| Error dot / text | `#EF4444` / **`#F87171`** | `#F87171` **`5.31:1` selected** (adjusted from `#EF4444` `3.90:1`) |
| Destructive CTA (`--destructive`) | **`#DC2626`** | White text **`4.83:1` AA** (adjusted from `#EF4444` `3.76:1`) |

- System sans-serif for all UI text/labels/conversations; system monospace strictly for code, commands, paths, hashes, UUIDs, and logs; zero external font downloads.
- Radii standardized to `4px` / `6px` / `8px` (`rounded-full` dots/switches only).
- Global `@media (prefers-reduced-motion: reduce)` and `2px solid #FF6E42` `:focus-visible` outlines.

---

## 3. Components Created & Consolidated (`src/renderer/components/ui/`)

**Added:**
- `Button.tsx` (`Button` with `primary | secondary | ghost | danger`, `sm | md`, `loading`; `IconButton` requiring `label`)
- `Input.tsx` (`Input`, `Textarea`, `Select`, `SearchInput` with shortcut keycap & clear button)
- `Switch.tsx` (`role="switch"`)
- `Dialog.tsx` (`role="dialog"`, `aria-modal`, Escape close, focus restore)
- `DropdownMenu.tsx` (`role="menu"`, outside-click + Escape)
- `Tooltip.tsx` (lightweight hover/focus tooltip)
- `Tabs.tsx` (`underline | segmented`, `aria-selected`)
- `Separator.tsx` (`role="separator"`)
- `StatusIndicator.tsx` (single canonical inline dot + label across all 22 domain states)
- `Badge.tsx` (neutral/semantic metadata tag)
- `States.tsx` (`Spinner`, `EmptyState`, `LoadingState`, `ErrorState`)
- `Toast.tsx` (flat semantic toast)
- `ScrollArea.tsx` (themed overflow container)
- `Layout.tsx` (`Toolbar`, `PanelHeader`)
- `KeyboardShortcut.tsx` (`<kbd>` chip)
- `CodeBlock.tsx` (reusable fenced code block with copy button)

**Updated / Consolidated:**
- `PageShell.tsx`, `StatusBadge.tsx`, `SessionSelector.tsx`, `Checkbox.tsx`, `MarkdownContent.tsx` (now uses `CodeBlock`), `CopyableMonoChip.tsx`, `ErrorBanner.tsx`, `index.ts`.
- `ProjectManager/StatusPill.tsx` now delegates to `ui/StatusBadge.tsx` via `resolveStatusMeta`.
- `DesktopCommander/StatusBadge.tsx` continues delegating to `ui/StatusBadge.tsx`.

---

## 4. Removed Decorative Patterns & Token Migration Results

| Metric | Pre-Phase-4 | Post-Phase-4 | Change |
|---|---:|---:|---:|
| Hardcoded hex outside `index.css` & SVG logos | `2,327` | **`0`** | **−100%** |
| `backdrop-blur` occurrences | `16` | **`0`** | **−100%** |
| `shadow-*` occurrences | `21` | **`0`** | **−100%** |
| `rounded-xl` / `rounded-2xl` | `65` / `0` | **`0` / `0`** | **−100%** |
| `animate-ping` occurrences | `1` | **`0`** | **−100%** |
| `transition-all` occurrences | `6` | **`0`** | **−100%** |
| Renderer CSS bundle (`dist/renderer`) | `47.36 kB` | **`40.97 kB`** | **−6.39 kB (−13.5%; −39.1% vs Phase 2)** |
| Renderer JS bundle (`dist/renderer`) | `787.38 kB` | **`781.76 kB`** | **−5.62 kB** |

Also cleaned:
- `KnotLogo.tsx`: `#FE6102` → `#FF6E42`, removed `v1.0` badge, added `min-w-0 flex-1 overflow-hidden` so subtitle truncates cleanly.
- `Sidebar.tsx`: Removed orange `border-l-2` stripe and `WORKSTATION` uppercase mono kicker; tightened inner padding so `"Desktop Commander"` fits cleanly inside `w-56` (`224px`) with no clipping or button overlap.
- `Header.tsx`: Switched breadcrumb to sans-serif and connection state to quiet `StatusIndicator` dot + label.
- `WorkspaceSidebarTree.tsx`: Removed orange `border-l-2` on rounded selected session rows and `uppercase font-mono` header.
- `TaskApprovalPreview.tsx`: Flattened 4 nested bordered boxes into clean hairline-divided sections; stacked policy badge under row 1 so it never overlaps `Hide`/`Inspect`.
- `ProjectList.tsx`: Replaced card grid + dashed `"Add another repository"` tile with flat Linear-style repository list rows using `EmptyState`, `LoadingState`, `ErrorBanner`, `Badge`, and visible archive action.
- `ProcessManager.tsx`: Removed redundant `Local Process` pill, used `Button` (`primary`/`danger` with distinct React `key` props so crimson `Stop Remote` never morphs from orange), switched telemetry labels to plain sans (`PID`, `State`, `Last started`, `Last stopped`), adopted `ErrorBanner`.
- `ContextVaultPanel.tsx`: Responsive doc list width (`w-56 xl:w-72`) and clean wrapping `Rev` badge.

---

## 5. Screenshots & Visual Verification

Captured isolated Electron renders (`force-device-scale-factor=1`, X11 capture, safe seeded mock `knotApi`, zero live user data touched) at:
`/home/roonakyadav/.gemini/antigravity/brain/ad79dda0-f470-4c5a-9289-f07db0182ffb/screenshots/`

- **Baseline (`before-*`):** `before-workspace-1280x800.png`, `before-context-1280x800.png`, `before-timeline-1280x800.png`, `before-projects-1280x800.png`, `before-antigravity-1280x800.png`, `before-commander-1280x800.png`, `before-bridge-1280x800.png`, `before-workspace-{1024x768,1536x864,1920x1080}.png`.
- **Rebuilt (`after-v2-*` / `after-v3-*`):** Same 10 screens and viewport sizes after token migration, UI fixes, and sidebar spacing polish.

**Verified visually:**
- Flat obsidian surface ladder (`#101012` → `#151517` → `#19191C` → `#222225` → `#28282C`) with crisp `#303034` hairlines.
- Solid `#FF6E42` primary CTAs with dark `#101012` text; crimson `#DC2626` `Stop Remote` with white text.
- Zero sidebar `<` button collision; zero `Execution proposal` badge overlap.
- Responsive behavior inspected across `1024×768`, `1280×800`, `1536×864`, and `1920×1080`.
- *Known Phase 5 layout item:* At `1024×768`, the legacy multi-column Workspace shell (left app sidebar + projects tree + activity + conversation + execution) still narrows the center conversation pane; Phase 5 will unify these into one sidebar, conversation-first center, and optional inspector.

---

## 6. Accessibility & Tests Updated

- Added `tests/designSystemPrimitives.test.tsx` (`6` tests covering `Button`, `IconButton`, `Input`, `Textarea`, `Select`, `SearchInput`, `Switch`, `Dialog` Escape dismissal, `DropdownMenu` selection, `Tabs` `aria-selected`, `StatusIndicator` tones, `Badge`, `Separator`, `KeyboardShortcut`, `EmptyState`, `LoadingState`, `ErrorState`, `Toast`, `CodeBlock`, `Toolbar`, `PanelHeader`).
- Updated class/copy assertions (without weakening functional coverage) in: `tests/uiPrimitives.test.tsx`, `tests/systemStatus.test.tsx`, `tests/workspaceOverhaul.test.tsx`, `tests/desktopCommanderRedesign.test.tsx`, `tests/keyboardShortcuts.test.tsx`, `tests/safetyGuardrails.test.tsx`, `tests/secondaryViewsOverhaul.test.tsx`.

---

## 7. Verification Results

| Command / Check | Exit Code | Result |
|---|---:|---|
| `npm run typecheck` | `0` | Clean (`tsc --noEmit`) |
| `npm run lint` | `0` | 0 errors, 0 warnings (`eslint src tests`) |
| `npm run test:ci` | `0` | **46/46 suites, 417/417 tests passed** |
| `npm run build` | `0` | Renderer `781.76 kB` JS / `40.97 kB` CSS; main `323.08 kB`; preload `7.74 kB` |
| `git diff --check` | `0` | Clean |
| `npm run audit:ci` | `1` | `0` prod unhandled, `1` accepted dev exception (`GHSA-g3hv-75wg-m249`), `24` dev-only `electron-builder@26.18.0` advisories |
| Protected host processes & DB | — | PID `10514`, PID `10669`, and `~/.config/knot/knot.sqlite` (`ok`, `wal`, schema `8`) verified untouched |

---

## 8. Docs Rewritten for Single Visual Authority

- `docs/UI_DESIGN_SYSTEM.md` (complete rewrite as authoritative spec)
- `.agents/rules/ui-system.md` (aligned with `#101012`–`#303034` tokens & canonical component library)
- `.agents/DESIGN_CONSTRAINTS.md` (updated token summary)
- `PRODUCT.md` (updated palette references)
- `README.md` (replaced outdated Blackout/Signal `#000000` palette table)

---

## 9. Remaining Limitations

- **Layout crowding at `1024×768` / `1280×800` Context Vault:** Intentionally deferred to **Phase 5** (unified sidebar + conversation-first center + optional right inspector).
- **Remaining inline raw button/input markup in secondary modals/panels:** Colors, radii, borders, and focus rings are 100% migrated to tokens; further swapping legacy `<button>`/`<input>` elements inside Workspace subviews to `<Button>`/`<Input>` can happen cleanly alongside Phase 5 restructure.
- **Unresolved upstream blocker (unchanged from Phases 1–3):** `npm run audit:ci` exits `1` due to `24` dev-only advisories under `electron-builder@26.18.0` (`0` production runtime advisories).
- **Visual mock timeline filter note:** The screenshot harness mock returned `0` events in `after-timeline-1280x800.png` under default session filtering (real app timeline tests pass in `tests/timelineUI.test.tsx` and `tests/timelineIntegration.test.ts`).

---

## 10. Suggested Local Git Commit Message

```text
feat(ui): rebuild flat dark desktop design system and canonical UI primitives (Phase 4)

- Define #101012–#303034 semantic tokens and WCAG AA contrast adjustments (#8F8F99 muted,
  #F87171 error text, #DC2626 danger button) in src/renderer/styles/index.css
- Add canonical primitives (Button, IconButton, Input, Textarea, Select, SearchInput,
  Switch, Dialog, DropdownMenu, Tooltip, Tabs, Separator, StatusIndicator, Badge, States,
  Toast, ScrollArea, Toolbar, PanelHeader, KeyboardShortcut, CodeBlock)
- Migrate all 63 renderer files to semantic tokens (2,327 -> 0 hardcoded hex outside CSS/logos;
  zero backdrop-blur, shadow-*, rounded-xl, animate-ping, or transition-all)
- Polish Sidebar overflow, Header status indicator, TaskApprovalPreview hierarchy,
  ProjectList flat rows, ProcessManager button keys, and ContextVaultPanel widths
- Add tests/designSystemPrimitives.test.tsx and update token/copy assertions (46/46, 417/417)
- Rewrite docs/UI_DESIGN_SYSTEM.md and align rules/PRODUCT/README; add PHASE-04.md
```
