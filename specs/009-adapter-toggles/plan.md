# Implementation Plan: Per-Adapter Toggles (`009-adapter-toggles`)

- Add `enabled: z.boolean().optional()` to `adapterStatusSchema` in `server.ts`.
- Add 8 boolean settings (`enableWordcraft`..`enableVectorcraft`, default `true`) in `server.ts`.
- Track `enabledAdapters: Record<CraftAdapterId, boolean>` updated via `applySettings` and `settings.onChange`.
- Check `enabledAdapters[adapter.id] === false` inside `resolveAdapter` before executing any adapter RPC.
- Expose `enabled` in `craft_status`.
- Add a clean helper `isAdapterEnabled(map, id)` exported from `src/shared/extensions.ts` (or `src/core/toggles.ts`) and test it in `tests/core.test.ts`.
