# Implementation Plan: WordCraft Bridge (v0.1.0)

**Feature**: `specs/001-wordcraft-bridge/spec.md` | **Date**: 2026-12-19 | **Plugin**: `bb-plugin-craft-bridge`

## Architecture Overview

```text
bb-plugin-craft-bridge/
├── package.json              # BB plugin manifest (server + app + settings + marketplace)
├── tsconfig.json             # Strict TS config matching @get-bb/plugin-sdk >=0.6.255
├── LICENSE                   # MIT (TuriaArt)
├── README.md / README.ru.md  # Bilingual documentation
├── server.ts                 # Plugin server entry: RPC contract + settings
├── app.tsx                   # Plugin app entry: fileOpener (.docx/.doc/.odt/.rtf) + viewer UI
├── src/
│   ├── adapters/
│   │   ├── types.ts          # CraftAdapter contract, DocumentInfo, RenderRequest, TextEditRequest
│   │   ├── wordcraft.ts      # WordCraft adapter using wordcraft-cli.exe & wordcraft.exe
│   │   └── registry.ts       # Extension -> adapter lookup (ready for PdfCraft / GridCraft)
│   ├── core/
│   │   ├── paths.ts          # Path normalization, extension validation, binary discovery, atomic temp paths
│   │   ├── locate.ts         # Resolves fileOpener `source` + path to an absolute local path (workspace/thread-storage/host)
│   │   ├── render-cache.ts   # Bounded LRU cache for rendered PNGs keyed by mtime/size/page/scale/markup
│   │   └── exec.ts           # Safe child_process.execFile wrapper (no shell) with timeout & stderr capture
│   ├── shared/
│   │   └── extensions.ts     # Browser-safe extension list shared by app and server
│   └── viewer/
│       └── CraftViewer.tsx   # Side-panel/tab viewer: Pages / Text / Edit, zoom, markup, chat actions
└── tests/
    └── core.test.ts          # Unit tests (node --test) for path validation, args, cache, registry
```

## Key Design Decisions

1. **Zero Heavy Runtime Dependencies**: Only `zod` (bundled/standard in BB plugins) and `@get-bb/plugin-sdk` as devDependency. Rendering, text extraction, and editing delegate directly to `wordcraft-cli.exe` via `execFile` (never shell strings).
2. **Atomic Edits via `wordcraft-cli run`**:
   - Uses `edit.replaceAll` with `special: false` (literal text) for "all matches", or `edit.find` + `edit.findNext` × (N−1) + `edit.replace` to replace only the N-th occurrence (the default in the UI), via `--script -` (JSON on stdin, avoiding Windows cmdline escaping limits for Cyrillic/multiline text).
   - Match counts (`craft_find`) are computed from `wordcraft-cli text` with the same literal / case / whole-word rules before editing.
   - Saves to a sibling temp file `<dir>/.<name>.<uuid>.crafttmp.<ext>`, verifies exit code 0 and non-empty file, then atomically replaces the target with `rename()`. On any error, temp file is deleted and original is untouched.
3. **Preview Caching & Auto-Refresh**:
   - `render` uses `wordcraft-cli run --script -` with `file.exportPng` params `{ path, page, scale, markup }`: plain and markup previews both honor page/scale, and markup shows comments/tracked changes. (`convert --markup` was rejected at runtime because it ignores `--page`/`--scale`; `run --print` has no effect on export.)
   - Cached in memory (LRU, max 40 PNGs) keyed by `(path, mtimeMs, size, page, scale, markup)`.
   - Frontend polls lightweight `craft_info` every 3s only while visible to detect `mtimeMs` changes from WordCraft or agents.
4. **Path Resolution by `source`**:
   - `fileOpener` gives `{ path, source }`; for `workspace` and `thread-storage` the path is relative to the environment worktree / thread storage root, so `src/core/locate.ts` resolves it via `bb.sdk` (with repo-root fallback for changed files) before validating and calling the CLI. Files owned by a different host are rejected with a clear message because the local CLI can only access the BB server machine.
5. **Chat Integration**:
   - Uses `useComposer()` (`composer.insert(text, { at: "end" })` + `composer.focus()`) for **Send note/selection to chat** and **Looks good (approve)**.
   - Text-tab actions: **Quote to chat** and **To Find** (pre-fills the Edit tab's Find field with the selection). The Edit tab has Find-with-count, “Use selected text”, single-occurrence (default) vs all-matches scope, and case/whole-word options.
6. **Settings**:
   - Optional setting `wordcraftCliPath` and `wordcraftAppPath` (defaults to auto-detecting `C:\Program Files\WordCraft\wordcraft-cli.exe` and `wordcraft.exe`, then `PATH`).

## Verification Plan

- Unit tests: `node --experimental-strip-types --test tests/*.test.ts`
- Type check: `npx tsc --noEmit`
- Plugin build: `bb plugin build .`
- Live check: Install/reload in BB, test `wordcraft-cli` adapter against a real temporary `.docx` created via `wordcraft-cli run`.
