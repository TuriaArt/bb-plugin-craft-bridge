# Feature Specification: MailCraft Adapter (`018-mailcraft-adapter`)

## Goal
Add a read-only **MailCraft** adapter to `bb-plugin-craft-bridge` so mailbox archives and email/calendar/contact files (`.mailcraft`, `.eml`, `.mbox`, `.ics`, `.vcf`) open directly in the BB side panel with a clean readable inbox summary (`mailcraft-cli info` + `mailcraft-cli list`), selectable quote-to-chat text view, and one-click launch in the native **MailCraft** desktop app.

## Settings
- `mailcraftCliPath`, `mailcraftAppPath` (optional overrides)
- `enableMailcraft` (boolean, default `true`)
