import type {
  BoardTheme,
  GameInfo,
  Phase,
  PieceSymbol,
  Settings,
} from "../types";
import { DEFAULT_ENABLED_PLUGINS } from "./plugins";
import { DEFAULT_ACCENT_COLOR } from "./themeColor";

export const APP_VERSION =
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "1.0.0";

export const MARK_COLORS: readonly [string, string, string] = [
  "#f2a81d",
  "#e0524d",
  "#3f9b4a",
];

export const MARK_COLOR_LABELS: readonly [string, string, string] = [
  "Orange",
  "Red",
  "Green",
];

export const BOARD_COLORS: Record<BoardTheme, readonly [string, string]> = {
  brown: ["#e9d8c0", "#9c755a"],
  blue: ["#dee6ee", "#6f8faf"],
  green: ["#eeeed2", "#769656"],
};

export const PHASES: readonly Phase[] = [
  "Games",
  "Opening",
  "Middlegame",
  "Endgame",
  "Puzzle",
];

export const MAX_PINNED_GAMES = 16;

export const INFO_KEYS: ReadonlyArray<keyof GameInfo> = [
  "white",
  "black",
  "whiteFlag",
  "blackFlag",
  "place",
  "year",
];

export type NonKingPiece = Exclude<PieceSymbol, "k">;

export const PIECE_VALUES: Record<NonKingPiece, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

export const PIECE_ORDER: readonly NonKingPiece[] = ["p", "b", "n", "r", "q"];

export const DEFAULT_SETTINGS: Settings = {
  theme: "auto",
  accentColor: DEFAULT_ACCENT_COLOR,
  plugins: { ...DEFAULT_ENABLED_PLUGINS },
  chessComUsername: "",
  lichessUsername: "",
  defaultOnlinePlatform: "chess.com",
  autoFetchOnlineGames: 1,
  board: "brown",
  pieceStyle: "classic",
  coords: 1,
  last: 1,
  dots: 1,
  slide: 1,
  sound: 1,
  soundPack: "classic",
  dailyGoal: 10,
  speed: 600,
  hints: 1,
  wrong: "retry",
  side: "w",
  kind: "Opening",
  remind: 7,
  reviewEnabled: 0,
  reviewInterval: 1,
  reviewMaxMistakes: 0,
  reviewOrder: "due",
  reviewShowBadge: 1,
  pinnedGames: [],
  bookmarkedIds: [],
};

export type SettingOption = readonly [value: string | number, label: string];
export type SettingRowDef = readonly [
  key: keyof Settings,
  label: string,
  options: readonly SettingOption[],
];
export type SettingSectionDef = readonly [
  title: string,
  rows: readonly SettingRowDef[],
];

export const ON_OFF: readonly SettingOption[] = [
  [1, "On"],
  [0, "Off"],
];

export const SETTINGS_SCHEMA: readonly SettingSectionDef[] = [
  [
    "Appearance",
    [
      [
        "theme",
        "Theme",
        [
          ["auto", "Match device"],
          ["light", "Light"],
          ["dark", "Dark"],
        ],
      ],
    ],
  ],
  [
    "Board",
    [
      [
        "board",
        "Colours",
        [
          ["brown", "Brown"],
          ["blue", "Blue"],
          ["green", "Green"],
        ],
      ],
      [
        "pieceStyle",
        "Piece style",
        [
          ["classic", "Classic"],
          ["neo", "Neo"],
          ["minimal", "Minimal"],
        ],
      ],
      ["coords", "a–h and 1–8 labels", ON_OFF],
      ["last", "Highlight last move", ON_OFF],
      ["dots", "Move dots", ON_OFF],
      ["slide", "Piece sliding", ON_OFF],
    ],
  ],
  [
    "Sound",
    [
      ["sound", "Game sounds", ON_OFF],
      [
        "soundPack",
        "Sound theme",
        [
          ["classic", "Classic"],
          ["wood", "Wood"],
          ["retro", "Retro"],
        ],
      ],
    ],
  ],
  [
    "Goals",
    [
      [
        "dailyGoal",
        "Daily practice goal",
        [
          [5, "5 activities / day"],
          [10, "10 activities / day"],
          [20, "20 activities / day"],
        ],
      ],
    ],
  ],
  [
    "Practice",
    [
      ["hints", "Hints", ON_OFF],
      [
        "speed",
        "Opponent reply",
        [
          [300, "Fast"],
          [600, "Normal"],
          [1200, "Slow"],
        ],
      ],
      [
        "wrong",
        "After a wrong move",
        [
          ["retry", "Let me retry"],
          ["show", "Show the answer"],
        ],
      ],
    ],
  ],
  [
    "Defaults for a new game",
    [
      [
        "side",
        "I play",
        [
          ["w", "White"],
          ["b", "Black"],
        ],
      ],
      ["kind", "Section", PHASES.map((k): SettingOption => [k, k])],
    ],
  ],
  [
    "Backup reminder",
    [
      [
        "remind",
        "Remind me",
        [
          [7, "Weekly"],
          [30, "Monthly"],
          [0, "Never"],
        ],
      ],
    ],
  ],
];

export const REVIEW_SETTINGS_ROWS: readonly SettingRowDef[] = [
  ["reviewShowBadge", "Show due badge on rows", ON_OFF],
  [
    "reviewInterval",
    "Starting interval",
    [
      [1, "1 day"],
      [2, "2 days"],
      [3, "3 days"],
    ],
  ],
  [
    "reviewMaxMistakes",
    "Max mistakes to pass",
    [
      [0, "Perfect only (0)"],
      [1, "Up to 1"],
      [2, "Up to 2"],
    ],
  ],
  [
    "reviewOrder",
    "Drill order",
    [
      ["due", "Due first"],
      ["weak", "Weakest first"],
      ["random", "Random"],
    ],
  ],
];

export const NUMERIC_SETTING_KEYS = [
  "autoFetchOnlineGames",
  "coords",
  "last",
  "dots",
  "slide",
  "sound",
  "dailyGoal",
  "hints",
  "speed",
  "remind",
  "reviewEnabled",
  "reviewInterval",
  "reviewMaxMistakes",
  "reviewShowBadge",
] as const;

export type NumericSettingKey = (typeof NUMERIC_SETTING_KEYS)[number];
