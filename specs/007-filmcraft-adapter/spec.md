# Feature Specification: FilmCraft Adapter (`007-filmcraft-adapter`)

## Goal
Add a read-only **FilmCraft** adapter to `bb-plugin-craft-bridge` so video files and FilmCraft projects open directly in the BB side panel with inline playback (for browser-compatible formats up to 25 MB), timecode insertion into review notes, media metadata inspection via `filmcraft-cli probe`, and one-click launch in the native **FilmCraft** desktop app.

## Supported Extensions
`.mp4`, `.mov`, `.mkv`, `.webm`, `.avi`, `.mxf`, `.m4v`, `.ts`, `.mts`, `.fcproj`

## User Flows
1. **Видео (Video tab)**:
   - Plays `.mp4`, `.webm`, `.mov`, `.m4v` inline via `<video controls>` when file size `<= 25 MB`.
   - Displays compact media summary (container, codec, resolution, fps, duration, audio presence).
   - Provides `⏱ Таймкод в заметку` button to insert `[MM:SS]` from the current playback position into the note field.
   - For `.fcproj` projects, non-browser containers (`.mkv`, `.avi`, `.mxf`, `.ts`, `.mts`), or files `> 25 MB`, shows a clear message directing the user to click **Открыть в FilmCraft**.
2. **Текст (Info tab)**:
   - Shows formatted media probe summary / raw JSON from `filmcraft-cli probe` (or `filmcraft-cli --project <file> inspect` for `.fcproj`).
3. **Открыть в FilmCraft**:
   - Launches `filmcraft.exe <filePath>` detached.

## Non-Goals
- Server-side video transcoding or timeline editing inside BB.
- Committing sample videos or personal files into the repository.
