import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAtomicTempPath,
  discoverBinary,
  getExtension,
  validateDocumentPath,
} from "../src/core/paths.ts";
import { RenderCache } from "../src/core/render-cache.ts";
import { createDefaultAdapterToggles, isAdapterEnabled } from "../src/core/toggles.ts";
import { locateDocument, type LocateSdk } from "../src/core/locate.ts";
import { countLiteralOccurrences } from "../src/adapters/wordcraft.ts";
import { buildPdfEditArgs, parsePdfCraftInfo } from "../src/adapters/pdfcraft.ts";
import { formatDeckOutline, parseDeckCraftInfo } from "../src/adapters/deckcraft.ts";
import { formatPhotoCraftSummary, parsePhotoCraftInfo } from "../src/adapters/photocraft.ts";
import {
  formatFilmCraftSummary,
  isInlinePlayableVideoExt,
  parseFilmCraftProbe,
  videoMimeForExtension,
} from "../src/adapters/filmcraft.ts";
import { formatCadCraftSummary, parseCadCraftInfo } from "../src/adapters/cadcraft.ts";
import { formatEffectCraftSummary, parseEffectCraftInfo } from "../src/adapters/effectcraft.ts";
import { formatMailCraftListing, parseMailCraftInfo } from "../src/adapters/mailcraft.ts";
import { formatMaterialCraftSummary, materialCraftSceneForPage, parseMaterialCraftInfo } from "../src/adapters/materialcraft.ts";
import { formatTextureCraftSummary, parseTextureCraftInfo, textureCraftViewForPage } from "../src/adapters/texturecraft.ts";
import { formatSolidCraftSummary, parseSolidCraftEval, solidCraftViewForPage } from "../src/adapters/solidcraft.ts";
import { formatLightCraftSummary, parseLightCraftRenderOutput } from "../src/adapters/lightcraft.ts";
import { formatDesignCraftSummary, parseDesignCraftInspect } from "../src/adapters/designcraft.ts";
import { formatFigCraftSummary, parseFigCraftInfo } from "../src/adapters/figcraft.ts";
import { formatVectorCraftSummary, parseVectorCraftInfo } from "../src/adapters/vectorcraft.ts";
import { audioMimeForExtension, formatDuration, parseSoundCraftInfo } from "../src/adapters/soundcraft.ts";
import { parseCsvRows, parseGridCraftInfo } from "../src/adapters/gridcraft.ts";
import { createDefaultRegistry } from "../src/adapters/registry.ts";

describe("paths", () => {
  it("extracts lowercase extensions without dot", () => {
    assert.equal(getExtension("C:\\docs\\Report.DOCX"), "docx");
    assert.equal(getExtension("/tmp/file.odt"), "odt");
    assert.equal(getExtension("README"), "");
  });

  it("validates allowed document paths and rejects unsupported ones", () => {
    const valid = validateDocumentPath("C:\\docs\\test.docx");
    assert.ok(valid.toLowerCase().endsWith("test.docx"));

    assert.throws(() => validateDocumentPath(""));
    assert.throws(() => validateDocumentPath("C:\\docs\\bad.exe"));
    assert.throws(() => validateDocumentPath("C:\\docs\\a\0b.docx"));
  });

  it("builds sibling atomic temp paths with matching extension", () => {
    const tmp = buildAtomicTempPath("C:\\docs\\report.docx");
    assert.ok(tmp.startsWith("C:\\docs\\"));
    assert.ok(tmp.includes(".crafttmp.docx"));
    assert.notEqual(tmp, "C:\\docs\\report.docx");
  });

  it("discovers binary from configured path, defaults, and PATH", () => {
    const foundConfigured = discoverBinary({
      configuredPath: "/custom/wordcraft-cli",
      defaultCandidates: ["/default/wordcraft-cli"],
      pathNames: ["wordcraft-cli"],
      fileExists: (p) => p === "/custom/wordcraft-cli",
      envPath: "",
    });
    assert.equal(foundConfigured, "/custom/wordcraft-cli");

    const foundMissingConfigured = discoverBinary({
      configuredPath: "/missing/wordcraft-cli",
      defaultCandidates: ["/default/wordcraft-cli"],
      pathNames: ["wordcraft-cli"],
      fileExists: (p) => p === "/default/wordcraft-cli",
      envPath: "",
    });
    assert.equal(foundMissingConfigured, null);

    const foundDefault = discoverBinary({
      defaultCandidates: ["/default/wordcraft-cli"],
      pathNames: ["wordcraft-cli"],
      fileExists: (p) => p === "/default/wordcraft-cli",
      envPath: "",
    });
    assert.equal(foundDefault, "/default/wordcraft-cli");
  });
});

describe("locateDocument", () => {
  const sdk: LocateSdk = {
    environments: {
      get: async ({ environmentId }) => ({
        hostId: environmentId === "env-remote" ? "host-remote" : "host-primary",
        path: "C:\\work\\repo",
      }),
    },
    threads: {
      get: async () => ({ environmentId: "env-1" }),
      storageLocation: async () => ({
        hostId: "host-primary",
        storageRootPath: "C:\\storage\\thread",
      }),
    },
    projects: {
      get: async () => ({
        sources: [{ hostId: "host-primary", path: "C:\\work\\project", isDefault: true }],
      }),
    },
    system: { config: async () => ({ primaryHostId: "host-primary" }) },
    hosts: {
      pathsExist: async ({ paths }) => ({
        existence: Object.fromEntries(paths.map((p) => [p, false])),
      }),
    },
  };

  it("resolves workspace-relative paths against the environment root", async () => {
    const res = await locateDocument(
      sdk,
      { kind: "workspace", threadId: "t1", environmentId: "env-1", projectId: null },
      "docs/report.docx",
    );
    assert.equal(res.absPath, "C:\\work\\repo\\docs\\report.docx");
    assert.equal(res.hostId, "host-primary");
  });

  it("resolves thread-storage paths and refuses lexical escape", async () => {
    const res = await locateDocument(
      sdk,
      { kind: "thread-storage", threadId: "t1", environmentId: null, projectId: null },
      "report.docx",
    );
    assert.equal(res.absPath, "C:\\storage\\thread\\report.docx");

    await assert.rejects(() =>
      locateDocument(
        sdk,
        { kind: "thread-storage", threadId: "t1", environmentId: null, projectId: null },
        "..\\outside.docx",
      ),
    );
  });

  it("keeps host paths absolute and rejects relative ones", async () => {
    const res = await locateDocument(
      sdk,
      { kind: "host", threadId: null, environmentId: null, projectId: null, hostId: "host-primary" },
      "C:\\docs\\a.docx",
    );
    assert.equal(res.absPath, "C:\\docs\\a.docx");

    await assert.rejects(() =>
      locateDocument(
        sdk,
        { kind: "host", threadId: null, environmentId: null, projectId: null },
        "docs/report.docx",
      ),
    );
    await assert.rejects(() => locateDocument(sdk, undefined, "docs/report.docx"));
  });

  it("rejects files that belong to a different host", async () => {
    await assert.rejects(() =>
      locateDocument(
        sdk,
        { kind: "workspace", threadId: null, environmentId: "env-remote", projectId: null },
        "report.docx",
      ),
    );
    await assert.rejects(() =>
      locateDocument(
        sdk,
        { kind: "host", threadId: null, environmentId: null, projectId: null, hostId: "host-remote" },
        "C:\\docs\\a.docx",
      ),
    );
  });
});

describe("RenderCache", () => {
  it("evicts least recently used entry and invalidates by path", () => {
    const cache = new RenderCache(2);
    const k1 = { path: "a.docx", mtimeMs: 1, size: 10, page: 1, scale: 1, markup: false };
    const k2 = { path: "b.docx", mtimeMs: 1, size: 10, page: 1, scale: 1, markup: false };
    const k3 = { path: "c.docx", mtimeMs: 1, size: 10, page: 1, scale: 1, markup: false };

    cache.set(k1, Buffer.from("1"));
    cache.set(k2, Buffer.from("2"));
    // Touch k1 so k2 becomes oldest
    assert.equal(cache.get(k1)?.toString(), "1");
    cache.set(k3, Buffer.from("3"));

    assert.equal(cache.get(k2), undefined);
    assert.equal(cache.get(k1)?.toString(), "1");
    assert.equal(cache.get(k3)?.toString(), "3");

    cache.invalidatePath("a.docx");
    assert.equal(cache.get(k1), undefined);
    assert.equal(cache.size, 1);
  });
});

describe("countLiteralOccurrences", () => {
  it("counts case-insensitive, case-sensitive, and whole-word Cyrillic/Latin matches", () => {
    assert.equal(countLiteralOccurrences("Привет привет ПРИВЕТ", "привет", false, false), 3);
    assert.equal(countLiteralOccurrences("Привет привет ПРИВЕТ", "привет", true, false), 1);
    assert.equal(countLiteralOccurrences("акт, факты, акт.", "акт", false, true), 2);
    assert.equal(countLiteralOccurrences("a.b aXb", "a.b", false, false), 1);
    assert.equal(countLiteralOccurrences("abc", "", false, false), 0);
  });
});

describe("registry", () => {
  it("maps WordCraft, PdfCraft, and GridCraft extensions to their adapters", () => {
    const registry = createDefaultRegistry();
    for (const ext of ["docx", "doc", "odt", "rtf"]) {
      const adapter = registry.getAdapterForPath(`C:\\docs\\sample.${ext}`);
      assert.equal(adapter?.id, "wordcraft");
    }
    const pdfAdapter = registry.getAdapterForPath("C:\\docs\\scan.PDF");
    assert.equal(pdfAdapter?.id, "pdfcraft");
    for (const ext of ["xlsx", "xls", "csv", "tsv", "ods"]) {
      const gridAdapter = registry.getAdapterForPath(`C:\\docs\\table.${ext}`);
      assert.equal(gridAdapter?.id, "gridcraft");
    }
    for (const ext of ["pptx", "deckcraft"]) {
      const deckAdapter = registry.getAdapterForPath(`C:\\docs\\slides.${ext}`);
      assert.equal(deckAdapter?.id, "deckcraft");
    }
    for (const ext of ["wav", "mp3", "flac", "m4a", "ogg", "opus", "aac", "aiff", "scraft"]) {
      const audioAdapter = registry.getAdapterForPath(`C:\\audio\\clip.${ext}`);
      assert.equal(audioAdapter?.id, "soundcraft");
    }
    for (const ext of ["png", "jpg", "jpeg", "webp", "gif", "bmp", "tif", "tiff", "psd", "pcraft", "exr"]) {
      const photoAdapter = registry.getAdapterForPath(`C:\\img\\pic.${ext}`);
      assert.equal(photoAdapter?.id, "photocraft");
    }
    for (const ext of ["mp4", "mov", "mkv", "webm", "avi", "mxf", "m4v", "ts", "mts", "fcproj"]) {
      const videoAdapter = registry.getAdapterForPath(`C:\\video\\clip.${ext}`);
      assert.equal(videoAdapter?.id, "filmcraft");
    }
    for (const ext of ["svg", "svgz", "ai", "ait", "eps", "vectorcraft", "drawcraft", "vctemplate", "dxf", "cdr", "afdesign"]) {
      const vecAdapter = registry.getAdapterForPath(`C:\\art\\logo.${ext}`);
      assert.equal(vecAdapter?.id, "vectorcraft");
    }
    for (const ext of ["figcraft", "fig", "sketch", "xd", "penpot", "jam"]) {
      const figAdapter = registry.getAdapterForPath(`C:\\ui\\mock.${ext}`);
      assert.equal(figAdapter?.id, "figcraft");
    }
    for (const ext of ["designcraft", "idml"]) {
      const dcAdapter = registry.getAdapterForPath(`C:\\layout\\brochure.${ext}`);
      assert.equal(dcAdapter?.id, "designcraft");
    }
    for (const ext of ["dwg", "dwt"]) {
      const cadAdapter = registry.getAdapterForPath(`C:\\cad\\plan.${ext}`);
      assert.equal(cadAdapter?.id, "cadcraft");
    }
    for (const ext of ["dng", "cr2", "cr3", "nef", "arw", "raf", "orf", "rw2", "pef", "srw", "avif", "heic", "heif", "jxl", "lcpreset"]) {
      const lcAdapter = registry.getAdapterForPath(`C:\\raw\\shot.${ext}`);
      assert.equal(lcAdapter?.id, "lightcraft");
    }
    for (const ext of ["ecproj", "ecprojx", "ectemplate", "ecpreset", "aep", "aepx"]) {
      const ecAdapter = registry.getAdapterForPath(`C:\\vfx\\intro.${ext}`);
      assert.equal(ecAdapter?.id, "effectcraft");
    }
    for (const ext of ["sc", "step", "stp", "iges", "igs", "stl", "3mf"]) {
      const scAdapter = registry.getAdapterForPath(`C:\\3d\\part.${ext}`);
      assert.equal(scAdapter?.id, "solidcraft");
    }
    for (const ext of ["mcmat", "mcraft", "sbs", "sbsar"]) {
      const mcAdapter = registry.getAdapterForPath(`C:\\mat\\brick.${ext}`);
      assert.equal(mcAdapter?.id, "materialcraft");
    }
    for (const ext of ["tcraft", "spp", "glb", "gltf", "obj", "fbx", "dae", "ply", "abc", "usd", "usdz"]) {
      const tcAdapter = registry.getAdapterForPath(`C:\\tex\\crate.${ext}`);
      assert.equal(tcAdapter?.id, "texturecraft");
    }
    for (const ext of ["mailcraft", "eml", "mbox", "ics", "vcf"]) {
      const mcAdapter = registry.getAdapterForPath(`C:\\mail\\inbox.${ext}`);
      assert.equal(mcAdapter?.id, "mailcraft");
    }
    assert.equal(registry.getAdapterForPath("C:\\docs\\sample.xyz"), undefined);
  });
});

describe("mailcraft helpers", () => {
  it("parses mailcraft-cli info and formats mailbox listing", () => {
    const info = parseMailCraftInfo(
      '{"messages":25,"unread":5,"folders":10,"contacts":9,"events":10,"tasks":6}',
    );
    assert.equal(info.messages, 25);
    assert.equal(info.unread, 5);
    const text = formatMailCraftListing(
      info,
      '{"messages":[{"subject":"Welcome","from":"Alice","date":"2026-12-23T00:00:00Z","read":false,"snippet":"Hello"}]}',
    );
    assert.ok(text.includes("Messages: 25 (5 unread)"));
    assert.ok(text.includes("● Welcome"));
    assert.ok(text.includes("Alice · 2026-12-23"));
  });
});

describe("texturecraft helpers", () => {
  it("parses texturecraft-cli info JSON, maps view pages, and formats summary", () => {
    const info = parseTextureCraftInfo(
      '{"textureSets":[{"name":"Crate","layers":[{},{}]}],"mesh":{"triangles":1200}}',
    );
    assert.equal(info.textureSetCount, 1);
    assert.equal(info.layerCount, 2);
    assert.equal(info.triangles, 1200);
    assert.equal(textureCraftViewForPage(1), "3d");
    assert.equal(textureCraftViewForPage(2), "uv");
    assert.equal(textureCraftViewForPage(3), "2d");
    const summary = formatTextureCraftSummary(info);
    assert.ok(summary.includes("Crate"));
    assert.ok(summary.includes("Triangles: 1200"));
  });
});

describe("materialcraft helpers", () => {
  it("parses materialcraft-cli info JSON, maps scene pages, and formats summary", () => {
    const info = parseMaterialCraftInfo(
      '{"cookMs":28.2,"documents":[{"active":true,"name":"Brick PBR","graphs":[{"name":"Brick"}]}]}',
    );
    assert.equal(info.name, "Brick PBR");
    assert.deepEqual(info.graphNames, ["Brick"]);
    assert.equal(materialCraftSceneForPage(1), "material_ball");
    assert.equal(materialCraftSceneForPage(4), "torus");
    const summary = formatMaterialCraftSummary(info);
    assert.ok(summary.includes("Brick PBR"));
    assert.ok(summary.includes("28.2 ms"));
  });
});

describe("solidcraft helpers", () => {
  it("parses solidcraft-cli eval JSON, maps view pages, and formats summary", () => {
    const info = parseSolidCraftEval(
      '{"body_count":2,"bodies":[{"name":"Plate"},{"name":"Boss"}],"timeline":[{},{}],"total":{"volume_mm3":34454.8,"area_mm2":8959.2,"mass_g":44.45,"faces":9,"edges":15,"vertices":10}}',
    );
    assert.equal(info.bodyCount, 2);
    assert.equal(info.featureCount, 2);
    assert.deepEqual(info.bodyNames, ["Plate", "Boss"]);
    assert.equal(solidCraftViewForPage(1), "iso");
    assert.equal(solidCraftViewForPage(3), "top");
    const summary = formatSolidCraftSummary(info);
    assert.ok(summary.includes("Bodies (2): Plate, Boss"));
    assert.ok(summary.includes("44.45 g"));
  });
});

describe("effectcraft helpers", () => {
  it("parses effectcraft-cli info --json and formats summary", () => {
    const info = parseEffectCraftInfo(
      '{"activeComp":{"name":"Intro","width":1920,"height":1080,"frameRate":29.97,"duration":10,"layers":[{"name":"Title","type":"Text"}]},"project":{"bitDepth":"8 bpc","items":[{"type":"Composition"},{"type":"Solid"}]}}',
    );
    assert.equal(info.compName, "Intro");
    assert.equal(info.width, 1920);
    assert.equal(info.compCount, 1);
    const summary = formatEffectCraftSummary(info);
    assert.ok(summary.includes("Active comp: Intro"));
    assert.ok(summary.includes("1920 × 1080 px"));
    assert.ok(summary.includes("Title (Text)"));
  });
});

describe("lightcraft helpers", () => {
  it("parses lightcraft-cli render JSON line and formats summary", () => {
    const meta = parseLightCraftRenderOutput(
      'lightcraft-cli: wrote out.png (320×180)\n{"height":180,"ms":1200,"path":"out.png","sidecars":["shot.xmp"],"width":320}',
    );
    assert.equal(meta.width, 320);
    assert.equal(meta.height, 180);
    assert.deepEqual(meta.sidecars, ["shot.xmp"]);
    const summary = formatLightCraftSummary("shot.avif", "avif", 2048, meta);
    assert.ok(summary.includes("320 × 180 px"));
    assert.ok(summary.includes("shot.xmp"));
  });
});

describe("cadcraft helpers", () => {
  it("parses cadcraft-cli info JSON and formats summary", () => {
    const info = parseCadCraftInfo(
      '{"title":"floorplan.dwg","space":"Model","entityCount":16,"counts":{"Line":7,"Arc":1},"layers":[{"name":"0"},{"name":"A-WALL"}],"layouts":["Layout1","Layout2"]}',
    );
    assert.equal(info.entityCount, 16);
    assert.deepEqual(info.layerNames, ["0", "A-WALL"]);
    const summary = formatCadCraftSummary(info);
    assert.ok(summary.includes("Entities: 16"));
    assert.ok(summary.includes("A-WALL"));
    assert.ok(summary.includes("Layout1, Layout2"));
  });
});

describe("designcraft helpers", () => {
  it("parses document.inspect JSON line and formats summary", () => {
    const info = parseDesignCraftInspect(
      '{"pageCount":4,"settings":{"pageWidth":612,"pageHeight":792,"intent":"print","facingPages":true},"layers":[{"name":"Layer 1"}],"paragraphStyles":["Body","Headline"],"characterStyles":["Emphasis"],"spreads":[{},{}]}',
    );
    assert.equal(info.pageCount, 4);
    assert.equal(info.pageWidth, 612);
    assert.equal(info.pageHeight, 792);
    assert.equal(info.facingPages, true);
    assert.deepEqual(info.layerNames, ["Layer 1"]);
    const summary = formatDesignCraftSummary(info);
    assert.ok(summary.includes("Pages: 4"));
    assert.ok(summary.includes("612 × 792 pt"));
    assert.ok(summary.includes("Layer 1"));
  });
});

describe("figcraft helpers", () => {
  it("parses figcraft-cli info --json and formats summary", () => {
    const info = parseFigCraftInfo(
      '{"name":"demo-ui","nodes":13,"styles":2,"variables":4,"images":1,"missingFonts":[],"pages":[{"name":"Page 1","nodes":12,"frames":[{"id":2,"name":"Hero"}]}],"notes":[]}',
    );
    assert.equal(info.name, "demo-ui");
    assert.equal(info.totalNodes, 13);
    assert.equal(info.pages.length, 1);
    assert.equal(info.pages[0].frames, 1);
    const summary = formatFigCraftSummary(info);
    assert.ok(summary.includes("Nodes: 13"));
    assert.ok(summary.includes("Page 1 (1 frames, 12 nodes)"));
  });
});

describe("adapter toggles", () => {
  it("enables all adapters by default and respects explicit false toggles", () => {
    const defaults = createDefaultAdapterToggles();
    assert.equal(isAdapterEnabled(defaults, "wordcraft"), true);
    assert.equal(isAdapterEnabled(defaults, "vectorcraft"), true);
    assert.equal(isAdapterEnabled({ ...defaults, filmcraft: false }, "filmcraft"), false);
    assert.equal(isAdapterEnabled({}, "pdfcraft"), true);
  });
});

describe("vectorcraft helpers", () => {
  it("parses vectorcraft-cli info JSON and formats summary", () => {
    const info = parseVectorCraftInfo(
      '{"artboards":[{"name":"Artboard 1","rect":[0,0,640,360]}],"fonts":[{"family":"IBM Plex Sans","style":"Regular","status":"missing"}],"info":{"artboards":1,"colorMode":"rgb","objects":5,"title":"demo.svg","units":"Pixels"},"kinds":{"Layer":1,"Path":3,"Type":1},"warnings":[]}',
    );
    assert.equal(info.artboards, 1);
    assert.equal(info.objects, 5);
    assert.equal(info.width, 640);
    assert.equal(info.height, 360);
    const summary = formatVectorCraftSummary(info);
    assert.ok(summary.includes("640 × 360 Pixels"));
    assert.ok(summary.includes("Objects: 5"));
    assert.ok(summary.includes("Path: 3"));
    assert.ok(summary.includes("IBM Plex Sans Regular (missing)"));
  });
});

describe("filmcraft helpers", () => {
  it("parses filmcraft-cli probe JSON and formats summary & MIME types", () => {
    const info = parseFilmCraftProbe(
      '{"container":"MPEG-4","duration":508032000000,"video":{"codec":"H.264 (High)","width":320,"height":180,"frame_rate":{"num":24,"den":1}},"audio_streams":[{"codec":"AAC","sample_rate":44100,"channels":1}]}',
    );
    assert.equal(info.container, "MPEG-4");
    assert.equal(info.width, 320);
    assert.equal(info.height, 180);
    assert.equal(info.fps, 24);
    assert.equal(info.seconds, 2);
    assert.equal(info.hasAudio, true);
    const summary = formatFilmCraftSummary(info);
    assert.ok(summary.includes("320 × 180 px"));
    assert.ok(summary.includes("24 fps"));
    assert.ok(summary.includes("AAC"));
    assert.equal(videoMimeForExtension("mp4"), "video/mp4");
    assert.equal(videoMimeForExtension("webm"), "video/webm");
    assert.equal(isInlinePlayableVideoExt("mp4"), true);
    assert.equal(isInlinePlayableVideoExt("mxf"), false);
  });
});

describe("photocraft helpers", () => {
  it("parses photocraft-cli info JSON and formats summary", () => {
    const info = parsePhotoCraftInfo(
      '{"width": 1920, "height": 1080, "mode": "Rgb", "depth": 8, "resolution": 300, "layers": [{"name": "BG"}, {"name": "Title"}]}',
    );
    assert.equal(info.width, 1920);
    assert.equal(info.height, 1080);
    assert.equal(info.layerCount, 2);
    const summary = formatPhotoCraftSummary(info);
    assert.ok(summary.includes("1920 × 1080 px"));
    assert.ok(summary.includes("BG, Title"));
  });
});

describe("soundcraft helpers", () => {
  it("parses soundcraft-cli info JSON and formats durations & MIME types", () => {
    const info = parseSoundCraftInfo(
      '{"format":"Wav","sample_rate":44100,"channels":2,"sample_format":"Int16","seconds":125.4,"frames":5530140}',
    );
    assert.equal(info.format, "Wav");
    assert.equal(info.sampleRate, 44100);
    assert.equal(info.channels, 2);
    assert.equal(formatDuration(info.seconds), "2:05");
    assert.equal(formatDuration(3661), "1:01:01");
    assert.equal(audioMimeForExtension("mp3"), "audio/mpeg");
    assert.equal(audioMimeForExtension("wav"), "audio/wav");
  });
});

describe("deckcraft helpers", () => {
  it("parses deckcraft-cli info JSON and formats slide outline", () => {
    const info = parseDeckCraftInfo(
      '{"slides": [{"index": 0, "title": "Intro", "layout": "Title", "notes": "Welcome", "shapes": 3}, {"index": 1, "title": "Demo", "layout": "Blank", "notes": "", "shapes": 5}]}',
    );
    assert.equal(info.slideCount, 2);
    assert.equal(info.slides[0].title, "Intro");
    const outline = formatDeckOutline(info.slides);
    assert.ok(outline.includes("Slide 1: Intro (Title)"));
    assert.ok(outline.includes("Notes: Welcome"));
    assert.ok(outline.includes("Slide 2: Demo (Blank)"));
  });
});

describe("gridcraft helpers", () => {
  it("parses gridcraft-cli info JSON sheets", () => {
    const info = parseGridCraftInfo(
      '{"activeSheet": 1, "sheets": [{"name": "Лист1", "usedRange": "A1:C5", "cells": 15}, {"name": "Итог", "usedRange": "A1:B2", "cells": 4, "protected": true}]}',
    );
    assert.equal(info.activeSheetIndex, 1);
    assert.equal(info.sheets.length, 2);
    assert.equal(info.sheets[0].name, "Лист1");
    assert.equal(info.sheets[1].protected, true);
  });

  it("parses RFC-4180 CSV with quotes, commas, escaped quotes, and Cyrillic", () => {
    const rows = parseCsvRows('№,Имя,Описание\r\n1,"Иванов, П.","Сказал ""ок"""\n2,Петрова,Тест');
    assert.deepEqual(rows, [
      ["№", "Имя", "Описание"],
      ["1", "Иванов, П.", 'Сказал "ок"'],
      ["2", "Петрова", "Тест"],
    ]);
  });
});

describe("pdfcraft helpers", () => {
  it("parses pdfcraft-cli info JSON including encrypted flag", () => {
    assert.deepEqual(parsePdfCraftInfo('{"pages": 7, "encrypted": false}'), {
      pages: 7,
      encrypted: false,
    });
    assert.deepEqual(parsePdfCraftInfo('{"pdf_pages": 3, "encrypted": true}'), {
      pages: 3,
      encrypted: true,
    });
  });

  it("builds safe edit arguments and rejects invalid page edits", () => {
    assert.deepEqual(
      buildPdfEditArgs("C:\\a.pdf", "C:\\tmp.pdf", { kind: "rotate", page: 2, degrees: 90 }, 3),
      ["edit", "C:\\a.pdf", "--out", "C:\\tmp.pdf", "--rotate", "2:90"],
    );
    assert.deepEqual(
      buildPdfEditArgs("C:\\a.pdf", "C:\\tmp.pdf", { kind: "delete", page: 2 }, 3),
      ["edit", "C:\\a.pdf", "--out", "C:\\tmp.pdf", "--delete", "2"],
    );
    assert.deepEqual(
      buildPdfEditArgs("C:\\a.pdf", "C:\\tmp.pdf", { kind: "move", fromPage: 3, toPage: 1 }, 3),
      ["edit", "C:\\a.pdf", "--out", "C:\\tmp.pdf", "--move", "3:1"],
    );
    assert.throws(() =>
      buildPdfEditArgs("C:\\a.pdf", "C:\\tmp.pdf", { kind: "delete", page: 1 }, 1),
    );
    assert.throws(() =>
      buildPdfEditArgs("C:\\a.pdf", "C:\\tmp.pdf", { kind: "rotate", page: 5, degrees: 90 }, 3),
    );
  });
});
