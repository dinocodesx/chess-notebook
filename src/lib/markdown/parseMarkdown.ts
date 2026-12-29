import type { GameItem, PlayMode } from "../../types";

export interface YouTubeEmbed {
  id: string;
  start?: number;
  embedUrl: string;
  watchUrl: string;
}

export interface InternalLinkTarget {
  kind: "variation" | "game";
  mode: PlayMode;
  target: string;
}

export type AlertKind = "note" | "tip" | "important" | "warning" | "caution";
export type TableAlign = "left" | "center" | "right" | null;

export interface ListItemNode {
  text: string;
  checked?: boolean;
  taskIndex?: number;
  children: BlockNode[];
}

export type BlockNode =
  | { type: "heading"; depth: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: "paragraph"; text: string }
  | { type: "code"; lang: string; code: string }
  | { type: "hr" }
  | { type: "blockquote"; alert?: AlertKind; blocks: BlockNode[] }
  | { type: "list"; ordered: boolean; start: number; items: ListItemNode[] }
  | {
      type: "table";
      headers: string[];
      alignments: TableAlign[];
      rows: string[][];
    }
  | {
      type: "youtube";
      embed: YouTubeEmbed;
      title?: string;
    }
  | {
      type: "image";
      src: string;
      alt: string;
      title?: string;
    };

export type InlineNode =
  | { type: "text"; value: string }
  | { type: "strong"; children: InlineNode[] }
  | { type: "em"; children: InlineNode[] }
  | { type: "strongEm"; children: InlineNode[] }
  | { type: "strike"; children: InlineNode[] }
  | { type: "code"; value: string }
  | { type: "externalLink"; href: string; children: InlineNode[] }
  | {
      type: "internalLink";
      link: InternalLinkTarget;
      label: string;
      children: InlineNode[];
    }
  | { type: "image"; src: string; alt: string; title?: string }
  | { type: "br" };

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function parseYouTubeTimestamp(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const sec = parseInt(trimmed, 10);
    return sec > 0 ? sec : undefined;
  }
  const m = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!m) return undefined;
  const hours = m[1] ? parseInt(m[1], 10) : 0;
  const mins = m[2] ? parseInt(m[2], 10) : 0;
  const secs = m[3] ? parseInt(m[3], 10) : 0;
  const total = hours * 3600 + mins * 60 + secs;
  return total > 0 ? total : undefined;
}

export function extractYouTubeEmbed(rawUrl: string): YouTubeEmbed | null {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  let id: string | null = null;

  if (host === "youtu.be") {
    id = url.pathname.split("/").filter(Boolean)[0] || null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") {
      id = url.searchParams.get("v");
    } else {
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live")
      ) {
        id = parts[1];
      }
    }
  }

  if (!id || !YOUTUBE_ID_RE.test(id)) return null;

  const start = parseYouTubeTimestamp(
    url.searchParams.get("t") || url.searchParams.get("start"),
  );
  const query = start ? `?start=${start}` : "";
  const watchQuery = start ? `&t=${start}s` : "";

  return {
    id,
    start,
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}${query}`,
    watchUrl: `https://www.youtube.com/watch?v=${id}${watchQuery}`,
  };
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const url = new URL(String(rawUrl || "").trim());
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeImageUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  return isSafeExternalUrl(trimmed);
}

export function parseInternalLink(rawHref: string): InternalLinkTarget | null {
  const trimmed = String(rawHref || "").trim();
  const match = trimmed.match(/^(variation|var|study|practice|game):(.+)$/i);
  if (!match) return null;
  const scheme = match[1].toLowerCase();
  const target = safeDecode(match[2].trim());
  if (!target) return null;
  if (scheme === "game") {
    return { kind: "game", mode: "study", target };
  }
  return {
    kind: "variation",
    mode: scheme === "practice" ? "practice" : "study",
    target,
  };
}

export function resolveVariationLink(
  target: string,
  allItems: readonly GameItem[],
  currentGroupName?: string | null,
): GameItem | null {
  const raw = String(target || "").trim();
  if (!raw) return null;

  // 1. Exact ID match
  const byId = allItems.find((g) => g.id === raw);
  if (byId) return byId;

  const lower = raw.toLowerCase();

  // 2. Exact variation title match (prefer current group)
  if (currentGroupName) {
    const inGroup = allItems.find(
      (g) => g.name === currentGroupName && (g.vari || "").toLowerCase() === lower,
    );
    if (inGroup) return inGroup;
  }
  const byTitle = allItems.find((g) => (g.vari || "").toLowerCase() === lower);
  if (byTitle) return byTitle;

  // 3. Unique substring match within current group
  if (currentGroupName) {
    const groupMatches = allItems.filter(
      (g) =>
        g.name === currentGroupName &&
        (g.vari || "").toLowerCase().includes(lower),
    );
    if (groupMatches.length === 1) return groupMatches[0];
  }

  // 4. Case-insensitive ID match
  const byIdCi = allItems.find((g) => g.id.toLowerCase() === lower);
  if (byIdCi) return byIdCi;

  // 5. Single-variation game name fallback
  const byGroup = allItems.filter((g) => g.name.toLowerCase() === lower);
  if (byGroup.length === 1) return byGroup[0];

  return null;
}

export function resolveGameGroupLink(
  target: string,
  allItems: readonly GameItem[],
): string | null {
  const lower = String(target || "").trim().toLowerCase();
  if (!lower) return null;
  const hit = allItems.find((g) => g.name.toLowerCase() === lower);
  return hit ? hit.name : null;
}

function stripHtmlComments(src: string): string {
  return src.replace(/<!--[\s\S]*?-->/g, "");
}

function parseLinkTargetAndTitle(rawInside: string): {
  href: string;
  title?: string;
} {
  const trimmed = rawInside.trim();
  if (trimmed.startsWith("<")) {
    const closeIdx = trimmed.indexOf(">");
    if (closeIdx !== -1) {
      const href = trimmed.slice(1, closeIdx).trim();
      const rest = trimmed.slice(closeIdx + 1).trim();
      const titleMatch = rest.match(/^["']([\s\S]*)["']$/);
      return { href, title: titleMatch ? titleMatch[1] : undefined };
    }
  }
  const withTitle = trimmed.match(/^(\S+)\s+["']([\s\S]*)["']$/);
  if (withTitle) {
    return { href: withTitle[1], title: withTitle[2] };
  }
  return { href: trimmed };
}

function splitTableRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (s[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += s[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseTableSeparator(line: string): TableAlign[] | null {
  const cells = splitTableRow(line);
  if (!cells.length) return null;
  const aligns: TableAlign[] = [];
  for (const c of cells) {
    if (!/^:?-{3,}:?$/.test(c)) return null;
    const left = c.startsWith(":");
    const right = c.endsWith(":");
    aligns.push(left && right ? "center" : right ? "right" : left ? "left" : null);
  }
  return aligns;
}

function countIndent(line: string): number {
  let n = 0;
  for (const ch of line) {
    if (ch === " ") n += 1;
    else if (ch === "\t") n += 2;
    else break;
  }
  return n;
}

const LIST_MARKER_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*$/;
const HR_RE = /^(\*\s*){3,}$|^(-\s*){3,}$|^(_\s*){3,}$/;
const YOUTUBE_DIRECTIVE_RE =
  /^@\[(?:youtube|video)\]\(([^)]+)\)(?:\s+(?:"([^"]*)"|'([^']*)'))?$/i;
const IMAGE_ONLY_RE = /^!\[([^\]]*)\]\((.+)\)$/;
const ALERT_RE = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i;

function isBlockStart(line: string): boolean {
  const t = line.trim();
  if (!t) return true;
  if (t.startsWith("```") || t.startsWith("~~~")) return true;
  if (HEADING_RE.test(t)) return true;
  if (HR_RE.test(t)) return true;
  if (t.startsWith(">")) return true;
  if (LIST_MARKER_RE.test(line)) return true;
  if (YOUTUBE_DIRECTIVE_RE.test(t)) return true;
  if (IMAGE_ONLY_RE.test(t)) return true;
  if (extractYouTubeEmbed(t)) return true;
  return false;
}

function parseList(
  lines: readonly string[],
  startIdx: number,
  ctx: { nextTaskIndex: number },
): { node: Extract<BlockNode, { type: "list" }>; nextIdx: number } {
  const firstMatch = lines[startIdx].match(LIST_MARKER_RE)!;
  const baseIndent = countIndent(firstMatch[1]);
  const ordered = /\d/.test(firstMatch[2]);
  const startNum = ordered ? parseInt(firstMatch[2], 10) || 1 : 1;
  const items: ListItemNode[] = [];

  let i = startIdx;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      // Peek ahead to see if another list item continues at base indent
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length) {
        const nextMatch = lines[j].match(LIST_MARKER_RE);
        if (nextMatch) {
          const nextIndent = countIndent(nextMatch[1]);
          const nextOrdered = /\d/.test(nextMatch[2]);
          if (nextIndent === baseIndent && nextOrdered === ordered) {
            i = j;
            continue;
          }
          if (nextIndent > baseIndent) {
            i = j;
            continue;
          }
        }
      }
      break;
    }

    const match = line.match(LIST_MARKER_RE);
    if (!match) break;
    const indent = countIndent(match[1]);
    const isOrdered = /\d/.test(match[2]);
    if (indent < baseIndent) break;
    if (indent === baseIndent && isOrdered !== ordered) break;

    if (indent > baseIndent) {
      // Nested list belongs to previous item
      if (items.length > 0) {
        const nested = parseList(lines, i, ctx);
        items[items.length - 1].children.push(nested.node);
        i = nested.nextIdx;
        continue;
      }
      break;
    }

    let rawText = match[3];
    let checked: boolean | undefined;
    let taskIndex: number | undefined;
    const taskMatch = rawText.match(/^\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      checked = taskMatch[1].toLowerCase() === "x";
      taskIndex = ctx.nextTaskIndex++;
      rawText = taskMatch[2];
    }

    const contLines: string[] = [];
    const childLines: string[] = [];
    i++;

    while (i < lines.length) {
      const next = lines[i];
      if (!next.trim()) {
        // Check if followed by nested list item
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        if (
          j < lines.length &&
          LIST_MARKER_RE.test(lines[j]) &&
          countIndent(lines[j]) > baseIndent
        ) {
          i = j;
          continue;
        }
        break;
      }
      const nextList = next.match(LIST_MARKER_RE);
      const nextIndent = countIndent(next);
      if (nextList && nextIndent > baseIndent) {
        childLines.push(next);
        i++;
        while (i < lines.length) {
          const inner = lines[i];
          if (!inner.trim()) {
            let j = i + 1;
            while (j < lines.length && !lines[j].trim()) j++;
            if (j < lines.length && countIndent(lines[j]) > baseIndent) {
              childLines.push("");
              i++;
              continue;
            }
            break;
          }
          if (countIndent(inner) > baseIndent) {
            childLines.push(inner);
            i++;
          } else {
            break;
          }
        }
        continue;
      }
      if (nextList && nextIndent <= baseIndent) break;
      if (nextIndent > baseIndent) {
        contLines.push(next.trim());
        i++;
        continue;
      }
      break;
    }

    const fullText = [rawText, ...contLines].join(" ").trim();
    const children = childLines.length > 0 ? parseBlocks(childLines, ctx) : [];
    items.push({ text: fullText, checked, taskIndex, children });
  }

  return {
    node: { type: "list", ordered, start: startNum, items },
    nextIdx: i,
  };
}

function parseBlocks(
  lines: readonly string[],
  ctx: { nextTaskIndex: number },
): BlockNode[] {
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const lang = fenceMatch[2].trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(HEADING_RE);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        depth: headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Horizontal rule
    if (HR_RE.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Explicit @[youtube](url) directive
    const ytDirective = trimmed.match(YOUTUBE_DIRECTIVE_RE);
    if (ytDirective) {
      const { href, title } = parseLinkTargetAndTitle(ytDirective[1]);
      const embed = extractYouTubeEmbed(href);
      if (embed) {
        blocks.push({
          type: "youtube",
          embed,
          title: ytDirective[2] ?? ytDirective[3] ?? title,
        });
        i++;
        continue;
      }
    }

    // Standalone image or image-syntax YouTube embed
    const imgOnly = trimmed.match(IMAGE_ONLY_RE);
    if (imgOnly) {
      const alt = imgOnly[1];
      const { href, title } = parseLinkTargetAndTitle(imgOnly[2]);
      const embed = extractYouTubeEmbed(href);
      if (embed) {
        blocks.push({ type: "youtube", embed, title: title || alt || undefined });
        i++;
        continue;
      }
      if (isSafeImageUrl(href)) {
        blocks.push({ type: "image", src: href, alt, title });
        i++;
        continue;
      }
    }

    // Bare YouTube URL on its own line
    const bareYt = extractYouTubeEmbed(trimmed);
    if (bareYt && !/\s/.test(trimmed)) {
      blocks.push({ type: "youtube", embed: bareYt });
      i++;
      continue;
    }

    // Blockquote / GitHub-style alert
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      let alert: AlertKind | undefined;
      if (quoteLines.length > 0) {
        const alertMatch = quoteLines[0].match(ALERT_RE);
        if (alertMatch) {
          alert = alertMatch[1].toLowerCase() as AlertKind;
          quoteLines.shift();
        }
      }
      blocks.push({
        type: "blockquote",
        alert,
        blocks: parseBlocks(quoteLines, ctx),
      });
      continue;
    }

    // Markdown table
    if (
      i + 1 < lines.length &&
      trimmed.includes("|") &&
      lines[i + 1].trim().includes("-")
    ) {
      const alignments = parseTableSeparator(lines[i + 1]);
      if (alignments) {
        const headers = splitTableRow(trimmed);
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim().includes("|")) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        blocks.push({ type: "table", headers, alignments, rows });
        continue;
      }
    }

    // List
    if (LIST_MARKER_RE.test(line)) {
      const parsed = parseList(lines, i, ctx);
      blocks.push(parsed.node);
      i = parsed.nextIdx;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length && !isBlockStart(lines[i])) {
      // Stop before a table header line
      if (
        i + 1 < lines.length &&
        lines[i].trim().includes("|") &&
        parseTableSeparator(lines[i + 1])
      ) {
        break;
      }
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: "paragraph", text: paraLines.join("\n") });
  }

  return blocks;
}

export function parseMarkdown(markdown: string): BlockNode[] {
  const cleaned = stripHtmlComments(String(markdown || "").replace(/\r\n?/g, "\n"));
  return parseBlocks(cleaned.split("\n"), { nextTaskIndex: 0 });
}

const TASK_LINE_RE = /^((?:\s*>\s*)*\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s+.*)$/;

/**
 * Toggles the nth Markdown task checkbox (`- [ ]` / `- [x]`) in place,
 * skipping fenced code blocks and HTML comments.
 */
export function toggleMarkdownTask(
  markdown: string,
  targetTaskIndex: number,
): string {
  const src = String(markdown || "");
  if (targetTaskIndex < 0) return src;

  const nl = src.includes("\r\n") ? "\r\n" : "\n";
  const lines = src.split(/\r?\n/);
  let activeFence: string | null = null;
  let inComment = false;
  let taskIdx = 0;
  let changed = false;

  const out = lines.map((line) => {
    if (changed) return line;

    // Track multi-line HTML comments
    if (inComment) {
      if (line.includes("-->")) inComment = false;
      return line;
    }
    const trimmed = line.trim();
    const unquoted = trimmed.replace(/^(?:>\s*)+/, "");

    if (!activeFence && unquoted.startsWith("<!--")) {
      if (!unquoted.includes("-->")) inComment = true;
      return line;
    }

    const fenceMatch = unquoted.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!activeFence) activeFence = fenceMatch[1];
      else if (unquoted.startsWith(activeFence)) activeFence = null;
      return line;
    }
    if (activeFence) return line;

    const match = line.match(TASK_LINE_RE);
    if (!match) return line;

    if (taskIdx === targetTaskIndex) {
      changed = true;
      const nextMark = match[2].toLowerCase() === "x" ? " " : "x";
      return `${match[1]}${nextMark}${match[3]}`;
    }
    taskIdx += 1;
    return line;
  });

  return changed ? out.join(nl) : src;
}

const INLINE_TOKEN_SOURCE =
  "!\\[([^\\]]*)\\]\\(([^)]+)\\)|\\[\\[([^\\]|]+)(?:\\|([^\\]]+))?\\]\\]|\\[([^\\]]+)\\]\\(([^)]+)\\)|\\*\\*\\*([^*\\n]+)\\*\\*\\*|\\*\\*([^*\\n]+)\\*\\*|__([^_\\n]+)__|~~([^~\\n]+)~~|`([^`\\n]+)`|\\*([^*\\n]+)\\*|\\b_([^_\\n]+)_\\b|(https?:\\/\\/[^\\s<>()]+)";

export function parseInline(text: string): InlineNode[] {
  if (!text) return [];
  const nodes: InlineNode[] = [];
  const lines = text.split("\n");

  lines.forEach((line, lineIdx) => {
    if (lineIdx > 0) nodes.push({ type: "br" });
    const re = new RegExp(INLINE_TOKEN_SOURCE, "g");
    let lastIndex = 0;
    let match: RegExpExecArray | null = re.exec(line);

    while (match !== null) {
      if (match.index > lastIndex) {
        nodes.push({ type: "text", value: line.slice(lastIndex, match.index) });
      }

      if (match[1] !== undefined && match[2] !== undefined) {
        // Inline image ![alt](src "title")
        const alt = match[1];
        const { href, title } = parseLinkTargetAndTitle(match[2]);
        if (isSafeImageUrl(href)) {
          nodes.push({ type: "image", src: href, alt, title });
        } else {
          nodes.push({ type: "text", value: match[0] });
        }
      } else if (match[3] !== undefined) {
        // Wikilink [[target]] or [[target|label]]
        const rawTarget = match[3].trim();
        const customLabel = match[4]?.trim();
        const parsed = parseInternalLink(rawTarget);
        const link: InternalLinkTarget = parsed || {
          kind: "variation",
          mode: "study",
          target: rawTarget,
        };
        const label = customLabel || link.target;
        nodes.push({
          type: "internalLink",
          link,
          label,
          children: parseInline(label),
        });
      } else if (match[5] !== undefined && match[6] !== undefined) {
        // Standard markdown link [text](href)
        const label = match[5];
        const { href } = parseLinkTargetAndTitle(match[6]);
        const internal = parseInternalLink(href);
        if (internal) {
          nodes.push({
            type: "internalLink",
            link: internal,
            label,
            children: parseInline(label),
          });
        } else if (isSafeExternalUrl(href)) {
          nodes.push({
            type: "externalLink",
            href,
            children: parseInline(label),
          });
        } else {
          nodes.push({ type: "text", value: label });
        }
      } else if (match[7] !== undefined) {
        nodes.push({ type: "strongEm", children: parseInline(match[7]) });
      } else if (match[8] !== undefined || match[9] !== undefined) {
        nodes.push({
          type: "strong",
          children: parseInline(match[8] ?? match[9]),
        });
      } else if (match[10] !== undefined) {
        nodes.push({ type: "strike", children: parseInline(match[10]) });
      } else if (match[11] !== undefined) {
        nodes.push({ type: "code", value: match[11] });
      } else if (match[12] !== undefined || match[13] !== undefined) {
        nodes.push({
          type: "em",
          children: parseInline(match[12] ?? match[13]),
        });
      } else if (match[14] !== undefined) {
        const cleaned = match[14].replace(/[.,;:!?]+$/, "");
        const trailing = match[14].slice(cleaned.length);
        nodes.push({
          type: "externalLink",
          href: cleaned,
          children: [{ type: "text", value: cleaned }],
        });
        if (trailing) nodes.push({ type: "text", value: trailing });
      }

      lastIndex = match.index + match[0].length;
      match = re.exec(line);
    }

    if (lastIndex < line.length) {
      nodes.push({ type: "text", value: line.slice(lastIndex) });
    }
  });

  return nodes;
}
