// bb-plugin-craft-bridge — Local-first bridge between BB and installed Craft desktop apps.
// v0.1.0 ships with WordCraft (.docx, .doc, .odt, .rtf); PdfCraft & GridCraft fit the same adapter contract.

import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { createDefaultRegistry } from "./src/adapters/registry.ts";
import { locateDocument, type LocateSdk, type OpenerSource } from "./src/core/locate.ts";
import { validateDocumentPath } from "./src/core/paths.ts";
import { createDefaultAdapterToggles, isAdapterEnabled } from "./src/core/toggles.ts";

const fileSourceSchema = z
  .object({
    kind: z.enum(["host", "thread-storage", "workspace"]),
    threadId: z.string().max(256).nullable(),
    environmentId: z.string().max(256).nullable(),
    projectId: z.string().max(256).nullable(),
    hostId: z.string().max(256).nullable().optional(),
  })
  .strict();

const adapterStatusSchema = z.object({
  id: z.enum(["wordcraft", "pdfcraft", "gridcraft", "deckcraft", "soundcraft", "photocraft", "filmcraft", "vectorcraft", "figcraft", "designcraft", "cadcraft", "lightcraft", "effectcraft", "solidcraft", "materialcraft", "texturecraft", "mailcraft"]),
  label: z.string(),
  extensions: z.array(z.string()),
  cliPath: z.string().nullable(),
  appPath: z.string().nullable(),
  available: z.boolean(),
  canOpenExternal: z.boolean(),
  enabled: z.boolean().optional(),
});

const documentInfoSchema = z.object({
  path: z.string(),
  name: z.string(),
  adapterId: z.enum(["wordcraft", "pdfcraft", "gridcraft", "deckcraft", "soundcraft", "photocraft", "filmcraft", "vectorcraft", "figcraft", "designcraft", "cadcraft", "lightcraft", "effectcraft", "solidcraft", "materialcraft", "texturecraft", "mailcraft"]),
  pages: z.number(),
  words: z.number(),
  paragraphs: z.number(),
  size: z.number(),
  mtimeMs: z.number(),
  readOnly: z.boolean(),
});

const sheetSummarySchema = z.object({
  name: z.string(),
  usedRange: z.string(),
  cells: z.number(),
  protected: z.boolean(),
});

const pageEditOperationSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("rotate"),
    page: z.number().int().min(1),
    degrees: z.union([z.literal(90), z.literal(180), z.literal(270)]),
  }),
  z.object({
    kind: z.literal("delete"),
    page: z.number().int().min(1),
  }),
  z.object({
    kind: z.literal("move"),
    fromPage: z.number().int().min(1),
    toPage: z.number().int().min(1),
  }),
]);

export const rpcContract = defineRpcContract({
  craft_status: {
    input: z.null(),
    output: z.object({
      adapters: z.array(adapterStatusSchema),
    }),
  },
  craft_info: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
    }),
    output: z.object({
      ok: z.boolean(),
      info: documentInfoSchema.optional(),
      error: z.string().optional(),
    }),
  },
  craft_render: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
      page: z.number().int().min(1).default(1),
      scale: z.number().min(0.5).max(3).default(1.5),
      markup: z.boolean().default(false),
    }),
    output: z.object({
      ok: z.boolean(),
      page: z.number().optional(),
      totalPages: z.number().optional(),
      mimeType: z.literal("image/png").optional(),
      base64: z.string().optional(),
      mtimeMs: z.number().optional(),
      cached: z.boolean().optional(),
      markup: z.boolean().optional(),
      error: z.string().optional(),
    }),
  },
  craft_text: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
    }),
    output: z.object({
      ok: z.boolean(),
      text: z.string().optional(),
      mtimeMs: z.number().optional(),
      error: z.string().optional(),
    }),
  },
  craft_find: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
      find: z.string().min(1),
      matchCase: z.boolean().optional(),
      wholeWord: z.boolean().optional(),
    }),
    output: z.object({
      ok: z.boolean(),
      matches: z.number().optional(),
      error: z.string().optional(),
    }),
  },
  craft_edit: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
      find: z.string().min(1),
      replace: z.string(),
      matchCase: z.boolean().optional(),
      wholeWord: z.boolean().optional(),
      occurrence: z.number().int().min(1).max(10_000).optional(),
    }),
    output: z.object({
      ok: z.boolean(),
      replacements: z.number().optional(),
      message: z.string().optional(),
      info: documentInfoSchema.optional(),
      error: z.string().optional(),
    }),
  },
  craft_open: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
    }),
    output: z.object({
      ok: z.boolean(),
      appPath: z.string().optional(),
      error: z.string().optional(),
    }),
  },
  craft_page_edit: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
      operation: pageEditOperationSchema,
    }),
    output: z.object({
      ok: z.boolean(),
      message: z.string().optional(),
      info: documentInfoSchema.optional(),
      error: z.string().optional(),
    }),
  },
  craft_sheet: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
      sheet: z.string().optional(),
      formulas: z.boolean().optional(),
      maxRows: z.number().int().min(1).max(500).optional(),
      maxCols: z.number().int().min(1).max(100).optional(),
    }),
    output: z.object({
      ok: z.boolean(),
      sheets: z.array(sheetSummarySchema).optional(),
      activeSheet: z.string().optional(),
      usedRange: z.string().optional(),
      rows: z.array(z.array(z.string())).optional(),
      truncatedRows: z.boolean().optional(),
      truncatedCols: z.boolean().optional(),
      formulas: z.boolean().optional(),
      mtimeMs: z.number().optional(),
      error: z.string().optional(),
    }),
  },
  craft_audio: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
    }),
    output: z.object({
      ok: z.boolean(),
      format: z.string().optional(),
      sampleRate: z.number().optional(),
      channels: z.number().optional(),
      sampleFormat: z.string().optional(),
      seconds: z.number().optional(),
      frames: z.number().optional(),
      mimeType: z.string().optional(),
      base64: z.string().optional(),
      tooLarge: z.boolean().optional(),
      isSession: z.boolean().optional(),
      mtimeMs: z.number().optional(),
      error: z.string().optional(),
    }),
  },
  craft_video: {
    input: z.object({
      path: z.string().min(1),
      source: fileSourceSchema.optional(),
    }),
    output: z.object({
      ok: z.boolean(),
      container: z.string().optional(),
      codec: z.string().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      fps: z.number().optional(),
      seconds: z.number().optional(),
      hasAudio: z.boolean().optional(),
      audioSummary: z.string().optional(),
      mimeType: z.string().optional(),
      base64: z.string().optional(),
      canPlayInline: z.boolean().optional(),
      tooLarge: z.boolean().optional(),
      isProject: z.boolean().optional(),
      mtimeMs: z.number().optional(),
      error: z.string().optional(),
    }),
  },
});

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export default async function plugin(bb: BbPluginApi) {
  let wordcraftCliOverride: string | undefined;
  let wordcraftAppOverride: string | undefined;
  let pdfcraftCliOverride: string | undefined;
  let pdfcraftAppOverride: string | undefined;
  let gridcraftCliOverride: string | undefined;
  let gridcraftAppOverride: string | undefined;
  let deckcraftCliOverride: string | undefined;
  let deckcraftAppOverride: string | undefined;
  let soundcraftCliOverride: string | undefined;
  let soundcraftAppOverride: string | undefined;
  let photocraftCliOverride: string | undefined;
  let photocraftAppOverride: string | undefined;
  let filmcraftCliOverride: string | undefined;
  let filmcraftAppOverride: string | undefined;
  let vectorcraftCliOverride: string | undefined;
  let vectorcraftAppOverride: string | undefined;
  let figcraftCliOverride: string | undefined;
  let figcraftAppOverride: string | undefined;
  let designcraftCliOverride: string | undefined;
  let designcraftAppOverride: string | undefined;
  let cadcraftCliOverride: string | undefined;
  let cadcraftAppOverride: string | undefined;
  let lightcraftCliOverride: string | undefined;
  let lightcraftAppOverride: string | undefined;
  let effectcraftCliOverride: string | undefined;
  let effectcraftAppOverride: string | undefined;
  let solidcraftCliOverride: string | undefined;
  let solidcraftAppOverride: string | undefined;
  let materialcraftCliOverride: string | undefined;
  let materialcraftAppOverride: string | undefined;
  let texturecraftCliOverride: string | undefined;
  let texturecraftAppOverride: string | undefined;
  let mailcraftCliOverride: string | undefined;
  let mailcraftAppOverride: string | undefined;
  let enabledAdapters = createDefaultAdapterToggles();

  const registry = createDefaultRegistry(
    {
      getCliPath: () => wordcraftCliOverride,
      getAppPath: () => wordcraftAppOverride,
    },
    {
      getCliPath: () => pdfcraftCliOverride,
      getAppPath: () => pdfcraftAppOverride,
    },
    {
      getCliPath: () => gridcraftCliOverride,
      getAppPath: () => gridcraftAppOverride,
    },
    {
      getCliPath: () => deckcraftCliOverride,
      getAppPath: () => deckcraftAppOverride,
    },
    {
      getCliPath: () => soundcraftCliOverride,
      getAppPath: () => soundcraftAppOverride,
    },
    {
      getCliPath: () => photocraftCliOverride,
      getAppPath: () => photocraftAppOverride,
    },
    {
      getCliPath: () => filmcraftCliOverride,
      getAppPath: () => filmcraftAppOverride,
    },
    {
      getCliPath: () => vectorcraftCliOverride,
      getAppPath: () => vectorcraftAppOverride,
    },
    {
      getCliPath: () => figcraftCliOverride,
      getAppPath: () => figcraftAppOverride,
    },
    {
      getCliPath: () => designcraftCliOverride,
      getAppPath: () => designcraftAppOverride,
    },
    {
      getCliPath: () => cadcraftCliOverride,
      getAppPath: () => cadcraftAppOverride,
    },
    {
      getCliPath: () => lightcraftCliOverride,
      getAppPath: () => lightcraftAppOverride,
    },
    {
      getCliPath: () => effectcraftCliOverride,
      getAppPath: () => effectcraftAppOverride,
    },
    {
      getCliPath: () => solidcraftCliOverride,
      getAppPath: () => solidcraftAppOverride,
    },
    {
      getCliPath: () => materialcraftCliOverride,
      getAppPath: () => materialcraftAppOverride,
    },
    {
      getCliPath: () => texturecraftCliOverride,
      getAppPath: () => texturecraftAppOverride,
    },
    {
      getCliPath: () => mailcraftCliOverride,
      getAppPath: () => mailcraftAppOverride,
    },
  );

  const allowedExtensions = new Set(registry.getAllExtensions());

  const resolveAdapter = async (rawPath: string, source?: OpenerSource) => {
    const sdk = bb.sdk as unknown as LocateSdk;
    const located = await locateDocument(sdk, source, rawPath);
    const cleanPath = validateDocumentPath(located.absPath, allowedExtensions);
    const adapter = registry.getAdapterForPath(cleanPath);
    if (!adapter) {
      throw new Error(`No Craft adapter registered for: ${cleanPath}`);
    }
    if (!isAdapterEnabled(enabledAdapters, adapter.id)) {
      throw new Error(
        `Adapter ${adapter.label} is disabled in Craft Bridge settings. Enable it in plugin settings to open this file.`,
      );
    }
    return { cleanPath, adapter };
  };

  // Optional user settings for non-standard install locations
  try {
    const settings = bb.settings.define({
      wordcraftCliPath: {
        type: "string",
        label: "WordCraft CLI path (optional)",
        description: "Full path to wordcraft-cli.exe if not installed in C:\\Program Files\\WordCraft\\",
        default: "",
      },
      wordcraftAppPath: {
        type: "string",
        label: "WordCraft app path (optional)",
        description: "Full path to wordcraft.exe if not installed in C:\\Program Files\\WordCraft\\",
        default: "",
      },
      pdfcraftCliPath: {
        type: "string",
        label: "PdfCraft CLI path (optional)",
        description: "Full path to pdfcraft-cli.exe if not installed in C:\\Program Files\\PdfCraft\\",
        default: "",
      },
      pdfcraftAppPath: {
        type: "string",
        label: "PdfCraft app path (optional)",
        description: "Full path to pdfcraft.exe if not installed in C:\\Program Files\\PdfCraft\\",
        default: "",
      },
      gridcraftCliPath: {
        type: "string",
        label: "GridCraft CLI path (optional)",
        description: "Full path to gridcraft-cli.exe if not installed in C:\\Program Files\\GridCraft\\",
        default: "",
      },
      gridcraftAppPath: {
        type: "string",
        label: "GridCraft app path (optional)",
        description: "Full path to gridcraft.exe if not installed in C:\\Program Files\\GridCraft\\",
        default: "",
      },
      deckcraftCliPath: {
        type: "string",
        label: "DeckCraft CLI path (optional)",
        description: "Full path to deckcraft-cli.exe if not installed in C:\\Program Files\\DeckCraft\\",
        default: "",
      },
      deckcraftAppPath: {
        type: "string",
        label: "DeckCraft app path (optional)",
        description: "Full path to deckcraft.exe if not installed in C:\\Program Files\\DeckCraft\\",
        default: "",
      },
      soundcraftCliPath: {
        type: "string",
        label: "SoundCraft CLI path (optional)",
        description: "Full path to soundcraft-cli.exe if not installed in C:\\Program Files\\SoundCraft\\",
        default: "",
      },
      soundcraftAppPath: {
        type: "string",
        label: "SoundCraft app path (optional)",
        description: "Full path to soundcraft.exe if not installed in C:\\Program Files\\SoundCraft\\",
        default: "",
      },
      photocraftCliPath: {
        type: "string",
        label: "PhotoCraft CLI path (optional)",
        description: "Full path to photocraft-cli.exe if not installed in C:\\Program Files\\PhotoCraft\\",
        default: "",
      },
      photocraftAppPath: {
        type: "string",
        label: "PhotoCraft app path (optional)",
        description: "Full path to photocraft.exe if not installed in C:\\Program Files\\PhotoCraft\\",
        default: "",
      },
      filmcraftCliPath: {
        type: "string",
        label: "FilmCraft CLI path (optional)",
        description: "Full path to filmcraft-cli.exe if not installed in C:\\Program Files\\FilmCraft\\",
        default: "",
      },
      filmcraftAppPath: {
        type: "string",
        label: "FilmCraft app path (optional)",
        description: "Full path to filmcraft.exe if not installed in C:\\Program Files\\FilmCraft\\",
        default: "",
      },
      vectorcraftCliPath: {
        type: "string",
        label: "VectorCraft CLI path (optional)",
        description: "Full path to vectorcraft-cli.exe if not installed in C:\\Program Files\\VectorCraft\\",
        default: "",
      },
      vectorcraftAppPath: {
        type: "string",
        label: "VectorCraft app path (optional)",
        description: "Full path to vectorcraft.exe if not installed in C:\\Program Files\\VectorCraft\\",
        default: "",
      },
      figcraftCliPath: {
        type: "string",
        label: "FigCraft CLI path (optional)",
        description: "Full path to figcraft-cli.exe if not installed in C:\\Program Files\\FigCraft\\",
        default: "",
      },
      figcraftAppPath: {
        type: "string",
        label: "FigCraft app path (optional)",
        description: "Full path to figcraft.exe if not installed in C:\\Program Files\\FigCraft\\",
        default: "",
      },
      designcraftCliPath: {
        type: "string",
        label: "DesignCraft CLI path (optional)",
        description: "Full path to designcraft-cli.exe if not installed in C:\\Program Files\\DesignCraft\\",
        default: "",
      },
      designcraftAppPath: {
        type: "string",
        label: "DesignCraft app path (optional)",
        description: "Full path to designcraft.exe if not installed in C:\\Program Files\\DesignCraft\\",
        default: "",
      },
      cadcraftCliPath: {
        type: "string",
        label: "CADCraft CLI path (optional)",
        description: "Full path to cadcraft-cli.exe if not installed in C:\\Program Files\\CADCraft\\",
        default: "",
      },
      cadcraftAppPath: {
        type: "string",
        label: "CADCraft app path (optional)",
        description: "Full path to cadcraft.exe if not installed in C:\\Program Files\\CADCraft\\",
        default: "",
      },
      lightcraftCliPath: {
        type: "string",
        label: "LightCraft CLI path (optional)",
        description: "Full path to lightcraft-cli.exe if not installed in C:\\Program Files\\LightCraft\\",
        default: "",
      },
      lightcraftAppPath: {
        type: "string",
        label: "LightCraft app path (optional)",
        description: "Full path to lightcraft.exe if not installed in C:\\Program Files\\LightCraft\\",
        default: "",
      },
      effectcraftCliPath: {
        type: "string",
        label: "EffectCraft CLI path (optional)",
        description: "Full path to effectcraft-cli.exe if not installed in C:\\Program Files\\EffectCraft\\",
        default: "",
      },
      effectcraftAppPath: {
        type: "string",
        label: "EffectCraft app path (optional)",
        description: "Full path to effectcraft.exe if not installed in C:\\Program Files\\EffectCraft\\",
        default: "",
      },
      solidcraftCliPath: {
        type: "string",
        label: "SolidCraft CLI path (optional)",
        description: "Full path to solidcraft-cli.exe if not installed in C:\\Program Files\\SolidCraft\\",
        default: "",
      },
      solidcraftAppPath: {
        type: "string",
        label: "SolidCraft app path (optional)",
        description: "Full path to solidcraft.exe if not installed in C:\\Program Files\\SolidCraft\\",
        default: "",
      },
      materialcraftCliPath: {
        type: "string",
        label: "MaterialCraft CLI path (optional)",
        description: "Full path to materialcraft-cli.exe if not installed in C:\\Program Files\\MaterialCraft\\",
        default: "",
      },
      materialcraftAppPath: {
        type: "string",
        label: "MaterialCraft app path (optional)",
        description: "Full path to materialcraft.exe if not installed in C:\\Program Files\\MaterialCraft\\",
        default: "",
      },
      texturecraftCliPath: {
        type: "string",
        label: "TextureCraft CLI path (optional)",
        description: "Full path to texturecraft-cli.exe if not installed in C:\\Program Files\\TextureCraft\\",
        default: "",
      },
      texturecraftAppPath: {
        type: "string",
        label: "TextureCraft app path (optional)",
        description: "Full path to texturecraft.exe if not installed in C:\\Program Files\\TextureCraft\\",
        default: "",
      },
      mailcraftCliPath: {
        type: "string",
        label: "MailCraft CLI path (optional)",
        description: "Full path to mailcraft-cli.exe if not installed in C:\\Program Files\\MailCraft\\",
        default: "",
      },
      mailcraftAppPath: {
        type: "string",
        label: "MailCraft app path (optional)",
        description: "Full path to mailcraft.exe if not installed in C:\\Program Files\\MailCraft\\",
        default: "",
      },
      enableWordcraft: {
        type: "boolean",
        label: "Enable WordCraft (.docx, .doc, .odt, .rtf)",
        description: "Turn off if you don't want Craft Bridge to handle WordCraft documents.",
        default: true,
      },
      enablePdfcraft: {
        type: "boolean",
        label: "Enable PdfCraft (.pdf)",
        description: "Turn off if you don't want Craft Bridge to handle PDF documents.",
        default: true,
      },
      enableGridcraft: {
        type: "boolean",
        label: "Enable GridCraft (.xlsx, .xls, .csv, .tsv, .ods)",
        description: "Turn off if you don't want Craft Bridge to handle spreadsheets.",
        default: true,
      },
      enableDeckcraft: {
        type: "boolean",
        label: "Enable DeckCraft (.pptx, .deckcraft)",
        description: "Turn off if you don't want Craft Bridge to handle presentations.",
        default: true,
      },
      enableSoundcraft: {
        type: "boolean",
        label: "Enable SoundCraft (.wav, .mp3, .flac, .m4a, .ogg, .scraft)",
        description: "Turn off if you don't want Craft Bridge to handle audio files.",
        default: true,
      },
      enablePhotocraft: {
        type: "boolean",
        label: "Enable PhotoCraft (.png, .jpg, .webp, .psd, .pcraft, .exr)",
        description: "Turn off if you don't want Craft Bridge to handle raster images.",
        default: true,
      },
      enableFilmcraft: {
        type: "boolean",
        label: "Enable FilmCraft (.mp4, .mov, .mkv, .webm, .fcproj)",
        description: "Turn off if you don't want Craft Bridge to handle video files.",
        default: true,
      },
      enableVectorcraft: {
        type: "boolean",
        label: "Enable VectorCraft (.svg, .ai, .eps, .vectorcraft, .dxf)",
        description: "Turn off if you don't want Craft Bridge to handle vector graphics.",
        default: true,
      },
      enableFigcraft: {
        type: "boolean",
        label: "Enable FigCraft (.figcraft, .fig, .sketch, .xd, .penpot, .jam)",
        description: "Turn off if you don't want Craft Bridge to handle UI design files.",
        default: true,
      },
      enableDesigncraft: {
        type: "boolean",
        label: "Enable DesignCraft (.designcraft, .idml)",
        description: "Turn off if you don't want Craft Bridge to handle page layout files.",
        default: true,
      },
      enableCadcraft: {
        type: "boolean",
        label: "Enable CADCraft (.dwg, .dwt)",
        description: "Turn off if you don't want Craft Bridge to handle CAD drawings.",
        default: true,
      },
      enableLightcraft: {
        type: "boolean",
        label: "Enable LightCraft (.dng, .cr2, .cr3, .nef, .arw, .avif, .heic, .jxl)",
        description: "Turn off if you don't want Craft Bridge to handle camera RAW and next-gen photos.",
        default: true,
      },
      enableEffectcraft: {
        type: "boolean",
        label: "Enable EffectCraft (.ecproj, .ecprojx, .ectemplate, .ecpreset, .aep)",
        description: "Turn off if you don't want Craft Bridge to handle VFX projects.",
        default: true,
      },
      enableSolidcraft: {
        type: "boolean",
        label: "Enable SolidCraft (.sc, .step, .stp, .iges, .igs, .stl, .3mf)",
        description: "Turn off if you don't want Craft Bridge to handle 3D CAD models.",
        default: true,
      },
      enableMaterialcraft: {
        type: "boolean",
        label: "Enable MaterialCraft (.mcmat, .mcraft, .sbs, .sbsar)",
        description: "Turn off if you don't want Craft Bridge to handle procedural PBR materials.",
        default: true,
      },
      enableTexturecraft: {
        type: "boolean",
        label: "Enable TextureCraft (.tcraft, .spp, .glb, .gltf, .obj, .fbx, .usd)",
        description: "Turn off if you don't want Craft Bridge to handle 3D texturing projects and meshes.",
        default: true,
      },
      enableMailcraft: {
        type: "boolean",
        label: "Enable MailCraft (.mailcraft, .eml, .mbox, .ics, .vcf)",
        description: "Turn off if you don't want Craft Bridge to handle mail/calendar/contact files.",
        default: true,
      },
    });
    const applySettings = (values: {
      wordcraftCliPath: string;
      wordcraftAppPath: string;
      pdfcraftCliPath: string;
      pdfcraftAppPath: string;
      gridcraftCliPath: string;
      gridcraftAppPath: string;
      deckcraftCliPath: string;
      deckcraftAppPath: string;
      soundcraftCliPath: string;
      soundcraftAppPath: string;
      photocraftCliPath: string;
      photocraftAppPath: string;
      filmcraftCliPath: string;
      filmcraftAppPath: string;
      vectorcraftCliPath: string;
      vectorcraftAppPath: string;
      figcraftCliPath: string;
      figcraftAppPath: string;
      designcraftCliPath: string;
      designcraftAppPath: string;
      cadcraftCliPath: string;
      cadcraftAppPath: string;
      lightcraftCliPath: string;
      lightcraftAppPath: string;
      effectcraftCliPath: string;
      effectcraftAppPath: string;
      solidcraftCliPath: string;
      solidcraftAppPath: string;
      materialcraftCliPath: string;
      materialcraftAppPath: string;
      texturecraftCliPath: string;
      texturecraftAppPath: string;
      mailcraftCliPath: string;
      mailcraftAppPath: string;
      enableWordcraft: boolean;
      enablePdfcraft: boolean;
      enableGridcraft: boolean;
      enableDeckcraft: boolean;
      enableSoundcraft: boolean;
      enablePhotocraft: boolean;
      enableFilmcraft: boolean;
      enableVectorcraft: boolean;
      enableFigcraft: boolean;
      enableDesigncraft: boolean;
      enableCadcraft: boolean;
      enableLightcraft: boolean;
      enableEffectcraft: boolean;
      enableSolidcraft: boolean;
      enableMaterialcraft: boolean;
      enableTexturecraft: boolean;
      enableMailcraft: boolean;
    }) => {
      wordcraftCliOverride = values.wordcraftCliPath.trim() || undefined;
      wordcraftAppOverride = values.wordcraftAppPath.trim() || undefined;
      pdfcraftCliOverride = values.pdfcraftCliPath.trim() || undefined;
      pdfcraftAppOverride = values.pdfcraftAppPath.trim() || undefined;
      gridcraftCliOverride = values.gridcraftCliPath.trim() || undefined;
      gridcraftAppOverride = values.gridcraftAppPath.trim() || undefined;
      deckcraftCliOverride = values.deckcraftCliPath.trim() || undefined;
      deckcraftAppOverride = values.deckcraftAppPath.trim() || undefined;
      soundcraftCliOverride = values.soundcraftCliPath.trim() || undefined;
      soundcraftAppOverride = values.soundcraftAppPath.trim() || undefined;
      photocraftCliOverride = values.photocraftCliPath.trim() || undefined;
      photocraftAppOverride = values.photocraftAppPath.trim() || undefined;
      filmcraftCliOverride = values.filmcraftCliPath.trim() || undefined;
      filmcraftAppOverride = values.filmcraftAppPath.trim() || undefined;
      vectorcraftCliOverride = values.vectorcraftCliPath.trim() || undefined;
      vectorcraftAppOverride = values.vectorcraftAppPath.trim() || undefined;
      figcraftCliOverride = values.figcraftCliPath.trim() || undefined;
      figcraftAppOverride = values.figcraftAppPath.trim() || undefined;
      designcraftCliOverride = values.designcraftCliPath.trim() || undefined;
      designcraftAppOverride = values.designcraftAppPath.trim() || undefined;
      cadcraftCliOverride = values.cadcraftCliPath.trim() || undefined;
      cadcraftAppOverride = values.cadcraftAppPath.trim() || undefined;
      lightcraftCliOverride = values.lightcraftCliPath.trim() || undefined;
      lightcraftAppOverride = values.lightcraftAppPath.trim() || undefined;
      effectcraftCliOverride = values.effectcraftCliPath.trim() || undefined;
      effectcraftAppOverride = values.effectcraftAppPath.trim() || undefined;
      solidcraftCliOverride = values.solidcraftCliPath.trim() || undefined;
      solidcraftAppOverride = values.solidcraftAppPath.trim() || undefined;
      materialcraftCliOverride = values.materialcraftCliPath.trim() || undefined;
      materialcraftAppOverride = values.materialcraftAppPath.trim() || undefined;
      texturecraftCliOverride = values.texturecraftCliPath.trim() || undefined;
      texturecraftAppOverride = values.texturecraftAppPath.trim() || undefined;
      mailcraftCliOverride = values.mailcraftCliPath.trim() || undefined;
      mailcraftAppOverride = values.mailcraftAppPath.trim() || undefined;
      enabledAdapters = {
        wordcraft: values.enableWordcraft !== false,
        pdfcraft: values.enablePdfcraft !== false,
        gridcraft: values.enableGridcraft !== false,
        deckcraft: values.enableDeckcraft !== false,
        soundcraft: values.enableSoundcraft !== false,
        photocraft: values.enablePhotocraft !== false,
        filmcraft: values.enableFilmcraft !== false,
        vectorcraft: values.enableVectorcraft !== false,
        figcraft: values.enableFigcraft !== false,
        designcraft: values.enableDesigncraft !== false,
        cadcraft: values.enableCadcraft !== false,
        lightcraft: values.enableLightcraft !== false,
        effectcraft: values.enableEffectcraft !== false,
        solidcraft: values.enableSolidcraft !== false,
        materialcraft: values.enableMaterialcraft !== false,
        texturecraft: values.enableTexturecraft !== false,
        mailcraft: values.enableMailcraft !== false,
      };
    };
    applySettings(await settings.get());
    settings.onChange((next) => applySettings(next));
  } catch (err) {
    bb.log.warn(`Craft Bridge settings setup skipped: ${errorMessage(err)}`);
  }

  bb.log.info("Craft Bridge loaded (17 adapters ready)");

  bb.rpc.register(rpcContract, {
    craft_status: async () => ({
      adapters: registry.getStatuses().map((s) => ({
        ...s,
        extensions: [...s.extensions],
        enabled: isAdapterEnabled(enabledAdapters, s.id),
      })),
    }),

    craft_info: async ({ path, source }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        const info = await adapter.getInfo(cleanPath);
        return { ok: true, info };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_render: async ({ path, source, page, scale, markup }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        const rendered = await adapter.renderPage({
          path: cleanPath,
          page,
          scale,
          markup,
        });
        return { ok: true, ...rendered };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_text: async ({ path, source }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        const result = await adapter.getText(cleanPath);
        return { ok: true, ...result };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_find: async ({ path, source, find, matchCase, wholeWord }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        const result = await adapter.findMatches({
          path: cleanPath,
          find,
          matchCase,
          wholeWord,
        });
        return { ok: true, matches: result.matches };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_edit: async ({ path, source, find, replace, matchCase, wholeWord, occurrence }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        const result = await adapter.applyTextEdit({
          path: cleanPath,
          find,
          replace,
          matchCase,
          wholeWord,
          occurrence,
        });
        return {
          ok: result.ok,
          replacements: result.replacements,
          message: result.message,
          info: result.info,
        };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_open: async ({ path, source }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        const result = await adapter.openExternal(cleanPath);
        return { ok: result.ok, appPath: result.appPath };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_page_edit: async ({ path, source, operation }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        if (!adapter.applyPageEdit) {
          throw new Error(`Page editing is not supported by ${adapter.label}.`);
        }
        const result = await adapter.applyPageEdit({
          path: cleanPath,
          operation,
        });
        return {
          ok: result.ok,
          message: result.message,
          info: result.info,
        };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_sheet: async ({ path, source, sheet, formulas, maxRows, maxCols }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        if (!adapter.getSheetData) {
          throw new Error(`Spreadsheet preview is not supported by ${adapter.label}.`);
        }
        const data = await adapter.getSheetData({
          path: cleanPath,
          sheet,
          formulas,
          maxRows,
          maxCols,
        });
        return { ok: true, ...data };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_audio: async ({ path, source }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        if (!adapter.getAudioData) {
          throw new Error(`Audio preview is not supported by ${adapter.label}.`);
        }
        const data = await adapter.getAudioData(cleanPath);
        return { ok: true, ...data };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    craft_video: async ({ path, source }) => {
      try {
        const { cleanPath, adapter } = await resolveAdapter(path, source);
        if (!adapter.getVideoData) {
          throw new Error(`Video preview is not supported by ${adapter.label}.`);
        }
        const data = await adapter.getVideoData(cleanPath);
        return { ok: true, ...data };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },
  });
}
