# Implementation Plan: SoundCraft Adapter (v0.5.0)

1. `src/shared/extensions.ts`: add `SOUNDCRAFT_EXTENSIONS`.
2. `src/core/paths.ts`: export `SOUNDCRAFT_EXTENSIONS`, include in `ALL_SUPPORTED_EXTENSIONS`, add `discoverSoundCraftCli` / `discoverSoundCraftApp`.
3. `src/adapters/types.ts`: add `"soundcraft"` to `CraftAdapterId`, add `AudioInfoResponse` and optional `getAudioData` on `CraftAdapter`.
4. `src/adapters/soundcraft.ts`: implement `parseSoundCraftInfo`, `formatDuration`, `audioMimeForExtension`, and `SoundCraftAdapter`.
5. `src/adapters/registry.ts`, `server.ts`, `app.tsx`: wire adapter, `soundcraftCliPath`/`soundcraftAppPath` settings, `craft_audio` RPC, and file opener.
6. `src/viewer/CraftViewer.tsx`: add `isAudio` mode with metadata card, inline `<audio controls>`, **"Вставить таймкод / Insert timecode"** button, and **Открыть в SoundCraft / Open in SoundCraft**.
7. `tests/core.test.ts`: add unit tests for SoundCraft extensions, `parseSoundCraftInfo`, and `formatDuration`.
