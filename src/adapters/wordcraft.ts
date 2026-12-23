import { constants } from "node:fs";
import { access, mkdtemp, readFile, rename, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  WORDCRAFT_EXTENSIONS,
  buildAtomicTempPath,
  discoverWordCraftApp,
  discoverWordCraftCli,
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

const READ_ONLY_EXTENSIONS = new Set(["doc"]);

export interface WordCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

function parseWordCraftInfo(raw: string): {
  pages: number;
  words: number;
  paragraphs: number;
} {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asCount = (val: unknown, fallback: number): number =>
    typeof val === "number" && Number.isFinite(val) && val >= 0
      ? Math.floor(val)
      : fallback;
  return {
    pages: Math.max(1, asCount(parsed.pages ?? parsed.pageCount, 1)),
    words: asCount(parsed.words ?? parsed.wordCount, 0),
    paragraphs: asCount(parsed.paragraphs ?? parsed.paragraphCount, 0),
  };
}

/**
 * Counts literal occurrences of `find` in `text` so we can report accurate replacement counts
 * before/after running `wordcraft-cli run edit.replaceAll`.
 */
export function countLiteralOccurrences(
  text: string,
  find: string,
  matchCase = false,
  wholeWord = false,
): number {
  if (!find) return 0;
  const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = wholeWord ? `(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])` : escaped;
  const flags = matchCase ? "gu" : "giu";
  const regex = new RegExp(pattern, flags);
  let count = 0;
  while (regex.exec(text) !== null) {
    count += 1;
  }
  return count;
}

export class WordCraftAdapter implements CraftAdapter {
  readonly id = "wordcraft" as const;
  readonly label = "WordCraft";
  readonly extensions = WORDCRAFT_EXTENSIONS;
  private readonly cache = new RenderCache(40);
  private readonly configProvider: WordCraftConfigProvider;

  constructor(
    configProvider: WordCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverWordCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "wordcraft-cli not found. Install WordCraft or set wordcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverWordCraftCli(this.configProvider.getCliPath());
    const appPath = discoverWordCraftApp(this.configProvider.getAppPath());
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
    const summary = parseWordCraftInfo(stdout);

    let readOnly = READ_ONLY_EXTENSIONS.has(
      filePath.slice(filePath.lastIndexOf(".") + 1).toLowerCase(),
    );
    if (!readOnly) {
      try {
        await access(filePath, constants.W_OK);
      } catch {
        readOnly = true;
      }
    }

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: summary.pages,
      words: summary.words,
      paragraphs: summary.paragraphs,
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

    const cacheKey = {
      path: req.path,
      mtimeMs: info.mtimeMs,
      size: info.size,
      page,
      scale,
      markup: req.markup,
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
        markup: req.markup,
      };
    }

    const tempDir = await mkdtemp(join(tmpdir(), "bb-craft-render-"));
    try {
      const outPng = join(tempDir, "page.png");
      if (req.markup) {
        // `convert --markup` only renders page 1 at a fixed scale; `file.exportPng`
        // honours page/scale and draws comments and tracked changes beside the page.
        const exportScript = JSON.stringify({
          file: req.path,
          commands: [
            {
              command: "file.exportPng",
              params: { path: outPng, page, scale, markup: true },
            },
          ],
        });
        await execBinary(cli, ["run", "--script", "-"], {
          stdin: exportScript,
          timeoutMs: 45_000,
        });
      } else {
        await execBinary(
          cli,
          [
            "render",
            req.path,
            outPng,
            "--page",
            String(page),
            "--scale",
            String(scale),
          ],
          { timeoutMs: 45_000 },
        );
      }

      const bytes = await readFile(outPng);
      if (bytes.length === 0) {
        throw new Error("WordCraft CLI produced an empty preview image.");
      }

      this.cache.set(cacheKey, bytes);

      return {
        page,
        totalPages: info.pages,
        mimeType: "image/png",
        base64: bytes.toString("base64"),
        mtimeMs: info.mtimeMs,
        cached: false,
        markup: req.markup,
      };
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  async getText(filePath: string): Promise<{ text: string; mtimeMs: number }> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    const { stdout } = await execBinary(cli, ["text", filePath], {
      timeoutMs: 30_000,
    });
    return { text: stdout, mtimeMs: stats.mtimeMs };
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

  async applyTextEdit(req: TextEditRequest): Promise<TextEditResponse> {
    const cli = this.getCliOrThrow();
    if (!req.find) {
      throw new Error("Search text cannot be empty.");
    }

    const beforeInfo = await this.getInfo(req.path);
    if (beforeInfo.readOnly) {
      throw new Error(
        `File "${beforeInfo.name}" is read-only or legacy .doc format. Open it in WordCraft to save as .docx first.`,
      );
    }

    const matchCase = req.matchCase === true;
    const wholeWord = req.wholeWord === true;
    const { text: beforeText } = await this.getText(req.path);
    const expectedMatches = countLiteralOccurrences(beforeText, req.find, matchCase, wholeWord);
    if (expectedMatches === 0) {
      return {
        ok: true,
        replacements: 0,
        message: "No matching text found. Document unchanged.",
        info: beforeInfo,
      };
    }

    const targetOccurrence = req.occurrence;
    if (
      targetOccurrence !== undefined &&
      (!Number.isInteger(targetOccurrence) ||
        targetOccurrence < 1 ||
        targetOccurrence > expectedMatches)
    ) {
      throw new Error(
        `Only ${expectedMatches} match${expectedMatches === 1 ? "" : "es"} found; occurrence ${targetOccurrence} does not exist.`,
      );
    }

    const commands: Array<{ command: string; params: Record<string, unknown> }> = [];
    if (targetOccurrence !== undefined) {
      // edit.replaceAll only replaces every match. Select the requested match
      // with Find / Find Next, then Replace acts on the active selection only.
      commands.push({
        command: "edit.find",
        params: { text: req.find, matchCase, wholeWord, special: false },
      });
      for (let i = 1; i < targetOccurrence; i += 1) {
        commands.push({
          command: "edit.findNext",
          params: { text: req.find, matchCase, wholeWord },
        });
      }
      commands.push({
        command: "edit.replace",
        params: { text: req.find, with: req.replace, matchCase, wholeWord, special: false },
      });
    } else {
      commands.push({
        command: "edit.replaceAll",
        params: {
          text: req.find,
          with: req.replace,
          matchCase,
          wholeWord,
          special: false,
        },
      });
    }

    const replacements = targetOccurrence !== undefined ? 1 : expectedMatches;
    const tempOut = buildAtomicTempPath(req.path);
    const scriptPayload = JSON.stringify({
      file: req.path,
      commands,
      save: [tempOut],
    });

    try {
      await execBinary(cli, ["run", "--script", "-"], {
        stdin: scriptPayload,
        timeoutMs: 60_000,
      });

      const outStats = await stat(tempOut);
      if (outStats.size === 0) {
        throw new Error("WordCraft CLI wrote an empty output file.");
      }

      // Atomic replace: target file stays untouched if anything failed above.
      await rename(tempOut, req.path);
      this.cache.invalidatePath(req.path);

      const afterInfo = await this.getInfo(req.path);
      const message =
        targetOccurrence !== undefined
          ? `Replaced occurrence ${targetOccurrence} of ${expectedMatches}.`
          : `Replaced ${replacements} occurrence${replacements === 1 ? "" : "s"}.`;
      return {
        ok: true,
        replacements,
        message,
        info: afterInfo,
      };
    } catch (error) {
      await rm(tempOut, { force: true }).catch(() => {});
      const rawMsg = error instanceof Error ? error.message : String(error);
      if (/EBUSY|EPERM|EACCES|locked|being used by another process/i.test(rawMsg)) {
        throw new Error(
          `Cannot save "${beforeInfo.name}" because it is open or locked in another app. Close it in WordCraft and retry.`,
        );
      }
      throw error;
    }
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverWordCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "wordcraft.exe not found. Install WordCraft or set wordcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
