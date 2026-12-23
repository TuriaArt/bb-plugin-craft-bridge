import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  TEXTURECRAFT_EXTENSIONS,
  discoverTextureCraftApp,
  discoverTextureCraftCli,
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

export const TEXTURECRAFT_VIEWS = ["3d", "uv", "2d"] as const;

export function textureCraftViewForPage(page: number): (typeof TEXTURECRAFT_VIEWS)[number] {
  const idx = Math.min(TEXTURECRAFT_VIEWS.length - 1, Math.max(0, Math.floor(page) - 1));
  return TEXTURECRAFT_VIEWS[idx] ?? "3d";
}

export interface TextureCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface TextureCraftInfo {
  textureSetCount: number;
  textureSetNames: string[];
  layerCount: number;
  triangles: number;
}

export function parseTextureCraftInfo(raw: string): TextureCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;

  const sets = Array.isArray(parsed.textureSets) ? parsed.textureSets : [];
  const textureSetNames = sets
    .map((s) => ((s ?? {}) as Record<string, unknown>).name)
    .filter((n): n is string => typeof n === "string" && n.length > 0);
  let layerCount = 0;
  for (const s of sets) {
    const layers = (s as Record<string, unknown>)?.layers;
    if (Array.isArray(layers)) layerCount += layers.length;
  }

  const mesh =
    parsed.mesh && typeof parsed.mesh === "object"
      ? (parsed.mesh as Record<string, unknown>)
      : {};
  const triangles = Math.floor(asNum(parsed.triangles) || asNum(mesh.triangles));

  return {
    textureSetCount: sets.length,
    textureSetNames,
    layerCount,
    triangles,
  };
}

export function formatTextureCraftSummary(info: TextureCraftInfo): string {
  const lines = [
    `Texture sets (${info.textureSetCount}): ${info.textureSetNames.join(", ") || "(none)"}`,
    `Layers: ${info.layerCount}${info.triangles > 0 ? ` · Triangles: ${info.triangles}` : ""}`,
    "Views (← / →): 1 = 3D viewport, 2 = UV layout, 3 = 2D texture",
  ];
  return lines.join("\n");
}

export class TextureCraftAdapter implements CraftAdapter {
  readonly id = "texturecraft" as const;
  readonly label = "TextureCraft";
  readonly extensions = TEXTURECRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(20);
  private readonly configProvider: TextureCraftConfigProvider;

  constructor(
    configProvider: TextureCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverTextureCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "texturecraft-cli not found. Install TextureCraft or set texturecraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverTextureCraftCli(this.configProvider.getCliPath());
    const appPath = discoverTextureCraftApp(this.configProvider.getAppPath());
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

    let setCount = 0;
    let layerCount = 0;
    try {
      const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 30_000 });
      const summary = parseTextureCraftInfo(stdout);
      setCount = summary.textureSetCount;
      layerCount = summary.layerCount;
    } catch {
      // Fallback to basic metadata
    }

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: TEXTURECRAFT_VIEWS.length,
      words: setCount,
      paragraphs: layerCount,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const totalPages = TEXTURECRAFT_VIEWS.length;
    const clampedPage = Math.min(totalPages, Math.max(1, Math.floor(req.page || 1)));
    const view = textureCraftViewForPage(clampedPage);

    const cacheKey = {
      path: req.path,
      mtimeMs: stats.mtimeMs,
      size: stats.size,
      page: clampedPage,
      scale: 1,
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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-tex-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, `${view}.png`);
      await execBinary(
        cli,
        ["render", req.path, outPng, "--size", "800x500", "--view", view],
        { timeoutMs: 60_000 },
      );
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("TextureCraft CLI produced an empty preview image.");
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
    const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 30_000 });
    const summary = parseTextureCraftInfo(stdout);
    return { text: formatTextureCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for TextureCraft files. Click Open in TextureCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverTextureCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "texturecraft.exe not found. Install TextureCraft or set texturecraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
