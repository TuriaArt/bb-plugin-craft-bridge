import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  FIGCRAFT_EXTENSIONS,
  discoverFigCraftApp,
  discoverFigCraftCli,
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

export interface FigCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface FigCraftPageSummary {
  name: string;
  nodes: number;
  frames: number;
}

export interface FigCraftInfo {
  name: string;
  totalNodes: number;
  styles: number;
  variables: number;
  images: number;
  pages: FigCraftPageSummary[];
  missingFonts: string[];
  notes: string[];
}

export function parseFigCraftInfo(raw: string): FigCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown, fb = 0): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fb;

  const pagesArr = Array.isArray(parsed.pages) ? parsed.pages : [];
  const pages: FigCraftPageSummary[] = pagesArr.map((p, idx) => {
    const obj = (p ?? {}) as Record<string, unknown>;
    const framesArr = Array.isArray(obj.frames) ? obj.frames : [];
    return {
      name: typeof obj.name === "string" && obj.name ? obj.name : `Page ${idx + 1}`,
      nodes: Math.floor(asNum(obj.nodes)),
      frames: framesArr.length,
    };
  });

  const missingFonts = Array.isArray(parsed.missingFonts)
    ? parsed.missingFonts.filter((f): f is string => typeof f === "string" && f.length > 0)
    : [];
  const notes = Array.isArray(parsed.notes)
    ? parsed.notes.filter((n): n is string => typeof n === "string" && n.length > 0)
    : [];

  return {
    name: typeof parsed.name === "string" ? parsed.name : "",
    totalNodes: Math.floor(asNum(parsed.nodes)),
    styles: Math.floor(asNum(parsed.styles)),
    variables: Math.floor(asNum(parsed.variables)),
    images: Math.floor(asNum(parsed.images)),
    pages,
    missingFonts,
    notes,
  };
}

export function formatFigCraftSummary(info: FigCraftInfo): string {
  const lines: string[] = [];
  if (info.name) lines.push(`File: ${info.name}`);
  lines.push(
    `Pages: ${info.pages.length || 1} · Nodes: ${info.totalNodes} · Styles: ${info.styles} · Variables: ${info.variables} · Images: ${info.images}`,
  );
  if (info.pages.length > 0) {
    lines.push("Pages list:");
    for (const p of info.pages) {
      lines.push(`  - ${p.name} (${p.frames} frames, ${p.nodes} nodes)`);
    }
  }
  if (info.missingFonts.length > 0) {
    lines.push(`Missing fonts: ${info.missingFonts.join(", ")}`);
  }
  if (info.notes.length > 0) {
    lines.push(`Notes: ${info.notes.join("; ")}`);
  }
  return lines.join("\n");
}

export class FigCraftAdapter implements CraftAdapter {
  readonly id = "figcraft" as const;
  readonly label = "FigCraft";
  readonly extensions = FIGCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(30);
  private readonly configProvider: FigCraftConfigProvider;

  constructor(
    configProvider: FigCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverFigCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "figcraft-cli not found. Install FigCraft or set figcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverFigCraftCli(this.configProvider.getCliPath());
    const appPath = discoverFigCraftApp(this.configProvider.getAppPath());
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

    const { stdout } = await execBinary(cli, ["info", "--json", filePath], { timeoutMs: 30_000 });
    const summary = parseFigCraftInfo(stdout);

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: Math.max(1, summary.pages.length),
      words: summary.totalNodes,
      paragraphs: summary.styles,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const infoRes = await execBinary(cli, ["info", "--json", req.path], { timeoutMs: 30_000 });
    const summary = parseFigCraftInfo(infoRes.stdout);
    const totalPages = Math.max(1, summary.pages.length);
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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-fig-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, "preview.png");
      const args = ["render", "--out", outPng, "--scale", String(clampedScale)];
      const pageEntry = summary.pages[clampedPage - 1];
      if (totalPages > 1 && pageEntry?.name) {
        args.push("--page", pageEntry.name);
      }
      args.push(req.path);
      await execBinary(cli, args, { timeoutMs: 45_000 });
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("FigCraft CLI produced an empty preview image.");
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
    const { stdout } = await execBinary(cli, ["info", "--json", filePath], { timeoutMs: 30_000 });
    const summary = parseFigCraftInfo(stdout);
    return { text: formatFigCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for FigCraft files. Click Open in FigCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverFigCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "figcraft.exe not found. Install FigCraft or set figcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
