import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useComposer, useRpc, type PluginFileOpenerProps } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "../../server.ts";

type ViewerTab = "pages" | "text" | "edit";

const IS_RU =
  typeof navigator !== "undefined" && /^ru\b/i.test(navigator.language || "");

const L = IS_RU
  ? {
      pages: "Страницы",
      text: "Текст",
      edit: "Правка",
      markup: "Пометки",
      markupTitle: "Показать комментарии и отслеживаемые правки рядом со страницей",
      markupOn: "Пометки включены: комментарии и правки будут показаны сбоку, если они есть",
      markupOff: "Пометки выключены",
      openApp: "Открыть в WordCraft",
      refresh: "Обновить",
      approve: "Всё ок, сохраняй",
      sendNote: "В чат",
      quoteSel: "Цитату в чат",
      notePlaceholder: "Замечание для агента (например: «на стр. 2 поправь дату»)...",
      findLabel: "Найти",
      replaceLabel: "Заменить на",
      matchCase: "Учитывать регистр",
      wholeWord: "Слово целиком",
      findBtn: "Найти",
      checkingFind: "Ищу...",
      foundCount: (n: number) => `Найдено: ${n}`,
      notFound: "Ничего не найдено",
      useSelection: "Выделенное в «Найти»",
      needSelection: "Сначала выделите текст во вкладке «Текст».",
      replaceScope: "Что заменить",
      replaceOne: "Только вхождение №",
      replaceAll: "Все совпадения",
      occurrenceLabel: "Номер вхождения",
      replacedOne: (occ: number, total: number) =>
        `Заменено вхождение ${occ} из ${total}. Файл сохранён.`,
      replacedAll: (n: number) => `Заменено совпадений: ${n}. Файл сохранён.`,
      noMatches: "Совпадений не найдено — файл не изменён.",
      toFind: "В «Найти»",
      addToList: "＋ В список",
      addedToList: "Фрагмент добавлен в список",
      collectedTitle: (n: number) => `Выбрано фрагментов: ${n}`,
      removeItem: "Убрать",
      clearList: "Очистить",
      sendCollected: (n: number) => `В чат (${n})`,
      applyEdit: "Заменить и сохранить",
      applying: "Сохраняю...",
      loading: "Рендерю через WordCraft...",
      words: "слов",
      paragraphs: "абз.",
      readOnly: "только чтение",
      prev: "←",
      next: "→",
      of: "из",
      pageLabel: "Номер страницы",
      editHint:
        "Безопасная замена текста через wordcraft-cli (сохраняет стили, таблицы и колонтитулы). Сначала нажмите «Найти», чтобы увидеть число совпадений; по умолчанию заменяется только выбранное вхождение. Для сложной вёрстки нажмите «Открыть в WordCraft» — после Ctrl+S превью здесь обновится само.",
      textHint:
        "Выделите фрагмент: «В список» добавит цитату (и текущее замечание из поля внизу) для отправки одним сообщением, «В „Найти“» откроет правку, «Цитату в чат» отправит сразу.",
      approveMsg: (name: string) =>
        `Проверил(а) документ «${name}» — всё ок, ошибок нет, можно сохранять / завершать.`,
      noteSent: "Добавлено в поле чата",
      emptySelection: "Сначала выделите текст в документе или напишите замечание.",
      fileUpdated: "Файл обновился на диске — превью перезагружено",
      openedInApp: "Открыл в WordCraft",
      missingCli:
        "Не найден wordcraft-cli.exe. Установите WordCraft или укажите путь в настройках плагина Craft Bridge.",
      openPdfApp: "Открыть в PdfCraft",
      openedInPdfApp: "Открыл в PdfCraft",
      loadingPdf: "Рендерю через PdfCraft...",
      pagesCount: (n: number) => `${n} стр.`,
      noPdfText:
        "В этом PDF нет текстового слоя (похоже на скан). Страницы можно смотреть и поворачивать здесь, а для распознавания текста (OCR) нажмите «Открыть в PdfCraft».",
      pdfEditHint:
        "Безопасные операции со страницами через pdfcraft-cli (файл перезаписывается атомарно). Для заметок, подписей, OCR и редактирования текста нажмите «Открыть в PdfCraft» — после сохранения превью здесь обновится само.",
      rotateLeft: "↺ Повернуть на 270°",
      rotateRight: "↻ Повернуть на 90°",
      rotate180: "⇅ Повернуть на 180°",
      deletePage: "Удалить текущую страницу",
      deleteLastHint: "Нельзя удалить единственную страницу PDF.",
      movePageLabel: "Переместить текущую страницу на позицию",
      movePageBtn: "Переместить",
      pageOpDone: (msg: string) => msg,
      openGridApp: "Открыть в GridCraft",
      openedInGridApp: "Открыл в GridCraft",
      loadingGrid: "Загружаю таблицу через GridCraft...",
      tableTab: "Таблица",
      formulas: "Формулы",
      emptySheet: "Лист пуст.",
      sheetsCount: (n: number) => `${n} лист.`,
      cellsCount: (n: number) => `${n} яч.`,
      truncatedHint: (maxR: number, maxC: number) =>
        `Показаны первые ${maxR} строк и ${maxC} столбцов. Для полной таблицы нажмите «Открыть в GridCraft».`,
      openDeckApp: "Открыть в DeckCraft",
      loadingDeck: "Рендерю слайд через DeckCraft...",
      slidesTab: "Слайды",
      slidesCount: (n: number) => `${n} слайд.`,
      openAudioApp: "Открыть в SoundCraft",
      loadingAudio: "Загружаю аудио через SoundCraft...",
      audioTab: "Аудио",
      audioTooLarge: "Файл больше 25 МБ — встроенный плеер пропущен. Нажмите «Открыть в SoundCraft».",
      audioSessionHint: "Это проект-сессия SoundCraft (.scraft). Нажмите «Открыть в SoundCraft» для работы.",
      insertTimecode: "⏱ Таймкод в заметку",
      timecodeAdded: (tc: string) => `Таймкод ${tc} добавлен в замечание`,
      openPhotoApp: "Открыть в PhotoCraft",
      loadingPhoto: "Открываю изображение через PhotoCraft...",
      imageTab: "Просмотр",
      infoTab: "Слои / Инфо",
      openVideoApp: "Открыть в FilmCraft",
      loadingVideo: "Загружаю видео через FilmCraft...",
      videoTab: "Видео",
      videoTooLarge: "Файл больше 25 МБ — встроенный плеер пропущен. Нажмите «Открыть в FilmCraft».",
      videoProjectHint: "Это проект FilmCraft (.fcproj). Нажмите «Открыть в FilmCraft» для работы.",
      videoCodecHint: "Контейнер не поддерживается встроенным плеером браузера. Нажмите «Открыть в FilmCraft».",
      openVectorApp: "Открыть в VectorCraft",
      loadingVector: "Рендерю вектор через VectorCraft...",
      vectorInfoTab: "Инфо",
      artboardsCount: (n: number) => `${n} артб.`,
      objectsCount: (n: number) => `${n} об.`,
      openFigApp: "Открыть в FigCraft",
      loadingFig: "Рендерю макет через FigCraft...",
      figNodesCount: (n: number) => `${n} узл.`,
      openDesignApp: "Открыть в DesignCraft",
      loadingDesign: "Рендерю вёрстку через DesignCraft...",
      openCadApp: "Открыть в CADCraft",
      loadingCad: "Рендерю чертёж через CADCraft...",
      cadEntitiesCount: (n: number) => `${n} элем.`,
      cadLayersCount: (n: number) => `${n} сл.`,
      openLightApp: "Открыть в LightCraft",
      loadingLight: "Проявляю снимок через LightCraft...",
      openEffectApp: "Открыть в EffectCraft",
      loadingEffect: "Рендерю кадр через EffectCraft...",
      effectTab: "Кадры",
      effectMeta: (layers: number, comps: number) => `${comps} комп. · ${layers} сл.`,
      openSolidApp: "Открыть в SolidCraft",
      loadingSolid: "Рендерю 3D-вид через SolidCraft...",
      solidTab: "3D-виды",
      solidMeta: (bodies: number, features: number) => `${bodies} тел · ${features} опер.`,
      openMaterialApp: "Открыть в MaterialCraft",
      loadingMaterial: "Рендерю 3D-материал через MaterialCraft...",
      materialTab: "Материал",
      materialMeta: (graphs: number, docs: number) => `${docs} док. · ${graphs} граф.`,
      openTextureApp: "Открыть в TextureCraft",
      loadingTexture: "Рендерю 3D-текстуру через TextureCraft...",
      textureTab: "3D / UV",
      textureMeta: (sets: number, layers: number) => `${sets} наб. · ${layers} сл.`,
      openMailApp: "Открыть в MailCraft",
      loadingMail: "Загружаю почту через MailCraft...",
      mailTab: "Письма",
      mailMeta: (msgs: number, unread: number) => `${msgs} писем · ${unread} непрочит.`,
    }
  : {
      pages: "Pages",
      text: "Text",
      edit: "Edit",
      markup: "Revisions",
      markupTitle: "Show comments and tracked changes beside the page",
      markupOn: "Revisions on: comments and tracked changes are shown beside the page, if any",
      markupOff: "Revisions off",
      openApp: "Open in WordCraft",
      refresh: "Refresh",
      approve: "Looks good",
      sendNote: "To chat",
      quoteSel: "Quote to chat",
      notePlaceholder: "Note for agent (e.g. 'fix date on page 2')...",
      findLabel: "Find",
      replaceLabel: "Replace with",
      matchCase: "Match case",
      wholeWord: "Whole word",
      findBtn: "Find",
      checkingFind: "Searching...",
      foundCount: (n: number) => `Matches: ${n}`,
      notFound: "Nothing found",
      useSelection: "Use selected text",
      needSelection: "Select text in the Text tab first.",
      replaceScope: "Replace scope",
      replaceOne: "Only occurrence #",
      replaceAll: "All matches",
      occurrenceLabel: "Occurrence number",
      replacedOne: (occ: number, total: number) =>
        `Replaced occurrence ${occ} of ${total}. File saved.`,
      replacedAll: (n: number) => `Replaced ${n} match${n === 1 ? "" : "es"}. File saved.`,
      noMatches: "No matches found — file unchanged.",
      toFind: "To Find",
      addToList: "+ Add to list",
      addedToList: "Fragment added to list",
      collectedTitle: (n: number) => `Selected fragments: ${n}`,
      removeItem: "Remove",
      clearList: "Clear",
      sendCollected: (n: number) => `To chat (${n})`,
      applyEdit: "Replace & Save",
      applying: "Saving...",
      loading: "Rendering with WordCraft...",
      words: "words",
      paragraphs: "paras",
      readOnly: "read-only",
      prev: "←",
      next: "→",
      of: "of",
      pageLabel: "Page number",
      editHint:
        "Safe literal text replacement via wordcraft-cli (preserves styles, tables, headers). Click Find to see the match count; by default only the chosen occurrence is replaced. For complex layout edits, click Open in WordCraft — saving refreshes this preview automatically.",
      textHint:
        "Select a fragment: \"Add to list\" collects the quote (with the note from the bottom field) for one combined message, \"To Find\" opens the Edit tab, \"Quote to chat\" sends it right away.",
      approveMsg: (name: string) =>
        `Reviewed "${name}" — looks good, no issues found, ok to save / finalize.`,
      noteSent: "Added to chat composer",
      emptySelection: "Select text in the document or type a note first.",
      fileUpdated: "File updated on disk — preview refreshed",
      openedInApp: "Opened in WordCraft",
      missingCli:
        "wordcraft-cli.exe not found. Install WordCraft or set its path in Craft Bridge plugin settings.",
      openPdfApp: "Open in PdfCraft",
      openedInPdfApp: "Opened in PdfCraft",
      loadingPdf: "Rendering with PdfCraft...",
      pagesCount: (n: number) => `${n} page${n === 1 ? "" : "s"}`,
      noPdfText:
        "No selectable text layer found in this PDF (looks like a scan). You can preview and rotate pages here, or click Open in PdfCraft to run OCR.",
      pdfEditHint:
        "Safe page-level operations via pdfcraft-cli (atomic overwrite). For annotations, signing, OCR, or text edits, click Open in PdfCraft — saving refreshes this preview automatically.",
      rotateLeft: "↺ Rotate 270°",
      rotateRight: "↻ Rotate 90°",
      rotate180: "⇅ Rotate 180°",
      deletePage: "Delete current page",
      deleteLastHint: "Cannot delete the only remaining page.",
      movePageLabel: "Move current page to position",
      movePageBtn: "Move",
      pageOpDone: (msg: string) => msg,
      openGridApp: "Open in GridCraft",
      openedInGridApp: "Opened in GridCraft",
      loadingGrid: "Loading spreadsheet with GridCraft...",
      tableTab: "Table",
      formulas: "Formulas",
      emptySheet: "Sheet is empty.",
      sheetsCount: (n: number) => `${n} sheet${n === 1 ? "" : "s"}`,
      cellsCount: (n: number) => `${n} cells`,
      truncatedHint: (maxR: number, maxC: number) =>
        `Showing first ${maxR} rows and ${maxC} columns. Click Open in GridCraft for the full spreadsheet.`,
      openDeckApp: "Open in DeckCraft",
      loadingDeck: "Rendering slide with DeckCraft...",
      slidesTab: "Slides",
      slidesCount: (n: number) => `${n} slide${n === 1 ? "" : "s"}`,
      openAudioApp: "Open in SoundCraft",
      loadingAudio: "Loading audio with SoundCraft...",
      audioTab: "Audio",
      audioTooLarge: "File exceeds 25 MB — inline player skipped. Click Open in SoundCraft.",
      audioSessionHint: "This is a SoundCraft session (.scraft). Click Open in SoundCraft to edit.",
      insertTimecode: "⏱ Timecode to note",
      timecodeAdded: (tc: string) => `Added timecode ${tc} to note`,
      openPhotoApp: "Open in PhotoCraft",
      loadingPhoto: "Loading image with PhotoCraft...",
      imageTab: "Preview",
      infoTab: "Layers / Info",
      openVideoApp: "Open in FilmCraft",
      loadingVideo: "Loading video with FilmCraft...",
      videoTab: "Video",
      videoTooLarge: "File exceeds 25 MB — inline player skipped. Click Open in FilmCraft.",
      videoProjectHint: "This is a FilmCraft project (.fcproj). Click Open in FilmCraft to edit.",
      videoCodecHint: "Container is not supported by the inline browser player. Click Open in FilmCraft.",
      openVectorApp: "Open in VectorCraft",
      loadingVector: "Rendering vector with VectorCraft...",
      vectorInfoTab: "Info",
      artboardsCount: (n: number) => `${n} artboard${n === 1 ? "" : "s"}`,
      objectsCount: (n: number) => `${n} obj.`,
      openFigApp: "Open in FigCraft",
      loadingFig: "Rendering design with FigCraft...",
      figNodesCount: (n: number) => `${n} nodes`,
      openDesignApp: "Open in DesignCraft",
      loadingDesign: "Rendering layout with DesignCraft...",
      openCadApp: "Open in CADCraft",
      loadingCad: "Rendering drawing with CADCraft...",
      cadEntitiesCount: (n: number) => `${n} entities`,
      cadLayersCount: (n: number) => `${n} layers`,
      openLightApp: "Open in LightCraft",
      loadingLight: "Developing photo with LightCraft...",
      openEffectApp: "Open in EffectCraft",
      loadingEffect: "Rendering frame with EffectCraft...",
      effectTab: "Frames",
      effectMeta: (layers: number, comps: number) => `${comps} comps · ${layers} layers`,
      openSolidApp: "Open in SolidCraft",
      loadingSolid: "Rendering 3D view with SolidCraft...",
      solidTab: "3D Views",
      solidMeta: (bodies: number, features: number) => `${bodies} bodies · ${features} features`,
      openMaterialApp: "Open in MaterialCraft",
      loadingMaterial: "Rendering 3D material with MaterialCraft...",
      materialTab: "Material",
      materialMeta: (graphs: number, docs: number) => `${docs} docs · ${graphs} graphs`,
      openTextureApp: "Open in TextureCraft",
      loadingTexture: "Rendering 3D texture with TextureCraft...",
      textureTab: "3D / UV",
      textureMeta: (sets: number, layers: number) => `${sets} sets · ${layers} layers`,
      openMailApp: "Open in MailCraft",
      loadingMail: "Loading mailbox with MailCraft...",
      mailTab: "Messages",
      mailMeta: (msgs: number, unread: number) => `${msgs} msgs · ${unread} unread`,
    };

const ZOOM_STEPS = [0.75, 1, 1.25, 1.5, 2, 2.5];

interface DocInfo {
  path: string;
  name: string;
  adapterId: "wordcraft" | "pdfcraft" | "gridcraft" | "deckcraft" | "soundcraft" | "photocraft" | "filmcraft" | "vectorcraft" | "figcraft" | "designcraft" | "cadcraft" | "lightcraft" | "effectcraft" | "solidcraft" | "materialcraft" | "texturecraft" | "mailcraft";
  pages: number;
  words: number;
  paragraphs: number;
  size: number;
  mtimeMs: number;
  readOnly: boolean;
}

interface CollectedFragment {
  id: number;
  quote: string;
  note: string;
}

const truncate = (input: string, max: number): string => {
  const oneLine = input.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
};

export function CraftViewer({ path, source }: PluginFileOpenerProps) {
  const rpc = useRpc<typeof rpcContract>();
  const composer = useComposer();

  const sourcePayload = useMemo(() => {
    if (!source) return undefined;
    return {
      kind: source.kind,
      threadId: source.threadId ?? null,
      environmentId: source.environmentId ?? null,
      projectId: source.projectId ?? null,
      hostId: source.experimental_hostId ?? null,
    };
  }, [
    source?.kind,
    source?.threadId,
    source?.environmentId,
    source?.projectId,
    source?.experimental_hostId,
  ]);
  const sourceKey = sourcePayload ? JSON.stringify(sourcePayload) : "";

  const [tab, setTab] = useState<ViewerTab>("pages");
  const [info, setInfo] = useState<DocInfo | null>(null);
  const [page, setPage] = useState(1);
  const [zoomIdx, setZoomIdx] = useState(3); // 1.5x default
  const [markup, setMarkup] = useState(false);

  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [note, setNote] = useState("");
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [findCount, setFindCount] = useState<number | null>(null);
  const [checkingFind, setCheckingFind] = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [replaceMode, setReplaceMode] = useState<"single" | "all">("single");
  const [occurrence, setOccurrence] = useState(1);
  const [collected, setCollected] = useState<CollectedFragment[]>([]);
  const [selPopup, setSelPopup] = useState<{ x: number; y: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const [editResult, setEditResult] = useState<string | null>(null);
  const [moveTargetPage, setMoveTargetPage] = useState(1);
  const [sheetData, setSheetData] = useState<{
    sheets: Array<{ name: string; usedRange: string; cells: number; protected: boolean }>;
    activeSheet: string;
    usedRange: string;
    rows: string[][];
    truncatedRows: boolean;
    truncatedCols: boolean;
  } | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<string | undefined>(undefined);
  const [showFormulas, setShowFormulas] = useState(false);
  const [audioData, setAudioData] = useState<{
    format: string;
    sampleRate: number;
    channels: number;
    sampleFormat: string;
    seconds: number;
    mimeType: string;
    base64?: string;
    tooLarge: boolean;
    isSession: boolean;
  } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [videoData, setVideoData] = useState<{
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
  } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const collectIdRef = useRef(1);
  const lastMtimeRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const scale = ZOOM_STEPS[zoomIdx] ?? 1.5;
  const displayName = info?.name ?? path.split(/[\\/]/).pop() ?? path;
  const isPdf = info?.adapterId === "pdfcraft" || /\.pdf$/i.test(path);
  const isGrid =
    info?.adapterId === "gridcraft" || /\.(xlsx|xls|csv|tsv|ods)$/i.test(path);
  const isDeck =
    info?.adapterId === "deckcraft" || /\.(pptx|deckcraft)$/i.test(path);
  const isAudio =
    info?.adapterId === "soundcraft" ||
    /\.(wav|mp3|flac|m4a|ogg|opus|aac|aiff|scraft)$/i.test(path);
  const isPhoto =
    info?.adapterId === "photocraft" ||
    /\.(png|jpg|jpeg|webp|gif|bmp|tif|tiff|psd|pcraft|exr)$/i.test(path);
  const isVideo =
    info?.adapterId === "filmcraft" ||
    /\.(mp4|mov|mkv|webm|avi|mxf|m4v|ts|mts|fcproj)$/i.test(path);
  const isVector =
    info?.adapterId === "vectorcraft" ||
    /\.(svg|svgz|ai|ait|eps|vectorcraft|drawcraft|vctemplate|dxf|cdr|afdesign)$/i.test(path);
  const isFig =
    info?.adapterId === "figcraft" ||
    /\.(figcraft|fig|sketch|xd|penpot|jam)$/i.test(path);
  const isDesign =
    info?.adapterId === "designcraft" ||
    /\.(designcraft|idml)$/i.test(path);
  const isCad =
    info?.adapterId === "cadcraft" ||
    /\.(dwg|dwt)$/i.test(path);
  const isLight =
    info?.adapterId === "lightcraft" ||
    /\.(dng|cr2|cr3|nef|arw|raf|orf|rw2|pef|srw|avif|heic|heif|jxl|lcpreset)$/i.test(path);
  const isEffect =
    info?.adapterId === "effectcraft" ||
    /\.(ecproj|ecprojx|ectemplate|ecpreset|aep|aepx)$/i.test(path);
  const isSolid =
    info?.adapterId === "solidcraft" ||
    /\.(sc|step|stp|iges|igs|stl|3mf)$/i.test(path);
  const isMaterial =
    info?.adapterId === "materialcraft" ||
    /\.(mcmat|mcraft|sbs|sbsar)$/i.test(path);
  const isTexture =
    info?.adapterId === "texturecraft" ||
    /\.(tcraft|spp|glb|gltf|obj|fbx|dae|ply|abc|usd|usdz)$/i.test(path);
  const isMail =
    info?.adapterId === "mailcraft" ||
    /\.(mailcraft|eml|mbox|ics|vcf)$/i.test(path);
  const openAppLabel = isMail
    ? L.openMailApp
    : isTexture
      ? L.openTextureApp
      : isMaterial
        ? L.openMaterialApp
        : isSolid
          ? L.openSolidApp
          : isEffect
            ? L.openEffectApp
            : isLight
              ? L.openLightApp
              : isCad
                ? L.openCadApp
                : isDesign
                  ? L.openDesignApp
                  : isFig
                    ? L.openFigApp
                    : isVector
                      ? L.openVectorApp
                      : isVideo
                        ? L.openVideoApp
                        : isPhoto
                          ? L.openPhotoApp
                          : isAudio
                            ? L.openAudioApp
                            : isDeck
                              ? L.openDeckApp
                              : isGrid
                                ? L.openGridApp
                                : isPdf
                                  ? L.openPdfApp
                                  : L.openApp;
  const loadingLabel = isMail
    ? L.loadingMail
    : isTexture
      ? L.loadingTexture
      : isMaterial
        ? L.loadingMaterial
        : isSolid
          ? L.loadingSolid
          : isEffect
            ? L.loadingEffect
            : isLight
              ? L.loadingLight
              : isCad
                ? L.loadingCad
                : isDesign
                  ? L.loadingDesign
                  : isFig
                    ? L.loadingFig
                    : isVector
                      ? L.loadingVector
                      : isVideo
                        ? L.loadingVideo
                        : isPhoto
                          ? L.loadingPhoto
                          : isAudio
                            ? L.loadingAudio
                            : isDeck
                              ? L.loadingDeck
                              : isGrid
                                ? L.loadingGrid
                                : isPdf
                                  ? L.loadingPdf
                                  : L.loading;

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadInfo = useCallback(async () => {
    const res = await rpc.call("craft_info", { path, source: sourcePayload });
    if (!res.ok || !res.info) {
      throw new Error(res.error ?? L.missingCli);
    }
    lastMtimeRef.current = res.info.mtimeMs;
    setInfo(res.info);
    return res.info;
  }, [path, rpc, sourcePayload]);

  const loadPage = useCallback(
    async (targetPage: number, targetScale: number, targetMarkup: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const res = await rpc.call("craft_render", {
          path,
          source: sourcePayload,
          page: targetPage,
          scale: targetScale,
          markup: targetMarkup,
        });
        if (!res.ok || !res.base64) {
          setError(res.error ?? L.missingCli);
          return;
        }
        setImageBase64(res.base64);
        if (typeof res.page === "number") setPage(res.page);
        if (typeof res.mtimeMs === "number") lastMtimeRef.current = res.mtimeMs;
        if (typeof res.totalPages === "number") {
          setInfo((prev) =>
            prev ? { ...prev, pages: res.totalPages ?? prev.pages } : prev,
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [path, rpc, sourcePayload],
  );

  const loadSheet = useCallback(
    async (targetSheet?: string, formulasFlag = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await rpc.call("craft_sheet", {
          path,
          ...(sourcePayload ? { source: sourcePayload } : {}),
          ...(targetSheet ? { sheet: targetSheet } : {}),
          formulas: formulasFlag,
          maxRows: 200,
          maxCols: 30,
        });
        if (!res.ok) {
          setError(res.error ?? "Failed to load spreadsheet.");
          return;
        }
        setSheetData({
          sheets: res.sheets ?? [],
          activeSheet: res.activeSheet ?? "",
          usedRange: res.usedRange ?? "",
          rows: res.rows ?? [],
          truncatedRows: res.truncatedRows === true,
          truncatedCols: res.truncatedCols === true,
        });
        if (res.activeSheet) setSelectedSheet(res.activeSheet);
        if (typeof res.mtimeMs === "number") lastMtimeRef.current = res.mtimeMs;
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [path, rpc, sourcePayload],
  );

  const loadAudio = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await rpc.call("craft_audio", {
        path,
        ...(sourcePayload ? { source: sourcePayload } : {}),
      });
      if (!res.ok) {
        setError(res.error ?? "Failed to load audio.");
        return;
      }
      setAudioData({
        format: res.format ?? "Audio",
        sampleRate: res.sampleRate ?? 0,
        channels: res.channels ?? 0,
        sampleFormat: res.sampleFormat ?? "",
        seconds: res.seconds ?? 0,
        mimeType: res.mimeType ?? "audio/wav",
        base64: res.base64,
        tooLarge: res.tooLarge === true,
        isSession: res.isSession === true,
      });
      if (typeof res.mtimeMs === "number") lastMtimeRef.current = res.mtimeMs;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [path, rpc, sourcePayload]);

  const loadVideo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await rpc.call("craft_video", {
        path,
        ...(sourcePayload ? { source: sourcePayload } : {}),
      });
      if (!res.ok) {
        setError(res.error ?? "Failed to load video.");
        return;
      }
      setVideoData({
        container: res.container ?? "Video",
        codec: res.codec ?? "",
        width: res.width ?? 0,
        height: res.height ?? 0,
        fps: res.fps ?? 0,
        seconds: res.seconds ?? 0,
        hasAudio: res.hasAudio === true,
        audioSummary: res.audioSummary ?? "",
        mimeType: res.mimeType ?? "video/mp4",
        base64: res.base64,
        canPlayInline: res.canPlayInline === true,
        tooLarge: res.tooLarge === true,
        isProject: res.isProject === true,
      });
      if (typeof res.mtimeMs === "number") lastMtimeRef.current = res.mtimeMs;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [path, rpc, sourcePayload]);

  const loadText = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await rpc.call("craft_text", { path, source: sourcePayload });
      if (!res.ok) {
        setError(res.error ?? L.missingCli);
        return;
      }
      setTextContent(res.text ?? "");
      if (typeof res.mtimeMs === "number") lastMtimeRef.current = res.mtimeMs;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [path, rpc, sourcePayload]);

  // Any change to the search query invalidates the previous match count.
  useEffect(() => {
    setFindCount(null);
    setEditResult(null);
  }, [findText, matchCase, wholeWord]);

  const refreshAll = useCallback(async () => {
    try {
      const latest = await loadInfo();
      const clampedPage = Math.min(page, Math.max(1, latest.pages));
      if (tab === "text") {
        await loadText();
      } else if (isVideo) {
        await loadVideo();
      } else if (isAudio) {
        await loadAudio();
      } else if (isGrid) {
        await loadSheet(selectedSheet, showFormulas);
      } else {
        await loadPage(clampedPage, scale, markup);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    }
  }, [isAudio, isGrid, isVideo, loadAudio, loadInfo, loadPage, loadSheet, loadText, loadVideo, markup, page, scale, selectedSheet, showFormulas, tab]);

  // Initial load on path change
  useEffect(() => {
    setPage(1);
    setInfo(null);
    setImageBase64(null);
    setSheetData(null);
    setAudioData(null);
    setVideoData(null);
    setSelectedSheet(undefined);
    setShowFormulas(false);
    setTextContent("");
    setEditResult(null);
    setFindCount(null);
    setSelectedText("");
    setOccurrence(1);
    setCollected([]);
    setSelPopup(null);
    void (async () => {
      try {
        const latest = await loadInfo();
        if (
          latest.adapterId === "mailcraft" ||
          /\.(mailcraft|eml|mbox|ics|vcf)$/i.test(path)
        ) {
          setTab("text");
          await loadText();
        } else if (
          latest.adapterId === "filmcraft" ||
          /\.(mp4|mov|mkv|webm|avi|mxf|m4v|ts|mts|fcproj)$/i.test(path)
        ) {
          await loadVideo();
        } else if (
          latest.adapterId === "soundcraft" ||
          /\.(wav|mp3|flac|m4a|ogg|opus|aac|aiff|scraft)$/i.test(path)
        ) {
          await loadAudio();
        } else if (latest.adapterId === "gridcraft" || /\.(xlsx|xls|csv|tsv|ods)$/i.test(path)) {
          await loadSheet(undefined, false);
        } else {
          await loadPage(1, scale, markup);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, sourceKey]);

  // Re-render when page/scale/markup/sheet/formulas change
  useEffect(() => {
    if (!info) return;
    if (tab === "pages") {
      if (isVideo) {
        void loadVideo();
      } else if (isAudio) {
        void loadAudio();
      } else if (isGrid) {
        void loadSheet(selectedSheet, showFormulas);
      } else {
        void loadPage(page, scale, markup);
      }
    } else if (tab === "text") {
      void loadText();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, page, scale, markup, selectedSheet, showFormulas]);

  // Poll file mtime every 3s while tab is visible to auto-refresh after external saves
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void (async () => {
        try {
          const res = await rpc.call("craft_info", { path, source: sourcePayload });
          if (
            res.ok &&
            res.info &&
            lastMtimeRef.current !== null &&
            res.info.mtimeMs !== lastMtimeRef.current
          ) {
            lastMtimeRef.current = res.info.mtimeMs;
            setInfo(res.info);
            showNotice(L.fileUpdated);
            if (tab === "text") {
              await loadText();
            } else {
              await loadPage(Math.min(page, Math.max(1, res.info.pages)), scale, markup);
            }
          }
        } catch {
          // Ignore transient polling failures
        }
      })();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [loadPage, loadText, markup, page, path, rpc, scale, showNotice, sourcePayload, tab]);

  const insertIntoChat = useCallback(
    (message: string) => {
      const existing = composer.text;
      const separator = existing.trim().length > 0 ? "\n\n" : "";
      composer.insert(`${separator}${message}\n`, { at: "end" });
      composer.focus();
      showNotice(L.noteSent);
    },
    [composer, showNotice],
  );

  const captureSelection = useCallback(() => {
    const selection = window.getSelection();
    const selected = selection?.toString().trim() ?? "";
    if (selected) {
      setSelectedText(selected);
      try {
        const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
        const rect = range?.getBoundingClientRect();
        if (rect && (rect.width > 0 || rect.height > 0)) {
          const width = 150;
          const x = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + rect.width / 2 - width / 2));
          const y = Math.max(8, rect.top - 42);
          setSelPopup({ x, y });
        } else {
          setSelPopup(null);
        }
      } catch {
        setSelPopup(null);
      }
    } else {
      setSelPopup(null);
    }
  }, []);

  useEffect(() => {
    setSelPopup(null);
  }, [tab]);

  const handleAddSelected = useCallback(() => {
    const quote = selectedText.trim();
    if (!quote) return;
    const itemNote = note.trim();
    setCollected((prev) => [...prev, { id: collectIdRef.current++, quote, note: itemNote }]);
    if (itemNote) setNote("");
    setSelPopup(null);
    window.getSelection()?.removeAllRanges();
    showNotice(L.addedToList);
  }, [note, selectedText, showNotice]);

  const removeCollected = useCallback((id: number) => {
    setCollected((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleSendCollected = useCallback(() => {
    if (collected.length === 0) return;
    const lines: string[] = [`📄 **${displayName}**`, "", "Фрагменты для правки:"];
    collected.forEach((item, index) => {
      lines.push(`${index + 1}. «${item.quote}»`);
      if (item.note) lines.push(`   — ${item.note}`);
    });
    const generalNote = note.trim();
    if (generalNote) {
      lines.push("", generalNote);
      setNote("");
    }
    insertIntoChat(lines.join("\n"));
    setCollected([]);
    setSelPopup(null);
  }, [collected, displayName, insertIntoChat, note]);

  const handleSendNoteOrQuote = useCallback(() => {
    const selected = window.getSelection()?.toString().trim() || selectedText;
    const trimmedNote = note.trim();
    if (!selected && !trimmedNote) {
      showNotice(L.emptySelection);
      return;
    }
    const header =
      tab === "pages"
        ? `📄 **${displayName}** (стр. ${page})`
        : `📄 **${displayName}**`;
    const parts = [header];
    if (selected) {
      parts.push(`> ${selected.replace(/\r?\n/g, "\n> ")}`);
    }
    if (trimmedNote) {
      parts.push(trimmedNote);
    }
    insertIntoChat(parts.join("\n"));
    if (trimmedNote) setNote("");
  }, [displayName, insertIntoChat, note, page, selectedText, showNotice, tab]);

  const handleGoToFind = useCallback(() => {
    const selected = window.getSelection()?.toString().trim() || selectedText;
    if (!selected) {
      showNotice(L.needSelection);
      return;
    }
    setFindText(selected);
    setOccurrence(1);
    setTab("edit");
  }, [selectedText, showNotice]);

  const handleApprove = useCallback(() => {
    insertIntoChat(L.approveMsg(displayName));
  }, [displayName, insertIntoChat]);

  const handleOpenExternal = useCallback(async () => {
    const res = await rpc.call("craft_open", { path, source: sourcePayload });
    if (!res.ok) {
      setError(res.error ?? "Failed to open WordCraft.");
      return;
    }
    showNotice(L.openedInApp);
  }, [path, rpc, showNotice, sourcePayload]);

  const handleCheckFind = useCallback(async () => {
    if (!findText) return;
    setCheckingFind(true);
    setError(null);
    try {
      const res = await rpc.call("craft_find", {
        path,
        source: sourcePayload,
        find: findText,
        matchCase,
        wholeWord,
      });
      if (!res.ok) {
        setFindCount(null);
        setError(res.error ?? "Find failed.");
        return;
      }
      setFindCount(res.matches ?? 0);
    } catch (err) {
      setFindCount(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCheckingFind(false);
    }
  }, [findText, matchCase, path, rpc, sourcePayload, wholeWord]);

  const handleApplyEdit = useCallback(async () => {
    if (!findText) return;
    const targetOccurrence =
      replaceMode === "single" ? Math.max(1, Math.floor(occurrence || 1)) : undefined;
    setEditing(true);
    setEditResult(null);
    setError(null);
    try {
      const res = await rpc.call("craft_edit", {
        path,
        source: sourcePayload,
        find: findText,
        replace: replaceText,
        matchCase,
        wholeWord,
        occurrence: targetOccurrence,
      });
      if (!res.ok) {
        setError(res.error ?? "Edit failed.");
        return;
      }
      if ((res.replacements ?? 0) > 0) {
        const totalMatches = findCount ?? res.replacements ?? 1;
        setEditResult(
          targetOccurrence !== undefined
            ? L.replacedOne(targetOccurrence, totalMatches)
            : L.replacedAll(res.replacements ?? 0),
        );
        setFindCount(null);
      } else {
        setEditResult(L.noMatches);
      }
      if (res.info) {
        lastMtimeRef.current = res.info.mtimeMs;
        setInfo(res.info);
      }
      if ((res.replacements ?? 0) > 0) {
        await loadPage(page, scale, markup);
        await loadText();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setEditing(false);
    }
  }, [
    findCount,
    findText,
    loadPage,
    loadText,
    markup,
    matchCase,
    occurrence,
    page,
    path,
    replaceMode,
    replaceText,
    rpc,
    scale,
    sourcePayload,
    wholeWord,
  ]);

  const totalPages = info?.pages ?? 1;

  const btnStyle = (active = false, primary = false): React.CSSProperties => ({
    padding: "5px 10px",
    borderRadius: 6,
    border: primary
      ? "1px solid var(--primary, #3b82f6)"
      : "1px solid var(--border, rgba(128,128,128,0.3))",
    background: primary
      ? "var(--primary, #3b82f6)"
      : active
        ? "var(--accent, rgba(128,128,128,0.22))"
        : "transparent",
    color: primary ? "var(--primary-foreground, #fff)" : "var(--foreground, inherit)",
    fontSize: 12,
    fontWeight: active || primary ? 600 : 500,
    cursor: "pointer",
    whiteSpace: "nowrap",
  });

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        maxHeight: "100%",
        minHeight: 0,
        overflow: "hidden",
        background: "var(--background, #111)",
        color: "var(--foreground, #eee)",
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontSize: 13,
      }}
    >
      {/* Top toolbar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 6,
          padding: "8px 10px",
          borderBottom: "1px solid var(--border, rgba(128,128,128,0.25))",
          background: "var(--card, rgba(128,128,128,0.06))",
        }}
      >
        <div style={{ display: "flex", gap: 4 }}>
          {!isMail && (
            <button type="button" style={btnStyle(tab === "pages")} onClick={() => setTab("pages")}>
              {isTexture
                ? L.textureTab
                : isMaterial
                  ? L.materialTab
                  : isSolid
                    ? L.solidTab
                    : isEffect
                      ? L.effectTab
                      : isLight || isCad || isFig || isVector
                        ? L.imageTab
                        : isVideo
                          ? L.videoTab
                          : isPhoto
                            ? L.imageTab
                            : isAudio
                              ? L.audioTab
                              : isDeck
                                ? L.slidesTab
                                : isGrid
                                  ? L.tableTab
                                  : L.pages}
            </button>
          )}
          <button type="button" style={btnStyle(tab === "text")} onClick={() => setTab("text")}>
            {isMail
              ? L.mailTab
              : isTexture || isMaterial || isSolid || isEffect || isLight || isCad || isFig || isVector || isDesign
                ? L.vectorInfoTab
                : isPhoto
                  ? L.infoTab
                  : L.text}
          </button>
          {!isGrid && !isDeck && !isAudio && !isPhoto && !isVideo && !isVector && !isFig && !isDesign && !isCad && !isLight && !isEffect && !isSolid && !isMaterial && !isTexture && !isMail && (
            <button type="button" style={btnStyle(tab === "edit")} onClick={() => setTab("edit")}>
              {L.edit}
            </button>
          )}
        </div>

        <span style={{ flex: 1 }} />

        {tab === "pages" && isGrid && (
          <button
            type="button"
            style={btnStyle(showFormulas)}
            onClick={() => setShowFormulas((prev) => !prev)}
          >
            fx {L.formulas}
          </button>
        )}

        {tab === "pages" && !isGrid && !isAudio && !isVideo && (
          <>
            <button
              type="button"
              style={btnStyle(false)}
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              {L.prev}
            </button>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 12,
                opacity: 0.85,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <input
                type="number"
                min={1}
                max={totalPages}
                value={page}
                aria-label={L.pageLabel}
                style={{
                  width: 48,
                  padding: "3px 4px",
                  borderRadius: 5,
                  border: "1px solid var(--border, rgba(128,128,128,0.35))",
                  background: "var(--background, #111)",
                  color: "inherit",
                  fontSize: 12,
                  textAlign: "center",
                }}
                onChange={(e) => {
                  const next = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(next)) {
                    setPage(Math.min(totalPages, Math.max(1, next)));
                  }
                }}
              />
              <span>{L.of} {totalPages}</span>
            </span>
            <button
              type="button"
              style={btnStyle(false)}
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              {L.next}
            </button>
            <button
              type="button"
              style={btnStyle(false)}
              disabled={zoomIdx <= 0}
              onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
            >
              −
            </button>
            <span style={{ fontSize: 11, opacity: 0.75, minWidth: 36, textAlign: "center" }}>
              {Math.round((scale / 1.5) * 100)}%
            </span>
            <button
              type="button"
              style={btnStyle(false)}
              disabled={zoomIdx >= ZOOM_STEPS.length - 1}
              onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
            >
              +
            </button>
            {!isPdf && !isDeck && !isPhoto && !isVector && !isFig && !isDesign && !isCad && !isLight && !isEffect && !isSolid && !isMaterial && !isTexture && (
              <button
                type="button"
                title={L.markupTitle}
                style={btnStyle(markup)}
                onClick={() => {
                  const next = !markup;
                  setMarkup(next);
                  showNotice(next ? L.markupOn : L.markupOff);
                }}
              >
                {L.markup}
              </button>
            )}
          </>
        )}

        <button type="button" style={btnStyle(false)} onClick={() => void refreshAll()}>
          ↻ {L.refresh}
        </button>
        <button type="button" style={btnStyle(false, true)} onClick={() => void handleOpenExternal()}>
          {openAppLabel}
        </button>
      </div>

      {/* Meta strip */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "4px 12px",
          fontSize: 11,
          opacity: 0.75,
          borderBottom: "1px solid var(--border, rgba(128,128,128,0.18))",
        }}
      >
        <strong style={{ opacity: 1 }}>{displayName}</strong>
        {info && (
          <span>
            {isMail
              ? info.words > 0
                ? L.mailMeta(info.words, info.paragraphs)
                : `${(info.size / 1024).toFixed(1)} KB`
              : isTexture
              ? L.textureMeta(info.words, info.paragraphs)
              : isMaterial
              ? L.materialMeta(info.words, info.paragraphs)
              : isSolid
              ? L.solidMeta(info.words, info.paragraphs)
              : isEffect
              ? L.effectMeta(info.words, info.paragraphs)
              : isLight
              ? info.words > 0 && info.paragraphs > 0
                ? `${info.words} × ${info.paragraphs} px`
                : `${(info.size / 1024).toFixed(1)} KB`
              : isCad
              ? `${L.cadEntitiesCount(info.words)} · ${L.cadLayersCount(info.paragraphs)}`
              : isDesign
                ? L.pagesCount(info.pages)
              : isFig
                ? `${L.pagesCount(info.pages)} · ${L.figNodesCount(info.words)}`
              : isVector
                ? `${L.artboardsCount(info.pages)} · ${L.objectsCount(info.words)}`
                : isVideo
                ? videoData
                  ? `${videoData.container}${videoData.width > 0 && videoData.height > 0 ? ` · ${videoData.width}×${videoData.height}` : ""}${videoData.fps > 0 ? ` · ${videoData.fps} fps` : ""}${videoData.seconds > 0 ? ` · ${Math.floor(videoData.seconds / 60)}:${String(Math.floor(videoData.seconds % 60)).padStart(2, "0")}` : ""}`
                  : ""
                : isPhoto
                  ? `${info.words} × ${info.paragraphs} px`
                  : isAudio
                    ? audioData
                      ? `${audioData.format}${audioData.seconds > 0 ? ` · ${Math.floor(audioData.seconds / 60)}:${String(Math.floor(audioData.seconds % 60)).padStart(2, "0")}` : ""}${audioData.sampleRate > 0 ? ` · ${(audioData.sampleRate / 1000).toFixed(1)} kHz` : ""}${audioData.channels > 0 ? ` · ${audioData.channels} ch` : ""}`
                      : ""
                    : isDeck
                      ? L.slidesCount(info.pages)
                      : isGrid
                        ? `${L.sheetsCount(info.paragraphs)} · ${L.cellsCount(info.words)}${sheetData?.usedRange ? ` · ${sheetData.usedRange}` : ""}`
                        : isPdf
                          ? L.pagesCount(info.pages)
                          : `${info.words} ${L.words} · ${info.paragraphs} ${L.paragraphs}`}
            {info.readOnly ? ` · ${L.readOnly}` : ""}
          </span>
        )}
        {toast && (
          <span style={{ marginLeft: "auto", color: "var(--primary, #4ade80)", fontWeight: 600 }}>
            {toast}
          </span>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div
          style={{
            margin: "8px 10px 0",
            padding: "8px 10px",
            borderRadius: 6,
            border: "1px solid rgba(239,68,68,0.45)",
            background: "rgba(239,68,68,0.12)",
            color: "#fca5a5",
            fontSize: 12,
          }}
        >
          {error}
        </div>
      )}

      {/* Main viewport */}
      <div style={{ flex: 1, minHeight: 0, overflow: "auto", padding: 12 }}>
        {tab === "pages" && isVideo && (
          <div
            style={{
              maxWidth: 720,
              margin: "16px auto",
              padding: 18,
              borderRadius: 10,
              border: "1px solid var(--border, rgba(128,128,128,0.25))",
              background: "var(--card, rgba(128,128,128,0.06))",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 15 }}>{displayName}</div>
            {loading && !videoData ? (
              <div style={{ opacity: 0.7 }}>{loadingLabel}</div>
            ) : videoData?.isProject ? (
              <div style={{ fontSize: 12, opacity: 0.85 }}>{L.videoProjectHint}</div>
            ) : videoData?.tooLarge ? (
              <div style={{ fontSize: 12, opacity: 0.85 }}>{L.videoTooLarge}</div>
            ) : !videoData?.canPlayInline ? (
              <div style={{ fontSize: 12, opacity: 0.85 }}>{L.videoCodecHint}</div>
            ) : videoData?.base64 ? (
              <>
                <video
                  ref={videoRef}
                  controls
                  style={{ width: "100%", maxHeight: "65vh", borderRadius: 6, background: "#000" }}
                  src={`data:${videoData.mimeType};base64,${videoData.base64}`}
                />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <button
                    type="button"
                    style={btnStyle(false)}
                    onClick={() => {
                      const sec = videoRef.current?.currentTime ?? 0;
                      const m = Math.floor(sec / 60);
                      const s = Math.floor(sec % 60);
                      const tc = `${m}:${String(s).padStart(2, "0")}`;
                      setNote((prev) => (prev ? `${prev} [${tc}] ` : `[${tc}] `));
                      showNotice(L.timecodeAdded(tc));
                    }}
                  >
                    {L.insertTimecode}
                  </button>
                  <span style={{ fontSize: 11, opacity: 0.7 }}>
                    {videoData.container}
                    {videoData.codec ? ` · ${videoData.codec}` : ""}
                    {videoData.width > 0 && videoData.height > 0 ? ` · ${videoData.width}×${videoData.height}` : ""}
                    {videoData.fps > 0 ? ` · ${videoData.fps} fps` : ""}
                    {videoData.hasAudio && videoData.audioSummary ? ` · ${videoData.audioSummary}` : ""}
                  </span>
                </div>
              </>
            ) : null}
          </div>
        )}

        {tab === "pages" && isAudio && (
          <div
            style={{
              maxWidth: 560,
              margin: "24px auto",
              padding: 20,
              borderRadius: 10,
              border: "1px solid var(--border, rgba(128,128,128,0.25))",
              background: "var(--card, rgba(128,128,128,0.06))",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 15 }}>{displayName}</div>
            {loading && !audioData ? (
              <div style={{ opacity: 0.7 }}>{loadingLabel}</div>
            ) : audioData?.isSession ? (
              <div style={{ fontSize: 12, opacity: 0.85 }}>{L.audioSessionHint}</div>
            ) : audioData?.tooLarge ? (
              <div style={{ fontSize: 12, opacity: 0.85 }}>{L.audioTooLarge}</div>
            ) : audioData?.base64 ? (
              <>
                <audio
                  ref={audioRef}
                  controls
                  style={{ width: "100%" }}
                  src={`data:${audioData.mimeType};base64,${audioData.base64}`}
                />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <button
                    type="button"
                    style={btnStyle(false)}
                    onClick={() => {
                      const sec = audioRef.current?.currentTime ?? 0;
                      const m = Math.floor(sec / 60);
                      const s = Math.floor(sec % 60);
                      const tc = `${m}:${String(s).padStart(2, "0")}`;
                      setNote((prev) => (prev ? `${prev} [${tc}] ` : `[${tc}] `));
                      showNotice(L.timecodeAdded(tc));
                    }}
                  >
                    {L.insertTimecode}
                  </button>
                  <span style={{ fontSize: 11, opacity: 0.7 }}>
                    {audioData.format}
                    {audioData.sampleFormat ? ` · ${audioData.sampleFormat}` : ""}
                    {audioData.sampleRate > 0 ? ` · ${audioData.sampleRate} Hz` : ""}
                    {audioData.channels > 0 ? ` · ${audioData.channels} ch` : ""}
                  </span>
                </div>
              </>
            ) : null}
          </div>
        )}

        {tab === "pages" && isGrid && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {sheetData && sheetData.sheets.length > 1 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {sheetData.sheets.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    style={btnStyle(s.name === sheetData.activeSheet)}
                    onClick={() => setSelectedSheet(s.name)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
            {(sheetData?.truncatedRows || sheetData?.truncatedCols) && (
              <div style={{ fontSize: 11, opacity: 0.72 }}>{L.truncatedHint(200, 30)}</div>
            )}
            {loading && !sheetData ? (
              <div style={{ padding: 32, opacity: 0.7, textAlign: "center" }}>{loadingLabel}</div>
            ) : !sheetData || sheetData.rows.length === 0 ? (
              <div style={{ padding: 32, opacity: 0.7, textAlign: "center" }}>{L.emptySheet}</div>
            ) : (
              <div
                style={{
                  overflow: "auto",
                  border: "1px solid var(--border, rgba(128,128,128,0.25))",
                  borderRadius: 6,
                }}
              >
                <table style={{ borderCollapse: "collapse", fontSize: 12, width: "100%" }}>
                  <tbody>
                    {sheetData.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        style={{
                          background:
                            rIdx === 0
                              ? "var(--accent, rgba(128,128,128,0.16))"
                              : rIdx % 2 === 0
                                ? "rgba(128,128,128,0.04)"
                                : "transparent",
                        }}
                      >
                        <td
                          style={{
                            padding: "4px 6px",
                            borderRight: "1px solid var(--border, rgba(128,128,128,0.2))",
                            borderBottom: "1px solid var(--border, rgba(128,128,128,0.15))",
                            opacity: 0.55,
                            fontSize: 10,
                            textAlign: "right",
                            userSelect: "none",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {rIdx + 1}
                        </td>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            style={{
                              padding: "4px 8px",
                              borderRight: "1px solid var(--border, rgba(128,128,128,0.15))",
                              borderBottom: "1px solid var(--border, rgba(128,128,128,0.15))",
                              fontWeight: rIdx === 0 ? 600 : 400,
                              verticalAlign: "top",
                              maxWidth: 320,
                              wordBreak: "break-word",
                              whiteSpace: "pre-wrap",
                            }}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "pages" && !isGrid && !isAudio && !isVideo && (
          <div style={{ display: "flex", justifyContent: "center", minHeight: "100%" }}>
            {loading && !imageBase64 ? (
              <div style={{ padding: 32, opacity: 0.7 }}>{loadingLabel}</div>
            ) : imageBase64 ? (
              <img
                src={`data:image/png;base64,${imageBase64}`}
                alt={`${displayName} — page ${page}`}
                style={{
                  ...(isPhoto || isLight || isCad
                    ? {
                        width: `${Math.round((scale / 1.5) * 100)}%`,
                        maxWidth: "none",
                      }
                    : {
                        maxWidth: "100%",
                      }),
                  height: "auto",
                  alignSelf: "flex-start",
                  borderRadius: 4,
                  boxShadow: "0 6px 24px rgba(0,0,0,0.35)",
                  background: isPhoto || isLight ? "transparent" : "#fff",
                  opacity: loading ? 0.65 : 1,
                  transition: "opacity 120ms ease, width 120ms ease",
                }}
              />
            ) : null}
          </div>
        )}

        {tab === "text" && (
          <div style={{ maxWidth: 820, margin: "0 auto" }}>
            <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 8 }}>{L.textHint}</div>
            <pre
              onMouseDown={() => setSelPopup(null)}
              onMouseUp={captureSelection}
              onKeyUp={captureSelection}
              style={{
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                lineHeight: 1.55,
                padding: 14,
                borderRadius: 8,
                background: "var(--card, rgba(128,128,128,0.08))",
                border: "1px solid var(--border, rgba(128,128,128,0.2))",
                userSelect: "text",
                fontFamily: "inherit",
              }}
            >
              {loading && !textContent ? loadingLabel : textContent || (isPdf ? L.noPdfText : "")}
            </pre>
          </div>
        )}

        {tab === "edit" && isPdf && (
          <div
            style={{
              maxWidth: 560,
              margin: "8px auto",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ fontSize: 12, opacity: 0.8, lineHeight: 1.45 }}>{L.pdfEditHint}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {(
                [
                  { deg: 90 as const, label: L.rotateRight },
                  { deg: 180 as const, label: L.rotate180 },
                  { deg: 270 as const, label: L.rotateLeft },
                ]
              ).map(({ deg, label }) => (
                <button
                  key={deg}
                  type="button"
                  disabled={editing || info?.readOnly}
                  style={btnStyle(false)}
                  onClick={() => {
                    void (async () => {
                      setEditing(true);
                      setError(null);
                      setEditResult(null);
                      try {
                        const res = await rpc.call("craft_page_edit", {
                          path,
                          source: sourcePayload,
                          operation: { kind: "rotate", page, degrees: deg },
                        });
                        if (!res.ok) {
                          setError(res.error ?? "PDF edit failed.");
                          return;
                        }
                        if (res.info) setInfo(res.info);
                        setEditResult(res.message ?? "Updated.");
                        await loadPage(page, scale, false);
                        setTab("pages");
                      } catch (err) {
                        setError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setEditing(false);
                      }
                    })();
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12 }}>{L.movePageLabel}:</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={moveTargetPage}
                onChange={(e) => {
                  const next = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(next)) {
                    setMoveTargetPage(Math.min(totalPages, Math.max(1, next)));
                  }
                }}
                style={{
                  width: 60,
                  padding: "4px 6px",
                  borderRadius: 5,
                  border: "1px solid var(--border, rgba(128,128,128,0.35))",
                  background: "var(--background, #111)",
                  color: "inherit",
                  fontSize: 12,
                  textAlign: "center",
                }}
              />
              <button
                type="button"
                disabled={editing || info?.readOnly || totalPages <= 1 || moveTargetPage === page}
                style={btnStyle(false, true)}
                onClick={() => {
                  void (async () => {
                    setEditing(true);
                    setError(null);
                    setEditResult(null);
                    try {
                      const res = await rpc.call("craft_page_edit", {
                        path,
                        source: sourcePayload,
                        operation: { kind: "move", fromPage: page, toPage: moveTargetPage },
                      });
                      if (!res.ok) {
                        setError(res.error ?? "PDF edit failed.");
                        return;
                      }
                      if (res.info) setInfo(res.info);
                      setEditResult(res.message ?? "Moved.");
                      await loadPage(moveTargetPage, scale, false);
                      setTab("pages");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : String(err));
                    } finally {
                      setEditing(false);
                    }
                  })();
                }}
              >
                {L.movePageBtn}
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button
                type="button"
                disabled={editing || info?.readOnly || totalPages <= 1}
                title={totalPages <= 1 ? L.deleteLastHint : undefined}
                style={btnStyle(false)}
                onClick={() => {
                  void (async () => {
                    setEditing(true);
                    setError(null);
                    setEditResult(null);
                    try {
                      const res = await rpc.call("craft_page_edit", {
                        path,
                        source: sourcePayload,
                        operation: { kind: "delete", page },
                      });
                      if (!res.ok) {
                        setError(res.error ?? "PDF edit failed.");
                        return;
                      }
                      const nextPages = res.info?.pages ?? Math.max(1, totalPages - 1);
                      const nextPage = Math.min(page, nextPages);
                      if (res.info) setInfo(res.info);
                      setEditResult(res.message ?? "Deleted.");
                      await loadPage(nextPage, scale, false);
                      setTab("pages");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : String(err));
                    } finally {
                      setEditing(false);
                    }
                  })();
                }}
              >
                {L.deletePage}
              </button>
              {editResult && <span style={{ fontSize: 12, opacity: 0.9 }}>{editResult}</span>}
            </div>
          </div>
        )}

        {tab === "edit" && !isPdf && (
          <div
            style={{
              maxWidth: 560,
              margin: "8px auto",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12, opacity: 0.8, lineHeight: 1.45 }}>{L.editHint}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>{L.findLabel}</span>
                <button
                  type="button"
                  style={btnStyle(false)}
                  disabled={!findText || checkingFind}
                  onClick={() => void handleCheckFind()}
                >
                  {checkingFind ? L.checkingFind : L.findBtn}
                </button>
                <button
                  type="button"
                  style={btnStyle(false)}
                  disabled={!selectedText}
                  title={selectedText ? undefined : L.needSelection}
                  onClick={() => {
                    setFindText(selectedText);
                    setOccurrence(1);
                  }}
                >
                  {L.useSelection}
                </button>
                {findCount !== null && (
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: findCount === 0 ? "#fca5a5" : "var(--primary, #4ade80)",
                    }}
                  >
                    {findCount === 0 ? L.notFound : L.foundCount(findCount)}
                  </span>
                )}
              </div>
              <textarea
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                rows={3}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  border: "1px solid var(--border, rgba(128,128,128,0.35))",
                  background: "var(--card, rgba(128,128,128,0.08))",
                  color: "inherit",
                  resize: "vertical",
                }}
              />
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>{L.replaceLabel}</span>
              <textarea
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                rows={3}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  border: "1px solid var(--border, rgba(128,128,128,0.35))",
                  background: "var(--card, rgba(128,128,128,0.08))",
                  color: "inherit",
                  resize: "vertical",
                }}
              />
            </label>
            <div style={{ display: "flex", gap: 14, fontSize: 12 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input
                  type="checkbox"
                  checked={matchCase}
                  onChange={(e) => setMatchCase(e.target.checked)}
                />
                {L.matchCase}
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input
                  type="checkbox"
                  checked={wholeWord}
                  onChange={(e) => setWholeWord(e.target.checked)}
                />
                {L.wholeWord}
              </label>
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 12,
                fontSize: 12,
              }}
            >
              <span style={{ fontWeight: 600 }}>{L.replaceScope}</span>
              <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input
                  type="radio"
                  name="craft-replace-scope"
                  checked={replaceMode === "single"}
                  onChange={() => setReplaceMode("single")}
                />
                {L.replaceOne}
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, findCount ?? 10_000)}
                value={occurrence}
                disabled={replaceMode !== "single"}
                aria-label={L.occurrenceLabel}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const next = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(next)) setOccurrence(Math.max(1, next));
                }}
                style={{
                  width: 64,
                  padding: "4px 6px",
                  borderRadius: 5,
                  border: "1px solid var(--border, rgba(128,128,128,0.35))",
                  background: replaceMode === "single" ? "var(--background, #111)" : "transparent",
                  color: replaceMode === "single" ? "inherit" : "var(--foreground, #eee)",
                  fontSize: 12,
                  textAlign: "center",
                  opacity: replaceMode === "single" ? 1 : 0.55,
                }}
              />
              <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input
                  type="radio"
                  name="craft-replace-scope"
                  checked={replaceMode === "all"}
                  onChange={() => setReplaceMode("all")}
                />
                {L.replaceAll}
              </label>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button
                type="button"
                disabled={editing || !findText || info?.readOnly}
                style={btnStyle(false, true)}
                onClick={() => void handleApplyEdit()}
              >
                {editing ? L.applying : L.applyEdit}
              </button>
              {editResult && <span style={{ fontSize: 12, opacity: 0.9 }}>{editResult}</span>}
            </div>
          </div>
        )}
      </div>

      {tab === "text" && selPopup && selectedText && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleAddSelected}
          style={{
            ...btnStyle(false, true),
            position: "fixed",
            left: selPopup.x,
            top: selPopup.y,
            zIndex: 50,
            boxShadow: "0 4px 14px rgba(0,0,0,0.4)",
          }}
        >
          {L.addToList}
        </button>
      )}

      {collected.length > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 6,
            padding: "6px 10px",
            borderTop: "1px solid var(--border, rgba(128,128,128,0.25))",
            background: "var(--card, rgba(128,128,128,0.1))",
            fontSize: 11,
          }}
        >
          <span style={{ fontWeight: 600, opacity: 0.85 }}>
            {L.collectedTitle(collected.length)}
          </span>
          {collected.map((item, index) => (
            <span
              key={item.id}
              title={`${item.quote}${item.note ? ` — ${item.note}` : ""}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                maxWidth: 260,
                padding: "2px 6px",
                borderRadius: 10,
                background: "rgba(59,130,246,0.16)",
                border: "1px solid rgba(59,130,246,0.4)",
              }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {index + 1}. «{truncate(item.quote, 28)}»{item.note ? ` — ${truncate(item.note, 20)}` : ""}
              </span>
              <button
                type="button"
                aria-label={L.removeItem}
                title={L.removeItem}
                onClick={() => removeCollected(item.id)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "inherit",
                  cursor: "pointer",
                  padding: 0,
                  fontSize: 13,
                  lineHeight: 1,
                  opacity: 0.75,
                }}
              >
                ×
              </button>
            </span>
          ))}
          <span style={{ flex: 1 }} />
          <button type="button" style={btnStyle(false)} onClick={() => setCollected([])}>
            {L.clearList}
          </button>
          <button type="button" style={btnStyle(false, true)} onClick={handleSendCollected}>
            {L.sendCollected(collected.length)}
          </button>
        </div>
      )}

      {/* Bottom review bar */}
      <div
        style={{
          flexShrink: 0,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 6,
          padding: "8px 10px",
          borderTop: "1px solid var(--border, rgba(128,128,128,0.25))",
          background: "var(--card, rgba(128,128,128,0.06))",
        }}
      >
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSendNoteOrQuote();
            }
          }}
          placeholder={L.notePlaceholder}
          style={{
            flex: 1,
            minWidth: 120,
            padding: "5px 9px",
            borderRadius: 6,
            border: "1px solid var(--border, rgba(128,128,128,0.35))",
            background: "var(--background, #111)",
            color: "inherit",
            fontSize: 12,
          }}
        />
        {tab === "text" && (
          <>
            <button
              type="button"
              style={btnStyle(false)}
              disabled={!selectedText}
              title={selectedText ? undefined : L.needSelection}
              onClick={handleAddSelected}
            >
              {L.addToList}
            </button>
            {!isMail && (
              <button type="button" style={btnStyle(false)} onClick={handleGoToFind}>
                {L.toFind}
              </button>
            )}
          </>
        )}
        <button type="button" style={btnStyle(false)} onClick={handleSendNoteOrQuote}>
          {tab === "text" ? L.quoteSel : L.sendNote}
        </button>
        <button type="button" style={btnStyle(false, true)} onClick={handleApprove}>
          ✓ {L.approve}
        </button>
      </div>
    </div>
  );
}
