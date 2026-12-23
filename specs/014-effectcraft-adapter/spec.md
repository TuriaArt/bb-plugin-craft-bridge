# Feature Specification: EffectCraft Adapter (`014-effectcraft-adapter`)

## Goal
Add a read-only **EffectCraft** adapter to `bb-plugin-craft-bridge` so VFX / motion graphics projects (`.ecproj`, `.ecprojx`, `.ectemplate`, `.ecpreset`, `.aep`, `.aepx`) open directly in the BB side panel with 5-keyframe timeline PNG preview via `effectcraft-cli render-frame`, composition & layer metadata via `effectcraft-cli info --json`, and one-click launch in the native **EffectCraft** desktop app.

## Settings
- `effectcraftCliPath`, `effectcraftAppPath` (optional overrides)
- `enableEffectcraft` (boolean, default `true`)
