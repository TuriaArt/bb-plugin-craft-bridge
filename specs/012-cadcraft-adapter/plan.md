# Implementation Plan: CADCraft Adapter (`012-cadcraft-adapter`)

- Add `CADCRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `CADCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverCadCraftCli` / `discoverCadCraftApp` in `src/core/paths.ts`.
- Add `"cadcraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/cadcraft.ts` with `parseCadCraftInfo`, `formatCadCraftSummary`, and `CadCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx`, and `tests/core.test.ts`.
