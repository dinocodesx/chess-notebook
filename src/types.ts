import type { ChessColor, PieceSymbol } from "./lib/chess/chess.js";

export type { ChessColor, PieceSymbol };
export type PromotionSymbol = "q" | "r" | "b" | "n";

export type Phase = "Games" | "Opening" | "Middlegame" | "Endgame" | "Puzzle";
export type SidePreference = ChessColor | "both" | "";
export type ThemeMode = "auto" | "light" | "dark";
export type BoardTheme = "brown" | "blue" | "green";
export type PieceStyle = "classic" | "neo" | "minimal";
export type SoundPack = "classic" | "wood" | "retro";
export type WrongMoveBehavior = "retry" | "show";
export type ReviewOrder = "due" | "weak" | "random";
export type OnlinePlatform = "chess.com" | "lichess";
export type BlindfoldMode = "off" | "fade" | "hidden";
export type PlayMode = "practice" | "study" | "record";
export type HomeFilter = "all" | "due" | "bookmarks";

export type ToolPluginId =
  | "bots"
  | "endgames"
  | "rush"
  | "guess"
  | "coords"
  | "analyze"
  | "stats"
  | "pgn"
  | "fen";

export type PluginMap = Record<ToolPluginId, boolean>;

export type Screen =
  | "home"
  | "notebook"
  | "play"
  | "library"
  | "settings"
  | "auth"
  | "review"
  | ToolPluginId;

export type MarkColorIndex = 0 | 1 | 2;
export type Mark = [from: string, to: string, color: MarkColorIndex];
export type MarksMap = Record<string, Mark[]>;
export type CommentsMap = Record<string, string>;

export interface ReviewState {
  reps: number;
  interval: number;
  ease: number;
  streak: number;
  dueAt: number;
  lastAt: number;
  lastMisses: number;
  bestMisses: number;
  totalAttempts: number;
}

export interface GameInfo {
  white: string;
  black: string;
  whiteFlag: string;
  blackFlag: string;
  place: string;
  year: string;
}

export interface GameItem extends GameInfo {
  id: string;
  name: string;
  vari: string;
  kind: Phase | string;
  side: string;
  fen: string;
  moves: string;
  notes: string;
  branches: string[];
  marks: MarksMap;
  comments: CommentsMap;
  tags?: string[];
  review?: ReviewState;
}

export type GameDraft = Partial<Omit<GameItem, "id">> & {
  id?: string | null;
};

export interface Settings {
  theme: ThemeMode;
  accentColor: string;
  plugins: PluginMap;
  chessComUsername: string;
  lichessUsername: string;
  defaultOnlinePlatform: OnlinePlatform;
  autoFetchOnlineGames: number;
  board: BoardTheme;
  pieceStyle: PieceStyle;
  coords: number;
  last: number;
  dots: number;
  slide: number;
  sound: number;
  soundPack: SoundPack;
  dailyGoal: number;
  speed: number;
  hints: number;
  wrong: WrongMoveBehavior;
  side: ChessColor;
  kind: Phase;
  remind: number;
  reviewEnabled: number;
  reviewInterval: number;
  reviewMaxMistakes: number;
  reviewOrder: ReviewOrder;
  reviewShowBadge: number;
  pinnedGames: string[];
  bookmarkedIds: string[];
}

export interface AccountSummary {
  id: string;
  username: string;
}

export interface StoredAccount extends AccountSummary {
  salt: string;
  hash: string;
  recoverySalt?: string;
  recoveryHash?: string;
  algo: string;
  iterations: number;
  createdAt: number;
}

export interface EvalScore {
  cp: number | null;
  mate: number | null;
  terminal?: boolean;
}

export interface EngineLine {
  rank: number;
  depth?: number;
  cp: number | null;
  mate: number | null;
  whiteWins?: boolean;
  scoreLabel: string;
  pvUci: string[];
  pvSan: string[];
  bestMoveUci: string | null;
  bestMoveSan: string | null;
}

export interface EngineResult {
  fen: string;
  depth: number;
  lines: EngineLine[];
  score: EvalScore | null;
  terminal?: boolean;
  isCheckmate?: boolean;
  isDraw?: boolean;
  bestMove?: string | null;
  cancelled?: boolean;
}

export type MoveBadgeKind =
  | "brilliant"
  | "incredible"
  | "great"
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export type GamePhase = "opening" | "middlegame" | "endgame";

export interface MoveClassification {
  kind: MoveBadgeKind;
  cpLoss: number;
  winDrop: number;
  winGain: number;
}

export interface MoveReview extends MoveClassification {
  ply: number;
  san: string;
  color: ChessColor;
  playedUci: string;
  prevEval: EvalScore;
  nextEval: EvalScore;
  bestSan: string | null;
  bestUci: string | null;
  bestPvSan: string[];
  fenBefore: string;
  fenAfter: string;
  phase: GamePhase;
}

export interface BotEngineConfig {
  limitStrength: boolean;
  uciElo?: number;
  skillLevel?: number;
  depth?: number | null;
  movetime?: number;
  multiPv?: number;
  inaccuracyChance?: number;
  blunderChance?: number;
  randomMoveChance?: number;
}

export interface BotDefinition {
  id: string;
  name: string;
  elo: number;
  tier: string;
  piece: PieceSymbol;
  style: string;
  isNemesis?: boolean;
  engine: BotEngineConfig;
}

export interface TimeControl {
  id: string;
  label: string;
  baseSec: number;
  incSec: number;
}

export type GameResult = "win" | "draw" | "loss";

export interface BotArchiveEntry {
  id: string;
  date: string;
  botId: string;
  botName: string;
  botElo: number;
  isNemesis?: boolean;
  playerColor: ChessColor;
  result: GameResult;
  reason: string;
  timeControl: string;
  moves: string[];
  moveCount: number;
  pgn: string;
}

export interface EndgameChallenge {
  id: string;
  title: string;
  category: string;
  side: ChessColor;
  goal: "win" | "draw";
  targetMoves: number;
  fen: string;
  tip: string;
}

export interface BotInitialSetup {
  fen?: string;
  side?: ChessColor;
  endgame?: EndgameChallenge;
}

export interface AnalyzeInitialData {
  tab: "pgn" | "fen";
  pgn?: string;
  fen?: string;
}

export interface PlaySession {
  game: GameDraft;
  mode: PlayMode;
  drill: string[][] | null;
}

export interface NavigateOptions {
  filter?: HomeFilter;
  phase?: Phase | "";
  group?: string | null;
  analyzeInitial?: AnalyzeInitialData | null;
}

export type ActivityMap = Record<string, number>;

export interface AttackHeatEntry {
  w: number;
  b: number;
}

export type AttackHeatmap = Record<string, AttackHeatEntry>;

export interface PromoState {
  from: string;
  to: string;
  color: ChessColor;
}

export interface MateAction {
  label: string;
  primary?: boolean;
  onClick: () => void;
}

export interface MateMeta {
  whiteName?: string;
  blackName?: string;
  outcome?: GameResult | null;
  title?: string;
  subtitle?: string;
  actions?: MateAction[];
}

export interface OpeningInfo {
  eco: string;
  name: string;
}

export interface MoveRowNum {
  type: "num";
  key: string;
  label: string;
}

export interface MoveRowEllipsis {
  type: "ellipsis";
  key: string;
}

export interface MoveRowMove {
  type: "move";
  key: string;
  san: string;
  index: number;
}

export type MoveRow = MoveRowNum | MoveRowEllipsis | MoveRowMove;

export interface OnlineGameSummary {
  id: string;
  source: OnlinePlatform;
  white: string;
  black: string;
  result: string;
  date: string;
  timeControl: string;
  event: string;
  pgn: string;
}

export interface ParsedPgnStats {
  plies: number;
  branchCount: number;
  commentCount: number;
  markCount: number;
  hasCustomFen: boolean;
}

export interface ParsedPgnResult {
  games: GameItem[];
  stats: ParsedPgnStats[];
  errors: string[];
  warnings: string[];
}

export interface FenState {
  board: Array<Array<{ type: PieceSymbol; color: ChessColor } | null>>;
  turn: ChessColor;
  castling: {
    K: boolean;
    Q: boolean;
    k: boolean;
    q: boolean;
  };
  ep: string;
  halfmove: number;
  fullmove: number;
}

export interface ToolPlugin {
  id: ToolPluginId;
  group: "training" | "analysis";
  name: string;
  description: string;
  icon: ToolPluginId;
  defaultEnabled: boolean;
}

export interface ToolPluginGroup {
  id: "training" | "analysis";
  label: string;
  plugins: ToolPlugin[];
}

export interface NotebookMoveSuggestion {
  san: string;
  count: number;
  names: string[];
  isTransposition?: boolean;
}

export interface MovePositionStat {
  fenKey: string;
  expectedSan: string;
  gameId: string;
  gameName: string;
  vari: string;
  fen: string;
  side: ChessColor;
  attempts: number;
  misses: number;
  streak: number;
  lastAt: number;
  lastMissedAt: number;
}

export type MoveStatsMap = Record<string, MovePositionStat>;

export interface EndgameProgressEntry {
  id: string;
  attempts: number;
  completions: number;
  lastResult: GameResult;
  bestMoves: number | null;
  lastAt: number;
}

export type EndgameProgressMap = Record<string, EndgameProgressEntry>;

export interface ScoutingGameRecord {
  id: string;
  date: string;
  playerColor: ChessColor;
  result: GameResult | "unknown";
  eco: string;
  openingName: string;
  accuracy: number | null;
  openingAcc: number | null;
  middlegameAcc: number | null;
  endgameAcc: number | null;
  brilliant: number;
  great: number;
  inaccuracies: number;
  mistakes: number;
  blunders: number;
  timeTroubleBlunders: number;
  moveCount: number;
}

export interface WoodpeckerCycleRecord {
  cycle: number;
  completedAt: string;
  elapsedSec: number;
  solved: number;
  total: number;
  accuracy: number;
}

export interface WoodpeckerState {
  puzzleIds: string[];
  setSize: number;
  currentCycle: number;
  currentIdx: number;
  solvedInCycle: number;
  attemptsInCycle: number;
  elapsedSec: number;
  cycles: WoodpeckerCycleRecord[];
}

export interface PremoveState {
  from: string;
  to: string;
}

export type PuzzleTheme =
  | "all"
  | "mate-in-1"
  | "mate-in-2"
  | "mate-in-3+"
  | "tactics"
  | "attack"
  | "endgame"
  | "study"
  | "review-mistake";

export type PuzzleDifficulty = "all" | "easy" | "medium" | "hard";

export interface ReviewQueueSession {
  mode: "due" | "problems";
  items: GameItem[];
  problemPositions?: MovePositionStat[];
}
