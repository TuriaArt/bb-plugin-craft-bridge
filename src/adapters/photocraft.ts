import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  PHOTOCRAFT_EXTENSIONS,
  discoverPhotoCraftApp,
  discoverPhotoCraftCli,
  getExtension,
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

const DIRECT_PNG_EXTS = new Set(["png"]);

export interface PhotoCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface PhotoCraftInfo {
  width: number;
  height: number;
  mode: string;
  depth: number;
  resolution: number;
  layerCount: number;
  layerNames: string[];
}

export function parsePhotoCraftInfo(raw: string): PhotoCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown, fb = 0): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fb;
  const layers = Array.isArray(parsed.layers) ? parsed.layers : [];
  const layerNames = layers
    .map((l) => ((l ?? {}) as Record<string, unknown>).name)
    .filter((n): n is string => typeof n === "string" && n.length > 0);
  return {
    width: Math.floor(asNum(parsed.width)),
    height: Math.floor(asNum(parsed.height)),
    mode: typeof parsed.mode === "string" ? parsed.mode : "RGB",
    depth: Math.floor(asNum(parsed.depth, 8)),
    resolution: asNum(parsed.resolution, 72),
    layerCount: layers.length,
    layerNames,
  };
}

export function formatPhotoCraftSummary(info: PhotoCraftInfo): string {
  const lines = [
    `Size: ${info.width} × ${info.height} px`,
    `Mode: ${info.mode} · ${info.depth}-bit · ${Math.round(info.resolution)} DPI`,
    `Layers (${info.layerCount}): ${info.layerNames.join(", ") || "(none)"}`,
  ];
  return lines.join("\n");
}

export class PhotoCraftAdapter implements CraftAdapter {
  readonly id = "photocraft" as const;
  readonly label = "PhotoCraft";
  readonly extensions = PHOTOCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(30);
  private readonly configProvider: PhotoCraftConfigProvider;

  constructor(
    configProvider: PhotoCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverPhotoCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "photocraft-cli not found. Install PhotoCraft or set photocraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverPhotoCraftCli(this.configProvider.getCliPath());
    const appPath = discoverPhotoCraftApp(this.configProvider.getAppPath());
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
    const summary = parsePhotoCraftInfo(stdout);

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: 1,
      // Store width/height in words/paragraphs for compact meta strip display
      words: summary.width,
      paragraphs: summary.height,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const cacheKey = {
      path: req.path,
      mtimeMs: stats.mtimeMs,
      size: stats.size,
      page: 1,
      scale: 1,
      markup: false,
    };

    const cached = this.cache.get(cacheKey);
    if (cached) {
      return {
        page: 1,
        totalPages: 1,
        mimeType: "image/png",
        base64: cached.toString("base64"),
        mtimeMs: stats.mtimeMs,
        cached: true,
        markup: false,
      };
    }

    const ext = getExtension(req.path);
    let bytes: Buffer;
    if (DIRECT_PNG_EXTS.has(ext)) {
      bytes = await readFile(req.path);
    } else {
      const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-photo-"));
      try {
        const outPng = join(tempDir, "preview.png");
        await execBinary(cli, ["convert", req.path, outPng], { timeoutMs: 45_000 });
        bytes = await readFile(outPng);
      } finally {
        await rm(tempDir, { recursive: true, force: true }).catch(() => {});
      }
    }

    if (bytes.length === 0) {
      throw new Error("PhotoCraft CLI produced an empty preview image.");
    }

    this.cache.set(cacheKey, bytes);

    return {
      page: 1,
      totalPages: 1,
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
    const summary = parsePhotoCraftInfo(stdout);
    return { text: formatPhotoCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for image files. Click Open in PhotoCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverPhotoCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "photocraft.exe not found. Install PhotoCraft or set photocraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
