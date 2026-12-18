---
trigger: always_on
---

# Knot UI Design System Enforcement

Before creating or editing ANY frontend, CSS, layout, Electron window, or UI component file, read and strictly follow `docs/UI_DESIGN_SYSTEM.md`.

## Non-Negotiable Standing Rules
- **Semantic tokens only:** Use Tailwind theme classes mapped in `src/renderer/styles/index.css` (`bg-canvas` `#101012`, `bg-sidebar` `#151517`, `bg-surface` `#19191C`, `bg-hover` `#222225`, `bg-selected` `#28282C`, `border-border` `#303034`, `border-border-subtle` `#242428`, `text-fg` `#EDEDEF`, `text-fg-secondary` `#A1A1AA`, `text-fg-muted` `#8F8F99`). Never hardcode hex values in components or use pure `#000000`.
- **Strict color separation:** Brand accent `#FF6E42` (`bg-accent` with `text-accent-fg` `#101012`) is ONLY for the brand mark, active indicator, focus rings, and at most one primary CTA per view. Semantic status colors are strictly `success` (`#22C55E`), `warning` (`#F59E0B`), `error`/`error-text` (`#EF4444` dot, `#F87171` text), `destructive` (`#DC2626` solid danger button with `#FFFFFF` text), and `neutral-status` (`#8F8F99`). Never style `SAFE`/`Ready` in red or destructive/stop actions in orange.
- **Flat desktop craft:** No gradients, glows, `backdrop-blur`, `animate-ping`, `rounded-xl`/`rounded-2xl`, nested bordered cages, side-bar accent stripes on rounded cards, or `transition-all`. Use sans-serif for UI labels/copy and monospace strictly for code, commands, paths, hashes, UUIDs, and logs.
- **Single-source components:** Reuse primitives from `src/renderer/components/ui` (`Button`, `IconButton`, `Input`, `Textarea`, `Select`, `SearchInput`, `Checkbox`, `Switch`, `Dialog`, `DropdownMenu`, `Tooltip`, `Tabs`, `Separator`, `StatusIndicator`, `StatusBadge`, `Badge`, `EmptyState`, `LoadingState`, `ErrorState`, `Spinner`, `Toast`, `ScrollArea`, `Toolbar`, `PanelHeader`, `PageShell`, `SessionSelector`, `KeyboardShortcut`, `CodeBlock`, `MarkdownContent`, `CopyableMonoChip`, `ErrorBanner`).
- **Layout consistency:** Every non-workspace view must use the exact same `PageShell` width and header alignment.
