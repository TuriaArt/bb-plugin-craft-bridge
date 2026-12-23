import { constants } from "node:fs";
import { access, stat } from "node:fs/promises";
import { basename } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  GRIDCRAFT_EXTENSIONS,
  discoverGridCraftApp,
  discoverGridCraftCli,
} from "../core/paths.ts";
import type {
  AdapterStatus,
  CraftAdapter,
  DocumentInfo,
  RenderRequest,
  RenderResponse,
  SheetDataRequest,
  SheetDataResponse,
  SheetSummary,
  TextEditRequest,
  TextEditResponse,
  TextFindRequest,
} from "./types.ts";
import { countLiteralOccurrences } from "./wordcraft.ts";

export interface GridCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export function parseGridCraftInfo(raw: string): {
  sheets: SheetSummary[];
  activeSheetIndex: number;
} {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const rawSheets = Array.isArray(parsed.sheets) ? parsed.sheets : [];
  const sheets: SheetSummary[] = rawSheets.map((item, idx) => {
    const rec = (item ?? {}) as Record<string, unknown>;
    return {
      name: typeof rec.name === "string" && rec.name ? rec.name : `Sheet${idx + 1}`,
      usedRange: typeof rec.usedRange === "string" && rec.usedRange ? rec.usedRange : "A1:A1",
      cells: typeof rec.cells === "number" && Number.isFinite(rec.cells) ? Math.floor(rec.cells) : 0,
      protected: rec.protected === true,
    };
  });
  const activeSheetIndex =
    typeof parsed.activeSheet === "number" &&
    Number.isInteger(parsed.activeSheet) &&
    parsed.activeSheet >= 0 &&
    parsed.activeSheet < sheets.length
      ? parsed.activeSheet
      : 0;
  return { sheets, activeSheetIndex };
}

/**
 * Pure RFC-4180 CSV parser handling quoted fields, escaped quotes (""),
 * embedded commas/newlines, and UTF-8 / Cyrillic text.
 */
export function parseCsvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csv.length; i += 1) {
    const ch = csv[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csv[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (csv[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export class GridCraftAdapter implements CraftAdapter {
  readonly id = "gridcraft" as const;
  readonly label = "GridCraft";
  readonly extensions = GRIDCRAFT_EXTENSIONS;
  private readonly configProvider: GridCraftConfigProvider;

  constructor(
    configProvider: GridCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverGridCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "gridcraft-cli not found. Install GridCraft or set gridcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverGridCraftCli(this.configProvider.getCliPath());
    const appPath = discoverGridCraftApp(this.configProvider.getAppPath());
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

    const { stdout } = await execBinary(cli, ["info", filePath, "--json"], {
      timeoutMs: 30_000,
    });
    const { sheets } = parseGridCraftInfo(stdout);
    const totalCells = sheets.reduce((sum, s) => sum + s.cells, 0);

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
      pages: Math.max(1, sheets.length),
      words: totalCells,
      paragraphs: sheets.length,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly,
    };
  }

  async renderPage(_req: RenderRequest): Promise<RenderResponse> {
    throw new Error(
      "Page rendering is not used for spreadsheets. Use the Table view or Open in GridCraft.",
    );
  }

  async getText(filePath: string): Promise<{ text: string; mtimeMs: number }> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    const { stdout } = await execBinary(cli, ["cat", filePath, "--csv"], {
      timeoutMs: 30_000,
    });
    return { text: stdout.trim(), mtimeMs: stats.mtimeMs };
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
      "Inline text replacement is not supported for spreadsheets. Click Open in GridCraft to edit cells safely.",
    );
  }

  async getSheetData(req: SheetDataRequest): Promise<SheetDataResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(req.path);
    const { stdout: infoRaw } = await execBinary(cli, ["info", req.path, "--json"], {
      timeoutMs: 30_000,
    });
    const { sheets, activeSheetIndex } = parseGridCraftInfo(infoRaw);
    const targetSheet =
      (req.sheet && sheets.find((s) => s.name === req.sheet)) ||
      sheets[activeSheetIndex] ||
      sheets[0];

    if (!targetSheet) {
      return {
        sheets: [],
        activeSheet: "",
        usedRange: "A1:A1",
        rows: [],
        truncatedRows: false,
        truncatedCols: false,
        formulas: req.formulas === true,
        mtimeMs: stats.mtimeMs,
      };
    }

    const args = ["cat", req.path, "--sheet", targetSheet.name, "--csv"];
    if (req.formulas) args.push("--formulas");
    const { stdout: csvRaw } = await execBinary(cli, args, { timeoutMs: 30_000 });
    const parsedRows = parseCsvRows(csvRaw);

    const maxRows = Math.max(1, Math.min(500, req.maxRows ?? 200));
    const maxCols = Math.max(1, Math.min(100, req.maxCols ?? 30));

    const truncatedRows = parsedRows.length > maxRows;
    let truncatedCols = false;
    const rows = parsedRows.slice(0, maxRows).map((r) => {
      if (r.length > maxCols) {
        truncatedCols = true;
        return r.slice(0, maxCols);
      }
      return r;
    });

    return {
      sheets,
      activeSheet: targetSheet.name,
      usedRange: targetSheet.usedRange,
      rows,
      truncatedRows,
      truncatedCols,
      formulas: req.formulas === true,
      mtimeMs: stats.mtimeMs,
    };
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverGridCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "gridcraft.exe not found. Install GridCraft or set gridcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
