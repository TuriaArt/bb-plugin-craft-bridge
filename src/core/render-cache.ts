export interface RenderCacheKey {
  path: string;
  mtimeMs: number;
  size: number;
  page: number;
  scale: number;
  markup: boolean;
}

export function formatRenderCacheKey(key: RenderCacheKey): string {
  return `${key.path}|${Math.round(key.mtimeMs)}|${key.size}|${key.page}|${key.scale.toFixed(2)}|${key.markup ? 1 : 0}`;
}

/**
 * Small bounded LRU cache for rendered PNG buffers keyed by file version and render options.
 */
export class RenderCache {
  private readonly maxEntries: number;
  private readonly entries = new Map<string, Buffer>();

  constructor(maxEntries = 40) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  get(key: RenderCacheKey): Buffer | undefined {
    const id = formatRenderCacheKey(key);
    const value = this.entries.get(id);
    if (value === undefined) return undefined;
    // Refresh recency
    this.entries.delete(id);
    this.entries.set(id, value);
    return value;
  }

  set(key: RenderCacheKey, value: Buffer): void {
    const id = formatRenderCacheKey(key);
    if (this.entries.has(id)) {
      this.entries.delete(id);
    } else if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) {
        this.entries.delete(oldest);
      }
    }
    this.entries.set(id, value);
  }

  invalidatePath(filePath: string): void {
    const prefix = `${filePath}|`;
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix)) {
        this.entries.delete(key);
      }
    }
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }
}
