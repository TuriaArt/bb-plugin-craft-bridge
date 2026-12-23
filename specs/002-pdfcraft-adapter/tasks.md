# Tasks: PdfCraft Adapter (v0.2.0)

- [x] **T001** Add `PDFCRAFT_EXTENSIONS` in `src/shared/extensions.ts` and `discoverPdfCraftCli` / `discoverPdfCraftApp` in `src/core/paths.ts`.
- [x] **T002** Add `PageEditRequest` / `PageEditResponse` and optional `applyPageEdit` to `src/adapters/types.ts`.
- [x] **T003** Implement `src/adapters/pdfcraft.ts` (`getInfo`, `renderPage`, `getText`, `findMatches`, `applyPageEdit`, `openExternal`, error handling for encrypted/corrupt/locked PDFs).
- [x] **T004** Register `PdfCraftAdapter` in `src/adapters/registry.ts`, add settings and `craft_page_edit` RPC in `server.ts`, register `.pdf` file opener in `app.tsx`.
- [x] **T005** Adapt `src/viewer/CraftViewer.tsx` for PDFs (dynamic app name, hide Markup toggle, scanned-PDF text notice, safe page-edit controls).
- [x] **T006** Add unit tests in `tests/core.test.ts` for PDF routing, discovery, info parsing, and page-edit validation.
- [x] **T007** Run `npm run typecheck`, `npm test`, `npm run build`, and verify plugin reload in BB.
