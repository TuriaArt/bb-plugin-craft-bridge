# Tasks: FilmCraft Adapter (`007-filmcraft-adapter`)

- [x] Verify `filmcraft-cli` version, `--help`, and `probe` JSON schema on synthetic `demo-video.mp4`.
- [ ] Create `src/adapters/filmcraft.ts` with pure helpers and `FilmCraftAdapter`.
- [ ] Wire `FILMCRAFT_EXTENSIONS`, path discovery, adapter types, and registry.
- [ ] Update `server.ts` (`craft_video` RPC + settings) and `app.tsx` (`fileOpener` slot).
- [ ] Update `src/viewer/CraftViewer.tsx` (video player, timecode button, metadata summary).
- [ ] Add unit tests in `tests/core.test.ts`.
- [ ] Run `typecheck`, `test`, `build`, reinstall plugin in BB, and hand off for live test.
