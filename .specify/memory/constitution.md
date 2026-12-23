<!--
Sync Impact Report:
- Version change: template -> 1.0.0
- Added principles: I. Local-First & Safe File Access, II. Thin Adapter Architecture, III. Honest UX & Instant Fallback, IV. Minimal Runtime Overhead, V. Testable Core & Explicit Verification
- Added sections: Platform & Stack Constraints, Development & Release Workflow
- Follow-up TODOs: None
-->

# Craft Bridge Constitution

## Core Principles

### I. Local-First & Safe File Access
All document rendering, inspection, and text editing MUST happen locally using installed Craft CLI binaries (`wordcraft-cli`, and later `pdfcraft-cli`, `gridcraft-cli`). The plugin MUST NOT upload document contents to external servers. Every file path accepted by backend routes or CLI commands MUST be normalized, checked for existence, and constrained to supported extensions; writes MUST be atomic (write to temporary output, verify success, then replace or save safely) and preserve the original file on CLI failure.

### II. Thin Adapter Architecture
Each Craft tool MUST live behind a cohesive adapter interface (`info`, `render`, `text`, `edit`, `openExternal`). The WordCraft adapter ships first in v0.1.0; future PdfCraft and GridCraft adapters MUST reuse the same route/viewer contracts without duplicating shell or UI logic.

### III. Honest UX & Instant Fallback
The viewer panel MUST clearly separate what happens inside BB (preview, markup toggle, text selection, simple text edit, feedback buttons) from what happens in the native desktop app (`wordcraft.exe`). When a user needs rich layout editing beyond safe text edits, the **Open in WordCraft** action MUST launch the native desktop app on the exact file, and saving in that app MUST refresh the BB preview automatically.

### IV. Minimal Runtime Overhead
As a BB plugin destined for publication via `git:`, Craft Bridge MUST keep runtime dependencies minimal (zero heavy WASM/PDF/DOCX JS parsers bundled—delegate rendering to the native Craft CLI), load quickly on startup, and avoid background polling when no document tab is open.

### V. Testable Core & Explicit Verification
Path validation, CLI argument construction, binary discovery, and error normalization MUST be pure/unit-testable TypeScript modules without requiring a running BB server. Before declaring any release ready, `tsc --noEmit`, unit tests, and `bb plugin build .` MUST pass cleanly.

## Platform & Stack Constraints

- **Target Host**: BB IDE (`>=0.52`), `@get-bb/plugin-sdk` (`>=0.6.255`), primary runtime Windows (binary discovery MUST also handle macOS/Linux PATH cleanly).
- **External Binaries**: `wordcraft-cli` / `wordcraft` (v0.1.0); configurable via plugin settings or `PATH` / standard install paths (`C:\Program Files\WordCraft\`).
- **UI**: BB-native theme tokens and plugin SDK slots (`fileOpener`, optional `threadPanelAction`). Bilingual UI strings (Russian default where user interacts, English README + Russian README for marketplace).

## Development & Release Workflow

- Features follow Spec Kit (`constitution -> specify -> plan -> tasks -> implement`).
- Keep changes minimal, scoped to the active feature, and strictly verify builds before reload.
- Prepare repository metadata (`LICENSE`, `README.md`, `README.ru.md`, `bbMarketplace`) compatible with TuriaArt's published BB plugins (`blind-vault`, `github-radar`).

## Governance

This constitution governs all design and implementation choices for `bb-plugin-craft-bridge`. Amendments require updating this file, bumping the version semantically (MAJOR for breaking principle changes, MINOR for new principles/sections, PATCH for clarifications), and keeping the version line consistent. All builds and PRs MUST verify compliance with Principles I–V.

**Version**: 1.0.0 | **Ratified**: 2026-12-19 | **Last Amended**: 2026-12-19
