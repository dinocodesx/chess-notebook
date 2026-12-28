import type { ReactNode } from "react";

interface RichTextProps {
  text: string;
  className?: string;
}

const TOKEN_RE =
  /(https?:\/\/[^\s<>()]+|\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*)/g;

/**
 * Safely renders plain-text notes/comments with lightweight formatting
 * (`**bold**`, `*italic*`, `` `code` ``, and clickable http/https links)
 * using pure React nodes (no dangerouslySetInnerHTML).
 */
export default function RichText({ text, className = "" }: RichTextProps) {
  if (!text) return null;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null = TOKEN_RE.exec(text);
  while (match !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("http://") || token.startsWith("https://")) {
      const cleaned = token.replace(/[.,;:!?]+$/, "");
      const trailing = token.slice(cleaned.length);
      parts.push(
        <a
          key={key++}
          href={cleaned}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline decoration-accent/50 underline-offset-2 hover:decoration-accent"
          onClick={(e) => e.stopPropagation()}
        >
          {cleaned}
        </a>,
      );
      if (trailing) parts.push(trailing);
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-bg px-1 py-0.5 font-mono text-[0.92em] text-ink"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else {
      parts.push(token);
    }
    lastIndex = match.index + token.length;
    match = TOKEN_RE.exec(text);
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return (
    <span className={`whitespace-pre-wrap break-words ${className}`}>
      {parts}
    </span>
  );
}
