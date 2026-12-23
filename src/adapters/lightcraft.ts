import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  LIGHTCRAFT_EXTENSIONS,
  discoverLightCraftApp,
  discoverLightCraftCli,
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

export interface LightCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface LightCraftRenderMeta {
  width: number;
  height: number;
  ms: number;
  sidecars: string[];
}

export function parseLightCraftRenderOutput(raw: string): LightCraftRenderMeta {
  const lines = raw.trim().split(/\r?\n/).reverse();
  const jsonLine = lines.find((l) => l.trim().startsWith("{")) ?? "{}";
  const parsed = JSON.parse(jsonLine) as Record<string, unknown>;
  const asNum = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;
  return {
    width: Math.floor(asNum(parsed.width)),
    height: Math.floor(asNum(parsed.height)),
    ms: asNum(parsed.ms),
    sidecars: Array.isArray(parsed.sidecars)
      ? parsed.sidecars.filter((s): s is string => typeof s === "string" && s.length > 0)
      : [],
  };
}

export function formatLightCraftSummary(
  name: string,
  ext: string,
  size: number,
  meta?: LightCraftRenderMeta,
): string {
  const lines = [
    `File: ${name}`,
    `Format: ${ext.toUpperCase()} · Size: ${(size / 1024).toFixed(1)} KB`,
  ];
  if (meta && meta.width > 0 && meta.height > 0) {
    lines.push(`Developed preview: ${meta.width} × ${meta.height} px`);
  }
  if (meta && meta.sidecars.length > 0) {
    lines.push(`Sidecars: ${meta.sidecars.join(", ")}`);
  }
  return lines.join("\n");
}

export class LightCraftAdapter implements CraftAdapter {
  readonly id = "lightcraft" as const;
  readonly label = "LightCraft";
  readonly extensions = LIGHTCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(20);
  private readonly lastMeta = new Map<string, LightCraftRenderMeta>();
  private readonly configProvider: LightCraftConfigProvider;

  constructor(
    configProvider: LightCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverLightCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "lightcraft-cli not found. Install LightCraft or set lightcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverLightCraftCli(this.configProvider.getCliPath());
    const appPath = discoverLightCraftApp(this.configProvider.getAppPath());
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
    const stats = await stat(filePath);
    if (!stats.isFile()) {
      throw new Error(`Not a regular file: ${filePath}`);
    }
    const meta = this.lastMeta.get(filePath);
    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: 1,
      words: meta?.width ?? 0,
      paragraphs: meta?.height ?? 0,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const ext = getExtension(req.path);
    if (ext === "lcpreset") {
      throw new Error("Presets (.lcpreset) have no image preview. Click Open in LightCraft.");
    }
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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-light-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, "preview.png");
      const { stdout } = await execBinary(
        cli,
        ["render", req.path, "-o", outPng, "--size", "1600"],
        { timeoutMs: 60_000 },
      );
      try {
        this.lastMeta.set(req.path, parseLightCraftRenderOutput(stdout));
      } catch {
        // Metadata parsing is best-effort
      }
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("LightCraft CLI produced an empty preview image.");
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
    const stats = await stat(filePath);
    const ext = getExtension(filePath);
    if (ext === "lcpreset") {
      const raw = await readFile(filePath, "utf8");
      return { text: raw, mtimeMs: stats.mtimeMs };
    }
    const meta = this.lastMeta.get(filePath);
    return {
      text: formatLightCraftSummary(basename(filePath), ext, stats.size, meta),
      mtimeMs: stats.mtimeMs,
    };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for RAW photos. Click Open in LightCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverLightCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "lightcraft.exe not found. Install LightCraft or set lightcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
