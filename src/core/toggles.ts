import type { CraftAdapterId } from "../adapters/types.ts";

export type AdapterToggleMap = Record<CraftAdapterId, boolean>;

export function createDefaultAdapterToggles(): AdapterToggleMap {
  return {
    wordcraft: true,
    pdfcraft: true,
    gridcraft: true,
    deckcraft: true,
    soundcraft: true,
    photocraft: true,
    filmcraft: true,
    vectorcraft: true,
    figcraft: true,
    designcraft: true,
    cadcraft: true,
    lightcraft: true,
    effectcraft: true,
    solidcraft: true,
    materialcraft: true,
    texturecraft: true,
    mailcraft: true,
  };
}

export function isAdapterEnabled(toggles: Partial<AdapterToggleMap>, id: CraftAdapterId): boolean {
  return toggles[id] !== false;
}
