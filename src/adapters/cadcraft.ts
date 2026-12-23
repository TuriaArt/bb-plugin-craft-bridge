import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  CADCRAFT_EXTENSIONS,
  discoverCadCraftApp,
  discoverCadCraftCli,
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

export interface CadCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface CadCraftInfo {
  title: string;
  space: string;
  entityCount: number;
  counts: Record<string, number>;
  layerNames: string[];
  layouts: string[];
}

export function parseCadCraftInfo(raw: string): CadCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown, fb = 0): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fb;

  const counts: Record<string, number> = {};
  if (parsed.counts && typeof parsed.counts === "object") {
    for (const [k, v] of Object.entries(parsed.counts as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v)) counts[k] = v;
    }
  }

  const layersArr = Array.isArray(parsed.layers) ? parsed.layers : [];
  const layerNames = layersArr
    .map((l) => ((l ?? {}) as Record<string, unknown>).name)
    .filter((n): n is string => typeof n === "string" && n.length > 0);

  const layouts = Array.isArray(parsed.layouts)
    ? parsed.layouts.filter((l): l is string => typeof l === "string" && l.length > 0)
    : [];

  return {
    title: typeof parsed.title === "string" ? parsed.title : "",
    space: typeof parsed.space === "string" ? parsed.space : "Model",
    entityCount: Math.floor(asNum(parsed.entityCount)),
    counts,
    layerNames,
    layouts,
  };
}

export function formatCadCraftSummary(info: CadCraftInfo): string {
  const lines: string[] = [
    `Space: ${info.space} · Entities: ${info.entityCount}`,
    `Layers (${info.layerNames.length}): ${info.layerNames.join(", ") || "(none)"}`,
  ];
  const countEntries = Object.entries(info.counts).map(([k, v]) => `${k}: ${v}`);
  if (countEntries.length > 0) {
    lines.push(`Objects: ${countEntries.join(", ")}`);
  }
  if (info.layouts.length > 0) {
    lines.push(`Layouts: ${info.layouts.join(", ")}`);
  }
  return lines.join("\n");
}

export class CadCraftAdapter implements CraftAdapter {
  readonly id = "cadcraft" as const;
  readonly label = "CADCraft";
  readonly extensions = CADCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(30);
  private readonly configProvider: CadCraftConfigProvider;

  constructor(
    configProvider: CadCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverCadCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "cadcraft-cli not found. Install CADCraft or set cadcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverCadCraftCli(this.configProvider.getCliPath());
    const appPath = discoverCadCraftApp(this.configProvider.getAppPath());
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
    const summary = parseCadCraftInfo(stdout);

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: 1,
      words: summary.entityCount,
      paragraphs: summary.layerNames.length,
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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-cad-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, "preview.png");
      await execBinary(cli, ["convert", req.path, outPng], { timeoutMs: 45_000 });
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("CADCraft CLI produced an empty preview image.");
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
    const summary = parseCadCraftInfo(stdout);
    return { text: formatCadCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for CAD drawings. Click Open in CADCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverCadCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "cadcraft.exe not found. Install CADCraft or set cadcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
