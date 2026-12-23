# Implementation Plan: VectorCraft Adapter (`008-vectorcraft-adapter`)

## Architecture
Reuse the exact `PhotoCraftAdapter` / `CraftAdapter` rendering pipeline (zero new RPC methods required):
- `src/shared/extensions.ts`: add `VECTORCRAFT_EXTENSIONS`.
- `src/core/paths.ts`: export `VECTORCRAFT_EXTENSIONS`, include in `ALL_SUPPORTED_EXTENSIONS`, add `discoverVectorCraftCli` / `discoverVectorCraftApp`.
- `src/adapters/types.ts`: add `"vectorcraft"` to `CraftAdapterId`.
- `src/adapters/vectorcraft.ts`: implement `parseVectorCraftInfo`, `formatVectorCraftSummary`, and `VectorCraftAdapter` (`getInfo`, `renderPage` with `RenderCache` + `vectorcraft-cli convert`, `getText`, `openExternal`).
- `src/adapters/registry.ts`: wire `VectorCraftAdapter` into `createDefaultRegistry`.
- `server.ts`: add `"vectorcraft"` to Zod adapter ID enums and optional `vectorcraftCliPath` / `vectorcraftAppPath` settings.
- `app.tsx`: register `vectorcraft` `fileOpener` slot.
- `src/viewer/CraftViewer.tsx`: add `isVector` labels (`Просмотр`, `Инфо`, `Открыть в VectorCraft`, compact artboard/objects meta strip).
- `tests/core.test.ts`: add registry coverage for VectorCraft extensions and unit tests for `parseVectorCraftInfo` / `formatVectorCraftSummary`.
