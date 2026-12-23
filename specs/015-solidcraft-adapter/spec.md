# Feature Specification: SolidCraft Adapter (`015-solidcraft-adapter`)

## Goal
Add a read-only **SolidCraft** adapter to `bb-plugin-craft-bridge` so 3D CAD parts and STEP/mesh files (`.sc`, `.step`, `.stp`, `.iges`, `.igs`, `.stl`, `.3mf`) open directly in the BB side panel with **4-view 3D GPU snapshots** (`iso`, `front`, `top`, `right`) via `solidcraft-cli snapshot`, engineering mass/volume/area/body metadata via `solidcraft-cli eval`, and one-click launch in the native **SolidCraft** desktop app.

## Settings
- `solidcraftCliPath`, `solidcraftAppPath` (optional overrides)
- `enableSolidcraft` (boolean, default `true`)
