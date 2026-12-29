import { accountStorageKey } from "./storage/auth";

/**
 * Copies text to the clipboard safely (with legacy textarea fallback),
 * returning true on success.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * Triggers a browser file download from an in-memory string.
 */
export function downloadFile(
  content: string,
  filename: string,
  mimeType = "text/plain",
): boolean {
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: mimeType }));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads an account-scoped numeric value from localStorage.
 */
export function loadAccountNumber(
  key: string,
  accountId: string | null | undefined,
  fallback = 0,
): number {
  try {
    const raw = localStorage.getItem(accountStorageKey(key, accountId));
    if (raw === null || raw === "") return fallback;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Writes an account-scoped numeric value to localStorage.
 */
export function saveAccountNumber(
  key: string,
  value: number,
  accountId: string | null | undefined,
): boolean {
  try {
    localStorage.setItem(accountStorageKey(key, accountId), String(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns true when an event target is an editable form control.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    /INPUT|TEXTAREA|SELECT/.test(target.tagName)
  );
}

/**
 * Extracts a safe user-facing message from an unknown caught error.
 */
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * Returns a uniformly shuffled copy of `items` using Fisher-Yates.
 */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Formats seconds as `m:ss` for game clocks and timers.
 */
export function formatDurationClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

/**
 * Scrolls the viewport back to the top across browsers and scrolling roots,
 * including Safari/WebKit and Chromium scroll-anchoring quirks.
 */
export function scrollPageToTop(): void {
  if (typeof window === "undefined") return;
  try {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  } catch {
    window.scrollTo(0, 0);
  }
  const scrolling = document.scrollingElement;
  if (scrolling) scrolling.scrollTop = 0;
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}
