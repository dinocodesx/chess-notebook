import { useEffect, useMemo, useRef, useState } from "react";
import type { GameItem, PlayMode } from "../../types";
import { scrollPageToTop } from "../../lib/browserUtils";
import {
  extractYouTubeEmbed,
  isSafeImageUrl,
  toggleMarkdownTask,
} from "../../lib/markdown/parseMarkdown";
import {
  buildStarterGuide,
  exportGuideFile,
  fetchBuiltinGuide,
  hasBuiltinGuide,
} from "../../lib/storage/guides";
import BackButton from "../ui/BackButton";
import DangerButton from "../ui/DangerButton";
import MarkdownGuide from "../ui/MarkdownGuide";
import MoreMenu from "../ui/MoreMenu";

type GuideViewMode = "read" | "edit" | "split";

interface GameGuidePanelProps {
  gameName: string;
  variations: readonly GameItem[];
  allItems: readonly GameItem[];
  customGuide: string | undefined;
  onBack: () => void;
  onSaveGuide: (gameName: string, content: string) => boolean;
  onResetGuide: (gameName: string) => void;
  onOpenGame: (game: GameItem, mode: PlayMode) => void;
  onOpenGroup: (groupName: string) => void;
  onSplitModeChange?: (isSplit: boolean) => void;
  onNotify?: (msg: string) => void;
}

export default function GameGuidePanel({
  gameName,
  variations,
  allItems,
  customGuide,
  onBack,
  onSaveGuide,
  onResetGuide,
  onOpenGame,
  onOpenGroup,
  onSplitModeChange,
  onNotify,
}: GameGuidePanelProps) {
  const builtinAvailable = hasBuiltinGuide(gameName);
  const [builtinContent, setBuiltinContent] = useState<string | null>(null);
  const [loadingBuiltin, setLoadingBuiltin] = useState(
    () => builtinAvailable && customGuide === undefined,
  );
  const [mode, setMode] = useState<GuideViewMode>("read");
  const [draft, setDraft] = useState("");
  const [insertPanel, setInsertPanel] = useState<
    "variation" | "youtube" | "image" | null
  >(null);
  const [linkScope, setLinkScope] = useState<"current" | "all">("current");
  const [linkSearch, setLinkSearch] = useState("");
  const [ytUrl, setYtUrl] = useState("");
  const [ytTitle, setYtTitle] = useState("");
  const [imgUrl, setImgUrl] = useState("");
  const [imgAlt, setImgAlt] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    if (!builtinAvailable) {
      setBuiltinContent(null);
      setLoadingBuiltin(false);
      return;
    }
    setLoadingBuiltin(customGuide === undefined);
    void fetchBuiltinGuide(gameName).then((text) => {
      if (!active) return;
      setBuiltinContent(text);
      setLoadingBuiltin(false);
    });
    return () => {
      active = false;
    };
  }, [builtinAvailable, customGuide, gameName]);

  useEffect(() => {
    setMode("read");
    setInsertPanel(null);
    setDraft("");
    setLinkSearch("");
    setYtUrl("");
    setYtTitle("");
    setImgUrl("");
    setImgAlt("");
  }, [gameName]);

  useEffect(() => {
    onSplitModeChange?.(mode === "split");
    return () => onSplitModeChange?.(false);
  }, [mode, onSplitModeChange]);

  const savedContent = customGuide ?? builtinContent ?? null;
  const hasContent = savedContent !== null && savedContent.trim().length > 0;
  const isCustom = customGuide !== undefined;
  const isEditing = mode === "edit" || mode === "split";
  const isDirty = isEditing && draft !== (savedContent ?? "");

  const startEditing = (nextMode: GuideViewMode = "edit", seed?: string) => {
    setDraft(
      seed ?? (hasContent ? savedContent : buildStarterGuide(gameName, variations)),
    );
    setInsertPanel(null);
    setMode(nextMode);
    scrollPageToTop();
  };

  const handleSave = () => {
    if (onSaveGuide(gameName, draft)) {
      onNotify?.(`Saved GUIDE.md for "${gameName}".`);
    } else {
      onNotify?.("Could not save GUIDE.md — storage may be full.");
    }
  };

  const handleToggleDraftTask = (taskIndex: number) => {
    setDraft((prev) => toggleMarkdownTask(prev, taskIndex));
  };

  const handleToggleSavedTask = (taskIndex: number) => {
    if (savedContent === null) return;
    const next = toggleMarkdownTask(savedContent, taskIndex);
    if (next === savedContent) return;
    if (!onSaveGuide(gameName, next)) {
      onNotify?.("Could not save checklist change — storage may be full.");
    }
  };

  const handleClearGuide = () => {
    if (builtinAvailable) {
      if (onSaveGuide(gameName, "")) {
        setDraft("");
        setMode("read");
        onNotify?.(
          `Cleared GUIDE.md for "${gameName}". Use Reset to default to restore it.`,
        );
      } else {
        onNotify?.("Could not clear GUIDE.md.");
      }
      return;
    }
    onResetGuide(gameName);
    setDraft("");
    setMode("read");
    onNotify?.(`Cleared GUIDE.md for "${gameName}".`);
  };

  const handleResetToBuiltin = () => {
    onResetGuide(gameName);
    setDraft(builtinContent ?? "");
    setMode("read");
    onNotify?.(`Reset "${gameName}" GUIDE.md to default.`);
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      setDraft(text);
      if (onSaveGuide(gameName, text)) {
        onNotify?.(`Imported ${file.name} as GUIDE.md.`);
      }
      setMode("read");
    } catch {
      onNotify?.("Could not read that Markdown file.");
    }
  };

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setDraft(
        (prev) => `${prev}${prev && !prev.endsWith("\n") ? "\n" : ""}${snippet}`,
      );
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${snippet}${draft.slice(end)}`;
    setDraft(next);
    const caret = start + snippet.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  };

  const filteredLinkVariations = useMemo(() => {
    const pool = linkScope === "current" ? variations : allItems;
    const q = linkSearch.trim().toLowerCase();
    const list = q
      ? pool.filter(
          (g) =>
            (g.vari || "").toLowerCase().includes(q) ||
            g.name.toLowerCase().includes(q) ||
            g.id.toLowerCase().includes(q),
        )
      : pool;
    return list.slice(0, 60);
  }, [allItems, linkScope, linkSearch, variations]);

  const statusLabel = isDirty
    ? "Unsaved changes"
    : isCustom
      ? !customGuide.trim()
        ? "Empty"
        : builtinAvailable
          ? "Custom (modified)"
          : "Saved locally"
      : builtinContent !== null
        ? "Built-in guide"
        : "No guide yet";

  const ytPreview = ytUrl.trim() ? extractYouTubeEmbed(ytUrl) : null;
  const imgValid = imgUrl.trim() ? isSafeImageUrl(imgUrl) : false;

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void handleImportFile(file);
        }}
      />

      <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg pb-4 pt-8 max-sm:flex-col max-sm:items-stretch max-sm:gap-2.5 max-sm:pb-3 max-sm:pt-5 min-[900px]:pt-12">
        <div className="flex min-w-0 flex-1 items-center gap-3 max-sm:w-full max-sm:flex-none max-sm:gap-2.5">
          <BackButton onClick={onBack} />
          <div className="min-w-0 flex-1">
            <h1 className="m-0 flex items-center gap-2 truncate text-[1.25rem] font-bold leading-tight max-sm:text-[1.15rem] md:text-[1.45rem]">
              <span className="truncate">{gameName}</span>
              <code className="flex-none rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[12px] font-semibold text-muted">
                GUIDE.md
              </code>
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-muted max-sm:mt-0.5 max-sm:gap-1.5 max-sm:text-[12px]">
              <span
                className={isDirty ? "font-medium text-inaccuracy" : "text-muted"}
              >
                {statusLabel}
              </span>
              <span>·</span>
              <span>
                {variations.length}{" "}
                {variations.length === 1 ? "variation" : "variations"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:gap-1.5">
          {isEditing ? (
            <>
              <div
                role="group"
                aria-label="Editor view mode"
                className="flex gap-0.5 rounded-lg border border-line bg-surface p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={mode === "edit"}
                  className={`cursor-pointer rounded-md border-0 px-2.5 py-1 text-[12.5px] font-medium transition-colors ${
                    mode === "edit"
                      ? "bg-elevated text-ink shadow-sm"
                      : "bg-transparent text-muted hover:text-ink"
                  }`}
                  onClick={() => setMode("edit")}
                >
                  Edit
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "split"}
                  className={`hidden cursor-pointer rounded-md border-0 px-2.5 py-1 text-[12.5px] font-medium transition-colors min-[900px]:inline-flex ${
                    mode === "split"
                      ? "bg-elevated text-ink shadow-sm"
                      : "bg-transparent text-muted hover:text-ink"
                  }`}
                  onClick={() => setMode("split")}
                >
                  Split
                </button>
              </div>
              <button
                type="button"
                className="btn whitespace-nowrap text-[13px] max-sm:min-h-[34px] max-sm:px-2.5 max-sm:py-1 max-sm:text-[12.5px]"
                onClick={() => {
                  setInsertPanel(null);
                  setMode("read");
                  scrollPageToTop();
                }}
              >
                Preview
              </button>
              <button
                type="button"
                className="btn btn-primary whitespace-nowrap text-[13px] max-sm:min-h-[34px] max-sm:px-2.5 max-sm:py-1 max-sm:text-[12.5px]"
                onClick={handleSave}
              >
                Save
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary whitespace-nowrap text-[13px] max-sm:min-h-[34px] max-sm:px-2.5 max-sm:py-1 max-sm:text-[12.5px]"
              onClick={() => startEditing("edit")}
            >
              {hasContent ? "Edit" : "Create GUIDE.md"}
            </button>
          )}

          <MoreMenu label={`${gameName} GUIDE.md`}>
            {(close) => (
              <>
                {isEditing && (
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-item"
                    onClick={() => {
                      close();
                      setInsertPanel(null);
                      setMode("read");
                    }}
                  >
                    Back to read view
                  </button>
                )}
                {!isEditing && savedContent !== null && (
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-item hidden min-[900px]:flex"
                    onClick={() => {
                      close();
                      startEditing("split");
                    }}
                  >
                    Split edit &amp; preview
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    fileInputRef.current?.click();
                  }}
                >
                  Import .md file
                </button>
                {(savedContent !== null || isEditing) && (
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-item"
                    onClick={() => {
                      close();
                      const content = isEditing ? draft : savedContent || "";
                      const ok = exportGuideFile(gameName, content);
                      onNotify?.(
                        ok
                          ? "Downloaded GUIDE.md."
                          : "Could not download GUIDE.md.",
                      );
                    }}
                  >
                    Download GUIDE.md
                  </button>
                )}
                {isCustom && builtinAvailable && builtinContent !== null && (
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-item"
                    onClick={() => {
                      close();
                      handleResetToBuiltin();
                    }}
                  >
                    Reset to default
                  </button>
                )}
                {isEditing && draft.length > 0 && (
                  <DangerButton
                    label="Clear draft"
                    className="menu-item"
                    onConfirm={() => {
                      close();
                      setDraft("");
                      requestAnimationFrame(() => textareaRef.current?.focus());
                    }}
                  />
                )}
                {hasContent && (
                  <DangerButton
                    label="Clear GUIDE.md"
                    className="menu-item"
                    onConfirm={() => {
                      close();
                      handleClearGuide();
                    }}
                  />
                )}
              </>
            )}
          </MoreMenu>
        </div>
      </div>

      {isEditing && (
        <div className="mb-3 grid gap-2 rounded-lg border border-line bg-surface p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className={`btn min-h-[30px] px-2.5 py-0.5 text-[12px] ${
                insertPanel === "variation" ? "border-accent text-accent" : ""
              }`}
              onClick={() =>
                setInsertPanel((p) => (p === "variation" ? null : "variation"))
              }
            >
              + Link variation
            </button>
            <button
              type="button"
              className={`btn min-h-[30px] px-2.5 py-0.5 text-[12px] ${
                insertPanel === "youtube" ? "border-accent text-accent" : ""
              }`}
              onClick={() =>
                setInsertPanel((p) => (p === "youtube" ? null : "youtube"))
              }
            >
              + YouTube
            </button>
            <button
              type="button"
              className={`btn min-h-[30px] px-2.5 py-0.5 text-[12px] ${
                insertPanel === "image" ? "border-accent text-accent" : ""
              }`}
              onClick={() =>
                setInsertPanel((p) => (p === "image" ? null : "image"))
              }
            >
              + Image
            </button>
            <span className="ml-auto text-[11.5px] text-muted">
              Supports tables, callouts, <code>[[id]]</code> &amp;{" "}
              <code>Cmd/Ctrl+S</code>
            </span>
          </div>

          {insertPanel === "variation" && (
            <div className="grid gap-2 rounded-md border border-line bg-bg p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  className="field h-[34px] min-w-[160px] flex-1 text-[13px]"
                  placeholder="Filter variations by name or id..."
                  aria-label="Filter variations to link"
                  value={linkSearch}
                  onChange={(e) => setLinkSearch(e.target.value)}
                />
                <div className="flex gap-1">
                  <button
                    type="button"
                    className={`btn min-h-[32px] px-2.5 py-0.5 text-[12px] ${
                      linkScope === "current" ? "btn-primary" : ""
                    }`}
                    onClick={() => setLinkScope("current")}
                  >
                    This game
                  </button>
                  <button
                    type="button"
                    className={`btn min-h-[32px] px-2.5 py-0.5 text-[12px] ${
                      linkScope === "all" ? "btn-primary" : ""
                    }`}
                    onClick={() => setLinkScope("all")}
                  >
                    All games
                  </button>
                </div>
              </div>
              <div className="max-h-[190px] divide-y divide-line overflow-y-auto rounded-md border border-line bg-surface">
                {filteredLinkVariations.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className="flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent px-2.5 py-1.5 text-left text-[12.5px] text-ink hover:bg-hover"
                    onClick={() => {
                      const label = g.vari || g.name;
                      insertAtCursor(`[${label}](variation:${g.id})`);
                      setInsertPanel(null);
                    }}
                  >
                    <span className="min-w-0 truncate">
                      <strong className="font-medium">
                        {g.vari || "Main line"}
                      </strong>
                      {linkScope === "all" && (
                        <span className="ml-1.5 text-muted">· {g.name}</span>
                      )}
                    </span>
                    <code className="flex-none text-[11px] text-muted">
                      {g.id}
                    </code>
                  </button>
                ))}
                {!filteredLinkVariations.length && (
                  <div className="px-3 py-4 text-center text-[12.5px] text-muted">
                    No matching variations.
                  </div>
                )}
              </div>
            </div>
          )}

          {insertPanel === "youtube" && (
            <div className="grid gap-2 rounded-md border border-line bg-bg p-2.5">
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  className="field h-[34px] min-w-[200px] flex-1 text-[13px]"
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  aria-label="YouTube URL"
                  value={ytUrl}
                  onChange={(e) => setYtUrl(e.target.value)}
                />
                <input
                  type="text"
                  className="field h-[34px] min-w-[160px] flex-1 text-[13px]"
                  placeholder="Optional title / caption"
                  aria-label="Video caption"
                  value={ytTitle}
                  onChange={(e) => setYtTitle(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary min-h-[34px] px-3 py-1 text-[12.5px]"
                  disabled={!ytPreview}
                  onClick={() => {
                    if (!ytPreview) return;
                    const cleanTitle = ytTitle.trim().replace(/"/g, "'");
                    const snippet = cleanTitle
                      ? `\n@[youtube](${ytUrl.trim()}) "${cleanTitle}"\n`
                      : `\n@[youtube](${ytUrl.trim()})\n`;
                    insertAtCursor(snippet);
                    setYtUrl("");
                    setYtTitle("");
                    setInsertPanel(null);
                  }}
                >
                  Insert
                </button>
              </div>
              {ytUrl.trim() && !ytPreview && (
                <div className="text-[12px] text-blunder">
                  Enter a valid YouTube watch, youtu.be, shorts, or embed URL.
                </div>
              )}
            </div>
          )}

          {insertPanel === "image" && (
            <div className="grid gap-2 rounded-md border border-line bg-bg p-2.5">
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  className="field h-[34px] min-w-[200px] flex-1 text-[13px]"
                  placeholder="https://... or /guides/..."
                  aria-label="Image URL"
                  value={imgUrl}
                  onChange={(e) => setImgUrl(e.target.value)}
                />
                <input
                  type="text"
                  className="field h-[34px] min-w-[150px] flex-1 text-[13px]"
                  placeholder="Alt text / caption"
                  aria-label="Image caption"
                  value={imgAlt}
                  onChange={(e) => setImgAlt(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary min-h-[34px] px-3 py-1 text-[12.5px]"
                  disabled={!imgValid}
                  onClick={() => {
                    if (!imgValid) return;
                    const alt = imgAlt.trim();
                    insertAtCursor(`\n![${alt}](${imgUrl.trim()})\n`);
                    setImgUrl("");
                    setImgAlt("");
                    setInsertPanel(null);
                  }}
                >
                  Insert
                </button>
              </div>
              {imgUrl.trim() && !imgValid && (
                <div className="text-[12px] text-blunder">
                  Use an http(s) URL or a relative path starting with /.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {loadingBuiltin ? (
        <div className="rounded-lg border border-line bg-surface px-5 py-10 text-center text-[14px] text-muted">
          Loading GUIDE.md…
        </div>
      ) : isEditing ? (
        <div
          className={
            mode === "split"
              ? "grid grid-cols-1 gap-3 min-[900px]:grid-cols-2"
              : "grid"
          }
        >
          <textarea
            ref={textareaRef}
            aria-label={`Edit GUIDE.md for ${gameName}`}
            className={`field-area w-full resize-y font-mono text-[13px] leading-relaxed ${
              mode === "split"
                ? "h-[calc(100dvh-230px)] min-h-[560px]"
                : "min-h-[max(600px,calc(100dvh-225px))]"
            }`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                handleSave();
              }
            }}
          />
          {mode === "split" && (
            <div className="h-[calc(100dvh-230px)] min-h-[560px] overflow-auto rounded-lg border border-line bg-surface p-5">
              <MarkdownGuide
                content={draft}
                allItems={allItems}
                currentGroupName={gameName}
                onOpenGame={onOpenGame}
                onOpenGroup={onOpenGroup}
                onToggleTask={handleToggleDraftTask}
                onNotify={onNotify}
              />
            </div>
          )}
        </div>
      ) : hasContent ? (
        <div className="rounded-lg border border-line bg-surface p-5 md:p-6">
          <MarkdownGuide
            content={savedContent}
            allItems={allItems}
            currentGroupName={gameName}
            onOpenGame={onOpenGame}
            onOpenGroup={onOpenGroup}
            onToggleTask={handleToggleSavedTask}
            onNotify={onNotify}
          />
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-line bg-surface px-5 py-12 text-center">
          <code className="rounded border border-line bg-bg px-2.5 py-1 font-mono text-[13px] font-semibold text-ink">
            GUIDE.md
          </code>
          <p className="m-0 max-w-[440px] text-[14px] text-muted">
            No guide for <strong className="text-ink">{gameName}</strong> yet.
            Create one with an ordered study roadmap, clickable variation links,
            diagrams, and YouTube videos.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className="btn btn-primary text-[13px]"
              onClick={() => startEditing("edit")}
            >
              Create GUIDE.md
            </button>
            <button
              type="button"
              className="btn text-[13px]"
              onClick={() => fileInputRef.current?.click()}
            >
              Import .md file
            </button>
            {isCustom && builtinAvailable && builtinContent !== null && (
              <button
                type="button"
                className="btn text-[13px]"
                onClick={handleResetToBuiltin}
              >
                Reset to default
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
