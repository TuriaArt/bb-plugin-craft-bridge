import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import { execBinary, launchDetached } from "../core/exec.ts";
import {
  FILMCRAFT_EXTENSIONS,
  discoverFilmCraftApp,
  discoverFilmCraftCli,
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
  VideoInfoResponse,
} from "./types.ts";

const MAX_INLINE_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB safety cap for RPC base64
const FILMCRAFT_TICKS_PER_SECOND = 254_016_000_000;
const INLINE_PLAYABLE_EXTS = new Set(["mp4", "webm", "mov", "m4v"]);

export interface FilmCraftConfigProvider {
  getCliPath(): string | undefined;
  getAppPath(): string | undefined;
}

export interface FilmCraftProbeSummary {
  container: string;
  codec: string;
  width: number;
  height: number;
  fps: number;
  seconds: number;
  hasAudio: boolean;
  audioSummary: string;
}

export function videoMimeForExtension(ext: string): string {
  switch (ext.toLowerCase()) {
    case "mp4":
    case "m4v":
      return "video/mp4";
    case "webm":
      return "video/webm";
    case "mov":
      return "video/quicktime";
    case "mkv":
      return "video/x-matroska";
    case "avi":
      return "video/x-msvideo";
    case "ts":
    case "mts":
      return "video/mp2t";
    case "mxf":
      return "application/mxf";
    default:
      return "application/octet-stream";
  }
}

export function isInlinePlayableVideoExt(ext: string): boolean {
  return INLINE_PLAYABLE_EXTS.has(ext.toLowerCase());
}

export function parseFilmCraftProbe(raw: string): FilmCraftProbeSummary {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const asNum = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;

  const durationTicks = asNum(parsed.duration);
  const seconds = durationTicks > 0 ? durationTicks / FILMCRAFT_TICKS_PER_SECOND : 0;

  const video =
    parsed.video && typeof parsed.video === "object"
      ? (parsed.video as Record<string, unknown>)
      : null;

  let fps = 0;
  if (video?.frame_rate && typeof video.frame_rate === "object") {
    const fr = video.frame_rate as Record<string, unknown>;
    const num = asNum(fr.num);
    const den = asNum(fr.den);
    if (num > 0 && den > 0) {
      fps = Math.round((num / den) * 100) / 100;
    }
  }

  const audioStreams = Array.isArray(parsed.audio_streams) ? parsed.audio_streams : [];
  const firstAudio =
    audioStreams.length > 0 && typeof audioStreams[0] === "object" && audioStreams[0] !== null
      ? (audioStreams[0] as Record<string, unknown>)
      : null;

  let audioSummary = "";
  if (firstAudio) {
    const parts: string[] = [];
    if (typeof firstAudio.codec === "string" && firstAudio.codec) parts.push(firstAudio.codec);
    const sr = asNum(firstAudio.sample_rate);
    if (sr > 0) parts.push(`${(sr / 1000).toFixed(1)} kHz`);
    const ch = asNum(firstAudio.channels);
    if (ch > 0) parts.push(`${ch} ch`);
    audioSummary = parts.join(" · ");
  }

  return {
    container: typeof parsed.container === "string" ? parsed.container : "Video",
    codec: typeof video?.codec === "string" ? video.codec : "",
    width: Math.floor(asNum(video?.width)),
    height: Math.floor(asNum(video?.height)),
    fps,
    seconds,
    hasAudio: audioStreams.length > 0,
    audioSummary,
  };
}

export function formatFilmCraftSummary(summary: FilmCraftProbeSummary): string {
  const lines: string[] = [];
  lines.push(`Container: ${summary.container}`);
  if (summary.codec || (summary.width > 0 && summary.height > 0)) {
    const videoParts: string[] = [];
    if (summary.codec) videoParts.push(summary.codec);
    if (summary.width > 0 && summary.height > 0) {
      videoParts.push(`${summary.width} × ${summary.height} px`);
    }
    if (summary.fps > 0) videoParts.push(`${summary.fps} fps`);
    lines.push(`Video: ${videoParts.join(" · ")}`);
  }
  if (summary.seconds > 0) {
    const total = Math.floor(summary.seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    lines.push(`Duration: ${m}:${String(s).padStart(2, "0")} (${summary.seconds.toFixed(2)} s)`);
  }
  lines.push(`Audio: ${summary.hasAudio ? summary.audioSummary || "Yes" : "None"}`);
  return lines.join("\n");
}

export class FilmCraftAdapter implements CraftAdapter {
  readonly id = "filmcraft" as const;
  readonly label = "FilmCraft";
  readonly extensions = FILMCRAFT_EXTENSIONS;
  private readonly configProvider: FilmCraftConfigProvider;

  constructor(
    configProvider: FilmCraftConfigProvider = {
      getCliPath: () => undefined,
      getAppPath: () => undefined,
    },
  ) {
    this.configProvider = configProvider;
  }

  private getCliOrThrow(): string {
    const cli = discoverFilmCraftCli(this.configProvider.getCliPath());
    if (!cli) {
      throw new Error(
        "filmcraft-cli not found. Install FilmCraft or set filmcraftCliPath in Craft Bridge settings.",
      );
    }
    return cli;
  }

  getStatus(): AdapterStatus {
    const cliPath = discoverFilmCraftCli(this.configProvider.getCliPath());
    const appPath = discoverFilmCraftApp(this.configProvider.getAppPath());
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
    let height = 0;
    if (ext !== "fcproj") {
      try {
        const { stdout } = await execBinary(cli, ["probe", filePath], { timeoutMs: 25_000 });
        const summary = parseFilmCraftProbe(stdout);
        seconds = Math.round(summary.seconds);
        height = summary.height;
      } catch {
        // Fallback to basic file metadata if probe fails
      }
    }

    return {
      path: filePath,
      name: basename(filePath),
      adapterId: this.id,
      pages: 1,
      words: seconds,
      paragraphs: height,
      size: stats.size,
      mtimeMs: stats.mtimeMs,
      readOnly: true,
    };
  }

  async renderPage(_req: RenderRequest): Promise<RenderResponse> {
    throw new Error("Page rendering is not used for video files.");
  }

  async getText(filePath: string): Promise<{ text: string; mtimeMs: number }> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    const ext = getExtension(filePath);
    if (ext === "fcproj") {
      const { stdout } = await execBinary(cli, ["--project", filePath, "inspect"], {
        timeoutMs: 30_000,
      });
      return { text: stdout.trim(), mtimeMs: stats.mtimeMs };
    }
    const { stdout } = await execBinary(cli, ["probe", filePath], { timeoutMs: 25_000 });
    const summary = parseFilmCraftProbe(stdout);
    return {
      text: `${formatFilmCraftSummary(summary)}\n\n${stdout.trim()}`,
      mtimeMs: stats.mtimeMs,
    };
  }

  async findMatches(_req: TextFindRequest): Promise<{ matches: number }> {
    return { matches: 0 };
  }

  async applyTextEdit(_req: TextEditRequest): Promise<TextEditResponse> {
    throw new Error("Text editing is not supported for video files. Click Open in FilmCraft.");
  }

  async getVideoData(filePath: string): Promise<VideoInfoResponse> {
    const cli = this.getCliOrThrow();
    const stats = await stat(filePath);
    const ext = getExtension(filePath);
    const isProject = ext === "fcproj";

    let summary: FilmCraftProbeSummary = {
      container: isProject ? "FilmCraft Project" : ext.toUpperCase(),
      codec: "",
      width: 0,
      height: 0,
      fps: 0,
      seconds: 0,
      hasAudio: false,
      audioSummary: "",
    };

    if (!isProject) {
      const { stdout } = await execBinary(cli, ["probe", filePath], { timeoutMs: 25_000 });
      summary = parseFilmCraftProbe(stdout);
    }

    const canPlayInline = !isProject && isInlinePlayableVideoExt(ext);
    const tooLarge = canPlayInline && stats.size > MAX_INLINE_VIDEO_BYTES;
    const base64 =
      canPlayInline && !tooLarge ? (await readFile(filePath)).toString("base64") : undefined;

    return {
      ...summary,
      mimeType: videoMimeForExtension(ext),
      base64,
      canPlayInline,
      tooLarge,
      isProject,
      mtimeMs: stats.mtimeMs,
    };
  }

  async openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }> {
    const appPath = discoverFilmCraftApp(this.configProvider.getAppPath());
    if (!appPath) {
      throw new Error(
        "filmcraft.exe not found. Install FilmCraft or set filmcraftAppPath in Craft Bridge settings.",
      );
    }
    launchDetached(appPath, [filePath]);
    return { ok: true, appPath };
  }
}
