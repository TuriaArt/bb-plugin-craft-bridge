# Feature Specification: MaterialCraft Adapter (`016-materialcraft-adapter`)

## Goal
Add a read-only **MaterialCraft** adapter to `bb-plugin-craft-bridge` so procedural PBR material files (`.mcmat`, `.mcraft`, `.sbs`, `.sbsar`) open directly in the BB side panel with **4-scene 3D material previews** (`material_ball`, `sphere`, `rounded_cube`, `torus`) via `materialcraft-cli render`, graph/document metadata via `materialcraft-cli info`, and one-click launch in the native **MaterialCraft** desktop app.

## Settings
- `materialcraftCliPath`, `materialcraftAppPath` (optional overrides)
- `enableMaterialcraft` (boolean, default `true`)
