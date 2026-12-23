import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  VECTORCRAFT_EXTENSIONS,
  discoverVectorCraftApp,
  discoverVectorCraftCli,
} from "../core/paths.ts";
import { RenderCache } from "../core/render-cache.ts";
import type {
  AdapterStatus,
  CraftAdapter,
  DocumentInfo,
  RenderRequest,
  RenderResponse,
  TextEditRequest,
  TextEditResponse,
  TextFindRequest,
} from "./types.ts";

export interface VectorCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface VectorCraftInfo {
  title: string;
  colorMode: string;
  units: string;
  artboards: number;
  objects: number;
  width: number;
  height: number;
  kinds: Record<string, number>;
  fonts: string[];
  warnings: string[];
}

export function parseVectorCraftInfo(raw: string): VectorCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const info =
    parsed.info && typeof parsed.info === "object"
      ? (parsed.info as Record<string, unknown>)
      : {};
  const artboardsArr = Array.isArray(parsed.artboards) ? parsed.artboards : [];
  const firstRect =
    artboardsArr.length > 0 &&
    typeof artboardsArr[0] === "object" &&
    artboardsArr[0] !== null &&
    Array.isArray((artboardsArr[0] as Record<string, unknown>).rect)
      ? ((artboardsArr[0] as Record<string, unknown>).rect as unknown[])
      : [];

  const asNum = (v: unknown, fb = 0): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fb;

  const kinds: Record<string, number> = {};
  if (parsed.kinds && typeof parsed.kinds === "object") {
    for (const [k, v] of Object.entries(parsed.kinds as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v)) kinds[k] = v;
    }
  }

  const fontsArr = Array.isArray(parsed.fonts) ? parsed.fonts : [];
  const fonts = fontsArr
    .map((f) => {
      const obj = (f ?? {}) as Record<string, unknown>;
      const family = typeof obj.family === "string" ? obj.family : "";
      const style = typeof obj.style === "string" ? obj.style : "";
      const status = typeof obj.status === "string" && obj.status !== "ok" ? ` (${obj.status})` : "";
      return family ? `${family}${style ? ` ${style}` : ""}${status}` : "";
    })
    .filter((s) => s.length > 0);

  const warnings = Array.isArray(parsed.warnings)
    ? parsed.warnings.filter((w): w is string => typeof w === "string" && w.length > 0)
    : [];

  return {
    title: typeof info.title === "string" ? info.title : "",
    colorMode: typeof info.colorMode === "string" ? info.colorMode.toUpperCase() : "RGB",
    units: typeof info.units === "string" ? info.units : "Pixels",
    artboards: Math.max(1, Math.floor(asNum(info.artboards, artboardsArr.length || 1))),
    objects: Math.floor(asNum(info.objects)),
    width: Math.round(asNum(firstRect[2])),
    height: Math.round(asNum(firstRect[3])),
    kinds,
    fonts,
    warnings,
  };
}

export function formatVectorCraftSummary(info: VectorCraftInfo): string {
  const lines: string[] = [];
  if (info.width > 0 && info.height > 0) {
    lines.push(`Artboard 1: ${info.width} × ${info.height} ${info.units}`);
  }
  lines.push(`Color mode: ${info.colorMode} · Artboards: ${info.artboards} · Objects: ${info.objects}`);
  const kindEntries = Object.entries(info.kinds).map(([k, v]) => `${k}: ${v}`);
  if (kindEntries.length > 0) {
    lines.push(`Elements: ${kindEntries.join(", ")}`);
  }
  if (info.fonts.length > 0) {
    lines.push(`Fonts: ${info.fonts.join(", ")}`);
  }
  if (info.warnings.length > 0) {
    lines.push(`Warnings: ${info.warnings.join("; ")}`);
  }
  return lines.join("\n");
}

export class VectorCraftAdapter implements CraftAdapter {
  readonly id = "vectorcraft" as const;
  readonly label = "VectorCraft";
  readonly extensions = VECTORCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(30);
  private readonly configProvider: VectorCraftConfigProvider;

  constructor(
    configProvider: VectorCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverVectorCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "vectorcraft-cli not found. Install VectorCraft or set vectorcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverVectorCraftCli(this.configProvider.getCliPath());
    const appPath = discoverVectorCraftApp(this.configProvider.getAppPath());
    return {
      id: this.id,
      label: this.label,
      extensions: this.extensions,
      cliPath,
      appPath,
      available: cliPath !== null,
      canOpenExternal: appPath !== null,
    };
  }

  async getInfo(filePath: string): Promise<DocumentInfo> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    if (!stats.isFile()) {
      throw new Error(`Not a regular file: ${filePath}`);
    }

    const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 25_000 });
    const summary = parseVectorCraftInfo(stdout);

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: summary.artboards,
      words: summary.objects,
      paragraphs: summary.width > 0 ? summary.width : 0,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const infoRes = await execBinary(cli, ["info", req.path], { timeoutMs: 25_000 });
    const summary = parseVectorCraftInfo(infoRes.stdout);
    const totalPages = Math.max(1, summary.artboards);
    const clampedPage = Math.min(totalPages, Math.max(1, Math.floor(req.page || 1)));
    const clampedScale = Math.min(3, Math.max(0.5, req.scale || 1.5));

    const cacheKey = {
      path: req.path,
      mtimeMs: stats.mtimeMs,
      size: stats.size,
      page: clampedPage,
      scale: clampedScale,
      markup: false,
    };

    const cached = this.cache.get(cacheKey);
    if (cached) {
      return {
        page: clampedPage,
        totalPages,
        mimeType: "image/png",
        base64: cached.toString("base64"),
        mtimeMs: stats.mtimeMs,
        cached: true,
        markup: false,
      };
    }

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-vector-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, "preview.png");
      const args = ["convert", req.path, outPng, "--scale", String(clampedScale)];
      if (totalPages > 1) {
        args.push("--artboard", String(clampedPage - 1));
      }
      await execBinary(cli, args, { timeoutMs: 45_000 });
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("VectorCraft CLI produced an empty preview image.");
    }

    this.cache.set(cacheKey, bytes);

    return {
      page: clampedPage,
      totalPages,
      mimeType: "image/png",
      base64: bytes.toString("base64"),
      mtimeMs: stats.mtimeMs,
      cached: false,
      markup: false,
    };
  }

  async getText(filePath: string): Promise<{ text: string; mtimeMs: number }> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 25_000 });
    const summary = parseVectorCraftInfo(stdout);
    return { text: formatVectorCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for vector files. Click Open in VectorCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverVectorCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "vectorcraft.exe not found. Install VectorCraft or set vectorcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
