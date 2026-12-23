import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  DESIGNCRAFT_EXTENSIONS,
  discoverDesignCraftApp,
  discoverDesignCraftCli,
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

export interface DesignCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface DesignCraftInfo {
  pageCount: number;
  pageWidth: number;
  pageHeight: number;
  intent: string;
  facingPages: boolean;
  layerNames: string[];
  paragraphStyleCount: number;
  characterStyleCount: number;
  spreadCount: number;
}

export function parseDesignCraftInspect(raw: string): DesignCraftInfo {
  const firstLine = raw.trim().split(/\r?\n/)[0] ?? "{}";
  const parsed = JSON.parse(firstLine) as Record<string, unknown>;
  const asNum = (v: unknown, fb = 0): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fb;
  const settings =
    parsed.settings && typeof parsed.settings === "object"
      ? (parsed.settings as Record<string, unknown>)
      : {};
  const layers = Array.isArray(parsed.layers) ? parsed.layers : [];
  const layerNames = layers
    .map((l) => ((l ?? {}) as Record<string, unknown>).name)
    .filter((n): n is string => typeof n === "string" && n.length > 0);
  const paragraphStyles = Array.isArray(parsed.paragraphStyles) ? parsed.paragraphStyles : [];
  const characterStyles = Array.isArray(parsed.characterStyles) ? parsed.characterStyles : [];
  const spreads = Array.isArray(parsed.spreads) ? parsed.spreads : [];

  return {
    pageCount: Math.max(1, Math.floor(asNum(parsed.pageCount, 1))),
    pageWidth: Math.round(asNum(settings.pageWidth)),
    pageHeight: Math.round(asNum(settings.pageHeight)),
    intent: typeof settings.intent === "string" ? settings.intent : "print",
    facingPages: settings.facingPages === true,
    layerNames,
    paragraphStyleCount: paragraphStyles.length,
    characterStyleCount: characterStyles.length,
    spreadCount: spreads.length,
  };
}

export function formatDesignCraftSummary(info: DesignCraftInfo): string {
  const lines: string[] = [
    `Pages: ${info.pageCount} (Spreads: ${info.spreadCount})`,
    `Page size: ${info.pageWidth} × ${info.pageHeight} pt · Intent: ${info.intent}${info.facingPages ? " · Facing pages" : ""}`,
    `Layers (${info.layerNames.length}): ${info.layerNames.join(", ") || "(none)"}`,
    `Styles: ${info.paragraphStyleCount} paragraph · ${info.characterStyleCount} character`,
  ];
  return lines.join("\n");
}

export class DesignCraftAdapter implements CraftAdapter {
  readonly id = "designcraft" as const;
  readonly label = "DesignCraft";
  readonly extensions = DESIGNCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(30);
  private readonly configProvider: DesignCraftConfigProvider;

  constructor(
    configProvider: DesignCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverDesignCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "designcraft-cli not found. Install DesignCraft or set designcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverDesignCraftCli(this.configProvider.getCliPath());
    const appPath = discoverDesignCraftApp(this.configProvider.getAppPath());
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

    const { stdout } = await execBinary(
      cli,
      ["run", "--in", filePath, "--cmd", "document.inspect"],
      { timeoutMs: 30_000 },
    );
    const summary = parseDesignCraftInspect(stdout);

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: summary.pageCount,
      words: summary.paragraphStyleCount,
      paragraphs: summary.layerNames.length,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const infoRes = await execBinary(
      cli,
      ["run", "--in", req.path, "--cmd", "document.inspect"],
      { timeoutMs: 30_000 },
    );
    const summary = parseDesignCraftInspect(infoRes.stdout);
    const totalPages = Math.max(1, summary.pageCount);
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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-design-"));
    let bytes: Buffer;
    try {
      const outPng = join(tempDir, "preview.png");
      await execBinary(
        cli,
        [
          "run",
          "--in",
          req.path,
          "--page",
          String(clampedPage - 1),
          "--scale",
          String(clampedScale),
          "--export",
          outPng,
        ],
        { timeoutMs: 45_000 },
      );
      bytes = await readFile(outPng);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }

    if (bytes.length === 0) {
      throw new Error("DesignCraft CLI produced an empty preview image.");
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
    const { stdout } = await execBinary(
      cli,
      ["run", "--in", filePath, "--cmd", "document.inspect"],
      { timeoutMs: 30_000 },
    );
    const summary = parseDesignCraftInspect(stdout);
    return { text: formatDesignCraftSummary(summary), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for DesignCraft files. Click Open in DesignCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverDesignCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "designcraft.exe not found. Install DesignCraft or set designcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
