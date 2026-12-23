# Feature Specification: CADCraft Adapter (`012-cadcraft-adapter`)

## Goal
Add a read-only **CADCraft** adapter to `bb-plugin-craft-bridge` so CAD drawings (`.dwg`, `.dwt`) open directly in the BB side panel with PNG rendering via `cadcraft-cli convert`, entity/layer/layout metadata via `cadcraft-cli info`, and one-click launch in the native **CADCraft** desktop app.

## Supported Extensions
`.dwg`, `.dwt`

(Leaves `.dxf` with `VectorCraft` to avoid extension conflicts.)

## Settings
- `cadcraftCliPath`, `cadcraftAppPath` (optional overrides)
- `enableCadcraft` (boolean, default `true`)
