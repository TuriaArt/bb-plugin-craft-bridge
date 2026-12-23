# Feature Specification: TextureCraft Adapter (`017-texturecraft-adapter`)

## Goal
Add a read-only **TextureCraft** adapter to `bb-plugin-craft-bridge` so 3D texturing projects and meshes (`.tcraft`, `.spp`, `.glb`, `.gltf`, `.obj`, `.fbx`, `.dae`, `.ply`, `.abc`, `.usd`, `.usdz`) open directly in the BB side panel with **3 viewport views** (`3d`, `uv`, `2d`) via `texturecraft-cli render`, mesh/texture-set metadata via `texturecraft-cli info`, and one-click launch in the native **TextureCraft** desktop app.

## Settings
- `texturecraftCliPath`, `texturecraftAppPath` (optional overrides)
- `enableTexturecraft` (boolean, default `true`)
