# Implementation Plan: EffectCraft Adapter (`014-effectcraft-adapter`)

- Add `EFFECTCRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `EFFECTCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverEffectCraftCli` / `discoverEffectCraftApp` in `src/core/paths.ts`.
- Add `"effectcraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/effectcraft.ts` with `parseEffectCraftInfo`, `formatEffectCraftSummary`, and `EffectCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx`, and `tests/core.test.ts`.
