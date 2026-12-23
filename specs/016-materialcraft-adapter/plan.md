# Implementation Plan: MaterialCraft Adapter (`016-materialcraft-adapter`)

- Add `MATERIALCRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `MATERIALCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverMaterialCraftCli` / `discoverMaterialCraftApp` in `src/core/paths.ts`.
- Add `"materialcraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/materialcraft.ts` with `parseMaterialCraftInfo`, `formatMaterialCraftSummary`, `materialCraftSceneForPage`, and `MaterialCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx`, and `tests/core.test.ts`.
