export type CraftAdapterId =
  | "wordcraft"
  | "pdfcraft"
  | "gridcraft"
  | "deckcraft"
  | "soundcraft"
  | "photocraft"
  | "filmcraft"
  | "vectorcraft"
  | "figcraft"
  | "designcraft"
  | "cadcraft"
  | "lightcraft"
  | "effectcraft"
  | "solidcraft"
  | "materialcraft"
  | "texturecraft"
  | "mailcraft";

export interface AdapterStatus {
  id: CraftAdapterId;
  label: string;
  extensions: readonly string[];
  cliPath: string | null;
  appPath: string | null;
  available: boolean;
  canOpenExternal: boolean;
}

export interface DocumentInfo {
  path: string;
  name: string;
  adapterId: CraftAdapterId;
  pages: number;
  words: number;
  paragraphs: number;
  size: number;
  mtimeMs: number;
  readOnly: boolean;
}

export interface RenderRequest {
  path: string;
  page: number;
  scale: number;
  markup: boolean;
}

export interface RenderResponse {
  page: number;
  totalPages: number;
  mimeType: "image/png";
  base64: string;
  mtimeMs: number;
  cached: boolean;
  markup: boolean;
}

export interface TextFindRequest {
  path: string;
  find: string;
  matchCase?: boolean;
  wholeWord?: boolean;
}

export interface TextEditRequest {
  path: string;
  find: string;
  replace: string;
  matchCase?: boolean;
  wholeWord?: boolean;
  /** 1-based occurrence to replace; omit to replace all matches. */
  occurrence?: number;
}

export interface TextEditResponse {
  ok: boolean;
  replacements: number;
  message: string;
  info?: DocumentInfo;
}

export type PageEditOperation =
  | { kind: "rotate"; page: number; degrees: 90 | 180 | 270 }
  | { kind: "delete"; page: number }
  | { kind: "move"; fromPage: number; toPage: number };

export interface PageEditRequest {
  path: string;
  operation: PageEditOperation;
}

export interface PageEditResponse {
  ok: boolean;
  message: string;
  info?: DocumentInfo;
}

export interface SheetSummary {
  name: string;
  usedRange: string;
  cells: number;
  protected: boolean;
}

export interface SheetDataRequest {
  path: string;
  sheet?: string;
  formulas?: boolean;
  maxRows?: number;
  maxCols?: number;
}

export interface SheetDataResponse {
  sheets: SheetSummary[];
  activeSheet: string;
  usedRange: string;
  rows: string[][];
  truncatedRows: boolean;
  truncatedCols: boolean;
  formulas: boolean;
  mtimeMs: number;
}

export interface AudioInfoResponse {
  format: string;
  sampleRate: number;
  channels: number;
  sampleFormat: string;
  seconds: number;
  frames: number;
  mimeType: string;
  base64?: string;
  tooLarge: boolean;
  isSession: boolean;
  mtimeMs: number;
}

export interface VideoInfoResponse {
  container: string;
  codec: string;
  width: number;
  height: number;
  fps: number;
  seconds: number;
  hasAudio: boolean;
  audioSummary: string;
  mimeType: string;
  base64?: string;
  canPlayInline: boolean;
  tooLarge: boolean;
  isProject: boolean;
  mtimeMs: number;
}

export interface CraftAdapter {
  readonly id: CraftAdapterId;
  readonly label: string;
  readonly extensions: readonly string[];
  getStatus(): AdapterStatus;
  getInfo(filePath: string): Promise<DocumentInfo>;
  renderPage(req: RenderRequest): Promise<RenderResponse>;
  getText(filePath: string): Promise<{ text: string; mtimeMs: number }>;
  findMatches(req: TextFindRequest): Promise<{ matches: number }>;
  applyTextEdit(req: TextEditRequest): Promise<TextEditResponse>;
  applyPageEdit?(req: PageEditRequest): Promise<PageEditResponse>;
  getSheetData?(req: SheetDataRequest): Promise<SheetDataResponse>;
  getAudioData?(filePath: string): Promise<AudioInfoResponse>;
  getVideoData?(filePath: string): Promise<VideoInfoResponse>;
  openExternal(filePath: string): Promise<{ ok: boolean; appPath: string }>;
}
