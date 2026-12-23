# Feature Specification: FigCraft Adapter (`010-figcraft-adapter`)

## Goal
Add a read-only **FigCraft** adapter to `bb-plugin-craft-bridge` so UI design files (`.figcraft`, `.fig`, `.sketch`, `.xd`, `.penpot`, `.jam`) open directly in the BB side panel with page-by-page PNG rendering via `figcraft-cli render`, page/frame/node/font metadata via `figcraft-cli info --json`, and one-click launch in the native **FigCraft** desktop app.

## Supported Extensions
`.figcraft`, `.fig`, `.sketch`, `.xd`, `.penpot`, `.jam`

(Leaves `.svg` for `VectorCraft` and raster formats for `PhotoCraft`.)

## Settings
- `figcraftCliPath`, `figcraftAppPath` (optional overrides)
- `enableFigcraft` (boolean, default `true`)
