# Implementation Plan: DeckCraft Adapter (v0.4.0)

1. `src/shared/extensions.ts`: add `DECKCRAFT_EXTENSIONS = ["pptx", "deckcraft"] as const`.
2. `src/core/paths.ts`: export `DECKCRAFT_EXTENSIONS`, add to `ALL_SUPPORTED_EXTENSIONS`, add `discoverDeckCraftCli` / `discoverDeckCraftApp`.
3. `src/adapters/types.ts`: add `"deckcraft"` to `CraftAdapterId`.
4. `src/adapters/deckcraft.ts`: implement `parseDeckCraftInfo`, `formatDeckOutline`, and `DeckCraftAdapter`.
5. `src/adapters/registry.ts`, `server.ts`, `app.tsx`: register adapter, add optional `deckcraftCliPath`/`deckcraftAppPath` settings, register `.pptx`/`.deckcraft` file opener.
6. `src/viewer/CraftViewer.tsx`: add `isDeck` labels (`Слайды / Slides`, `Открыть в DeckCraft`), hide `Пометки` and `Правка` tab for decks.
7. `tests/core.test.ts`: add routing, info parsing, and outline formatting tests.
