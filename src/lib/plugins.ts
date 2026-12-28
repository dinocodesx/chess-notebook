import type { PluginMap, ToolPlugin, ToolPluginGroup, ToolPluginId } from "../types";

export const TOOL_PLUGINS: ToolPlugin[] = [
  {
    id: "bots",
    group: "training",
    name: "Play vs Bots",
    description: "Play offline against personality bots and Stockfish 19.",
    icon: "bots",
    defaultEnabled: true,
  },
  {
    id: "endgames",
    group: "training",
    name: "Endgames",
    description: "Weekly endgame sparring challenges against Stockfish.",
    icon: "endgames",
    defaultEnabled: true,
  },
  {
    id: "rush",
    group: "training",
    name: "Puzzle Rush",
    description: "Timed puzzle streak training using your notebook puzzles.",
    icon: "rush",
    defaultEnabled: true,
  },
  {
    id: "guess",
    group: "training",
    name: "Guess the Move",
    description: "Step through classic games and guess the master move.",
    icon: "guess",
    defaultEnabled: true,
  },
  {
    id: "coords",
    group: "training",
    name: "Coordinates",
    description: "Train board square recognition speed and accuracy.",
    icon: "coords",
    defaultEnabled: true,
  },
  {
    id: "analyze",
    group: "analysis",
    name: "Analyze",
    description: "Local Stockfish 19 position analysis and game review.",
    icon: "analyze",
    defaultEnabled: true,
  },
  {
    id: "stats",
    group: "analysis",
    name: "Stats",
    description: "Activity heatmap, streaks, and bot rating progress.",
    icon: "stats",
    defaultEnabled: true,
  },
  {
    id: "pgn",
    group: "analysis",
    name: "Import PGN",
    description: "Paste or upload PGN games directly into your notebook.",
    icon: "pgn",
    defaultEnabled: true,
  },
  {
    id: "fen",
    group: "analysis",
    name: "Position to FEN",
    description: "Visual board editor to build and export FEN strings.",
    icon: "fen",
    defaultEnabled: true,
  },
];

const GROUP_DEFS: ReadonlyArray<{
  id: ToolPluginGroup["id"];
  label: string;
}> = [
  { id: "training", label: "Play & Training" },
  { id: "analysis", label: "Analysis & Utilities" },
];

export const TOOL_PLUGIN_GROUPS: ToolPluginGroup[] = GROUP_DEFS.map((group) => ({
  ...group,
  plugins: TOOL_PLUGINS.filter((plugin) => plugin.group === group.id),
}));

export const TOOL_PLUGIN_IDS = new Set<string>(TOOL_PLUGINS.map((p) => p.id));

export function isToolPluginId(id: string): id is ToolPluginId {
  return TOOL_PLUGIN_IDS.has(id);
}

export const DEFAULT_ENABLED_PLUGINS: PluginMap = TOOL_PLUGINS.reduce(
  (acc, plugin) => {
    acc[plugin.id] = plugin.defaultEnabled;
    return acc;
  },
  {} as PluginMap,
);

export function normalizePlugins(raw: unknown): PluginMap {
  const result: PluginMap = { ...DEFAULT_ENABLED_PLUGINS };
  if (raw && typeof raw === "object") {
    const rec = raw as Record<string, unknown>;
    for (const plugin of TOOL_PLUGINS) {
      if (typeof rec[plugin.id] === "boolean") {
        result[plugin.id] = rec[plugin.id] as boolean;
      }
    }
  }
  return result;
}

export function isPluginEnabled(
  plugins: Partial<PluginMap> | null | undefined,
  id: string,
): boolean {
  if (!isToolPluginId(id)) return true;
  if (!plugins || typeof plugins !== "object") return true;
  return plugins[id] !== false;
}

export function getToolPlugin(id: string): ToolPlugin | null {
  return TOOL_PLUGINS.find((p) => p.id === id) ?? null;
}
