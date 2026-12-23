# Feature Specification: WordCraft Bridge (v0.1.0)

**Feature Branch**: `001-wordcraft-bridge`

**Created**: 2026-12-19

**Status**: Draft

**Input**: "Separate BB plugin `bb-plugin-craft-bridge` (WordCraft first, PdfCraft/GridCraft ready): open document links from chat in a side panel, render accurate pages with markup toggle, show selectable text, allow simple text editing with save via `wordcraft-cli`, send feedback or approval to the active chat, and open the file in the native `wordcraft.exe` with auto-refresh on save."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preview Document Inside BB Side Panel (Priority: P1)

When an agent creates or references a Word document (`.docx`, `.doc`, `.odt`, `.rtf`) in a BB chat, the user clicks the file link and sees the document rendered accurately right next to the chat—without leaving BB or opening a separate heavy viewer.

**Why this priority**: This is the core value proposition: instant visual verification of agent-produced documents beside the conversation.

**Independent Test**: Click a `.docx` link in chat; confirm the side panel renders page 1 with page count, navigation (prev/next/jump), zoom controls, and a markup toggle showing comments/tracked changes when enabled.

**Acceptance Scenarios**:

1. **Given** a valid `.docx` file link in chat, **When** the user clicks it, **Then** the Craft Bridge viewer opens in BB showing page 1, total page count, and document summary (words/paragraphs).
2. **Given** a multi-page document, **When** the user clicks Next/Previous or enters a page number, **Then** the viewer renders and displays the requested page accurately.
3. **Given** a document with comments or tracked changes, **When** the user toggles **Markup**, **Then** the preview re-renders showing the document markup alongside the page.
4. **Given** the file is modified on disk (by an agent or native WordCraft), **When** the user has the viewer open, **Then** the viewer detects the changed modification timestamp and refreshes the current page automatically (or via one-click refresh).

---

### User Story 2 - Review, Quote & Approve in Chat (Priority: P1)

While reading the document in the side panel, the user can switch to the selectable **Text** view, highlight a phrase or write a quick comment, send it straight into the active chat thread, or click **Looks good — save/done** to approve the document in one click.

**Why this priority**: Closes the review loop between user and agent without copy-pasting paths or switching windows.

**Independent Test**: Open a document, switch to Text view, select text or enter a note, click **Send note to chat**, and verify a structured message referencing the file and page/quote appears in the chat composer or sends to the active thread. Click **Approve** and verify the approval message is dispatched.

**Acceptance Scenarios**:

1. **Given** an open document, **When** the user switches to **Text**, **Then** the plain text of the document is displayed and freely selectable.
2. **Given** selected text or a typed review note, **When** the user clicks **Send to chat**, **Then** the message includes the file name, current page number (when in Pages view), and the quoted/typed text.
3. **Given** the user is satisfied with the document, **When** they click **Looks good**, **Then** a concise approval confirmation is sent to the active chat (or copied into the composer if direct send is unavailable).

---

### User Story 3 - Simple In-Panel Text Editing & Save (Priority: P2)

For quick typo fixes or wording adjustments, the user can edit plain text (find & replace or paragraph edit) right inside the side panel and save the document back to disk without opening the full desktop editor.

**Why this priority**: Covers minor edits quickly inside BB while keeping the original formatting intact.

**Independent Test**: Open a test `.docx` with a known phrase, use the Edit tab to replace that phrase, click **Save**, and confirm the file on disk updates and the rendered preview reflects the new text.

**Acceptance Scenarios**:

1. **Given** a writable `.docx` (or `.odt`/`.rtf`), **When** the user performs a find-and-replace edit and clicks **Save**, **Then** the plugin applies the change safely via the local WordCraft engine, preserves formatting, updates the file atomically, and refreshes the preview.
2. **Given** the target phrase is not found, **When** the user clicks **Apply**, **Then** the document is unchanged and a clear message informs the user how many matches were found (0).
3. **Given** an error occurs during save (e.g., file locked by WordCraft or read-only), **When** the save fails, **Then** the original file remains untouched and the user sees a clear actionable error message.

---

### User Story 4 - Open in Native WordCraft (Priority: P2)

When the user needs full layout editing, tables, or styling, they click **Open in WordCraft** to launch the native desktop application with that exact file. After pressing `Ctrl+S` in WordCraft, the BB side panel automatically reflects the updated document.

**Why this priority**: Provides a seamless escape hatch to the full native Word editor.

**Independent Test**: Click **Open in WordCraft**; confirm `wordcraft.exe` opens the target document. Save a change in WordCraft; confirm the BB side panel detects the change and refreshes.

**Acceptance Scenarios**:

1. **Given** `wordcraft.exe` is installed, **When** the user clicks **Open in WordCraft**, **Then** the desktop application launches with the current file path.
2. **Given** the user saves changes in WordCraft, **When** the viewer polls or regains focus, **Then** it automatically re-renders the active page with the updated content.

---

### Edge Cases

- What happens when `wordcraft-cli.exe` is missing or not found at the default path? Show a clear setup card with the configured/expected path and instructions to install WordCraft or configure the path in plugin settings.
- What happens when a document is password-protected or corrupt? Return a structured error message instead of hanging or crashing the plugin.
- What happens when a file path is invalid, missing, or uses an unsupported extension? Reject early with a clear validation error; never execute CLI commands with arbitrary non-document paths.
- What happens when the file is currently locked by another process during save? Keep the original file intact and show a clear retry/close-file hint.
- What happens on very large documents? Render only the requested page on demand and cache rendered PNGs keyed by `(path, mtimeMs, size, page, scale, markup)`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST register as a standalone BB plugin (`bb-plugin-craft-bridge`) with a file opener for `.docx`, `.doc`, `.odt`, and `.rtf`.
- **FR-002**: System MUST structure backend document operations behind a reusable Craft adapter interface so future PdfCraft and GridCraft adapters can plug in without changing core routes or viewer shell.
- **FR-003**: System MUST expose backend operations to fetch document metadata (`info`: pages, words, paragraphs, mtime, size), render a single page as PNG (`render`, supporting `page`, `scale`, and `markup`), extract plain text (`text`), apply simple text replacement edits safely (`edit`), and launch the native desktop app (`open`).
- **FR-004**: System MUST auto-detect `wordcraft-cli.exe` and `wordcraft.exe` (via plugin setting, `PATH`, or `C:\Program Files\WordCraft\`) and report clear availability status if missing.
- **FR-005**: System MUST support toggling **Markup** (comments and tracked changes) in the page preview.
- **FR-006**: System MUST cache rendered page images in memory/temp keyed by file version (`mtimeMs` + `size`) + render options, and refresh automatically when the file changes on disk while the viewer is visible.
- **FR-007**: System MUST provide **Send note/selection to chat** and **Looks good (approve)** actions that integrate with the active BB thread (send or insert into composer cleanly).
- **FR-008**: System MUST perform in-panel text edits atomically (write to temp file, verify exit code and non-empty output, replace target safely) so failures never corrupt the user's document.
- **FR-009**: System MUST include a safe unit-tested validation layer for file paths, extensions, and CLI argument construction (never invoking a shell string).

### Key Entities

- **CraftAdapter**: Contract representing a local Craft document engine (`id`, `label`, `extensions`, `getInfo`, `renderPage`, `getText`, `applyTextEdit`, `openExternal`).
- **DocumentInfo**: Metadata returned for an open file (`path`, `name`, `adapterId`, `pages`, `words`, `paragraphs`, `size`, `mtimeMs`, `readOnly`).
- **RenderRequest**: `{ path, page, scale, markup }` returning cached PNG bytes or base64/binary response with ETag/version header.
- **TextEditRequest**: `{ path, find, replace, replaceAll, matchCase }` returning `{ ok, replacements, info }` or structured error.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Opening a typical 1–5 page `.docx` file in the BB side panel displays page 1 accurately in under 3 seconds on a warm disk.
- **SC-002**: Users can switch pages, toggle markup, and inspect selectable text without leaving the BB thread window.
- **SC-003**: A single find-and-replace edit saved from the panel updates the document on disk and refreshes the preview in one action, leaving the original untouched on any failure.
- **SC-004**: Users can send a quoted fragment/note or an approval message to the active chat in 1 click.
- **SC-005**: `tsc --noEmit`, unit tests, and `bb plugin build .` all pass with zero errors.

## Assumptions

- Target user runs Windows 10/11 with WordCraft installed at `C:\Program Files\WordCraft\`, though binary discovery also checks `PATH` and plugin settings.
- In-panel editing in v0.1.0 focuses on safe text find-and-replace / simple wording edits via `wordcraft-cli` (no full WYSIWYG layout editor in the side panel—that is what **Open in WordCraft** is for).
- PdfCraft (`.pdf`) and GridCraft (`.xlsx`/`.csv`) are planned for v0.2.0 using the same `CraftAdapter` interface.
