# Implementation Plan: TextureCraft Adapter (`017-texturecraft-adapter`)

- Add `TEXTURECRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `TEXTURECRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverTextureCraftCli` / `discoverTextureCraftApp` in `src/core/paths.ts`.
- Add `"texturecraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/texturecraft.ts` with `parseTextureCraftInfo`, `formatTextureCraftSummary`, `textureCraftViewForPage`, and `TextureCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx`, and `tests/core.test.ts`.
