import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  EFFECTCRAFT_EXTENSIONS,
  discoverEffectCraftApp,
  discoverEffectCraftCli,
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

const KEYFRAME_COUNT = 5;

export interface EffectCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface EffectCraftInfo {
  compName: string;
  width: number;
  height: number;
  frameRate: number;
  duration: number;
  layerNames: string[];
  compCount: number;
  itemCount: number;
  bitDepth: string;
}

export function parseEffectCraftInfo(raw: string): EffectCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown, fb = 0): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fb;

  const active =
    parsed.activeComp && typeof parsed.activeComp === "object"
      ? (parsed.activeComp as Record<string, unknown>)
      : {};
  const project =
    parsed.project && typeof parsed.project === "object"
      ? (parsed.project as Record<string, unknown>)
      : {};

  const layers = Array.isArray(active.layers) ? active.layers : [];
  const layerNames = layers
    .map((l) => {
      const obj = (l ?? {}) as Record<string, unknown>;
      const name = typeof obj.name === "string" ? obj.name : "";
      const type = typeof obj.type === "string" ? obj.type : "";
      return name ? (type ? `${name} (${type})` : name) : "";
    })
    .filter((s) => s.length > 0);

  const items = Array.isArray(project.items) ? project.items : [];
  const compCount = items.filter(
    (it) => ((it ?? {}) as Record<string, unknown>).type === "Composition",
  ).length;

  return {
    compName: typeof active.name === "string" ? active.name : "Composition",
    width: Math.floor(asNum(active.width)),
    height: Math.floor(asNum(active.height)),
    frameRate: Math.round(asNum(active.frameRate) * 100) / 100,
    duration: asNum(active.duration),
    layerNames,
    compCount,
    itemCount: items.length,
    bitDepth: typeof project.bitDepth === "string" ? project.bitDepth : "8 bpc",
  };
}

export function formatEffectCraftSummary(info: EffectCraftInfo): string {
  const lines: string[] = [
    `Active comp: ${info.compName}`,
    `Size: ${info.width} × ${info.height} px · ${info.frameRate} fps · ${info.duration.toFixed(2)} s · ${info.bitDepth}`,
    `Project: ${info.compCount} comps · ${info.itemCount} items`,
    `Layers (${info.layerNames.length}):`,
  ];
  for (const name of info.layerNames) {
    lines.push(`  - ${name}`);
  }
  return lines.join("\n");
}

export class EffectCraftAdapter implements CraftAdapter {
  readonly id = "effectcraft" as const;
  readonly label = "EffectCraft";
  readonly extensions = EFFECTCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(30);
  private readonly configProvider: EffectCraftConfigProvider;

  constructor(
    configProvider: EffectCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverEffectCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "effectcraft-cli not found. Install EffectCraft or set effectcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverEffectCraftCli(this.configProvider.getCliPath());
    const appPath = discoverEffectCraftApp(this.configProvider.getAppPath());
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

    const { stdout } = await execBinary(cli, ["--project", filePath, "info", "--json"], {
      timeoutMs: 30_000,
    });
    const summary = parseEffectCraftInfo(stdout);
    const totalPages = summary.duration > 0 ? KEYFRAME_COUNT : 1;

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: totalPages,
      words: summary.layerNames.length,
      paragraphs: summary.compCount,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const infoRes = await execBinary(cli, ["--project", req.path, "info", "--json"], {
      timeoutMs: 30_000,
    });
    const summary = parseEffectCraftInfo(infoRes.stdout);
    const totalPages = summary.duration > 0 ? KEYFRAME_COUNT : 1;
    const clampedPage = Math.min(totalPages, Math.max(1, Math.floor(req.page || 1)));
    const clampedScale = Math.min(1, Math.max(0.25, (req.scale || 1) * 0.5));

    const timeSec =
      summary.duration > 0
        ? Math.min(summary.duration * 0.95, (summary.duration * clampedPage) / (totalPages + 1))
        : 0;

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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-effect-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, "frame.png");
      await execBinary(
        cli,
        [
          "--project",
          req.path,
          "render-frame",
          "--time",
          timeSec.toFixed(2),
          "--scale",
          String(clampedScale),
          "--out",
          outPng,
        ],
        { timeoutMs: 45_000 },
      );
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("EffectCraft CLI produced an empty preview frame.");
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
    const { stdout } = await execBinary(cli, ["--project", filePath, "info", "--json"], {
      timeoutMs: 30_000,
    });
    const summary = parseEffectCraftInfo(stdout);
    return { text: formatEffectCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for EffectCraft projects. Click Open in EffectCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverEffectCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "effectcraft.exe not found. Install EffectCraft or set effectcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
