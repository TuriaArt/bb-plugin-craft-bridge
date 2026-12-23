# Implementation Plan: FigCraft Adapter (`010-figcraft-adapter`)

- Add `FIGCRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `FIGCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverFigCraftCli` / `discoverFigCraftApp` in `src/core/paths.ts`.
- Add `"figcraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/figcraft.ts` with `parseFigCraftInfo`, `formatFigCraftSummary`, and `FigCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx`, and `tests/core.test.ts`.
