# Implementation Plan: PhotoCraft Adapter (v0.6.0)

1. `src/shared/extensions.ts`: add `PHOTOCRAFT_EXTENSIONS`.
2. `src/core/paths.ts`: export `PHOTOCRAFT_EXTENSIONS`, include in `ALL_SUPPORTED_EXTENSIONS`, add `discoverPhotoCraftCli` / `discoverPhotoCraftApp`.
3. `src/adapters/types.ts`: add `"photocraft"` to `CraftAdapterId`.
4. `src/adapters/photocraft.ts`: implement `parsePhotoCraftInfo`, `formatPhotoCraftSummary`, and `PhotoCraftAdapter` (uses `convert` to PNG for `.psd`/`.pcraft`/`.tif`/`.exr`, direct read for PNG/JPEG/WebP/GIF/BMP).
5. Wire `registry.ts`, `server.ts`, `app.tsx`, and `CraftViewer.tsx` (`isPhoto` mode: `Просмотр / View`, `Открыть в PhotoCraft`, hides `Пометки` and `Правка`).
6. Add unit tests in `tests/core.test.ts`.
