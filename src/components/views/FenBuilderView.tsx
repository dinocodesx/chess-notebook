import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type {
  BotInitialSetup,
  ChessColor,
  FenState,
  PieceSymbol,
} from "../../types";
import { copyText, isEditableTarget } from "../../lib/browserUtils";
import {
  EMPTY_FEN,
  fenToState,
  FILES,
  getAvailableCastling,
  getValidEnPassantSquares,
  KINGS_ONLY_FEN,
  normalizeStartFen,
  STARTING_FEN,
  stateToFen,
  validatePositionFen,
} from "../../lib/chess/fenUtils";
import PieceIcon from "../chess/PieceIcon";
import BackButton from "../ui/BackButton";

const PIECE_TYPES: readonly PieceSymbol[] = ["k", "q", "r", "b", "n", "p"];
const CASTLING_LABELS: ReadonlyArray<
  readonly [keyof FenState["castling"], string]
> = [
  ["K", "White O-O (K)"],
  ["Q", "White O-O-O (Q)"],
  ["k", "Black O-O (k)"],
  ["q", "Black O-O-O (q)"],
];

type ToolState =
  | { kind: "erase" }
  | { kind: "piece"; color: ChessColor; type: PieceSymbol };

function cloneBoard(board: FenState["board"]): FenState["board"] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

interface FenBuilderViewProps {
  initialFen?: string;
  onClose: () => void;
  onUseFen?: (fen: string, turn: ChessColor) => void;
  onOpenPosition?: (fen: string, turn: ChessColor) => void;
  onPlayFromPosition?: (setup: BotInitialSetup) => void;
  onNotify?: (msg: string) => void;
}

export default function FenBuilderView({
  initialFen,
  onClose,
  onUseFen,
  onOpenPosition,
  onPlayFromPosition,
  onNotify,
}: FenBuilderViewProps) {
  const [pos, setPos] = useState<FenState>(() =>
    fenToState(initialFen || STARTING_FEN),
  );
  const [fenInput, setFenInput] = useState(() =>
    stateToFen(fenToState(initialFen || STARTING_FEN)),
  );
  const [tool, setTool] = useState<ToolState>({
    kind: "piece",
    color: "w",
    type: "p",
  });
  const [flipped, setFlipped] = useState(false);
  const [loadError, setLoadError] = useState("");
  const dragFromRef = useRef<{ r: number; f: number } | null>(null);

  const liveFen = useMemo(() => stateToFen(pos), [pos]);
  const availCastling = useMemo(
    () => getAvailableCastling(pos.board),
    [pos.board],
  );
  const epChoices = useMemo(
    () => getValidEnPassantSquares(pos.board, pos.turn),
    [pos.board, pos.turn],
  );
  const validation = useMemo(
    () => validatePositionFen(liveFen, pos.board),
    [liveFen, pos.board],
  );

  useEffect(() => {
    setFenInput(liveFen);
  }, [liveFen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (isEditableTarget(e.target)) return;
      if (e.key === "f") setFlipped((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const applyPos = (next: FenState) => {
    const avail = getAvailableCastling(next.board);
    const castling: FenState["castling"] = {
      K: next.castling.K && avail.K,
      Q: next.castling.Q && avail.Q,
      k: next.castling.k && avail.k,
      q: next.castling.q && avail.q,
    };
    const epOptions = getValidEnPassantSquares(next.board, next.turn);
    const ep = epOptions.includes(next.ep) ? next.ep : "-";
    setLoadError("");
    setPos({ ...next, castling, ep });
  };

  const applyPreset = (fen: string) => {
    setLoadError("");
    setPos(fenToState(fen));
  };

  const handleSquareClick = (r: number, f: number) => {
    const board = cloneBoard(pos.board);
    const cur = board[r][f];
    if (tool.kind === "erase") {
      board[r][f] = null;
    } else if (cur && cur.color === tool.color && cur.type === tool.type) {
      board[r][f] = null;
    } else {
      board[r][f] = { color: tool.color, type: tool.type };
    }
    applyPos({ ...pos, board });
  };

  const handleRightClick = (
    e: MouseEvent<HTMLButtonElement>,
    r: number,
    f: number,
  ) => {
    e.preventDefault();
    const board = cloneBoard(pos.board);
    if (!board[r][f]) return;
    board[r][f] = null;
    applyPos({ ...pos, board });
  };

  const handleDropSquare = (targetR: number, targetF: number) => {
    const src = dragFromRef.current;
    dragFromRef.current = null;
    if (!src) return;
    if (src.r === targetR && src.f === targetF) return;
    const board = cloneBoard(pos.board);
    const piece = board[src.r][src.f];
    if (!piece) return;
    board[src.r][src.f] = null;
    board[targetR][targetF] = piece;
    applyPos({ ...pos, board });
  };

  const handleLoadFen = () => {
    const trimmed = fenInput.trim();
    if (!trimmed) {
      setLoadError("Paste a FEN string first.");
      return;
    }
    const parts = trimmed.split(/\s+/);
    if (parts.length < 1 || !parts[0].includes("/")) {
      setLoadError("That doesn’t look like a valid FEN string.");
      return;
    }
    const next = fenToState(trimmed);
    const nextFen = stateToFen(next);
    const check = validatePositionFen(nextFen, next.board);
    setPos(next);
    if (!check.valid) {
      setLoadError(`Loaded with warning: ${check.error}`);
    } else {
      setLoadError("");
    }
  };

  const handleCopyFen = async () => {
    const ok = await copyText(liveFen);
    onNotify?.(
      ok
        ? "FEN copied to clipboard."
        : "Could not copy automatically. Select the FEN box instead.",
    );
  };

  const normalizedForNotebook = normalizeStartFen(liveFen);

  const isToolActive = (
    kind: "erase" | "piece",
    color?: ChessColor,
    type?: PieceSymbol,
  ) => {
    if (kind === "erase") return tool.kind === "erase";
    return tool.kind === "piece" && tool.color === color && tool.type === type;
  };

  return (
    <main className="mx-auto flex max-w-[1020px] flex-wrap items-start justify-center gap-6 px-4 pb-10 pt-8 min-[900px]:pt-12">
      <div className="flex flex-col items-center gap-3">
        <div className="flex w-full items-center gap-2">
          <BackButton
            label={onUseFen ? "Cancel" : "Back"}
            className="btn inline-flex items-center gap-1.5 whitespace-nowrap text-[13px]"
            onClick={onClose}
          />
          <h1 className="m-0 flex-1 text-[1.4rem] font-bold">
            Position to FEN
          </h1>
          <button
            type="button"
            className="btn text-[13px]"
            onClick={() => setFlipped((v) => !v)}
          >
            Flip
          </button>
        </div>

        <div className="grid grid-cols-[24px_auto] gap-1 text-[18px] leading-none">
          <div className="board-coords grid grid-rows-8 items-center text-center">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i}>{flipped ? i + 1 : 8 - i}</div>
            ))}
          </div>

          <div className="board-grid play-board">
            {Array.from({ length: 64 }, (_, i) => {
              const j = flipped ? 63 - i : i;
              const r = j >> 3;
              const f = j % 8;
              const sq = `${FILES[f]}${8 - r}`;
              const p = pos.board[r][f];
              const isDark = (r + f) % 2 === 1;

              return (
                <button
                  key={sq}
                  type="button"
                  data-sq={sq}
                  className={isDark ? "sq d" : "sq"}
                  aria-label={sq + (p ? ` ${p.color} ${p.type}` : "")}
                  draggable={!!p}
                  onContextMenu={(e) => handleRightClick(e, r, f)}
                  onDragStart={(e) => {
                    dragFromRef.current = { r, f };
                    e.dataTransfer.setData("text", sq);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropSquare(r, f);
                  }}
                  onClick={() => handleSquareClick(r, f)}
                >
                  {p && <PieceIcon type={p.type} color={p.color} />}
                </button>
              );
            })}
          </div>

          <div className="board-coords col-start-2 grid grid-cols-8 text-center">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i}>{FILES[flipped ? 7 - i : i]}</div>
            ))}
          </div>
        </div>

        <p className="m-0 text-center text-[13px] opacity-70">
          Pick a piece and click squares to place it. Right-click or click the
          same piece to remove. Drag pieces to move them.
        </p>
      </div>

      <aside className="flex w-full max-w-[420px] flex-col gap-4">
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-[1rem] font-bold">Pieces</h2>
            <button
              type="button"
              aria-pressed={isToolActive("erase")}
              className={`btn px-3 py-1 text-[13px]${isToolActive("erase") ? " btn-primary" : ""}`}
              onClick={() => setTool({ kind: "erase" })}
            >
              Erase
            </button>
          </div>

          {(["w", "b"] as ChessColor[]).map((color) => (
            <div key={color} className="grid grid-cols-6 gap-1.5">
              {PIECE_TYPES.map((type) => {
                const active = isToolActive("piece", color, type);
                return (
                  <button
                    key={`${color}-${type}`}
                    type="button"
                    aria-label={`${color === "w" ? "White" : "Black"} ${type}`}
                    aria-pressed={active}
                    className={`flex aspect-square cursor-pointer items-center justify-center rounded-md border p-1 transition-colors ${
                      active
                        ? "border-ink bg-line"
                        : "border-line bg-bg hover:border-ink"
                    }`}
                    onClick={() => setTool({ kind: "piece", color, type })}
                  >
                    <PieceIcon type={type} color={color} />
                  </button>
                );
              })}
            </div>
          ))}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              className="btn text-[13px]"
              onClick={() => applyPreset(STARTING_FEN)}
            >
              Starting position
            </button>
            <button
              type="button"
              className="btn text-[13px]"
              onClick={() => applyPreset(KINGS_ONLY_FEN)}
            >
              Kings only
            </button>
            <button
              type="button"
              className="btn text-[13px]"
              onClick={() => applyPreset(EMPTY_FEN)}
            >
              Clear board
            </button>
          </div>
        </section>

        <section className="grid gap-3 border-t border-line pt-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-[13px]">
              <span>Side to move</span>
              <select
                className="field-select w-full"
                value={pos.turn}
                onChange={(e) =>
                  applyPos({ ...pos, turn: e.target.value as ChessColor })
                }
              >
                <option value="w">White</option>
                <option value="b">Black</option>
              </select>
            </label>

            <label className="grid gap-1 text-[13px]">
              <span>En passant</span>
              <select
                className="field-select w-full"
                value={pos.ep}
                onChange={(e) => applyPos({ ...pos, ep: e.target.value })}
              >
                <option value="-">None (-)</option>
                {epChoices.map((sq) => (
                  <option key={sq} value={sq}>
                    {sq}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-1 text-[13px]">Castling rights</legend>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
              {CASTLING_LABELS.map(([key, label]) => (
                <label
                  key={key}
                  className={`flex items-center gap-2 ${
                    availCastling[key] ? "cursor-pointer" : "opacity-40"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-ink"
                    disabled={!availCastling[key]}
                    checked={pos.castling[key] && availCastling[key]}
                    onChange={(e) =>
                      setPos((prev) => ({
                        ...prev,
                        castling: {
                          ...prev.castling,
                          [key]: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-[13px]">
              <span>Halfmove clock</span>
              <input
                type="number"
                min={0}
                className="field w-full"
                value={pos.halfmove}
                onChange={(e) =>
                  setPos((prev) => ({
                    ...prev,
                    halfmove: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
              />
            </label>

            <label className="grid gap-1 text-[13px]">
              <span>Fullmove number</span>
              <input
                type="number"
                min={1}
                className="field w-full"
                value={pos.fullmove}
                onChange={(e) =>
                  setPos((prev) => ({
                    ...prev,
                    fullmove: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
              />
            </label>
          </div>
        </section>

        <section className="grid gap-2 border-t border-line pt-3">
          <label className="grid gap-1 text-[13px]">
            <span>FEN string</span>
            <input
              className="field w-full font-mono text-[12px]"
              aria-label="FEN string"
              value={fenInput}
              onChange={(e) => setFenInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleLoadFen();
              }}
            />
          </label>

          {loadError ? (
            <p className="m-0 text-[13px] text-red-500">{loadError}</p>
          ) : validation.valid ? (
            <p className="m-0 text-[13px] opacity-70">Valid chess position.</p>
          ) : (
            <p className="m-0 text-[13px] text-red-500">{validation.error}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary text-[13px]"
              onClick={() => void handleCopyFen()}
            >
              Copy FEN
            </button>
            <button
              type="button"
              className="btn text-[13px]"
              onClick={handleLoadFen}
            >
              Load FEN
            </button>
            {onUseFen ? (
              <button
                type="button"
                className="btn text-[13px]"
                disabled={!validation.valid}
                onClick={() => onUseFen(normalizedForNotebook, pos.turn)}
              >
                Use this FEN
              </button>
            ) : (
              onOpenPosition && (
                <button
                  type="button"
                  className="btn text-[13px]"
                  disabled={!validation.valid}
                  onClick={() =>
                    onOpenPosition(normalizedForNotebook, pos.turn)
                  }
                >
                  Open in notebook
                </button>
              )
            )}
            {onPlayFromPosition && (
              <button
                type="button"
                className="btn text-[13px]"
                disabled={!validation.valid}
                onClick={() =>
                  onPlayFromPosition({
                    fen: liveFen,
                    side: pos.turn,
                  })
                }
              >
                Play vs Bot
              </button>
            )}
          </div>
        </section>
      </aside>
    </main>
  );
}
