# Implementation Plan: PdfCraft Adapter (v0.2.0)

**Feature**: `002-pdfcraft-adapter`
**Spec**: [spec.md](spec.md)
**Created**: 2026-12-23

## Technical Approach

Reuse 100% of the shared Craft Bridge core (`locate.ts`, `paths.ts`, `exec.ts`, `render-cache.ts`, `CraftAdapterRegistry`) and add a focused `PdfCraftAdapter` wired to the verified local `pdfcraft-cli.exe` (`0.23.2`).

### Changes by Layer

1. **Shared Constants & Discovery**
   - `src/shared/extensions.ts`: add `PDFCRAFT_EXTENSIONS = ["pdf"] as const`.
   - `src/core/paths.ts`: export `PDFCRAFT_EXTENSIONS`, include in `ALL_SUPPORTED_EXTENSIONS`, add `discoverPdfCraftCli` and `discoverPdfCraftApp` reusing `discoverBinary`.

2. **Adapter Contract**
   - `src/adapters/types.ts`: add optional `PageEditRequest` / `PageEditResponse` types (`rotate`, `delete`, `move`) and optional `applyPageEdit` method on `CraftAdapter` (keeps `WordCraftAdapter` unchanged).

3. **PdfCraft Adapter (`src/adapters/pdfcraft.ts`)**
   - Implements `CraftAdapter` with `id = "pdfcraft"`, `label = "PdfCraft"`, `extensions = PDFCRAFT_EXTENSIONS`.
   - `getInfo`: runs `pdfcraft-cli info <file>`, handles encrypted/password-protected errors cleanly, checks write access, computes page count (and optional word/para counts when text is cheap/available).
   - `renderPage`: runs `pdfcraft-cli render <file> --page N --dpi <round(scale * 96)> --out <tmp.png>`, caches via `RenderCache(40)`.
   - `getText`: runs `pdfcraft-cli text <file>`, returns plain text (or friendly empty-layer notice in UI).
   - `findMatches`: counts literal occurrences via shared `countLiteralOccurrences`.
   - `applyTextEdit`: throws a clear user-friendly message explaining PDFs use page operations in-panel (or full editing in PdfCraft).
   - `applyPageEdit`: runs `pdfcraft-cli edit <in.pdf> --out <atomicTmp.pdf>` with `--rotate P:DEG`, `--delete P` (refusing to delete the final page), or `--move FROM:TO`, verifies non-empty output, renames atomically, invalidates cache.
   - `openExternal`: launches `pdfcraft.exe` detached with `[filePath]`.

4. **Registry, Server RPC & App Entry**
   - `src/adapters/registry.ts`: register `PdfCraftAdapter` alongside `WordCraftAdapter`.
   - `server.ts`: add `pdfcraftCliPath` and `pdfcraftAppPath` settings; add `craft_page_edit` RPC endpoint.
   - `app.tsx`: register `pdfcraft` file opener for `PDFCRAFT_EXTENSIONS` (reusing `CraftViewer`).

5. **Viewer UI (`src/viewer/CraftViewer.tsx`)**
   - Detect `adapterId === "pdfcraft"` (or `.pdf` extension).
   - Adapt labels: **"Открыть в PdfCraft" / "Open in PdfCraft"**, hide WordCraft-only **Пометки / Markup** toggle.
   - In **Текст / Text** tab: if text is empty/whitespace for a PDF, show a clear scanned-PDF hint.
   - In **Правка / Edit** tab: for PDFs, show **Page Operations** panel (rotate current page 90°/180°/270°, delete current page when `pages > 1`, move current page to target position) calling `craft_page_edit` and refreshing preview immediately.

6. **Tests & Verification**
   - Update `tests/core.test.ts` to cover `.pdf` path validation, registry mapping, `PdfCraft` binary discovery, and `parsePdfCraftInfo` / page edit validation.
   - Run `npm run typecheck`, `npm test`, `npm run build`, and reinstall plugin in BB.
