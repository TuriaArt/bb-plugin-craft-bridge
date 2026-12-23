# Feature Specification: SoundCraft Adapter (v0.5.0)

**Feature Branch**: `005-soundcraft-adapter`

**Created**: 2026-12-23

**Status**: Draft

**Input**: "Add SoundCraft adapter (`.wav`, `.mp3`, `.flac`, `.m4a`, `.ogg`, `.opus`, `.aac`, `.aiff`, `.scraft`) to `bb-plugin-craft-bridge` reusing the existing shared core so audio files open in the BB side panel with format metadata, inline HTML5 audio player (for files <= 25 MB), timecode-aware review quote to chat, and one-click Open in SoundCraft."

## User Scenarios & Testing *(mandatory)*

- **US1 (P1) Audio Metadata & Player in Side Panel**: Click an audio link in chat; see format, duration, sample rate, channels, bit depth, and an inline player (`<audio controls>`) for files up to 25 MB.
- **US2 (P1) Quote Timecode / Note to Chat**: Users can grab the current playback timecode (`MM:SS`) into their review note and send it straight to the active chat composer.
- **US3 (P1) Open in Native SoundCraft**: Click **Open in SoundCraft** to launch `soundcraft.exe` for full editing/mixing; auto-refreshes metadata on save.

## Requirements *(mandatory)*

- **FR-001**: Register `.wav`, `.mp3`, `.flac`, `.m4a`, `.ogg`, `.opus`, `.aac`, `.aiff`, `.scraft` under `soundcraft`.
- **FR-002**: Auto-detect `soundcraft-cli.exe` and `soundcraft.exe`.
- **FR-003**: Expose `craft_audio` RPC returning format metadata and base64 audio bytes when `size <= 25 MB` (otherwise `tooLarge: true` with metadata only).
- **FR-004**: Support `formatDuration` and `parseSoundCraftInfo` unit tests.
