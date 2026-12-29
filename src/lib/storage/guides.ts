import type { GameItem } from "../../types";
import { downloadFile } from "../browserUtils";
import { accountStorageKey } from "./auth";

export type GuidesMap = Record<string, string>;

export function guideSlug(name: string): string {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const BUILTIN_GUIDE_PATHS: Record<string, string> = {
  "alekhines-defense": "/guides/alekhines-defense/GUIDE.md",
  "benko-gambit": "/guides/benko-gambit/GUIDE.md",
  "benoni-defense": "/guides/benoni-defense/GUIDE.md",
  "birds-opening": "/guides/birds-opening/GUIDE.md",
  "bogo-indian-defense": "/guides/bogo-indian-defense/GUIDE.md",
  "budapest-gambit": "/guides/budapest-gambit/GUIDE.md",
  "caro-kann-defense": "/guides/caro-kann-defense/GUIDE.md",
  "catalan-opening": "/guides/catalan-opening/GUIDE.md",
  "colle-system": "/guides/colle-system/GUIDE.md",
  "danish-gambit": "/guides/danish-gambit/GUIDE.md",
  "dutch-defense": "/guides/dutch-defense/GUIDE.md",
  "english-opening": "/guides/english-opening/GUIDE.md",
  "evans-gambit": "/guides/evans-gambit/GUIDE.md",
  "four-knights-game": "/guides/four-knights-game/GUIDE.md",
  "french-defense": "/guides/french-defense/GUIDE.md",
  "giuoco-piano": "/guides/giuoco-piano/GUIDE.md",
  "italian-game": "/guides/italian-game/GUIDE.md",
  "kings-gambit": "/guides/kings-gambit/GUIDE.md",
  "kings-indian-attack": "/guides/kings-indian-attack/GUIDE.md",
  "kings-indian-defense": "/guides/kings-indian-defense/GUIDE.md",
  "kings-pawn-game": "/guides/kings-pawn-game/GUIDE.md",
  "london-system": "/guides/london-system/GUIDE.md",
  "modern-defense": "/guides/modern-defense/GUIDE.md",
  "nimzo-indian-defense": "/guides/nimzo-indian-defense/GUIDE.md",
  "nimzowitsch-defense": "/guides/nimzowitsch-defense/GUIDE.md",
  "petrovs-defense": "/guides/petrovs-defense/GUIDE.md",
  "philidors-defense": "/guides/philidors-defense/GUIDE.md",
  "pirc-defense": "/guides/pirc-defense/GUIDE.md",
  "ponziani-opening": "/guides/ponziani-opening/GUIDE.md",
  "queens-gambit": "/guides/queens-gambit/GUIDE.md",
  "queens-gambit-declined": "/guides/queens-gambit-declined/GUIDE.md",
  "ruy-lopez": "/guides/ruy-lopez/GUIDE.md",
  "scandinavian-defense": "/guides/scandinavian-defense/GUIDE.md",
  "scotch-game": "/guides/scotch-game/GUIDE.md",
  "sicilian-defense": "/guides/sicilian-defense/GUIDE.md",
  "slav-defense": "/guides/slav-defense/GUIDE.md",
  "stonewall-attack": "/guides/stonewall-attack/GUIDE.md",
  "trompowsky-attack": "/guides/trompowsky-attack/GUIDE.md",
  "vienna-game": "/guides/vienna-game/GUIDE.md",
  "vienna-opening": "/guides/vienna-game/GUIDE.md",
  "wade-defense": "/guides/wade-defense/GUIDE.md",
};

const builtinCache = new Map<string, string | null>();

export function getBuiltinGuideUrl(name: string): string | null {
  return BUILTIN_GUIDE_PATHS[guideSlug(name)] || null;
}

export function hasBuiltinGuide(name: string): boolean {
  return getBuiltinGuideUrl(name) !== null;
}

const NOT_ALPHABETICAL_HEADING_RE =
  /^(#{1,6}[ \t]+Recommended Learning Order)[ \t]+\(Not Alphabetical\)/gim;

function normalizeStoredGuide(content: string): string {
  return content.replace(NOT_ALPHABETICAL_HEADING_RE, "$1");
}

export async function fetchBuiltinGuide(name: string): Promise<string | null> {
  const url = getBuiltinGuideUrl(name);
  if (!url) return null;
  if (!import.meta.env.DEV && builtinCache.has(url)) {
    return builtinCache.get(url) ?? null;
  }
  try {
    const res = await fetch(url, {
      cache: import.meta.env.DEV ? "no-store" : "no-cache",
    });
    if (!res.ok) {
      if (!import.meta.env.DEV) builtinCache.set(url, null);
      return null;
    }
    const text = await res.text();
    if (!import.meta.env.DEV) builtinCache.set(url, text);
    return text;
  } catch {
    return null;
  }
}

export function loadGuides(accountId: string | null = null): GuidesMap {
  try {
    const storageKey = accountStorageKey("guides", accountId);
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: GuidesMap = {};
    let migrated = false;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v !== "string") continue;
      const normalized = normalizeStoredGuide(v);
      if (normalized !== v) migrated = true;
      out[k] = normalized;
    }
    if (migrated) {
      saveGuides(out, accountId);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveGuides(
  guides: GuidesMap,
  accountId: string | null = null,
): boolean {
  try {
    localStorage.setItem(
      accountStorageKey("guides", accountId),
      JSON.stringify(guides),
    );
    return true;
  } catch {
    return false;
  }
}

export function exportGuideFile(name: string, content: string): boolean {
  const slug = guideSlug(name) || "game";
  return downloadFile(content, `${slug}-GUIDE.md`, "text/markdown;charset=utf-8");
}

export function buildStarterGuide(
  gameName: string,
  variations: readonly GameItem[],
): string {
  const kind = String(variations[0]?.kind || "Game");
  const listLines =
    variations.length > 0
      ? variations.map((g, i) => {
          const label = g.vari || "Main line";
          return `${i + 1}. [${label}](variation:${g.id}) — add why to learn it here`;
        })
      : ["1. Add your first variation, then use **+ Link variation** to tag it here."];

  return `# ${gameName} — GUIDE.md

> [!TIP]
> Write your explanations, learning order, embedded diagrams, and YouTube videos here. Click **+ Link variation** in the editor toolbar to insert clickable hyperlinks straight to any variation's Study page.

## Overview

Summarize the core ideas, pawn breaks, and typical plans for **${gameName}** (${kind}).

## Recommended Learning Order

${listLines.join("\n")}

## Key Positions & Diagrams

Embed any local or online image using standard Markdown:

<!-- ![Key Position](https://example.com/diagram.png "Optional caption") -->

## Video Lessons

Paste any YouTube URL on its own line or use \`@[youtube](url)\`:

<!-- @[youtube](https://www.youtube.com/watch?v=VIDEO_ID) -->

## Practice Checklist

- [ ] Read through the core idea and key positions
- [ ] Study the top variations in order above
- [ ] Drill the lines until you can play them from memory
`;
}
