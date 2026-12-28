import { useMemo, useRef, useState, type ChangeEvent } from "react";
import type { ChessColor, GameItem } from "../../types";
import { PHASES } from "../../lib/constants";
import { parsePgn } from "../../lib/pgn/pgnImport";
import BackButton from "../ui/BackButton";

interface PgnImportViewProps {
  defaultSide?: ChessColor;
  onImportGames: (games: GameItem[]) => void;
  onOpenImportedGame: (game: GameItem) => void;
  onClose: () => void;
}

export default function PgnImportView({
  defaultSide,
  onImportGames,
  onOpenImportedGame,
  onClose,
}: PgnImportViewProps) {
  const [pgnText, setPgnText] = useState("");
  const [includeVariations, setIncludeVariations] = useState(true);
  const [includeComments, setIncludeComments] = useState(true);
  const [includeMarks, setIncludeMarks] = useState(true);
  const [kindOverride, setKindOverride] = useState("");
  const [sideOverride, setSideOverride] = useState("");
  const [nameOverride, setNameOverride] = useState("");
  const [fileError, setFileError] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const preview = useMemo(() => {
    if (!pgnText.trim()) return null;
    return parsePgn(pgnText, {
      includeVariations,
      includeComments,
      includeMarks,
      kindOverride,
      sideOverride,
      nameOverride,
      defaultSide: defaultSide || "w",
    });
  }, [
    pgnText,
    includeVariations,
    includeComments,
    includeMarks,
    kindOverride,
    sideOverride,
    nameOverride,
    defaultSide,
  ]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? [...e.target.files] : [];
    e.target.value = "";
    if (!files.length) return;
    try {
      const contents = await Promise.all(files.map((f) => f.text()));
      setFileError("");
      setPgnText((prev) =>
        [prev.trim(), ...contents.map((c) => c.trim())]
          .filter(Boolean)
          .join("\n\n"),
      );
    } catch {
      setFileError("Couldn’t read the selected file(s).");
    }
  };

  const gameCount = preview?.games.length || 0;
  const totalBranches =
    preview?.stats.reduce((n, s) => n + s.branchCount, 0) || 0;
  const totalComments =
    preview?.stats.reduce((n, s) => n + s.commentCount, 0) || 0;
  const totalMarks = preview?.stats.reduce((n, s) => n + s.markCount, 0) || 0;

  return (
    <div
      id="pgn-import"
      className="mx-auto max-w-[760px] px-4 pb-10 pt-8 min-[900px]:pt-12"
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <BackButton onClick={onClose} />
        <h1 className="m-0 flex-1 text-[1.6rem] font-bold">Import PGN</h1>
      </div>

      <p className="mb-3 text-[0.95rem] opacity-80">
        Paste a PGN from Lichess, Chess.com, or another site — or load one or
        more <code>.pgn</code> files. Side lines in parentheses, comments, and
        board arrows are imported automatically.
      </p>

      <input
        ref={fileRef}
        type="file"
        accept=".pgn,.txt,application/x-chess-pgn,text/plain"
        multiple
        hidden
        onChange={(e) => void handleFileChange(e)}
      />

      <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn text-[13px]"
          onClick={() => fileRef.current?.click()}
        >
          Choose .pgn file(s)
        </button>
        <button
          type="button"
          className="btn text-[13px]"
          disabled={!pgnText}
          onClick={() => {
            setPgnText("");
            setNameOverride("");
            setFileError("");
          }}
        >
          Clear
        </button>
      </div>

      {fileError && <p className="mb-2 text-[13px] text-red-500">{fileError}</p>}

      <textarea
        className="field-area mb-3 w-full font-mono text-[13px]"
        rows={9}
        placeholder={
          '[Event "Casual Game"]\n[White "Player 1"]\n[Black "Player 2"]\n\n1. e4 e5 2. Nf3 Nc6 (2... Nf6 3. Nxe5) 3. Bb5 *'
        }
        aria-label="PGN text"
        value={pgnText}
        onChange={(e) => setPgnText(e.target.value)}
      />

      <section className="mb-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
        <label className="grid gap-1 text-[13px]">
          <span>Section</span>
          <select
            className="field-select w-full"
            value={kindOverride}
            onChange={(e) => setKindOverride(e.target.value)}
          >
            <option value="">Auto-detect</option>
            {PHASES.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-[13px]">
          <span>You play as</span>
          <select
            className="field-select w-full"
            value={sideOverride}
            onChange={(e) => setSideOverride(e.target.value)}
          >
            <option value="">Auto (FEN turn or default)</option>
            <option value="w">White</option>
            <option value="b">Black</option>
          </select>
        </label>

        {gameCount <= 1 && (
          <label className="grid gap-1 text-[13px] sm:col-span-2">
            <span>Game or opening name (optional override)</span>
            <input
              className="field w-full"
              placeholder={
                gameCount === 1 && preview
                  ? preview.games[0].name
                  : "Uses PGN headers if left blank"
              }
              value={nameOverride}
              onChange={(e) => setNameOverride(e.target.value)}
            />
          </label>
        )}

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px] sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink"
              checked={includeVariations}
              onChange={(e) => setIncludeVariations(e.target.checked)}
            />
            <span>Side lines (variations)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink"
              checked={includeComments}
              onChange={(e) => setIncludeComments(e.target.checked)}
            />
            <span>Comments</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink"
              checked={includeMarks}
              onChange={(e) => setIncludeMarks(e.target.checked)}
            />
            <span>Arrows &amp; highlights</span>
          </label>
        </div>
      </section>

      {preview && (
        <section className="mb-4 border-t border-line pt-4">
          <h2 className="mb-2 text-[1.05rem] font-bold">Preview</h2>
          {gameCount > 0 ? (
            <>
              <p className="mb-2 text-[13px] opacity-80">
                Ready to import <strong>{gameCount}</strong> game(s) ·{" "}
                <strong>{totalBranches}</strong> side line(s) ·{" "}
                <strong>{totalComments}</strong> comment(s)
                {totalMarks > 0 ? ` · ${totalMarks} mark(s)` : ""}
              </p>
              <div className="max-h-[260px] divide-y divide-line overflow-auto rounded-md border border-line">
                {preview.games.map((g, idx) => {
                  const s = preview.stats[idx];
                  return (
                    <div key={g.id} className="px-3 py-2 text-[13px]">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <strong>{g.name}</strong>
                        <span className="opacity-60">
                          {g.kind} · {g.side === "b" ? "Black" : "White"}
                        </span>
                      </div>
                      <div className="opacity-75">
                        {g.vari} · {s.plies} half-move(s)
                        {s.branchCount > 0
                          ? ` · ${s.branchCount} side line(s)`
                          : ""}
                        {s.hasCustomFen ? " · Custom FEN" : ""}
                        {s.commentCount > 0
                          ? ` · ${s.commentCount} comment(s)`
                          : ""}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="text-[13px] opacity-80">No valid games parsed yet.</p>
          )}

          {preview.errors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-[13px] text-red-500">
              {preview.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}

          {preview.warnings.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-[13px] opacity-75">
              {preview.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!preview || !gameCount}
          onClick={() => preview && onImportGames(preview.games)}
        >
          {gameCount > 1 ? `Import ${gameCount} games` : "Import game"}
        </button>
        {preview && gameCount === 1 && (
          <button
            type="button"
            className="btn"
            onClick={() => onOpenImportedGame(preview.games[0])}
          >
            Import &amp; open
          </button>
        )}
      </div>
    </div>
  );
}
