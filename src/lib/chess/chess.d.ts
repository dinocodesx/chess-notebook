export type ChessColor = "w" | "b";
export type PieceSymbol = "p" | "n" | "b" | "r" | "q" | "k";
export type PromotionPiece = "n" | "b" | "r" | "q";

export interface BoardPiece {
  type: PieceSymbol;
  color: ChessColor;
}

export interface ShortMove {
  from: string;
  to: string;
  promotion?: string;
}

export interface VerboseMove {
  color: ChessColor;
  from: string;
  to: string;
  flags: string;
  piece: PieceSymbol;
  san: string;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
}

export interface MoveOptions {
  sloppy?: boolean;
}

export interface MovesOptions {
  square?: string;
  verbose?: boolean;
}

export interface FenValidationResult {
  valid: boolean;
  error_number: number;
  error: string;
}

export interface ChessInstance {
  fen(): string;
  turn(): ChessColor;
  board(): Array<Array<BoardPiece | null>>;
  validate_fen(fen: string): FenValidationResult;
  in_check(): boolean;
  in_checkmate(): boolean;
  in_stalemate(): boolean;
  in_threefold_repetition(): boolean;
  insufficient_material(): boolean;
  in_draw(): boolean;
  move(move: string | ShortMove, options?: MoveOptions): VerboseMove | null;
  moves(options?: { square?: string; verbose?: false }): string[];
  moves(options: { square?: string; verbose: true }): VerboseMove[];
  moves(options?: MovesOptions): string[] | VerboseMove[];
  history(options?: { verbose?: false }): string[];
  history(options: { verbose: true }): VerboseMove[];
  undo(): VerboseMove | null;
  clear(): void;
  put(piece: BoardPiece, square: string): boolean;
  get(square: string): BoardPiece | null;
  remove(square: string): BoardPiece | null;
  perft(depth: number): number;
  square_color(square: string): "light" | "dark" | null;
}

export interface ChessConstructor {
  new (fen?: string): ChessInstance;
  (fen?: string): ChessInstance;
}

export declare const Chess: ChessConstructor;
export default Chess;
