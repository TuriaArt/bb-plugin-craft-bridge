# Craft Bridge (`bb-plugin-craft-bridge`)

Local-first BB IDE plugin that bridges BB with your installed Craft desktop apps — starting with **WordCraft** (`.docx`, `.doc`, `.odt`, `.rtf`).

When an agent shares a document link in chat, click it to open a crisp, accurate preview right beside the conversation:

- **Pages**: page-by-page PNG preview rendered by your local `wordcraft-cli.exe`, with zoom, page-number jump, and a **Revisions** toggle for comments and tracked changes.
- **Text**: selectable plain text so you can highlight any passage and click **Quote to chat**, **To Find** (opens the Edit tab pre-filled), or **Add to list** — collect numbered fragments (optionally with the note from the bottom field) and send them all in one message for numbered comments like “1 — fix this, 2 — change that”.
- **Edit**: safe literal find with match count, safe replacement via `wordcraft-cli run` and atomic temp-file writes (preserves styles, tables, headers, and footers). Choose one occurrence (default) or all matches, plus case-sensitive / whole-word options.
- **Review bar**: send notes or a one-click **Looks good** approval straight into the active chat composer.
- **Open in WordCraft**: launch the native `wordcraft.exe` window for heavy layout edits; when you save (`Ctrl+S`), the BB preview refreshes automatically.

## Requirements

- BB IDE `>= 0.52`
- [WordCraft](https://artcraft.com) installed locally (auto-detected from `C:\Program Files\WordCraft\`, `PATH`, or plugin settings).
- Chat links are resolved for absolute paths and workspace-relative paths (environment worktree or thread storage). Files that live on a different host than the BB server are rejected because the local CLI runs on the BB machine.

## Roadmap

- **v0.1.0** — WordCraft adapter (`.docx`, `.doc`, `.odt`, `.rtf`)
- **v0.2.0** — PdfCraft adapter (`.pdf`)
- **v0.3.0** — GridCraft adapter (`.xlsx`, `.csv`, `.tsv`)

## License

MIT © TuriaArt
