# Implementation Plan: GridCraft Adapter (v0.3.0)

**Feature**: `003-gridcraft-adapter`
**Spec**: [spec.md](spec.md)

## Approach

Reuse the shared Craft Bridge core and add `GridCraftAdapter` wired to `gridcraft-cli 0.20.0`.

1. `src/shared/extensions.ts`: add `GRIDCRAFT_EXTENSIONS = ["xlsx", "xls", "csv", "tsv", "ods"] as const`.
2. `src/core/paths.ts`: export `GRIDCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverGridCraftCli` / `discoverGridCraftApp`.
3. `src/adapters/gridcraft.ts`:
   - `parseGridCraftInfo(raw)` → sheets list (`name`, `usedRange`, `cells`, `protected`).
   - `parseCsvRows(csv)` → pure RFC-4180 parser handling quoted commas, newlines, escaped `""`, Cyrillic.
   - `GridCraftAdapter` implementing `CraftAdapter` (`getInfo`, `getText`, `findMatches`, `openExternal`, plus `getSheetData(path, { sheet, formulas, maxRows, maxCols })`).
4. `src/adapters/registry.ts`: register `GridCraftAdapter`.
5. `server.ts`: add `gridcraftCliPath` / `gridcraftAppPath` settings and `craft_sheet` RPC endpoint.
6. `app.tsx`: register `gridcraft` file opener for `GRIDCRAFT_EXTENSIONS`.
7. `src/viewer/CraftViewer.tsx`: add `isGrid` mode — shows **Таблица / Table** view (sheet tabs, Formulas toggle, scrollable sticky-header grid), **Текст / Text** view (selectable CSV), hides Markup/Pages controls, shows **Открыть в GridCraft / Open in GridCraft**.
8. `tests/core.test.ts`: add tests for `gridcraft` registry routing, `parseGridCraftInfo`, and `parseCsvRows`.
