# Feature Specification: VectorCraft Adapter (`008-vectorcraft-adapter`)

## Goal
Add a read-only **VectorCraft** adapter to `bb-plugin-craft-bridge` so vector graphics and illustration projects open directly in the BB side panel with crisp artboard PNG rendering via `vectorcraft-cli convert`, document/layer/font metadata via `vectorcraft-cli info`, and one-click launch in the native **VectorCraft** desktop app.

## Supported Extensions
`.svg`, `.svgz`, `.ai`, `.ait`, `.eps`, `.vectorcraft`, `.drawcraft`, `.vctemplate`, `.dxf`, `.cdr`, `.afdesign`

(Excludes `.pdf`, which stays owned by `PdfCraft`, and raster formats, which stay owned by `PhotoCraft`.)

## User Flows
1. **Просмотр (Preview tab)**: Renders the vector artwork to PNG via `vectorcraft-cli convert` with zoom controls, artboard pagination, and LRU caching.
2. **Инфо (Info tab)**: Displays formatted summary (title, color mode, units, artboards, object counts by kind, fonts, warnings) from `vectorcraft-cli info`.
3. **Открыть в VectorCraft**: Launches `vectorcraft.exe <filePath>` detached.
