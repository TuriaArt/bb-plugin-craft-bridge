# Feature Specification: Per-Adapter Toggles (`009-adapter-toggles`)

## Goal
Allow users of the unified `bb-plugin-craft-bridge` plugin to enable or disable any of the 8 Craft adapters individually from BB plugin settings, without installing separate plugins.

## Requirements
- 8 boolean settings, all defaulting to `true`:
  - `enableWordcraft`
  - `enablePdfcraft`
  - `enableGridcraft`
  - `enableDeckcraft`
  - `enableSoundcraft`
  - `enablePhotocraft`
  - `enableFilmcraft`
  - `enableVectorcraft`
- `craft_status` reports `enabled: boolean` for each adapter.
- Opening or running any RPC against a disabled adapter returns a clear, actionable error:
  `"Adapter <Label> is disabled in Craft Bridge settings."`
- No changes to existing enabled behavior when all toggles remain `true`.
