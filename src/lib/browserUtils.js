import { accountStorageKey } from "./storage/auth.js";

/**
 * Copies text to the clipboard safely, returning true on success.
 */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Triggers a browser file download from an in-memory string.
 */
export function downloadFile(content, filename, mimeType = "text/plain") {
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
export function loadAccountNumber(key, accountId, fallback = 0) {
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
export function saveAccountNumber(key, value, accountId) {
  try {
    localStorage.setItem(accountStorageKey(key, accountId), String(value));
    return true;
  } catch {
    return false;
  }
}
