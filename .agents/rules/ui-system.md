---
trigger: always_on
---

# Knot UI Design System Enforcement

Before creating or editing ANY frontend, CSS, layout, Electron window, or UI component file, read and strictly follow `docs/UI_DESIGN_SYSTEM.md`.

## Non-Negotiable Standing Rules
- **Surfaces over borders:** Use `#09090B` (canvas), `#111113` (surface-1), `#16161A` (surface-2), `#1E1E24` (surface-3), and hairline `rgba(255,255,255,0.06)` dividers. Never nest 3+ bordered boxes or use pure `#000000`.
- **Strict color separation:** Brand accent `#FF6E42` is ONLY for the brand mark, active nav/tab indicator, focus rings, and at most one primary CTA per view. Semantic status colors are strictly emerald `#22C55E` (live/ready/safe), amber `#F59E0B` (idle/warning), crimson `#EF4444` (error/destructive ONLY), and zinc `#71717A` (stopped/cancelled). Never style `SAFE`, `Ready`, or neutral CTAs in red.
- **Single-source components:** Reuse shared `PageShell`, `StatusBadge`, `SessionSelector`, `Checkbox`, `MarkdownContent`, and `CopyableMonoChip` components. Never dump raw Markdown or unstyled native checkboxes into the UI, and never duplicate the Workspace conversation feed inside secondary tabs.
- **Layout consistency:** Every non-workspace view must use the exact same `PageShell` width and header alignment.
