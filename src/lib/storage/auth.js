const ACCOUNTS_KEY = "cn_accounts_v1";
const SESSION_KEY = "cn_active_account_v1";
const PBKDF2_ITERATIONS = 100000;

function toHex(bytes) {
  return [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateSaltHex() {
  const buf = new Uint8Array(16);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

/**
 * Generates a human-readable offline recovery key like `CN-7K4M-9P2X-R8TV`.
 * Uses an unambiguous alphabet (omits 0/O and 1/I/L).
 */
export function generateRecoveryKey() {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
  return `CN-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export function normalizeRecoveryKey(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export async function hashPassword(secret, saltHex) {
  if (!crypto?.subtle) {
    throw new Error(
      "Password hashing requires a secure context (HTTPS or localhost).",
    );
  }
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: fromHex(saltHex),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return toHex(bits);
}

export function loadAccounts() {
  try {
    const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveAccounts(list) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function getActiveAccount() {
  try {
    const id = localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    const acc = loadAccounts().find((a) => a.id === id);
    return acc ? { id: acc.id, username: acc.username } : null;
  } catch {
    return null;
  }
}

export function accountHasRecoveryKey(accountId) {
  const acc = loadAccounts().find((a) => a.id === accountId);
  return !!(acc && acc.recoveryHash && acc.recoverySalt);
}

function setActiveAccountId(id) {
  try {
    if (id) localStorage.setItem(SESSION_KEY, id);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function normalizeUsername(raw) {
  return String(raw || "").trim();
}

export async function createAccount(rawUsername, password) {
  const username = normalizeUsername(rawUsername);
  if (username.length < 2) {
    return { ok: false, error: "Username must be at least 2 characters." };
  }
  if (!password || password.length < 4) {
    return { ok: false, error: "Password must be at least 4 characters." };
  }
  const accounts = loadAccounts();
  if (
    accounts.some((a) => a.username.toLowerCase() === username.toLowerCase())
  ) {
    return { ok: false, error: "That username already exists on this device." };
  }

  let salt;
  let hash;
  let recoveryKey;
  let recoverySalt;
  let recoveryHash;
  try {
    salt = generateSaltHex();
    hash = await hashPassword(password, salt);
    recoveryKey = generateRecoveryKey();
    recoverySalt = generateSaltHex();
    recoveryHash = await hashPassword(
      normalizeRecoveryKey(recoveryKey),
      recoverySalt,
    );
  } catch (err) {
    return { ok: false, error: err.message || "Could not hash credentials." };
  }

  const account = {
    id: `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    username,
    salt,
    hash,
    recoverySalt,
    recoveryHash,
    algo: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    createdAt: Date.now(),
  };

  if (!saveAccounts([...accounts, account])) {
    return { ok: false, error: "This browser could not save the account." };
  }

  setActiveAccountId(account.id);
  return {
    ok: true,
    account: { id: account.id, username: account.username },
    recoveryKey,
  };
}

export async function signInAccount(rawUsername, password) {
  const username = normalizeUsername(rawUsername);
  const accounts = loadAccounts();
  const match = accounts.find(
    (a) => a.username.toLowerCase() === username.toLowerCase(),
  );
  if (!match) {
    return { ok: false, error: "Invalid username or password." };
  }

  let computed;
  try {
    computed = await hashPassword(password, match.salt);
  } catch (err) {
    return { ok: false, error: err.message || "Could not verify password." };
  }

  if (!timingSafeEqualHex(computed, match.hash)) {
    return { ok: false, error: "Invalid username or password." };
  }

  setActiveAccountId(match.id);
  return { ok: true, account: { id: match.id, username: match.username } };
}

export async function changeAccountPassword(
  accountId,
  currentPassword,
  newPassword,
) {
  if (!newPassword || newPassword.length < 4) {
    return { ok: false, error: "New password must be at least 4 characters." };
  }
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) {
    return { ok: false, error: "Account not found." };
  }
  const match = accounts[idx];

  let computedCurrent;
  try {
    computedCurrent = await hashPassword(currentPassword, match.salt);
  } catch (err) {
    return { ok: false, error: err.message || "Could not verify password." };
  }

  if (!timingSafeEqualHex(computedCurrent, match.hash)) {
    return { ok: false, error: "Current password is incorrect." };
  }

  let newSalt;
  let newHash;
  try {
    newSalt = generateSaltHex();
    newHash = await hashPassword(newPassword, newSalt);
  } catch (err) {
    return { ok: false, error: err.message || "Could not hash new password." };
  }

  const next = accounts.slice();
  next[idx] = {
    ...match,
    salt: newSalt,
    hash: newHash,
    algo: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
  };
  if (!saveAccounts(next)) {
    return { ok: false, error: "This browser could not save changes." };
  }
  return { ok: true };
}

export async function regenerateRecoveryKey(accountId) {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) {
    return { ok: false, error: "Account not found." };
  }

  let recoveryKey;
  let recoverySalt;
  let recoveryHash;
  try {
    recoveryKey = generateRecoveryKey();
    recoverySalt = generateSaltHex();
    recoveryHash = await hashPassword(
      normalizeRecoveryKey(recoveryKey),
      recoverySalt,
    );
  } catch (err) {
    return {
      ok: false,
      error: err.message || "Could not generate recovery key.",
    };
  }

  const next = accounts.slice();
  next[idx] = { ...accounts[idx], recoverySalt, recoveryHash };
  if (!saveAccounts(next)) {
    return { ok: false, error: "This browser could not save recovery key." };
  }
  return { ok: true, recoveryKey };
}

export async function resetPasswordWithRecoveryKey(
  rawUsername,
  rawRecoveryKey,
  newPassword,
) {
  const username = normalizeUsername(rawUsername);
  if (!newPassword || newPassword.length < 4) {
    return { ok: false, error: "New password must be at least 4 characters." };
  }

  const accounts = loadAccounts();
  const idx = accounts.findIndex(
    (a) => a.username.toLowerCase() === username.toLowerCase(),
  );
  if (idx === -1) {
    return { ok: false, error: "Account not found on this device." };
  }
  const match = accounts[idx];
  if (!match.recoveryHash || !match.recoverySalt) {
    return {
      ok: false,
      error:
        "No recovery key was set for this account yet. Sign in and generate one under Security.",
    };
  }

  let computedKeyHash;
  try {
    computedKeyHash = await hashPassword(
      normalizeRecoveryKey(rawRecoveryKey),
      match.recoverySalt,
    );
  } catch (err) {
    return {
      ok: false,
      error: err.message || "Could not verify recovery key.",
    };
  }

  if (!timingSafeEqualHex(computedKeyHash, match.recoveryHash)) {
    return { ok: false, error: "Invalid recovery key." };
  }

  let newSalt;
  let newHash;
  let nextRecoveryKey;
  let nextRecoverySalt;
  let nextRecoveryHash;
  try {
    newSalt = generateSaltHex();
    newHash = await hashPassword(newPassword, newSalt);
    nextRecoveryKey = generateRecoveryKey();
    nextRecoverySalt = generateSaltHex();
    nextRecoveryHash = await hashPassword(
      normalizeRecoveryKey(nextRecoveryKey),
      nextRecoverySalt,
    );
  } catch (err) {
    return { ok: false, error: err.message || "Could not reset password." };
  }

  const next = accounts.slice();
  next[idx] = {
    ...match,
    salt: newSalt,
    hash: newHash,
    recoverySalt: nextRecoverySalt,
    recoveryHash: nextRecoveryHash,
    algo: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
  };
  if (!saveAccounts(next)) {
    return { ok: false, error: "This browser could not save changes." };
  }

  setActiveAccountId(match.id);
  return {
    ok: true,
    account: { id: match.id, username: match.username },
    recoveryKey: nextRecoveryKey,
  };
}

export function signOutAccount() {
  setActiveAccountId(null);
}

export function deleteAccountRecord(accountId) {
  const next = loadAccounts().filter((a) => a.id !== accountId);
  saveAccounts(next);
  if (getActiveAccount()?.id === accountId) {
    setActiveAccountId(null);
  }
}

export function accountStorageKey(baseKey, accountId) {
  return accountId ? `${baseKey}:${accountId}` : baseKey;
}
