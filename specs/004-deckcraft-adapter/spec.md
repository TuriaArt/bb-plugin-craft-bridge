# Feature Specification: DeckCraft Adapter (v0.4.0)

**Feature Branch**: `004-deckcraft-adapter`

**Created**: 2026-12-23

**Status**: Draft

**Input**: "Add DeckCraft adapter (`.pptx`, `.deckcraft`) to `bb-plugin-craft-bridge` reusing the existing shared core (`locate`, `render-cache`, `exec`, `CraftViewer`) so presentations open in the BB side panel with slide preview, speaker notes/outline text view, quote/review to chat, and one-click Open in DeckCraft with auto-refresh on save."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preview Slides Inside BB Side Panel (Priority: P1)

When an agent creates or references a presentation (`.pptx`, `.deckcraft`) in BB chat, the user clicks the link and sees each slide rendered accurately right beside the conversation.

**Independent Test**: Click a `.deckcraft` or `.pptx` link in chat; confirm slide 1 renders with total slide count, prev/next/jump navigation, and zoom controls.

### User Story 2 - Read Slide Outline & Speaker Notes (Priority: P1)

In the **Text** tab, users inspect a readable outline of slide titles and speaker notes, select fragments, and quote them straight into chat.

### User Story 3 - Open in Native DeckCraft with Auto-Refresh (Priority: P1)

Users click **Open in DeckCraft** to launch the native desktop app for full slide editing; after saving, the BB side panel refreshes automatically.

## Requirements *(mandatory)*

- **FR-001**: System MUST register `.pptx` and `.deckcraft` under the `deckcraft` adapter.
- **FR-002**: System MUST auto-detect `deckcraft-cli.exe` and `deckcraft.exe` (via plugin settings, `PATH`, or `C:\Program Files\DeckCraft\`).
- **FR-003**: System MUST render any slide (mapping 1-based UI page numbers to 0-based `--slide` index), cache PNGs via `RenderCache`, extract slide titles & speaker notes in `getText`, and launch `deckcraft.exe`.
- **FR-004**: System MUST hide WordCraft-only (`Markup`) and PdfCraft-only (`Page Ops`) controls when viewing presentations.
- **FR-005**: System MUST include unit tests for `.pptx`/`.deckcraft` registry routing and `parseDeckCraftInfo`.
