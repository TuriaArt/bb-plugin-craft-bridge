import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  SOLIDCRAFT_EXTENSIONS,
  discoverSolidCraftApp,
  discoverSolidCraftCli,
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

export const SOLIDCRAFT_VIEWS = ["iso", "front", "top", "right"] as const;

export function solidCraftViewForPage(page: number): (typeof SOLIDCRAFT_VIEWS)[number] {
  const idx = Math.min(SOLIDCRAFT_VIEWS.length - 1, Math.max(0, Math.floor(page) - 1));
  return SOLIDCRAFT_VIEWS[idx] ?? "iso";
}

export interface SolidCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface SolidCraftInfo {
  bodyCount: number;
  bodyNames: string[];
  volumeMm3: number;
  areaMm2: number;
  massG: number;
  faces: number;
  edges: number;
  vertices: number;
  featureCount: number;
}

export function parseSolidCraftEval(raw: string): SolidCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;

  const bodies = Array.isArray(parsed.bodies) ? parsed.bodies : [];
  const bodyNames = bodies
    .map((b) => ((b ?? {}) as Record<string, unknown>).name)
    .filter((n): n is string => typeof n === "string" && n.length > 0);
  const total =
    parsed.total && typeof parsed.total === "object"
      ? (parsed.total as Record<string, unknown>)
      : {};
  const timeline = Array.isArray(parsed.timeline) ? parsed.timeline : [];

  return {
    bodyCount: Math.floor(asNum(parsed.body_count)) || bodies.length,
    bodyNames,
    volumeMm3: asNum(total.volume_mm3),
    areaMm2: asNum(total.area_mm2),
    massG: asNum(total.mass_g),
    faces: Math.floor(asNum(total.faces)),
    edges: Math.floor(asNum(total.edges)),
    vertices: Math.floor(asNum(total.vertices)),
    featureCount: timeline.length,
  };
}

export function formatSolidCraftSummary(info: SolidCraftInfo): string {
  const lines = [
    `Bodies (${info.bodyCount}): ${info.bodyNames.join(", ") || "(none)"}`,
    `Volume: ${info.volumeMm3.toFixed(1)} mm³ · Surface: ${info.areaMm2.toFixed(1)} mm²`,
    `Mass: ${info.massG.toFixed(2)} g · Features: ${info.featureCount}`,
    `Topology: ${info.faces} faces · ${info.edges} edges · ${info.vertices} vertices`,
    `Views (← / →): 1 = iso, 2 = front, 3 = top, 4 = right`,
  ];
  return lines.join("\n");
}

export class SolidCraftAdapter implements CraftAdapter {
  readonly id = "solidcraft" as const;
  readonly label = "SolidCraft";
  readonly extensions = SOLIDCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(30);
  private readonly configProvider: SolidCraftConfigProvider;

  constructor(
    configProvider: SolidCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverSolidCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "solidcraft-cli not found. Install SolidCraft or set solidcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverSolidCraftCli(this.configProvider.getCliPath());
    const appPath = discoverSolidCraftApp(this.configProvider.getAppPath());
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

    let bodyCount = 0;
    let featureCount = 0;
    try {
      const { stdout } = await execBinary(cli, ["eval", "--in", filePath], { timeoutMs: 30_000 });
      const summary = parseSolidCraftEval(stdout);
      bodyCount = summary.bodyCount;
      featureCount = summary.featureCount;
    } catch {
      // Fallback to basic metadata for mesh formats if eval rejects them
    }

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: SOLIDCRAFT_VIEWS.length,
      words: bodyCount,
      paragraphs: featureCount,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const totalPages = SOLIDCRAFT_VIEWS.length;
    const clampedPage = Math.min(totalPages, Math.max(1, Math.floor(req.page || 1)));
    const view = solidCraftViewForPage(clampedPage);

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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-solid-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, `${view}.png`);
      await execBinary(
        cli,
        ["snapshot", "--in", req.path, "--out", outPng, "--view", view, "--width", "960", "--height", "600"],
        { timeoutMs: 60_000 },
      );
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("SolidCraft CLI produced an empty 3D snapshot.");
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
    const { stdout } = await execBinary(cli, ["eval", "--in", filePath], { timeoutMs: 30_000 });
    const summary = parseSolidCraftEval(stdout);
    return { text: formatSolidCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for 3D CAD models. Click Open in SolidCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverSolidCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "solidcraft.exe not found. Install SolidCraft or set solidcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
