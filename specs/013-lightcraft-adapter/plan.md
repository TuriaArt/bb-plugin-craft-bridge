# Implementation Plan: LightCraft Adapter (`013-lightcraft-adapter`)

- Add `LIGHTCRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `LIGHTCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverLightCraftCli` / `discoverLightCraftApp` in `src/core/paths.ts`.
- Add `"lightcraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/lightcraft.ts` with `parseLightCraftRenderOutput`, `formatLightCraftSummary`, and `LightCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx`, and `tests/core.test.ts`.
