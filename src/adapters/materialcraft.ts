import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  MATERIALCRAFT_EXTENSIONS,
  discoverMaterialCraftApp,
  discoverMaterialCraftCli,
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

export const MATERIALCRAFT_SCENES = ["material_ball", "sphere", "rounded_cube", "torus"] as const;

export function materialCraftSceneForPage(page: number): (typeof MATERIALCRAFT_SCENES)[number] {
  const idx = Math.min(MATERIALCRAFT_SCENES.length - 1, Math.max(0, Math.floor(page) - 1));
  return MATERIALCRAFT_SCENES[idx] ?? "material_ball";
}

export interface MaterialCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface MaterialCraftInfo {
  name: string;
  cookMs: number;
  graphNames: string[];
  documentCount: number;
}

export function parseMaterialCraftInfo(raw: string): MaterialCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;

  const docs = Array.isArray(parsed.documents) ? parsed.documents : [];
  const activeDoc =
    (docs.find((d) => ((d ?? {}) as Record<string, unknown>).active === true) as
      | Record<string, unknown>
      | undefined) ?? ((docs[0] ?? {}) as Record<string, unknown>);

  const graphNames: string[] = [];
  for (const doc of docs) {
    const graphs = Array.isArray((doc as Record<string, unknown>)?.graphs)
      ? ((doc as Record<string, unknown>).graphs as unknown[])
      : [];
    for (const g of graphs) {
      const name = ((g ?? {}) as Record<string, unknown>).name;
      if (typeof name === "string" && name.length > 0 && !graphNames.includes(name)) {
        graphNames.push(name);
      }
    }
  }

  return {
    name: typeof activeDoc.name === "string" ? activeDoc.name : typeof parsed.name === "string" ? parsed.name : "",
    cookMs: asNum(parsed.cookMs),
    graphNames,
    documentCount: docs.length,
  };
}

export function formatMaterialCraftSummary(info: MaterialCraftInfo): string {
  const lines: string[] = [];
  if (info.name) lines.push(`Material: ${info.name}`);
  lines.push(`Documents: ${info.documentCount} · Graphs: ${info.graphNames.length}`);
  if (info.graphNames.length > 0) {
    lines.push(`Graph list: ${info.graphNames.join(", ")}`);
  }
  if (info.cookMs > 0) {
    lines.push(`Cook time: ${info.cookMs.toFixed(1)} ms`);
  }
  lines.push("Scenes (← / →): 1 = material_ball, 2 = sphere, 3 = rounded_cube, 4 = torus");
  return lines.join("\n");
}

export class MaterialCraftAdapter implements CraftAdapter {
  readonly id = "materialcraft" as const;
  readonly label = "MaterialCraft";
  readonly extensions = MATERIALCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(30);
  private readonly configProvider: MaterialCraftConfigProvider;

  constructor(
    configProvider: MaterialCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverMaterialCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "materialcraft-cli not found. Install MaterialCraft or set materialcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverMaterialCraftCli(this.configProvider.getCliPath());
    const appPath = discoverMaterialCraftApp(this.configProvider.getAppPath());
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

    let graphCount = 0;
    let docCount = 0;
    try {
      const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 30_000 });
      const summary = parseMaterialCraftInfo(stdout);
      graphCount = summary.graphNames.length;
      docCount = summary.documentCount;
    } catch {
      // Fallback to basic metadata
    }

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: MATERIALCRAFT_SCENES.length,
      words: graphCount,
      paragraphs: docCount,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const totalPages = MATERIALCRAFT_SCENES.length;
    const clampedPage = Math.min(totalPages, Math.max(1, Math.floor(req.page || 1)));
    const scene = materialCraftSceneForPage(clampedPage);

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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-mat-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, `${scene}.png`);
      await execBinary(
        cli,
        ["render", req.path, outPng, "--size", "800x500", "--view", "3d", "--scene", scene],
        { timeoutMs: 60_000 },
      );
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("MaterialCraft CLI produced an empty preview image.");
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
    const summary = parseMaterialCraftInfo(stdout);
    return { text: formatMaterialCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for MaterialCraft files. Click Open in MaterialCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverMaterialCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "materialcraft.exe not found. Install MaterialCraft or set materialcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
