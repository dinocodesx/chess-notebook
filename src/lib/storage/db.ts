import type { GameItem } from "../../types";

const DB_NAME = "chess-notebook-db";
const DB_VERSION = 1;
const STORE_NAME = "notebook";

function gamesKey(accountId: string | null | undefined): string {
  return accountId ? `games:${accountId}` : "games";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbLoadGames(
  accountId: string | null = null,
): Promise<GameItem[] | null> {
  try {
    const db = await openDb();
    return await new Promise<GameItem[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(gamesKey(accountId));
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as GameItem[]) : null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

export async function idbSaveGames(
  items: readonly GameItem[],
  accountId: string | null = null,
): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).put(items, gamesKey(accountId));
      req.onsuccess = () => {
        db.close();
        resolve(true);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return false;
  }
}

export async function idbDeleteAccountGames(
  accountId: string | null | undefined,
): Promise<boolean> {
  if (!accountId) return false;
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).delete(gamesKey(accountId));
      req.onsuccess = () => {
        db.close();
        resolve(true);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return false;
  }
}

export interface StorageUsageInfo {
  approxBytes: number;
  usage: number;
  quota: number;
}

export async function estimateStorageUsage(
  items: readonly GameItem[] = [],
): Promise<StorageUsageInfo> {
  const approxBytes = new Blob([JSON.stringify(items)]).size;
  let quota = 0;
  let usage = approxBytes;
  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === "number") quota = est.quota;
      if (typeof est.usage === "number" && est.usage > usage) usage = est.usage;
    } catch {
      // ignore
    }
  }
  return { approxBytes, usage, quota };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
