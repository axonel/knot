# Knot Design Constraints & Theme Specification

Recorded for future component installations and UI development across AI agent sessions.

## 1. Visual Theme & Color Contract

Visual styling, surfaces, typography, layout geometry, and color tokens are governed strictly by [`docs/UI_DESIGN_SYSTEM.md`](../docs/UI_DESIGN_SYSTEM.md) (Warm Obsidian / Zinc Scale surfaces `#09090B`–`#1E1E24`, Knot Ember `#FF6E42` brand accent, and strict semantic status colors `#22C55E`, `#F59E0B`, `#EF4444`, `#71717A`).

---

## 2. Desktop Environment Constraints

1. **Target Platform**: Standalone Linux desktop application (Electron + React 19 + Tailwind v4) running on Omarchy Linux under Hyprland (Wayland).
2. **Form Factor**: Desktop window, maximized or tiled into half-screen (~960px width).
3. **Ergonomics**: Dense, engineering-focused layout. Avoid sprawling SaaS dashboard cards, oversized hero banners, or mobile touch paddings.
4. **Component Installation Guidelines**:
   - Always install components with TypeScript and Tailwind suffixes (e.g., `-TS-TW`).
   - Audit dependencies before importing (`gsap`, `framer-motion`, etc.).
   - Remap installed default component colors to the canonical tokens defined in `docs/UI_DESIGN_SYSTEM.md`.
   - Maintain strict keyboard accessibility (<kbd>Esc</kbd> dismissal, focus traps, focus-visible outlines).
