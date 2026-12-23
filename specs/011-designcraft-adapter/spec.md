# Feature Specification: DesignCraft Adapter (`011-designcraft-adapter`)

## Goal
Add a read-only **DesignCraft** adapter to `bb-plugin-craft-bridge` so page layout documents (`.designcraft`, `.idml`) open directly in the BB side panel with page-by-page PNG rendering via `designcraft-cli run --page N --scale S --export out.png`, document metadata (`document.inspect`: page count, size, intent, layers, styles), and one-click launch in the native **DesignCraft** desktop app.

## Supported Extensions
`.designcraft`, `.idml`

## Settings
- `designcraftCliPath`, `designcraftAppPath` (optional overrides)
- `enableDesigncraft` (boolean, default `true`)
