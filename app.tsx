import { definePluginApp } from "@get-bb/plugin-sdk/app";
import {
  CADCRAFT_EXTENSIONS,
  DECKCRAFT_EXTENSIONS,
  DESIGNCRAFT_EXTENSIONS,
  EFFECTCRAFT_EXTENSIONS,
  FIGCRAFT_EXTENSIONS,
  FILMCRAFT_EXTENSIONS,
  GRIDCRAFT_EXTENSIONS,
  LIGHTCRAFT_EXTENSIONS,
  MAILCRAFT_EXTENSIONS,
  MATERIALCRAFT_EXTENSIONS,
  PDFCRAFT_EXTENSIONS,
  PHOTOCRAFT_EXTENSIONS,
  SOLIDCRAFT_EXTENSIONS,
  SOUNDCRAFT_EXTENSIONS,
  TEXTURECRAFT_EXTENSIONS,
  VECTORCRAFT_EXTENSIONS,
  WORDCRAFT_EXTENSIONS,
} from "./src/shared/extensions.ts";
import { CraftViewer } from "./src/viewer/CraftViewer.tsx";

export default definePluginApp((app) => {
  app.slots.fileOpener({
    id: "wordcraft",
    title: "Craft Bridge — WordCraft",
    extensions: [...WORDCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "pdfcraft",
    title: "Craft Bridge — PdfCraft",
    extensions: [...PDFCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "gridcraft",
    title: "Craft Bridge — GridCraft",
    extensions: [...GRIDCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "deckcraft",
    title: "Craft Bridge — DeckCraft",
    extensions: [...DECKCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "soundcraft",
    title: "Craft Bridge — SoundCraft",
    extensions: [...SOUNDCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "photocraft",
    title: "Craft Bridge — PhotoCraft",
    extensions: [...PHOTOCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "filmcraft",
    title: "Craft Bridge — FilmCraft",
    extensions: [...FILMCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "vectorcraft",
    title: "Craft Bridge — VectorCraft",
    extensions: [...VECTORCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "figcraft",
    title: "Craft Bridge — FigCraft",
    extensions: [...FIGCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "designcraft",
    title: "Craft Bridge — DesignCraft",
    extensions: [...DESIGNCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "cadcraft",
    title: "Craft Bridge — CADCraft",
    extensions: [...CADCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "lightcraft",
    title: "Craft Bridge — LightCraft",
    extensions: [...LIGHTCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "effectcraft",
    title: "Craft Bridge — EffectCraft",
    extensions: [...EFFECTCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "solidcraft",
    title: "Craft Bridge — SolidCraft",
    extensions: [...SOLIDCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "materialcraft",
    title: "Craft Bridge — MaterialCraft",
    extensions: [...MATERIALCRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "texturecraft",
    title: "Craft Bridge — TextureCraft",
    extensions: [...TEXTURECRAFT_EXTENSIONS],
    component: CraftViewer,
  });

  app.slots.fileOpener({
    id: "mailcraft",
    title: "Craft Bridge — MailCraft",
    extensions: [...MAILCRAFT_EXTENSIONS],
    component: CraftViewer,
  });
});
