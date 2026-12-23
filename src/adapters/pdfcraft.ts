import { constants } from "node:fs";
import { access, mkdtemp, readFile, rename, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  PDFCRAFT_EXTENSIONS,
  buildAtomicTempPath,
  discoverPdfCraftApp,
  discoverPdfCraftCli,
} from "../core/paths.ts";
import { RenderCache } from "../core/render-cache.ts";
import type {
  AdapterStatus,
  CraftAdapter,
  DocumentInfo,
  PageEditOperation,
  PageEditRequest,
  PageEditResponse,
  RenderRequest,
  RenderResponse,
  TextEditRequest,
  TextEditResponse,
  TextFindRequest,
} from "./types.ts";
import { countLiteralOccurrences } from "./wordcraft.ts";

export interface PdfCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export function parsePdfCraftInfo(raw: string): {
  pages: number;
  encrypted: boolean;
} {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const pagesRaw = parsed.pages ?? parsed.pdf_pages ?? parsed.pageCount;
  const pages =
    typeof pagesRaw === "number" && Number.isFinite(pagesRaw) && pagesRaw >= 1
      ? Math.floor(pagesRaw)
      : 1;
  return {
    pages,
    encrypted: parsed.encrypted === true,
  };
}

export function buildPdfEditArgs(
  filePath: string,
  outPath: string,
  operation: PageEditOperation,
  totalPages: number,
): string[] {
  if (operation.kind === "rotate") {
    if (!Number.isInteger(operation.page) || operation.page < 1 || operation.page > totalPages) {
      throw new Error(`Page ${operation.page} is out of range (1..${totalPages}).`);
    }
    return ["edit", filePath, "--out", outPath, "--rotate", `${operation.page}:${operation.degrees}`];
  }
  if (operation.kind === "delete") {
    if (totalPages <= 1) {
      throw new Error("Cannot delete the only remaining page of a PDF.");
    }
    if (!Number.isInteger(operation.page) || operation.page < 1 || operation.page > totalPages) {
      throw new Error(`Page ${operation.page} is out of range (1..${totalPages}).`);
    }
    return ["edit", filePath, "--out", outPath, "--delete", String(operation.page)];
  }
  if (operation.kind === "move") {
    if (
      !Number.isInteger(operation.fromPage) ||
      operation.fromPage < 1 ||
      operation.fromPage > totalPages
    ) {
      throw new Error(`Source page ${operation.fromPage} is out of range (1..${totalPages}).`);
    }
    if (
      !Number.isInteger(operation.toPage) ||
      operation.toPage < 1 ||
      operation.toPage > totalPages
    ) {
      throw new Error(`Target page ${operation.toPage} is out of range (1..${totalPages}).`);
    }
    return ["edit", filePath, "--out", outPath, "--move", `${operation.fromPage}:${operation.toPage}`];
  }
  throw new Error("Unsupported PDF page operation.");
}

function normalizePdfError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (/password|encrypted/i.test(msg)) {
    return new Error(
      "This PDF is password-protected. Open it in PdfCraft to unlock or view it.",
    );
  }
  if (/EBUSY|EPERM|EACCES|locked|being used by another process/i.test(msg)) {
    return new Error(
      "Cannot modify this PDF because it is open or locked in another app. Close it in PdfCraft and retry.",
    );
  }
  return err instanceof Error ? err : new Error(msg);
}

export class PdfCraftAdapter implements CraftAdapter {
  readonly id = "pdfcraft" as const;
  readonly label = "PdfCraft";
  readonly extensions = PDFCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(40);
  private readonly configProvider: PdfCraftConfigProvider;

  constructor(
    configProvider: PdfCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverPdfCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "pdfcraft-cli not found. Install PdfCraft or set pdfcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverPdfCraftCli(this.configProvider.getCliPath());
    const appPath = discoverPdfCraftApp(this.configProvider.getAppPath());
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

    let summary: { pages: number; encrypted: boolean };
    try {
      const { stdout } = await execBinary(cli, ["info", filePath], {
        timeoutMs: 30_000,
      });
      summary = parsePdfCraftInfo(stdout);
    } catch (err) {
      throw normalizePdfError(err);
    }

    if (summary.encrypted) {
      throw new Error(
        "This PDF is password-protected. Open it in PdfCraft to unlock or view it.",
      );
    }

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
      pages: summary.pages,
      words: 0,
      paragraphs: 0,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly,
    };
  }

  async renderPage(req: RenderRequest): Promise<RenderResponse> {
    const cli = this.getCliOrThrow();
    const info = await this.getInfo(req.path);
    const page = Math.min(Math.max(1, Math.floor(req.page)), info.pages);
    const scale = Math.min(Math.max(0.5, req.scale), 3);
    const dpi = Math.max(48, Math.min(300, Math.round(scale * 96)));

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

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-pdf-"));
    try {
      const outPng = join(tempDir, "page.png");
      await execBinary(
        cli,
        ["render", req.path, "--page", String(page), "--dpi", String(dpi), "--out", outPng],
        { timeoutMs: 45_000 },
      );

      const bytes = await readFile(outPng);
      if (bytes.length === 0) {
        throw new Error("PdfCraft CLI produced an empty preview image.");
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
    } catch (err) {
      throw normalizePdfError(err);
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  async getText(filePath: string): Promise<{ text: string; mtimeMs: number }> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    try {
      const { stdout } = await execBinary(cli, ["text", filePath], {
        timeoutMs: 30_000,
      });
      // Replace form-feed page separators with readable divider lines
      const cleaned = stdout.replace(/\f+/g, "\n\n---\n\n").trim();
      return { text: cleaned, mtimeMs: stats.mtimeMs };
    } catch (err) {
      throw normalizePdfError(err);
    }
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
      "Direct text replacement is not supported for PDF files. Use page actions in the Edit tab or click Open in PdfCraft.",
    );
  }

  async applyPageEdit(req: PageEditRequest): Promise<PageEditResponse> {
    const cli = this.getCliOrThrow();
    const beforeInfo = await this.getInfo(req.path);
    if (beforeInfo.readOnly) {
      throw new Error(`File "${beforeInfo.name}" is read-only.`);
    }

    const tempOut = buildAtomicTempPath(req.path);
    const args = buildPdfEditArgs(req.path, tempOut, req.operation, beforeInfo.pages);

    try {
      await execBinary(cli, args, { timeoutMs: 60_000 });
      const outStats = await stat(tempOut);
      if (outStats.size === 0) {
        throw new Error("PdfCraft CLI wrote an empty PDF file.");
      }

      await rename(tempOut, req.path);
      this.cache.invalidatePath(req.path);

      const afterInfo = await this.getInfo(req.path);
      let message = "PDF updated.";
      if (req.operation.kind === "rotate") {
        message = `Rotated page ${req.operation.page} by ${req.operation.degrees}°.`;
      } else if (req.operation.kind === "delete") {
        message = `Deleted page ${req.operation.page}. Now ${afterInfo.pages} page(s).`;
      } else if (req.operation.kind === "move") {
        message = `Moved page ${req.operation.fromPage} to position ${req.operation.toPage}.`;
      }

      return { ok: true, message, info: afterInfo };
    } catch (err) {
      await rm(tempOut, { force: true }).catch(() => {});
      throw normalizePdfError(err);
    }
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverPdfCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "pdfcraft.exe not found. Install PdfCraft or set pdfcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
