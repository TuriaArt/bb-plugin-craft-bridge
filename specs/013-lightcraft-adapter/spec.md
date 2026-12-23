# Feature Specification: LightCraft Adapter (`013-lightcraft-adapter`)

## Goal
Add a read-only **LightCraft** adapter to `bb-plugin-craft-bridge` so camera RAW photos and modern next-gen image formats (`.dng`, `.cr2`, `.cr3`, `.nef`, `.arw`, `.raf`, `.orf`, `.rw2`, `.pef`, `.srw`, `.avif`, `.heic`, `.heif`, `.jxl`, `.lcpreset`) open directly in the BB side panel with developed PNG previews via `lightcraft-cli render`, basic metadata display, and one-click launch in the native **LightCraft** desktop app.

## Settings
- `lightcraftCliPath`, `lightcraftAppPath` (optional overrides)
- `enableLightcraft` (boolean, default `true`)
