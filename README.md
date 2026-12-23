# Craft Bridge (`bb-plugin-craft-bridge`)

Local-first BB IDE plugin that bridges BB with your installed Craft desktop apps.

When an agent shares a file link in chat, click it to preview, inspect metadata, quote fragments or timecodes into the composer, make safe edits, or jump straight into the native Craft desktop app.

## Supported Apps (17 Adapters)

| Version | Adapter | Extensions | Key Features |
| :--- | :--- | :--- | :--- |
| **v0.1.0** | **WordCraft** | `.docx`, `.doc`, `.odt`, `.rtf` | Page PNG preview, revisions toggle, selectable text & quote list, safe find/replace |
| **v0.2.0** | **PdfCraft** | `.pdf` | Page PNG preview, text layer view, atomic rotate / move / delete |
| **v0.3.0** | **GridCraft** | `.xlsx`, `.xls`, `.csv`, `.tsv`, `.ods` | Multi-sheet table preview, formulas toggle (`200×30` cap) |
| **v0.4.0** | **DeckCraft** | `.pptx`, `.deckcraft` | Slide PNG preview with LRU cache, outline & speaker notes |
| **v0.5.0** | **SoundCraft** | `.wav`, `.mp3`, `.flac`, `.m4a`, `.ogg`, `.opus`, `.aac`, `.aiff`, `.scraft` | Inline `<audio>` player (`<= 25 MB`), timecode button, metadata JSON |
| **v0.6.0** | **PhotoCraft** | `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.tif`, `.tiff`, `.psd`, `.pcraft`, `.exr` | Image preview, layered format conversion, size/mode/DPI/layers info |
| **v0.7.0** | **FilmCraft** | `.mp4`, `.mov`, `.mkv`, `.webm`, `.avi`, `.mxf`, `.m4v`, `.ts`, `.mts`, `.fcproj` | Inline `<video>` player (`<= 25 MB`), timecode button, `filmcraft-cli probe` JSON |
| **v0.8.0** | **VectorCraft** | `.svg`, `.svgz`, `.ai`, `.ait`, `.eps`, `.vectorcraft`, `.drawcraft`, `.vctemplate`, `.dxf`, `.cdr`, `.afdesign` | Artboard PNG render with zoom, object/layer/font summary |
| **v0.9.0** | *Settings Toggles* | all adapters | Per-adapter on/off checkboxes in BB plugin settings |
| **v1.0.0** | **FigCraft** | `.figcraft`, `.fig`, `.sketch`, `.xd`, `.penpot`, `.jam` | Page PNG render, frame/node/style/variable info |
| **v1.0.0** | **DesignCraft** | `.designcraft`, `.idml` | Multi-page layout PNG render, spreads/layers/styles info |
| **v1.1.0** | **CADCraft** | `.dwg`, `.dwt` | CAD drawing PNG render, entity/layer/layout info |
| **v1.2.0** | **LightCraft** | `.dng`, `.cr2`, `.cr3`, `.nef`, `.arw`, `.raf`, `.orf`, `.rw2`, `.pef`, `.srw`, `.avif`, `.heic`, `.heif`, `.jxl`, `.lcpreset` | Camera RAW & next-gen photo PNG development, real CSS zoom fix (`PhotoCraft`/`LightCraft`/`CADCraft`) |
| **v1.3.0** | **EffectCraft** | `.ecproj`, `.ecprojx`, `.ectemplate`, `.ecpreset`, `.aep`, `.aepx` | 5-keyframe VFX timeline preview, composition & layer info |
| **v1.4.0** | **SolidCraft** | `.sc`, `.step`, `.stp`, `.iges`, `.igs`, `.stl`, `.3mf` | 4-view GPU 3D snapshots (`iso`/`front`/`top`/`right`), mass/volume/topology info |
| **v1.5.0** | **MaterialCraft** | `.mcmat`, `.mcraft`, `.sbs`, `.sbsar` | 4-scene 3D PBR material previews (`material_ball`/`sphere`/`rounded_cube`/`torus`), no GPU needed |
| **v1.6.0** | **TextureCraft** | `.tcraft`, `.spp`, `.glb`, `.gltf`, `.obj`, `.fbx`, `.dae`, `.ply`, `.abc`, `.usd`, `.usdz` | 3-view GPU viewport (`3d`/`uv`/`2d`), texture sets & layers info |
| **v1.7.0** | **MailCraft** | `.mailcraft`, `.eml`, `.mbox`, `.ics`, `.vcf` | Mailbox summary & message list (`mailcraft-cli`), selectable quotes, fixed bottom review bar |

## Screenshots

### VectorCraft (`v0.8.0`)
![VectorCraft Preview](docs/screenshots/vectorcraft-preview.jpg)
![VectorCraft Info](docs/screenshots/vectorcraft-info.jpg)
![VectorCraft App](docs/screenshots/vectorcraft-app.jpg)

### FigCraft (`v1.0.0`)
![FigCraft Preview](docs/screenshots/figcraft-preview.jpg)
![FigCraft Info](docs/screenshots/figcraft-info.jpg)
![FigCraft App](docs/screenshots/figcraft-app.jpg)

### DesignCraft (`v1.0.0`)
![DesignCraft Pages](docs/screenshots/designcraft-pages.jpg)
![DesignCraft Info](docs/screenshots/designcraft-info.jpg)
![DesignCraft App](docs/screenshots/designcraft-app.jpg)

### CADCraft (`v1.1.0`)
![CADCraft Preview](docs/screenshots/cadcraft-preview.jpg)
![CADCraft Info](docs/screenshots/cadcraft-info.jpg)
![CADCraft App](docs/screenshots/cadcraft-app.png)

### LightCraft (`v1.2.0`)
![LightCraft Preview](docs/screenshots/lightcraft-preview.jpg)
![LightCraft Info](docs/screenshots/lightcraft-info.jpg)
![LightCraft App](docs/screenshots/lightcraft-app.jpg)

### EffectCraft (`v1.3.0`)
![EffectCraft Frames](docs/screenshots/effectcraft-frames.jpg)
![EffectCraft Info](docs/screenshots/effectcraft-info.jpg)
![EffectCraft App](docs/screenshots/effectcraft-app.jpg)

### SolidCraft (`v1.4.0`)
![SolidCraft 3D View](docs/screenshots/solidcraft-3d.jpg)
![SolidCraft Info](docs/screenshots/solidcraft-info.jpg)
![SolidCraft App](docs/screenshots/solidcraft-app.jpg)

### MaterialCraft (`v1.5.0`)
![MaterialCraft 3D Ball](docs/screenshots/materialcraft-3d.jpg)
![MaterialCraft Info](docs/screenshots/materialcraft-info.jpg)
![MaterialCraft App](docs/screenshots/materialcraft-app.jpg)

### TextureCraft (`v1.6.0`)
![TextureCraft 3D Viewport](docs/screenshots/texturecraft-3d.jpg)
![TextureCraft App](docs/screenshots/texturecraft-app.jpg)
![TextureCraft World Space Normal](docs/screenshots/texturecraft-normal.jpg)

### MailCraft (`v1.7.0`)
![MailCraft Messages](docs/screenshots/mailcraft-messages.jpg)
![MailCraft App](docs/screenshots/mailcraft-app.jpg)

### FilmCraft (`v0.7.0`)
![FilmCraft Player](docs/screenshots/filmcraft-player.jpg)
![FilmCraft Probe](docs/screenshots/filmcraft-probe.jpg)
![FilmCraft App](docs/screenshots/filmcraft-app.jpg)

### PhotoCraft (`v0.6.0`)
![PhotoCraft Preview](docs/screenshots/photocraft-preview.jpg)
![PhotoCraft Info](docs/screenshots/photocraft-info.jpg)
![PhotoCraft App](docs/screenshots/photocraft-app.jpg)

### SoundCraft (`v0.5.0`)
![SoundCraft Player](docs/screenshots/soundcraft-player.jpg)
![SoundCraft App](docs/screenshots/soundcraft-app.png)

### DeckCraft (`v0.4.0`)
![DeckCraft Preview](docs/screenshots/deckcraft-preview.jpg)
![DeckCraft App](docs/screenshots/deckcraft-app.png)

### GridCraft (`v0.3.0`)
![GridCraft Table](docs/screenshots/gridcraft-table.jpg)
![GridCraft Text](docs/screenshots/gridcraft-text.jpg)
![GridCraft App](docs/screenshots/gridcraft-app.png)

### WordCraft (`v0.1.0`)
![WordCraft Pages](docs/screenshots/wordcraft-pages.jpg)
![WordCraft Text](docs/screenshots/wordcraft-text.jpg)
![WordCraft Edit](docs/screenshots/wordcraft-edit.jpg)
![WordCraft App](docs/screenshots/wordcraft-app.jpg)

### PdfCraft (`v0.2.0`)
![PdfCraft Pages](docs/screenshots/pdfcraft-pages.jpg)
![PdfCraft Text](docs/screenshots/pdfcraft-text.jpg)
![PdfCraft Edit](docs/screenshots/pdfcraft-edit.jpg)
![PdfCraft App](docs/screenshots/pdfcraft-app.jpg)

## Requirements

- BB IDE `>= 0.52`
- Installed Craft desktop apps (auto-detected from `C:\Program Files\<App>\`, `PATH`, or plugin settings).
- Chat links are resolved for absolute paths and workspace-relative paths (environment worktree or thread storage). Files on remote hosts are rejected because the local CLI runs on the BB machine.

## License

MIT © TuriaArt
