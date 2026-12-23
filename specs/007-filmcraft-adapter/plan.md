# Implementation Plan: FilmCraft Adapter (`007-filmcraft-adapter`)

## Architecture
Follow the exact adapter pattern used by `SoundCraftAdapter` (`src/adapters/soundcraft.ts`):
- `src/shared/extensions.ts`: add `FILMCRAFT_EXTENSIONS`.
- `src/core/paths.ts`: export `FILMCRAFT_EXTENSIONS`, include in `ALL_SUPPORTED_EXTENSIONS`, add `discoverFilmCraftCli` / `discoverFilmCraftApp`.
- `src/adapters/types.ts`: extend `CraftAdapterId` with `"filmcraft"`, add `VideoInfoResponse` and optional `getVideoData?(filePath)` on `CraftAdapter`.
- `src/adapters/filmcraft.ts`: implement `videoMimeForExtension`, `isInlinePlayableVideoExt`, `parseFilmCraftProbe`, `formatFilmCraftSummary`, and `FilmCraftAdapter`.
  - Ticks constant: `FILMCRAFT_TICKS_PER_SECOND = 254_016_000_000`.
  - Inline `<video>` cap: `25 * 1024 * 1024` bytes.
- `src/adapters/registry.ts`: wire `FilmCraftAdapter` into `createDefaultRegistry`.
- `server.ts`: register `craft_video` RPC, add `"filmcraft"` to adapter ID enums, add optional `filmcraftCliPath` / `filmcraftAppPath` settings.
- `app.tsx`: register `filmcraft` `fileOpener` slot.
- `src/viewer/CraftViewer.tsx`: add `isVideo` handling, `loadVideo`, `<video controls>` viewport with `⏱ Таймкод в заметку`, and meta strip summary.
- `tests/core.test.ts`: add registry coverage for FilmCraft extensions and unit tests for `parseFilmCraftProbe` / `videoMimeForExtension` / `formatFilmCraftSummary`.

## Verification
- `npm run typecheck`
- `npm test`
- `npm run build`
- `bb plugin install "E:\DEV\1 Coding Projects\bb-plugin-craft-bridge" --yes`
- Live verification in BB on synthetic 2-second `demo-video.mp4` (28 KB, H.264/AAC) stored in thread-storage.
