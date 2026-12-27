import { accountStorageKey } from "./auth.js";

function getArchiveKey(accountId) {
  return accountStorageKey("botArchive", accountId);
}

export function loadBotArchive(accountId) {
  try {
    const raw = localStorage.getItem(getArchiveKey(accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBotArchive(entries, accountId) {
  try {
    localStorage.setItem(getArchiveKey(accountId), JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

export function appendBotGame(entry, accountId) {
  const prev = loadBotArchive(accountId);
  const next = [entry, ...prev.filter((x) => x.id !== entry.id)].slice(0, 500);
  saveBotArchive(next, accountId);
  return next;
}

export function deleteBotGame(id, accountId) {
  const prev = loadBotArchive(accountId);
  const next = prev.filter((x) => x.id !== id);
  saveBotArchive(next, accountId);
  return next;
}

export function clearBotArchive(accountId) {
  try {
    localStorage.removeItem(getArchiveKey(accountId));
    return true;
  } catch {
    return false;
  }
}

export function computeArchiveStats(entries) {
  const stats = { total: entries.length, wins: 0, draws: 0, losses: 0 };
  for (const e of entries) {
    if (e.result === "win") stats.wins++;
    else if (e.result === "loss") stats.losses++;
    else stats.draws++;
  }
  return stats;
}
