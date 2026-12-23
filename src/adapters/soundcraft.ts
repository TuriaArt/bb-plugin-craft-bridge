import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  SOUNDCRAFT_EXTENSIONS,
  discoverSoundCraftApp,
  discoverSoundCraftCli,
  getExtension,
} from "../core/paths.ts";
import type {
  AdapterStatus,
  AudioInfoResponse,
  CraftAdapter,
  DocumentInfo,
  RenderRequest,
  RenderResponse,
  TextEditRequest,
  TextEditResponse,
  TextFindRequest,
} from "./types.ts";

const MAX_INLINE_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB safety cap for RPC base64

export interface SoundCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export function audioMimeForExtension(ext: string): string {
  switch (ext.toLowerCase()) {
    case "mp3":
      return "audio/mpeg";
    case "wav":
      return "audio/wav";
    case "flac":
      return "audio/flac";
    case "m4a":
      return "audio/mp4";
    case "ogg":
    case "opus":
      return "audio/ogg";
    case "aac":
      return "audio/aac";
    case "aiff":
      return "audio/aiff";
    default:
      return "application/octet-stream";
  }
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function parseSoundCraftInfo(raw: string): {
  format: string;
  sampleRate: number;
  channels: number;
  sampleFormat: string;
  seconds: number;
  frames: number;
} {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;
  return {
    format: typeof parsed.format === "string" ? parsed.format : "Audio",
    sampleRate: asNum(parsed.sample_rate),
    channels: asNum(parsed.channels),
    sampleFormat: typeof parsed.sample_format === "string" ? parsed.sample_format : "",
    seconds: asNum(parsed.seconds),
    frames: asNum(parsed.frames),
  };
}

export class SoundCraftAdapter implements CraftAdapter {
  readonly id = "soundcraft" as const;
  readonly label = "SoundCraft";
  readonly extensions = SOUNDCRAFT_EXTENSIONS;
  private readonly configProvider: SoundCraftConfigProvider;

  constructor(
    configProvider: SoundCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverSoundCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "soundcraft-cli not found. Install SoundCraft or set soundcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverSoundCraftCli(this.configProvider.getCliPath());
    const appPath = discoverSoundCraftApp(this.configProvider.getAppPath());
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

    const ext = getExtension(filePath);
    let seconds = 0;
    let channels = 0;
    if (ext !== "scraft") {
      try {
        const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 20_000 });
        const summary = parseSoundCraftInfo(stdout);
        seconds = Math.round(summary.seconds);
        channels = summary.channels;
      } catch {
        // Fallback to basic file metadata if format probe fails
      }
    }

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: 1,
      words: seconds,
      paragraphs: channels,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(_req: RenderRequest): Promise<RenderResponse> {
    throw new Error("Page rendering is not used for audio files.");
  }

  async getText(filePath: string): Promise<{ text: string; mtimeMs: number }> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 20_000 });
    return { text: stdout.trim(), mtimeMs: stats.mtimeMs };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for audio files. Click Open in SoundCraft.");
  }

  async getAudioData(filePath: string): Promise<AudioInfoResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    const ext = getExtension(filePath);
    const isSession = ext === "scraft";

    let summary = {
      format: isSession ? "SoundCraft Session" : ext.toUpperCase(),
      sampleRate: 0,
      channels: 0,
      sampleFormat: "",
      seconds: 0,
      frames: 0,
    };

    if (!isSession) {
      const { stdout } = await execBinary(cli, ["info", filePath], { timeoutMs: 20_000 });
      summary = parseSoundCraftInfo(stdout);
    }

    const tooLarge = !isSession && stats.size > MAX_INLINE_AUDIO_BYTES;
    const base64 =
      !isSession && !tooLarge ? (await readFile(filePath)).toString("base64") : undefined;

    return {
      ...summary,
      mimeType: audioMimeForExtension(ext),
      base64,
      tooLarge,
      isSession,
      mtimeMs: stats.mtimeMs,
    };
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverSoundCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "soundcraft.exe not found. Install SoundCraft or set soundcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
