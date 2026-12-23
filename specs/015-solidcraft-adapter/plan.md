# Implementation Plan: SolidCraft Adapter (`015-solidcraft-adapter`)

- Add `SOLIDCRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `SOLIDCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverSolidCraftCli` / `discoverSolidCraftApp` in `src/core/paths.ts`.
- Add `"solidcraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/solidcraft.ts` with `parseSolidCraftEval`, `formatSolidCraftSummary`, `solidCraftViewForPage`, and `SolidCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx`, and `tests/core.test.ts`.
