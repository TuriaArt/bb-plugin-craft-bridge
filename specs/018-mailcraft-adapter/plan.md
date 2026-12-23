# Implementation Plan: MailCraft Adapter (`018-mailcraft-adapter`)

- Add `MAILCRAFT_EXTENSIONS` in `src/shared/extensions.ts`.
- Export `MAILCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverMailCraftCli` / `discoverMailCraftApp` in `src/core/paths.ts`.
- Add `"mailcraft"` to `CraftAdapterId` (`src/adapters/types.ts`) and `AdapterToggleMap` (`src/core/toggles.ts`).
- Create `src/adapters/mailcraft.ts` with `parseMailCraftInfo`, `formatMailCraftListing`, and `MailCraftAdapter`.
- Wire into `src/adapters/registry.ts`, `server.ts`, `app.tsx`, `src/viewer/CraftViewer.tsx` (default to text tab on open!), and `tests/core.test.ts`.
