import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  MAILCRAFT_EXTENSIONS,
  discoverMailCraftApp,
  discoverMailCraftCli,
  getExtension,
} from "../core/paths.ts";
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

export interface MailCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface MailCraftInfo {
  messages: number;
  unread: number;
  folders: number;
  contacts: number;
  events: number;
  tasks: number;
}

export function parseMailCraftInfo(raw: string): MailCraftInfo {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  return {
    messages: asNum(parsed.messages),
    unread: asNum(parsed.unread),
    folders: asNum(parsed.folders),
    contacts: asNum(parsed.contacts),
    events: asNum(parsed.events),
    tasks: asNum(parsed.tasks),
  };
}

export function formatMailCraftListing(info: MailCraftInfo, listRaw: string): string {
  const lines: string[] = [
    `Messages: ${info.messages} (${info.unread} unread) · Folders: ${info.folders}`,
    `Contacts: ${info.contacts} · Events: ${info.events} · Tasks: ${info.tasks}`,
    "",
  ];
  try {
    const parsed = JSON.parse(listRaw) as Record<string, unknown>;
    const msgs = Array.isArray(parsed.messages) ? parsed.messages : [];
    for (let i = 0; i < msgs.length; i++) {
      const m = (msgs[i] ?? {}) as Record<string, unknown>;
      const subject = typeof m.subject === "string" ? m.subject : "(no subject)";
      const from = typeof m.from === "string" ? m.from : "";
      const date = typeof m.date === "string" ? m.date.slice(0, 10) : "";
      const snippet = typeof m.snippet === "string" ? m.snippet : "";
      const unreadMark = m.read === false ? "● " : "";
      lines.push(`${i + 1}. ${unreadMark}${subject}`);
      if (from || date) lines.push(`   ${from}${from && date ? " · " : ""}${date}`);
      if (snippet) lines.push(`   ${snippet}`);
      lines.push("");
    }
  } catch {
    if (listRaw.trim()) lines.push(listRaw.trim());
  }
  return lines.join("\n").trim();
}

export class MailCraftAdapter implements CraftAdapter {
  readonly id = "mailcraft" as const;
  readonly label = "MailCraft";
  readonly extensions = MAILCRAFT_EXTENSIONS;
  private readonly configProvider: MailCraftConfigProvider;

  constructor(
    configProvider: MailCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverMailCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "mailcraft-cli not found. Install MailCraft or set mailcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverMailCraftCli(this.configProvider.getCliPath());
    const appPath = discoverMailCraftApp(this.configProvider.getAppPath());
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
    const stats = await stat(filePath);
    if (!stats.isFile()) {
      throw new Error(`Not a regular file: ${filePath}`);
    }
    const ext = getExtension(filePath);
    let messages = 0;
    let unread = 0;
    if (ext === "mailcraft") {
      try {
        const cli = this.getCliOrThrow();
        const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 25_000 });
        const summary = parseMailCraftInfo(stdout);
        messages = summary.messages;
        unread = summary.unread;
      } catch {
        // Fallback to basic metadata
      }
    }
    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: 1,
      words: messages,
      paragraphs: unread,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(_req: RenderRequest): Promise<RenderResponse> {
    throw new Error("Page rendering is not used for MailCraft files.");
  }

  async getText(filePath: string): Promise<{ text: string; mtimeMs: number }> {
    const stats = await stat(filePath);
    const ext = getExtension(filePath);
    if (ext === "mailcraft") {
      const cli = this.getCliOrThrow();
      const infoRes = await execBinary(cli, ["info", filePath], { timeoutMs: 25_000 });
      const info = parseMailCraftInfo(infoRes.stdout);
      const listRes = await execBinary(cli, ["list", filePath, "--limit", "30"], {
        timeoutMs: 25_000,
      });
      return { text: formatMailCraftListing(info, listRes.stdout), mtimeMs: stats.mtimeMs };
    }
    const raw = await readFile(filePath, "utf8");
    return { text: raw.slice(0, 200_000), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for MailCraft files. Click Open in MailCraft.");
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverMailCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "mailcraft.exe not found. Install MailCraft or set mailcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
