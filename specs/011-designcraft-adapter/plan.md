# Implementation Plan: DesignCraft Adapter (`011-designcraft-adapter`)

- Add `DESIGNCRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `DESIGNCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverDesignCraftCli` / `discoverDesignCraftApp` in `src/core/paths.ts`.
- Add `"designcraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/designcraft.ts` with `parseDesignCraftInspect`, `formatDesignCraftSummary`, and `DesignCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx`, and `tests/core.test.ts`.
