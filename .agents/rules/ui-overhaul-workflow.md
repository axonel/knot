---
trigger: always_on
---

# Knot UI Overhaul Execution Workflow (Phases 1–5)

Whenever executing any phase of the Knot UI overhaul:

1. **Reuse Shadcn Primitives:** Always check `components.json` and update/reuse existing Shadcn components rather than creating duplicate component files.
2. **Verify Before Committing:** After completing every phase, run the project's lint, typecheck, unit tests (if applicable), and build commands. Fix any errors before moving on.
3. **Auto-Commit & Push After Every Phase:** Once verification passes for a phase, automatically stage all changes, create a clean descriptive commit (e.g., `ui: phase 1 tokens, electron chrome, and shared primitives`), and `git push` to the remote branch. Never skip committing and pushing after a completed phase.
4. **Final Local App Packaging & Replacement (After Phase 5):** Immediately after Phase 5 passes verification and is committed/pushed:
   - Stop any running old Knot Electron instance if needed.
   - Run the repository's Electron packaging command (`electron-builder` / dist script from `package.json`) to produce a fresh Linux build (AppImage / binary).
   - Replace/update the old installed Knot app on this laptop at its detected install location (and update its `.desktop` launcher entry / permissions `chmod +x` if applicable) so launching Knot from the system opens the latest build, NOT the old one.
   - Verify the newly installed binary/AppImage timestamp and path, and confirm it launches cleanly.
