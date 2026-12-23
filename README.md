# Craft Bridge (`bb-plugin-craft-bridge`)

Local-first **all-in-one BB IDE plugin** that connects BB with your installed Craft desktop apps — **17 adapters in a single install**.

> **Pick only what you need:** you do **not** have to use all 17 apps. Every adapter has its own **on/off toggle** in BB plugin settings (`Enable WordCraft` … `Enable MailCraft`). Apps that aren't installed on your PC are simply skipped.

When an agent shares a file link in chat, click it to preview, inspect metadata, quote text or timecodes into the composer, make safe edits, or jump straight into the native Craft desktop app.

## Supported Apps (17 Adapters)

### Office (4)
| Adapter | Extensions | Features |
| :--- | :--- | :--- |
| **WordCraft** (`v0.1.0`) | `.docx`, `.doc`, `.odt`, `.rtf` | Page PNG preview, revisions toggle, selectable text & quote list, safe find/replace |
| **PdfCraft** (`v0.2.0`) | `.pdf` | Page PNG preview, text layer view, atomic rotate / move / delete |
| **GridCraft** (`v0.3.0`) | `.xlsx`, `.xls`, `.csv`, `.tsv`, `.ods` | Multi-sheet table preview, formulas toggle (`200×30` cap) |
| **DeckCraft** (`v0.4.0`) | `.pptx`, `.deckcraft` | Slide PNG preview with LRU cache, outline & speaker notes |

### Media & Design (8)
| Adapter | Extensions | Features |
| :--- | :--- | :--- |
| **SoundCraft** (`v0.5.0`) | `.wav`, `.mp3`, `.flac`, `.m4a`, `.ogg`, `.opus`, `.aac`, `.aiff`, `.scraft` | Inline `<audio>` player (`<= 25 MB`), timecode button, metadata JSON |
| **PhotoCraft** (`v0.6.0`) | `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp`, `.tif`, `.tiff`, `.psd`, `.pcraft`, `.exr` | Image preview with zoom, layered format conversion, size/mode/DPI/layers info |
| **FilmCraft** (`v0.7.0`) | `.mp4`, `.mov`, `.mkv`, `.webm`, `.avi`, `.mxf`, `.m4v`, `.ts`, `.mts`, `.fcproj` | Inline `<video>` player (`<= 25 MB`), timecode button, `filmcraft-cli probe` JSON |
| **VectorCraft** (`v0.8.0`) | `.svg`, `.svgz`, `.ai`, `.ait`, `.eps`, `.vectorcraft`, `.drawcraft`, `.vctemplate`, `.dxf`, `.cdr`, `.afdesign` | Artboard PNG render with zoom, object/layer/font summary |
| **FigCraft** (`v1.0.0`) | `.figcraft`, `.fig`, `.sketch`, `.xd`, `.penpot`, `.jam` | Page PNG render, frame/node/style/variable info |
| **DesignCraft** (`v1.0.0`) | `.designcraft`, `.idml` | Multi-page layout PNG render, spreads/layers/styles info |
| **LightCraft** (`v1.2.0`) | `.dng`, `.cr2`, `.cr3`, `.nef`, `.arw`, `.raf`, `.orf`, `.rw2`, `.pef`, `.srw`, `.avif`, `.heic`, `.heif`, `.jxl`, `.lcpreset` | Camera RAW & next-gen photo PNG development with zoom |
| **EffectCraft** (`v1.3.0`) | `.ecproj`, `.ecprojx`, `.ectemplate`, `.ecpreset`, `.aep`, `.aepx` | 5-keyframe VFX timeline preview, composition & layer info |

### CAD & 3D (4)
| Adapter | Extensions | Features |
| :--- | :--- | :--- |
| **CADCraft** (`v1.1.0`) | `.dwg`, `.dwt` | CAD drawing PNG render with zoom, entity/layer/layout info |
| **SolidCraft** (`v1.4.0`) | `.sc`, `.step`, `.stp`, `.iges`, `.igs`, `.stl`, `.3mf` | 4-view GPU 3D snapshots (`iso`/`front`/`top`/`right`), mass/volume/topology info |
| **MaterialCraft** (`v1.5.0`) | `.mcmat`, `.mcraft`, `.sbs`, `.sbsar` | 4-scene 3D PBR material previews (`material_ball`/`sphere`/`rounded_cube`/`torus`) |
| **TextureCraft** (`v1.6.0`) | `.tcraft`, `.spp`, `.glb`, `.gltf`, `.obj`, `.fbx`, `.dae`, `.ply`, `.abc`, `.usd`, `.usdz` | 3-view GPU viewport (`3d`/`uv`/`2d`), texture sets & layers info |

### Mail (1)
| Adapter | Extensions | Features |
| :--- | :--- | :--- |
| **MailCraft** (`v1.7.0`) | `.mailcraft`, `.eml`, `.mbox`, `.ics`, `.vcf` | Mailbox summary & message list (`mailcraft-cli`), selectable quotes |

## Screenshots

Click any thumbnail to open full resolution (or browse [`docs/screenshots/`](docs/screenshots/)).

<table>
  <tr>
    <td><strong>WordCraft</strong> (`v0.1.0`)<br>
      <a href="docs/screenshots/wordcraft-pages.jpg"><img src="docs/screenshots/wordcraft-pages.jpg" width="260" alt="WordCraft Pages" /></a>
      <a href="docs/screenshots/wordcraft-text.jpg"><img src="docs/screenshots/wordcraft-text.jpg" width="260" alt="WordCraft Text" /></a>
      <a href="docs/screenshots/wordcraft-edit.jpg"><img src="docs/screenshots/wordcraft-edit.jpg" width="260" alt="WordCraft Edit" /></a>
      <a href="docs/screenshots/wordcraft-app.jpg"><img src="docs/screenshots/wordcraft-app.jpg" width="260" alt="WordCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>PdfCraft</strong> (`v0.2.0`)<br>
      <a href="docs/screenshots/pdfcraft-pages.jpg"><img src="docs/screenshots/pdfcraft-pages.jpg" width="260" alt="PdfCraft Pages" /></a>
      <a href="docs/screenshots/pdfcraft-text.jpg"><img src="docs/screenshots/pdfcraft-text.jpg" width="260" alt="PdfCraft Text" /></a>
      <a href="docs/screenshots/pdfcraft-edit.jpg"><img src="docs/screenshots/pdfcraft-edit.jpg" width="260" alt="PdfCraft Edit" /></a>
      <a href="docs/screenshots/pdfcraft-app.jpg"><img src="docs/screenshots/pdfcraft-app.jpg" width="260" alt="PdfCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>GridCraft</strong> (`v0.3.0`)<br>
      <a href="docs/screenshots/gridcraft-table.jpg"><img src="docs/screenshots/gridcraft-table.jpg" width="260" alt="GridCraft Table" /></a>
      <a href="docs/screenshots/gridcraft-text.jpg"><img src="docs/screenshots/gridcraft-text.jpg" width="260" alt="GridCraft Text" /></a>
      <a href="docs/screenshots/gridcraft-app.png"><img src="docs/screenshots/gridcraft-app.png" width="260" alt="GridCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>DeckCraft</strong> (`v0.4.0`)<br>
      <a href="docs/screenshots/deckcraft-preview.jpg"><img src="docs/screenshots/deckcraft-preview.jpg" width="260" alt="DeckCraft Preview" /></a>
      <a href="docs/screenshots/deckcraft-app.png"><img src="docs/screenshots/deckcraft-app.png" width="260" alt="DeckCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>SoundCraft</strong> (`v0.5.0`)<br>
      <a href="docs/screenshots/soundcraft-player.jpg"><img src="docs/screenshots/soundcraft-player.jpg" width="260" alt="SoundCraft Player" /></a>
      <a href="docs/screenshots/soundcraft-app.png"><img src="docs/screenshots/soundcraft-app.png" width="260" alt="SoundCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>PhotoCraft</strong> (`v0.6.0`)<br>
      <a href="docs/screenshots/photocraft-preview.jpg"><img src="docs/screenshots/photocraft-preview.jpg" width="260" alt="PhotoCraft Preview" /></a>
      <a href="docs/screenshots/photocraft-info.jpg"><img src="docs/screenshots/photocraft-info.jpg" width="260" alt="PhotoCraft Info" /></a>
      <a href="docs/screenshots/photocraft-app.jpg"><img src="docs/screenshots/photocraft-app.jpg" width="260" alt="PhotoCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>FilmCraft</strong> (`v0.7.0`)<br>
      <a href="docs/screenshots/filmcraft-player.jpg"><img src="docs/screenshots/filmcraft-player.jpg" width="260" alt="FilmCraft Player" /></a>
      <a href="docs/screenshots/filmcraft-probe.jpg"><img src="docs/screenshots/filmcraft-probe.jpg" width="260" alt="FilmCraft Probe" /></a>
      <a href="docs/screenshots/filmcraft-app.jpg"><img src="docs/screenshots/filmcraft-app.jpg" width="260" alt="FilmCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>VectorCraft</strong> (`v0.8.0`)<br>
      <a href="docs/screenshots/vectorcraft-preview.jpg"><img src="docs/screenshots/vectorcraft-preview.jpg" width="260" alt="VectorCraft Preview" /></a>
      <a href="docs/screenshots/vectorcraft-info.jpg"><img src="docs/screenshots/vectorcraft-info.jpg" width="260" alt="VectorCraft Info" /></a>
      <a href="docs/screenshots/vectorcraft-app.jpg"><img src="docs/screenshots/vectorcraft-app.jpg" width="260" alt="VectorCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>FigCraft</strong> (`v1.0.0`)<br>
      <a href="docs/screenshots/figcraft-preview.jpg"><img src="docs/screenshots/figcraft-preview.jpg" width="260" alt="FigCraft Preview" /></a>
      <a href="docs/screenshots/figcraft-info.jpg"><img src="docs/screenshots/figcraft-info.jpg" width="260" alt="FigCraft Info" /></a>
      <a href="docs/screenshots/figcraft-app.jpg"><img src="docs/screenshots/figcraft-app.jpg" width="260" alt="FigCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>DesignCraft</strong> (`v1.0.0`)<br>
      <a href="docs/screenshots/designcraft-pages.jpg"><img src="docs/screenshots/designcraft-pages.jpg" width="260" alt="DesignCraft Pages" /></a>
      <a href="docs/screenshots/designcraft-info.jpg"><img src="docs/screenshots/designcraft-info.jpg" width="260" alt="DesignCraft Info" /></a>
      <a href="docs/screenshots/designcraft-app.jpg"><img src="docs/screenshots/designcraft-app.jpg" width="260" alt="DesignCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>CADCraft</strong> (`v1.1.0`)<br>
      <a href="docs/screenshots/cadcraft-preview.jpg"><img src="docs/screenshots/cadcraft-preview.jpg" width="260" alt="CADCraft Preview" /></a>
      <a href="docs/screenshots/cadcraft-info.jpg"><img src="docs/screenshots/cadcraft-info.jpg" width="260" alt="CADCraft Info" /></a>
      <a href="docs/screenshots/cadcraft-app.png"><img src="docs/screenshots/cadcraft-app.png" width="260" alt="CADCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>LightCraft</strong> (`v1.2.0`)<br>
      <a href="docs/screenshots/lightcraft-preview.jpg"><img src="docs/screenshots/lightcraft-preview.jpg" width="260" alt="LightCraft Preview" /></a>
      <a href="docs/screenshots/lightcraft-info.jpg"><img src="docs/screenshots/lightcraft-info.jpg" width="260" alt="LightCraft Info" /></a>
      <a href="docs/screenshots/lightcraft-app.jpg"><img src="docs/screenshots/lightcraft-app.jpg" width="260" alt="LightCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>EffectCraft</strong> (`v1.3.0`)<br>
      <a href="docs/screenshots/effectcraft-frames.jpg"><img src="docs/screenshots/effectcraft-frames.jpg" width="260" alt="EffectCraft Frames" /></a>
      <a href="docs/screenshots/effectcraft-info.jpg"><img src="docs/screenshots/effectcraft-info.jpg" width="260" alt="EffectCraft Info" /></a>
      <a href="docs/screenshots/effectcraft-app.jpg"><img src="docs/screenshots/effectcraft-app.jpg" width="260" alt="EffectCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>SolidCraft</strong> (`v1.4.0`)<br>
      <a href="docs/screenshots/solidcraft-3d.jpg"><img src="docs/screenshots/solidcraft-3d.jpg" width="260" alt="SolidCraft 3D View" /></a>
      <a href="docs/screenshots/solidcraft-info.jpg"><img src="docs/screenshots/solidcraft-info.jpg" width="260" alt="SolidCraft Info" /></a>
      <a href="docs/screenshots/solidcraft-app.jpg"><img src="docs/screenshots/solidcraft-app.jpg" width="260" alt="SolidCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>MaterialCraft</strong> (`v1.5.0`)<br>
      <a href="docs/screenshots/materialcraft-3d.jpg"><img src="docs/screenshots/materialcraft-3d.jpg" width="260" alt="MaterialCraft 3D Ball" /></a>
      <a href="docs/screenshots/materialcraft-info.jpg"><img src="docs/screenshots/materialcraft-info.jpg" width="260" alt="MaterialCraft Info" /></a>
      <a href="docs/screenshots/materialcraft-app.jpg"><img src="docs/screenshots/materialcraft-app.jpg" width="260" alt="MaterialCraft App" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>TextureCraft</strong> (`v1.6.0`)<br>
      <a href="docs/screenshots/texturecraft-3d.jpg"><img src="docs/screenshots/texturecraft-3d.jpg" width="260" alt="TextureCraft 3D Viewport" /></a>
      <a href="docs/screenshots/texturecraft-app.jpg"><img src="docs/screenshots/texturecraft-app.jpg" width="260" alt="TextureCraft App" /></a>
      <a href="docs/screenshots/texturecraft-normal.jpg"><img src="docs/screenshots/texturecraft-normal.jpg" width="260" alt="TextureCraft World Space Normal" /></a>
    </td>
  </tr>
  <tr>
    <td><strong>MailCraft</strong> (`v1.7.0`)<br>
      <a href="docs/screenshots/mailcraft-messages.jpg"><img src="docs/screenshots/mailcraft-messages.jpg" width="260" alt="MailCraft Messages" /></a>
      <a href="docs/screenshots/mailcraft-app.jpg"><img src="docs/screenshots/mailcraft-app.jpg" width="260" alt="MailCraft App" /></a>
    </td>
  </tr>
</table>

## Requirements

- BB IDE `>= 0.52`
- Installed Craft desktop apps (auto-detected from `C:\Program Files\<App>\`, `PATH`, or plugin settings).
- Chat links are resolved for absolute paths and workspace-relative paths (environment worktree or thread storage). Files on remote hosts are rejected because the local CLI runs on the BB machine.

## License

MIT © TuriaArt
