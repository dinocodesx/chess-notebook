import { useMemo, useState, type ReactNode } from "react";
import type { GameItem, PlayMode } from "../../types";
import {
  parseInline,
  parseMarkdown,
  resolveGameGroupLink,
  resolveVariationLink,
  type AlertKind,
  type BlockNode,
  type InlineNode,
  type TableAlign,
} from "../../lib/markdown/parseMarkdown";

interface MarkdownGuideProps {
  content: string;
  allItems: readonly GameItem[];
  currentGroupName?: string | null;
  onOpenGame: (game: GameItem, mode: PlayMode) => void;
  onOpenGroup: (groupName: string) => void;
  onToggleTask?: (taskIndex: number) => void;
  onNotify?: (msg: string) => void;
}

const ALERT_META: Record<
  AlertKind,
  { label: string; colorVar: string }
> = {
  note: { label: "Note", colorVar: "var(--info)" },
  tip: { label: "Tip", colorVar: "var(--accent)" },
  important: { label: "Important", colorVar: "var(--info)" },
  warning: { label: "Warning", colorVar: "var(--inaccuracy)" },
  caution: { label: "Caution", colorVar: "var(--blunder)" },
};

function GuideImage({
  src,
  alt,
  title,
}: {
  src: string;
  alt: string;
  title?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <figure className="my-4 rounded-lg border border-line bg-bg px-4 py-3 text-[13px] text-muted">
        <div className="font-medium text-ink">
          Image couldn&apos;t load{alt ? `: ${alt}` : ""}
        </div>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-block break-all text-accent underline underline-offset-2"
        >
          {src}
        </a>
      </figure>
    );
  }

  return (
    <figure className="my-4">
      <img
        src={src}
        alt={alt}
        title={title}
        loading="lazy"
        className="block max-h-[520px] max-w-full rounded-lg border border-line bg-bg object-contain"
        onError={() => setFailed(true)}
      />
      {(title || alt) && (
        <figcaption className="mt-1.5 text-[12px] text-muted">
          {title || alt}
        </figcaption>
      )}
    </figure>
  );
}

function alignClass(align: TableAlign): string {
  if (align === "center") return "text-center";
  if (align === "right") return "text-right";
  return "text-left";
}

export default function MarkdownGuide({
  content,
  allItems,
  currentGroupName,
  onOpenGame,
  onOpenGroup,
  onToggleTask,
  onNotify,
}: MarkdownGuideProps) {
  const blocks = useMemo(() => parseMarkdown(content), [content]);

  const renderInline = (nodes: readonly InlineNode[], keyPrefix: string): ReactNode[] =>
    nodes.map((node, idx) => {
      const k = `${keyPrefix}-${idx}`;
      switch (node.type) {
        case "text":
          return <span key={k}>{node.value}</span>;
        case "br":
          return <br key={k} />;
        case "strong":
          return (
            <strong key={k} className="font-semibold text-ink">
              {renderInline(node.children, k)}
            </strong>
          );
        case "em":
          return <em key={k}>{renderInline(node.children, k)}</em>;
        case "strongEm":
          return (
            <strong key={k} className="font-semibold italic text-ink">
              {renderInline(node.children, k)}
            </strong>
          );
        case "strike":
          return (
            <del key={k} className="text-muted">
              {renderInline(node.children, k)}
            </del>
          );
        case "code":
          return (
            <code
              key={k}
              className="whitespace-nowrap rounded border border-line bg-bg px-1.5 py-0.5 font-mono text-[0.88em] text-ink"
            >
              {node.value}
            </code>
          );
        case "image":
          return (
            <img
              key={k}
              src={node.src}
              alt={node.alt}
              title={node.title}
              loading="lazy"
              className="my-2 inline-block max-w-full rounded-md border border-line bg-bg"
            />
          );
        case "externalLink":
          return (
            <a
              key={k}
              href={node.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline decoration-2 underline-offset-2 hover:text-accent-hover"
            >
              {renderInline(node.children, k)}
            </a>
          );
        case "internalLink": {
          const { link } = node;
          if (link.kind === "game") {
            const matchedGroup = resolveGameGroupLink(link.target, allItems);
            return (
              <button
                key={k}
                type="button"
                title={
                  matchedGroup
                    ? `Open game: ${matchedGroup}`
                    : `Game "${link.target}" is not in your notebook yet`
                }
                className={`inline cursor-pointer border-0 bg-transparent p-0 text-left font-medium underline underline-offset-2 transition-colors ${
                  matchedGroup
                    ? "text-accent decoration-solid hover:text-accent-hover"
                    : "text-muted decoration-dashed hover:text-ink"
                }`}
                onClick={() => {
                  if (matchedGroup) {
                    onOpenGroup(matchedGroup);
                  } else {
                    onNotify?.(
                      `"${link.target}" isn’t in your notebook yet. Load it from Library packs first.`,
                    );
                  }
                }}
              >
                {renderInline(node.children, k)}
                <span aria-hidden="true" className="ml-0.5 text-[0.82em] opacity-80">
                  →
                </span>
              </button>
            );
          }

          const matchedGame = resolveVariationLink(
            link.target,
            allItems,
            currentGroupName,
          );
          const modeLabel = link.mode === "practice" ? "Practice" : "Study";
          return (
            <button
              key={k}
              type="button"
              title={
                matchedGame
                  ? `${modeLabel}: ${matchedGame.name} — ${matchedGame.vari || "Main line"}`
                  : `Variation "${link.target}" is not in your notebook yet`
              }
              className={`inline cursor-pointer border-0 bg-transparent p-0 text-left font-medium underline underline-offset-2 transition-colors ${
                matchedGame
                  ? "text-accent decoration-solid hover:text-accent-hover"
                  : "text-muted decoration-dashed hover:text-ink"
              }`}
              onClick={() => {
                if (matchedGame) {
                  onOpenGame(matchedGame, link.mode);
                } else {
                  onNotify?.(
                    `Variation "${link.target}" isn’t in your notebook yet. Load its pack from Library packs first.`,
                  );
                }
              }}
            >
              {renderInline(node.children, k)}
              <span aria-hidden="true" className="ml-0.5 text-[0.82em] opacity-80">
                ↗
              </span>
            </button>
          );
        }
      }
    });

  const renderBlocks = (list: readonly BlockNode[], keyPrefix: string): ReactNode[] =>
    list.map((block, idx) => {
      const k = `${keyPrefix}-${idx}`;
      switch (block.type) {
        case "heading": {
          const contentNodes = renderInline(parseInline(block.text), k);
          if (block.depth === 1) {
            return (
              <h1
                key={k}
                className="mb-3 mt-1 border-b border-line pb-2 text-[1.45rem] font-bold leading-tight text-ink md:text-[1.65rem]"
              >
                {contentNodes}
              </h1>
            );
          }
          if (block.depth === 2) {
            return (
              <h2
                key={k}
                className="mb-2 mt-6 border-b border-line pb-1.5 text-[1.18rem] font-bold leading-snug text-ink md:text-[1.28rem]"
              >
                {contentNodes}
              </h2>
            );
          }
          if (block.depth === 3) {
            return (
              <h3
                key={k}
                className="mb-1.5 mt-4 text-[1.02rem] font-bold leading-snug text-ink"
              >
                {contentNodes}
              </h3>
            );
          }
          return (
            <h4
              key={k}
              className="mb-1 mt-3 text-[0.95rem] font-semibold text-ink"
            >
              {contentNodes}
            </h4>
          );
        }
        case "paragraph":
          return (
            <p key={k} className="my-2.5 text-[14.5px] leading-[1.65] text-ink">
              {renderInline(parseInline(block.text), k)}
            </p>
          );
        case "hr":
          return <hr key={k} className="my-5 border-0 border-t border-line" />;
        case "code":
          return (
            <pre
              key={k}
              className="my-3 overflow-x-auto rounded-lg border border-line bg-bg p-3 font-mono text-[12.5px] leading-relaxed text-ink"
            >
              <code>{block.code}</code>
            </pre>
          );
        case "blockquote": {
          if (block.alert) {
            const meta = ALERT_META[block.alert];
            return (
              <div
                key={k}
                className="my-3.5 rounded-r-lg border border-l-4 border-line bg-bg px-3.5 py-2.5"
                style={{ borderLeftColor: meta.colorVar }}
              >
                <div
                  className="mb-1 text-[11.5px] font-bold uppercase tracking-wide"
                  style={{ color: meta.colorVar }}
                >
                  {meta.label}
                </div>
                <div className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                  {renderBlocks(block.blocks, k)}
                </div>
              </div>
            );
          }
          return (
            <blockquote
              key={k}
              className="my-3 border-l-[3px] border-line-strong pl-3.5 text-muted [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
            >
              {renderBlocks(block.blocks, k)}
            </blockquote>
          );
        }
        case "list": {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={k}
              start={block.ordered ? block.start : undefined}
              className={`my-2.5 space-y-1.5 pl-6 text-[14.5px] leading-[1.6] text-ink ${
                block.ordered ? "list-decimal" : "list-disc"
              }`}
            >
              {block.items.map((item, itemIdx) => {
                const ik = `${k}-li-${itemIdx}`;
                if (item.checked !== undefined) {
                  const canToggle =
                    !!onToggleTask && item.taskIndex !== undefined;
                  return (
                    <li key={ik} className="list-none -ml-5 flex items-start gap-2.5">
                      {canToggle ? (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.checked}
                          aria-label={
                            item.checked
                              ? "Mark item incomplete"
                              : "Mark item complete"
                          }
                          className={`mt-1 flex h-[17px] w-[17px] flex-none cursor-pointer items-center justify-center rounded-[4px] border p-0 text-[11px] leading-none transition-colors ${
                            item.checked
                              ? "border-accent bg-accent text-accent-ink hover:bg-accent-hover"
                              : "border-line-strong bg-bg text-transparent hover:border-accent"
                          }`}
                          onClick={() => onToggleTask(item.taskIndex!)}
                        >
                          ✓
                        </button>
                      ) : (
                        <span
                          aria-label={item.checked ? "Completed" : "Not completed"}
                          className={`mt-1 flex h-[17px] w-[17px] flex-none items-center justify-center rounded-[4px] border text-[11px] leading-none ${
                            item.checked
                              ? "border-accent bg-accent text-accent-ink"
                              : "border-line-strong bg-bg text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <span
                          className={
                            canToggle
                              ? `cursor-pointer transition-opacity ${
                                  item.checked
                                    ? "text-muted line-through opacity-75"
                                    : ""
                                }`
                              : item.checked
                                ? "text-muted line-through opacity-75"
                                : ""
                          }
                          onClick={
                            canToggle
                              ? (e) => {
                                  const target = e.target as HTMLElement;
                                  if (target.closest("a, button")) return;
                                  onToggleTask(item.taskIndex!);
                                }
                              : undefined
                          }
                        >
                          {renderInline(parseInline(item.text), ik)}
                        </span>
                        {item.children.length > 0 && renderBlocks(item.children, ik)}
                      </div>
                    </li>
                  );
                }
                return (
                  <li key={ik}>
                    <span>{renderInline(parseInline(item.text), ik)}</span>
                    {item.children.length > 0 && renderBlocks(item.children, ik)}
                  </li>
                );
              })}
            </Tag>
          );
        }
        case "table":
          return (
            <div
              key={k}
              className="my-4 overflow-x-auto rounded-lg border border-line bg-bg"
            >
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-line bg-elevated">
                    {block.headers.map((h, ci) => (
                      <th
                        key={`${k}-h-${ci}`}
                        className={`px-3 py-2 font-semibold text-ink ${alignClass(
                          block.alignments[ci] ?? null,
                        )}`}
                      >
                        {renderInline(parseInline(h), `${k}-h-${ci}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {block.rows.map((row, ri) => (
                    <tr key={`${k}-r-${ri}`}>
                      {block.headers.map((_, ci) => (
                        <td
                          key={`${k}-r-${ri}-c-${ci}`}
                          className={`px-3 py-2 text-ink ${alignClass(
                            block.alignments[ci] ?? null,
                          )}`}
                        >
                          {renderInline(parseInline(row[ci] || ""), `${k}-r-${ri}-c-${ci}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        case "image":
          return (
            <GuideImage
              key={k}
              src={block.src}
              alt={block.alt}
              title={block.title}
            />
          );
        case "youtube":
          return (
            <figure key={k} className="my-4">
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-line bg-black">
                <iframe
                  src={block.embed.embedUrl}
                  title={block.title || "YouTube video"}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="absolute inset-0 h-full w-full border-0"
                />
              </div>
              <figcaption className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
                <span>{block.title || "YouTube video"}</span>
                <a
                  href={block.embed.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent underline underline-offset-2 hover:text-accent-hover"
                >
                  Watch on YouTube ↗
                </a>
              </figcaption>
            </figure>
          );
      }
    });

  return <article className="min-w-0 max-w-none">{renderBlocks(blocks, "md")}</article>;
}
