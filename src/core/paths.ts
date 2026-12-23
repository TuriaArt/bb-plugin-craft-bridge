import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, normalize, resolve } from "node:path";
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
} from "../shared/extensions.ts";

export {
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
};
export const ALL_SUPPORTED_EXTENSIONS = new Set<string>([
  ...WORDCRAFT_EXTENSIONS,
  ...PDFCRAFT_EXTENSIONS,
  ...GRIDCRAFT_EXTENSIONS,
  ...DECKCRAFT_EXTENSIONS,
  ...SOUNDCRAFT_EXTENSIONS,
  ...PHOTOCRAFT_EXTENSIONS,
  ...FILMCRAFT_EXTENSIONS,
  ...VECTORCRAFT_EXTENSIONS,
  ...FIGCRAFT_EXTENSIONS,
  ...DESIGNCRAFT_EXTENSIONS,
  ...CADCRAFT_EXTENSIONS,
  ...LIGHTCRAFT_EXTENSIONS,
  ...EFFECTCRAFT_EXTENSIONS,
  ...SOLIDCRAFT_EXTENSIONS,
  ...MATERIALCRAFT_EXTENSIONS,
  ...TEXTURECRAFT_EXTENSIONS,
  ...MAILCRAFT_EXTENSIONS,
]);

/**
 * Returns lowercase extension without leading dot, or empty string if none.
 */
export function getExtension(filePath: string): string {
  const ext = extname(filePath).toLowerCase();
  return ext.startsWith(".") ? ext.slice(1) : ext;
}

/**
 * Validates and normalizes a local document file path.
 * Throws an explicit Error if the path is empty, contains NUL bytes,
 * is not absolute, or uses an unsupported extension.
 */
export function validateDocumentPath(
  rawPath: string,
  allowedExtensions: ReadonlySet<string> = ALL_SUPPORTED_EXTENSIONS,
): string {
  const trimmed = rawPath.trim();
  if (!trimmed) {
    throw new Error("Document path is empty.");
  }
  if (trimmed.includes("\0")) {
    throw new Error("Document path contains invalid characters.");
  }
  // Support file:// URLs passed by some hosts
  let candidate = trimmed;
  if (candidate.startsWith("file://")) {
    try {
      const url = new URL(candidate);
      candidate = decodeURIComponent(url.pathname);
      if (process.platform === "win32" && /^\/[a-zA-Z]:/.test(candidate)) {
        candidate = candidate.slice(1);
      }
    } catch {
      throw new Error(`Invalid file URL: ${rawPath}`);
    }
  }
  const normalized = normalize(resolve(candidate));
  if (!isAbsolute(normalized)) {
    throw new Error(`Document path must be absolute: ${rawPath}`);
  }
  const ext = getExtension(normalized);
  if (!allowedExtensions.has(ext)) {
    throw new Error(
      `Unsupported file extension ".${ext || "(none)"}" for Craft Bridge.`,
    );
  }
  return normalized;
}

/**
 * Builds a sibling temp path in the same directory so rename() is atomic.
 */
export function buildAtomicTempPath(targetPath: string): string {
  const dir = dirname(targetPath);
  const ext = extname(targetPath);
  const base = basename(targetPath, ext);
  return join(dir, `.${base}.${randomUUID().slice(0, 8)}.crafttmp${ext}`);
}

export interface BinaryDiscoveryOptions {
  configuredPath?: string;
  defaultCandidates: readonly string[];
  pathNames: readonly string[];
  fileExists?: (path: string) => boolean;
  envPath?: string;
}

/**
 * Finds an executable path by checking:
 * 1. Explicit configured path (if set)
 * 2. Standard platform install locations
 * 3. PATH entries
 */
export function discoverBinary(options: BinaryDiscoveryOptions): string | null {
  const fileExists = options.fileExists ?? existsSync;

  const configured = options.configuredPath?.trim();
  if (configured) {
    return fileExists(configured) ? configured : null;
  }

  for (const candidate of options.defaultCandidates) {
    if (candidate && fileExists(candidate)) {
      return candidate;
    }
  }

  const rawPath = options.envPath ?? process.env.PATH ?? "";
  const sep = process.platform === "win32" ? ";" : ":";
  for (const dir of rawPath.split(sep)) {
    const cleanDir = dir.trim();
    if (!cleanDir) continue;
    for (const name of options.pathNames) {
      const candidate = join(cleanDir, name);
      if (fileExists(candidate)) {
        return candidate;
      }
    }
  }

  return null;
}

export function discoverWordCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\WordCraft\\wordcraft-cli.exe",
            "C:\\Program Files (x86)\\WordCraft\\wordcraft-cli.exe",
          ]
        : ["/Applications/WordCraft.app/Contents/MacOS/wordcraft-cli", "/usr/local/bin/wordcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["wordcraft-cli.exe", "wordcraft-cli"]
        : ["wordcraft-cli"],
  });
}

export function discoverWordCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\WordCraft\\wordcraft.exe",
            "C:\\Program Files (x86)\\WordCraft\\wordcraft.exe",
          ]
        : ["/Applications/WordCraft.app/Contents/MacOS/wordcraft", "/usr/local/bin/wordcraft"],
    pathNames:
      process.platform === "win32"
        ? ["wordcraft.exe", "wordcraft"]
        : ["wordcraft"],
  });
}

export function discoverPdfCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\PdfCraft\\pdfcraft-cli.exe",
            "C:\\Program Files (x86)\\PdfCraft\\pdfcraft-cli.exe",
          ]
        : ["/Applications/PdfCraft.app/Contents/MacOS/pdfcraft-cli", "/usr/local/bin/pdfcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["pdfcraft-cli.exe", "pdfcraft-cli"]
        : ["pdfcraft-cli"],
  });
}

export function discoverPdfCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\PdfCraft\\pdfcraft.exe",
            "C:\\Program Files (x86)\\PdfCraft\\pdfcraft.exe",
          ]
        : ["/Applications/PdfCraft.app/Contents/MacOS/pdfcraft", "/usr/local/bin/pdfcraft"],
    pathNames:
      process.platform === "win32"
        ? ["pdfcraft.exe", "pdfcraft"]
        : ["pdfcraft"],
  });
}

export function discoverGridCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\GridCraft\\gridcraft-cli.exe",
            "C:\\Program Files (x86)\\GridCraft\\gridcraft-cli.exe",
          ]
        : ["/Applications/GridCraft.app/Contents/MacOS/gridcraft-cli", "/usr/local/bin/gridcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["gridcraft-cli.exe", "gridcraft-cli"]
        : ["gridcraft-cli"],
  });
}

export function discoverGridCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\GridCraft\\gridcraft.exe",
            "C:\\Program Files (x86)\\GridCraft\\gridcraft.exe",
          ]
        : ["/Applications/GridCraft.app/Contents/MacOS/gridcraft", "/usr/local/bin/gridcraft"],
    pathNames:
      process.platform === "win32"
        ? ["gridcraft.exe", "gridcraft"]
        : ["gridcraft"],
  });
}

export function discoverDeckCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\DeckCraft\\deckcraft-cli.exe",
            "C:\\Program Files (x86)\\DeckCraft\\deckcraft-cli.exe",
          ]
        : ["/Applications/DeckCraft.app/Contents/MacOS/deckcraft-cli", "/usr/local/bin/deckcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["deckcraft-cli.exe", "deckcraft-cli"]
        : ["deckcraft-cli"],
  });
}

export function discoverDeckCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\DeckCraft\\deckcraft.exe",
            "C:\\Program Files (x86)\\DeckCraft\\deckcraft.exe",
          ]
        : ["/Applications/DeckCraft.app/Contents/MacOS/deckcraft", "/usr/local/bin/deckcraft"],
    pathNames:
      process.platform === "win32"
        ? ["deckcraft.exe", "deckcraft"]
        : ["deckcraft"],
  });
}

export function discoverSoundCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\SoundCraft\\soundcraft-cli.exe",
            "C:\\Program Files (x86)\\SoundCraft\\soundcraft-cli.exe",
          ]
        : ["/Applications/SoundCraft.app/Contents/MacOS/soundcraft-cli", "/usr/local/bin/soundcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["soundcraft-cli.exe", "soundcraft-cli"]
        : ["soundcraft-cli"],
  });
}

export function discoverSoundCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\SoundCraft\\soundcraft.exe",
            "C:\\Program Files (x86)\\SoundCraft\\soundcraft.exe",
          ]
        : ["/Applications/SoundCraft.app/Contents/MacOS/soundcraft", "/usr/local/bin/soundcraft"],
    pathNames:
      process.platform === "win32"
        ? ["soundcraft.exe", "soundcraft"]
        : ["soundcraft"],
  });
}

export function discoverPhotoCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\PhotoCraft\\photocraft-cli.exe",
            "C:\\Program Files (x86)\\PhotoCraft\\photocraft-cli.exe",
          ]
        : ["/Applications/PhotoCraft.app/Contents/MacOS/photocraft-cli", "/usr/local/bin/photocraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["photocraft-cli.exe", "photocraft-cli"]
        : ["photocraft-cli"],
  });
}

export function discoverPhotoCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\PhotoCraft\\photocraft.exe",
            "C:\\Program Files (x86)\\PhotoCraft\\photocraft.exe",
          ]
        : ["/Applications/PhotoCraft.app/Contents/MacOS/photocraft", "/usr/local/bin/photocraft"],
    pathNames:
      process.platform === "win32"
        ? ["photocraft.exe", "photocraft"]
        : ["photocraft"],
  });
}

export function discoverFilmCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\FilmCraft\\filmcraft-cli.exe",
            "C:\\Program Files (x86)\\FilmCraft\\filmcraft-cli.exe",
          ]
        : ["/Applications/FilmCraft.app/Contents/MacOS/filmcraft-cli", "/usr/local/bin/filmcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["filmcraft-cli.exe", "filmcraft-cli"]
        : ["filmcraft-cli"],
  });
}

export function discoverFilmCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\FilmCraft\\filmcraft.exe",
            "C:\\Program Files (x86)\\FilmCraft\\filmcraft.exe",
          ]
        : ["/Applications/FilmCraft.app/Contents/MacOS/filmcraft", "/usr/local/bin/filmcraft"],
    pathNames:
      process.platform === "win32"
        ? ["filmcraft.exe", "filmcraft"]
        : ["filmcraft"],
  });
}

export function discoverVectorCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\VectorCraft\\vectorcraft-cli.exe",
            "C:\\Program Files (x86)\\VectorCraft\\vectorcraft-cli.exe",
          ]
        : ["/Applications/VectorCraft.app/Contents/MacOS/vectorcraft-cli", "/usr/local/bin/vectorcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["vectorcraft-cli.exe", "vectorcraft-cli"]
        : ["vectorcraft-cli"],
  });
}

export function discoverVectorCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\VectorCraft\\vectorcraft.exe",
            "C:\\Program Files (x86)\\VectorCraft\\vectorcraft.exe",
          ]
        : ["/Applications/VectorCraft.app/Contents/MacOS/vectorcraft", "/usr/local/bin/vectorcraft"],
    pathNames:
      process.platform === "win32"
        ? ["vectorcraft.exe", "vectorcraft"]
        : ["vectorcraft"],
  });
}

export function discoverFigCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\FigCraft\\figcraft-cli.exe",
            "C:\\Program Files (x86)\\FigCraft\\figcraft-cli.exe",
          ]
        : ["/Applications/FigCraft.app/Contents/MacOS/figcraft-cli", "/usr/local/bin/figcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["figcraft-cli.exe", "figcraft-cli"]
        : ["figcraft-cli"],
  });
}

export function discoverFigCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\FigCraft\\figcraft.exe",
            "C:\\Program Files (x86)\\FigCraft\\figcraft.exe",
          ]
        : ["/Applications/FigCraft.app/Contents/MacOS/figcraft", "/usr/local/bin/figcraft"],
    pathNames:
      process.platform === "win32"
        ? ["figcraft.exe", "figcraft"]
        : ["figcraft"],
  });
}

export function discoverDesignCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\DesignCraft\\designcraft-cli.exe",
            "C:\\Program Files (x86)\\DesignCraft\\designcraft-cli.exe",
          ]
        : ["/Applications/DesignCraft.app/Contents/MacOS/designcraft-cli", "/usr/local/bin/designcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["designcraft-cli.exe", "designcraft-cli"]
        : ["designcraft-cli"],
  });
}

export function discoverDesignCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\DesignCraft\\designcraft.exe",
            "C:\\Program Files (x86)\\DesignCraft\\designcraft.exe",
          ]
        : ["/Applications/DesignCraft.app/Contents/MacOS/designcraft", "/usr/local/bin/designcraft"],
    pathNames:
      process.platform === "win32"
        ? ["designcraft.exe", "designcraft"]
        : ["designcraft"],
  });
}

export function discoverCadCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\CADCraft\\cadcraft-cli.exe",
            "C:\\Program Files (x86)\\CADCraft\\cadcraft-cli.exe",
          ]
        : ["/Applications/CADCraft.app/Contents/MacOS/cadcraft-cli", "/usr/local/bin/cadcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["cadcraft-cli.exe", "cadcraft-cli"]
        : ["cadcraft-cli"],
  });
}

export function discoverCadCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\CADCraft\\cadcraft.exe",
            "C:\\Program Files (x86)\\CADCraft\\cadcraft.exe",
          ]
        : ["/Applications/CADCraft.app/Contents/MacOS/cadcraft", "/usr/local/bin/cadcraft"],
    pathNames:
      process.platform === "win32"
        ? ["cadcraft.exe", "cadcraft"]
        : ["cadcraft"],
  });
}

export function discoverLightCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\LightCraft\\lightcraft-cli.exe",
            "C:\\Program Files (x86)\\LightCraft\\lightcraft-cli.exe",
          ]
        : ["/Applications/LightCraft.app/Contents/MacOS/lightcraft-cli", "/usr/local/bin/lightcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["lightcraft-cli.exe", "lightcraft-cli"]
        : ["lightcraft-cli"],
  });
}

export function discoverLightCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\LightCraft\\lightcraft.exe",
            "C:\\Program Files (x86)\\LightCraft\\lightcraft.exe",
          ]
        : ["/Applications/LightCraft.app/Contents/MacOS/lightcraft", "/usr/local/bin/lightcraft"],
    pathNames:
      process.platform === "win32"
        ? ["lightcraft.exe", "lightcraft"]
        : ["lightcraft"],
  });
}

export function discoverEffectCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\EffectCraft\\effectcraft-cli.exe",
            "C:\\Program Files (x86)\\EffectCraft\\effectcraft-cli.exe",
          ]
        : ["/Applications/EffectCraft.app/Contents/MacOS/effectcraft-cli", "/usr/local/bin/effectcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["effectcraft-cli.exe", "effectcraft-cli"]
        : ["effectcraft-cli"],
  });
}

export function discoverEffectCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\EffectCraft\\effectcraft.exe",
            "C:\\Program Files (x86)\\EffectCraft\\effectcraft.exe",
          ]
        : ["/Applications/EffectCraft.app/Contents/MacOS/effectcraft", "/usr/local/bin/effectcraft"],
    pathNames:
      process.platform === "win32"
        ? ["effectcraft.exe", "effectcraft"]
        : ["effectcraft"],
  });
}

export function discoverSolidCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\SolidCraft\\solidcraft-cli.exe",
            "C:\\Program Files (x86)\\SolidCraft\\solidcraft-cli.exe",
          ]
        : ["/Applications/SolidCraft.app/Contents/MacOS/solidcraft-cli", "/usr/local/bin/solidcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["solidcraft-cli.exe", "solidcraft-cli"]
        : ["solidcraft-cli"],
  });
}

export function discoverSolidCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\SolidCraft\\solidcraft.exe",
            "C:\\Program Files (x86)\\SolidCraft\\solidcraft.exe",
          ]
        : ["/Applications/SolidCraft.app/Contents/MacOS/solidcraft", "/usr/local/bin/solidcraft"],
    pathNames:
      process.platform === "win32"
        ? ["solidcraft.exe", "solidcraft"]
        : ["solidcraft"],
  });
}

export function discoverMaterialCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\MaterialCraft\\materialcraft-cli.exe",
            "C:\\Program Files (x86)\\MaterialCraft\\materialcraft-cli.exe",
          ]
        : ["/Applications/MaterialCraft.app/Contents/MacOS/materialcraft-cli", "/usr/local/bin/materialcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["materialcraft-cli.exe", "materialcraft-cli"]
        : ["materialcraft-cli"],
  });
}

export function discoverMaterialCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\MaterialCraft\\materialcraft.exe",
            "C:\\Program Files (x86)\\MaterialCraft\\materialcraft.exe",
          ]
        : ["/Applications/MaterialCraft.app/Contents/MacOS/materialcraft", "/usr/local/bin/materialcraft"],
    pathNames:
      process.platform === "win32"
        ? ["materialcraft.exe", "materialcraft"]
        : ["materialcraft"],
  });
}

export function discoverTextureCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\TextureCraft\\texturecraft-cli.exe",
            "C:\\Program Files (x86)\\TextureCraft\\texturecraft-cli.exe",
          ]
        : ["/Applications/TextureCraft.app/Contents/MacOS/texturecraft-cli", "/usr/local/bin/texturecraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["texturecraft-cli.exe", "texturecraft-cli"]
        : ["texturecraft-cli"],
  });
}

export function discoverTextureCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\TextureCraft\\texturecraft.exe",
            "C:\\Program Files (x86)\\TextureCraft\\texturecraft.exe",
          ]
        : ["/Applications/TextureCraft.app/Contents/MacOS/texturecraft", "/usr/local/bin/texturecraft"],
    pathNames:
      process.platform === "win32"
        ? ["texturecraft.exe", "texturecraft"]
        : ["texturecraft"],
  });
}

export function discoverMailCraftCli(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\MailCraft\\mailcraft-cli.exe",
            "C:\\Program Files (x86)\\MailCraft\\mailcraft-cli.exe",
          ]
        : ["/Applications/MailCraft.app/Contents/MacOS/mailcraft-cli", "/usr/local/bin/mailcraft-cli"],
    pathNames:
      process.platform === "win32"
        ? ["mailcraft-cli.exe", "mailcraft-cli"]
        : ["mailcraft-cli"],
  });
}

export function discoverMailCraftApp(configuredPath?: string): string | null {
  return discoverBinary({
    configuredPath,
    defaultCandidates:
      process.platform === "win32"
        ? [
            "C:\\Program Files\\MailCraft\\mailcraft.exe",
            "C:\\Program Files (x86)\\MailCraft\\mailcraft.exe",
          ]
        : ["/Applications/MailCraft.app/Contents/MacOS/mailcraft", "/usr/local/bin/mailcraft"],
    pathNames:
      process.platform === "win32"
        ? ["mailcraft.exe", "mailcraft"]
        : ["mailcraft"],
  });
}
