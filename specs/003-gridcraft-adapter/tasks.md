# Tasks: GridCraft Adapter (v0.3.0)

- [x] **T001** Add `GRIDCRAFT_EXTENSIONS` in `src/shared/extensions.ts` and `discoverGridCraftCli` / `discoverGridCraftApp` in `src/core/paths.ts`.
- [x] **T002** Implement `src/adapters/gridcraft.ts` (`parseGridCraftInfo`, `parseCsvRows`, `GridCraftAdapter`).
- [x] **T003** Register `GridCraftAdapter` in `src/adapters/registry.ts`, add settings + `craft_sheet` RPC in `server.ts`, register `.xlsx`/`.xls`/`.csv`/`.tsv`/`.ods` opener in `app.tsx`.
- [x] **T004** Add spreadsheet table view (sheet tabs, Formulas toggle, sticky-header table) in `src/viewer/CraftViewer.tsx`.
- [x] **T005** Add unit tests in `tests/core.test.ts`.
- [x] **T006** Run `npm run typecheck`, `npm test`, `npm run build`, and reload plugin in BB.
