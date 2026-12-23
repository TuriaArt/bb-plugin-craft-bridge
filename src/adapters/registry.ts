import { getExtension } from "../core/paths.ts";
import type { AdapterStatus, CraftAdapter } from "./types.ts";
import { WordCraftAdapter, type WordCraftConfigProvider } from "./wordcraft.ts";

export class CraftAdapterRegistry {
  private readonly adapters: CraftAdapter[];
  private readonly byExtension = new Map<string, CraftAdapter>();

  constructor(adapters: CraftAdapter[]) {
    this.adapters = adapters;
    for (const adapter of adapters) {
      for (const ext of adapter.extensions) {
        this.byExtension.set(ext.toLowerCase(), adapter);
      }
    }
  }

  getAdapterForPath(filePath: string): CraftAdapter | undefined {
    return this.byExtension.get(getExtension(filePath));
  }

  getAllExtensions(): string[] {
    return [...this.byExtension.keys()];
  }

  getStatuses(): AdapterStatus[] {
    return this.adapters.map((adapter) => adapter.getStatus());
  }
}

export function createDefaultRegistry(
  wordCraftConfig?: WordCraftConfigProvider,
): CraftAdapterRegistry {
  return new CraftAdapterRegistry([
    new WordCraftAdapter(wordCraftConfig),
    // v0.2.0: PdfCraftAdapter, GridCraftAdapter
  ]);
}
