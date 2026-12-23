import { constants } from "node:fs";
import { access, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  DECKCRAFT_EXTENSIONS,
  discoverDeckCraftApp,
  discoverDeckCraftCli,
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
import { countLiteralOccurrences } from "./wordcraft.ts";

export interface DeckCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface DeckSlideSummary {
  index: number;
  title: string;
  layout: string;
  notes: string;
  shapes: number;
}

export function parseDeckCraftInfo(raw: string): {
  slides: DeckSlideSummary[];
  slideCount: number;
} {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const rawSlides = Array.isArray(parsed.slides) ? parsed.slides : [];
  const slides: DeckSlideSummary[] = rawSlides.map((item, idx) => {
    const rec = (item ?? {}) as Record<string, unknown>;
    return {
      index: typeof rec.index === "number" ? rec.index : idx,
      title: typeof rec.title === "string" ? rec.title : "",
      layout: typeof rec.layout === "string" ? rec.layout : "",
      notes: typeof rec.notes === "string" ? rec.notes : "",
      shapes: typeof rec.shapes === "number" && Number.isFinite(rec.shapes) ? rec.shapes : 0,
    };
  });
  return {
    slides,
    slideCount: Math.max(1, slides.length),
  };
}

export function formatDeckOutline(slides: DeckSlideSummary[]): string {
  if (slides.length === 0) return "";
  return slides
    .map((s, idx) => {
      const heading = `Slide ${idx + 1}${s.title ? `: ${s.title}` : ""}`;
      const meta = s.layout ? `(${s.layout})` : "";
      const notes = s.notes.trim() ? `\nNotes: ${s.notes.trim()}` : "";
      return `${heading}${meta ? ` ${meta}` : ""}${notes}`;
    })
    .join("\n\n---\n\n");
}

export class DeckCraftAdapter implements CraftAdapter {
  readonly id = "deckcraft" as const;
  readonly label = "DeckCraft";
  readonly extensions = DECKCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(40);
  private readonly configProvider: DeckCraftConfigProvider;

  constructor(
    configProvider: DeckCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverDeckCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "deckcraft-cli not found. Install DeckCraft or set deckcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverDeckCraftCli(this.configProvider.getCliPath());
    const appPath = discoverDeckCraftApp(this.configProvider.getAppPath());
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

    const { stdout } = await execBinary(cli, ["info", filePath], {
      timeoutMs: 30_000,
    });
    const { slides, slideCount } = parseDeckCraftInfo(stdout);
    const totalShapes = slides.reduce((sum, s) => sum + s.shapes, 0);

    let readOnly = false;
    try {
      await access(filePath, constants.W_OK);
    } catch {
      readOnly = true;
    }

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: slideCount,
      words: totalShapes,
      paragraphs: slides.length,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const info = await this.getInfo(req.path);
    const page = Math.min(Math.max(1, Math.floor(req.page)), info.pages);
    const slideIndex = page - 1;
    const scale = Math.min(Math.max(0.5, req.scale), 3);

    const cacheKey = {
      path: req.path,
      mtimeMs: info.mtimeMs,
      size: info.size,
      page,
      scale,
      markup: false,
    };

    const cached = this.cache.get(cacheKey);
    if (cached) {
      return {
        page,
        totalPages: info.pages,
        mimeType: "image/png",
        base64: cached.toString("base64"),
        mtimeMs: info.mtimeMs,
        cached: true,
        markup: false,
      };
    }

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-deck-"));
    try {
      const outPng = join(tempDir, "slide.png");
      await execBinary(
        cli,
        ["render", req.path, "--slide", String(slideIndex), "--scale", String(scale), outPng],
        { timeoutMs: 45_000 },
      );

      const bytes = await readFile(outPng);
      if (bytes.length === 0) {
        throw new Error("DeckCraft CLI produced an empty slide image.");
      }

      this.cache.set(cacheKey, bytes);

      return {
        page,
        totalPages: info.pages,
        mimeType: "image/png",
        base64: bytes.toString("base64"),
        mtimeMs: info.mtimeMs,
        cached: false,
        markup: false,
      };
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  async getText(filePath: string): Promise<{ text: string; mtimeMs: number }> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    const { stdout } = await execBinary(cli, ["info", filePath], {
      timeoutMs: 30_000,
    });
    const { slides } = parseDeckCraftInfo(stdout);
    return { text: formatDeckOutline(slides), mtimeMs: stats.mtimeMs };
  }

  async findMatches(req: TextFindRequest): Promise<{ matches: number }> {
    if (!req.find) return { matches: 0 };
    const { text } = await this.getText(req.path);
    return {
      matches: countLiteralOccurrences(
        text,
        req.find,
        req.matchCase === true,
        req.wholeWord === true,
      ),
    };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error(
      "Inline text editing is not supported for presentations. Click Open in DeckCraft to edit slides.",
    );
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverDeckCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "deckcraft.exe not found. Install DeckCraft or set deckcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
