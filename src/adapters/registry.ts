import { getExtension } from "../core/paths.ts";
import { CadCraftAdapter, type CadCraftConfigProvider } from "./cadcraft.ts";
import { DeckCraftAdapter, type DeckCraftConfigProvider } from "./deckcraft.ts";
import { DesignCraftAdapter, type DesignCraftConfigProvider } from "./designcraft.ts";
import { EffectCraftAdapter, type EffectCraftConfigProvider } from "./effectcraft.ts";
import { FigCraftAdapter, type FigCraftConfigProvider } from "./figcraft.ts";
import { FilmCraftAdapter, type FilmCraftConfigProvider } from "./filmcraft.ts";
import { GridCraftAdapter, type GridCraftConfigProvider } from "./gridcraft.ts";
import { LightCraftAdapter, type LightCraftConfigProvider } from "./lightcraft.ts";
import { MailCraftAdapter, type MailCraftConfigProvider } from "./mailcraft.ts";
import { MaterialCraftAdapter, type MaterialCraftConfigProvider } from "./materialcraft.ts";
import { PdfCraftAdapter, type PdfCraftConfigProvider } from "./pdfcraft.ts";
import { PhotoCraftAdapter, type PhotoCraftConfigProvider } from "./photocraft.ts";
import { SolidCraftAdapter, type SolidCraftConfigProvider } from "./solidcraft.ts";
import { SoundCraftAdapter, type SoundCraftConfigProvider } from "./soundcraft.ts";
import { TextureCraftAdapter, type TextureCraftConfigProvider } from "./texturecraft.ts";
import type { AdapterStatus, CraftAdapter } from "./types.ts";
import { VectorCraftAdapter, type VectorCraftConfigProvider } from "./vectorcraft.ts";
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
  pdfCraftConfig?: PdfCraftConfigProvider,
  gridCraftConfig?: GridCraftConfigProvider,
  deckCraftConfig?: DeckCraftConfigProvider,
  soundCraftConfig?: SoundCraftConfigProvider,
  photoCraftConfig?: PhotoCraftConfigProvider,
  filmCraftConfig?: FilmCraftConfigProvider,
  vectorCraftConfig?: VectorCraftConfigProvider,
  figCraftConfig?: FigCraftConfigProvider,
  designCraftConfig?: DesignCraftConfigProvider,
  cadCraftConfig?: CadCraftConfigProvider,
  lightCraftConfig?: LightCraftConfigProvider,
  effectCraftConfig?: EffectCraftConfigProvider,
  solidCraftConfig?: SolidCraftConfigProvider,
  materialCraftConfig?: MaterialCraftConfigProvider,
  textureCraftConfig?: TextureCraftConfigProvider,
  mailCraftConfig?: MailCraftConfigProvider,
): CraftAdapterRegistry {
  return new CraftAdapterRegistry([
    new WordCraftAdapter(wordCraftConfig),
    new PdfCraftAdapter(pdfCraftConfig),
    new GridCraftAdapter(gridCraftConfig),
    new DeckCraftAdapter(deckCraftConfig),
    new SoundCraftAdapter(soundCraftConfig),
    new PhotoCraftAdapter(photoCraftConfig),
    new FilmCraftAdapter(filmCraftConfig),
    new VectorCraftAdapter(vectorCraftConfig),
    new FigCraftAdapter(figCraftConfig),
    new DesignCraftAdapter(designCraftConfig),
    new CadCraftAdapter(cadCraftConfig),
    new LightCraftAdapter(lightCraftConfig),
    new EffectCraftAdapter(effectCraftConfig),
    new SolidCraftAdapter(solidCraftConfig),
    new MaterialCraftAdapter(materialCraftConfig),
    new TextureCraftAdapter(textureCraftConfig),
    new MailCraftAdapter(mailCraftConfig),
  ]);
}
