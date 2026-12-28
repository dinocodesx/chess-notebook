import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { AccountSummary, StoredAccount } from "../../types";
import { copyText } from "../../lib/browserUtils";
import {
  accountHasRecoveryKey,
  changeAccountPassword,
  createAccount,
  loadAccounts,
  regenerateRecoveryKey,
  resetPasswordWithRecoveryKey,
  signInAccount,
} from "../../lib/storage/auth";
import BackButton from "../ui/BackButton";
import BrandLogo from "../ui/BrandLogo";

type AuthTab = "security" | "signin" | "signup" | "forgot";

interface ShownRecoveryState {
  key: string;
  account: AccountSummary;
  isSignup?: boolean;
  importLegacy?: boolean;
  continueAfter: boolean;
}

interface AuthViewProps {
  activeUser: AccountSummary | null;
  isGate?: boolean;
  notice?: string;
  legacyGameCount?: number;
  onAuthSuccess: (
    account: AccountSummary,
    isSignup: boolean,
    opts?: { importLegacy?: boolean },
  ) => void;
  onSignOut: () => void;
  onClose: () => void;
}

export default function AuthView({
  activeUser,
  isGate = false,
  notice = "",
  legacyGameCount = 0,
  onAuthSuccess,
  onSignOut,
  onClose,
}: AuthViewProps) {
  const [tab, setTab] = useState<AuthTab>(() => {
    if (activeUser) return "security";
    return loadAccounts().length === 0 ? "signup" : "signin";
  });
  const existingAccounts = useMemo(
    () => loadAccounts(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeUser, tab],
  );
  const [selectedAccount, setSelectedAccount] = useState<StoredAccount | null>(
    () => {
      const list = loadAccounts();
      return !activeUser && list.length > 0 ? list[0] : null;
    },
  );
  const [username, setUsername] = useState(() => {
    const list = loadAccounts();
    return !activeUser && list.length > 0 ? list[0].username : "";
  });
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [importLegacy, setImportLegacy] = useState(legacyGameCount > 0);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [shownRecovery, setShownRecovery] =
    useState<ShownRecoveryState | null>(null);
  const [hasKey, setHasKey] = useState(() =>
    activeUser ? accountHasRecoveryKey(activeUser.id) : false,
  );
  const [copiedKey, setCopiedKey] = useState(false);

  const passwordRef = useRef<HTMLInputElement | null>(null);
  const usernameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeUser) {
      setHasKey(accountHasRecoveryKey(activeUser.id));
    }
  }, [activeUser]);

  useEffect(() => {
    if (shownRecovery) return;
    if (tab === "signin" && selectedAccount) {
      requestAnimationFrame(() => passwordRef.current?.focus());
    } else if (tab === "signup") {
      requestAnimationFrame(() => usernameRef.current?.focus());
    }
  }, [tab, selectedAccount, shownRecovery]);

  const handleSelectAccount = (acc: StoredAccount) => {
    setSelectedAccount(acc);
    setUsername(acc.username);
    setPassword("");
    setError("");
    setSuccessMsg("");
    if (tab !== "forgot") {
      setTab("signin");
      requestAnimationFrame(() => passwordRef.current?.focus());
    }
  };

  const resetMessages = () => {
    setError("");
    setSuccessMsg("");
  };

  const handleCopyKey = async (key: string) => {
    const ok = await copyText(key);
    setCopiedKey(ok);
    if (ok) setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleAuthSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resetMessages();
    const targetUsername =
      tab === "signin" && selectedAccount ? selectedAccount.username : username;

    if (tab === "signup" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const res =
        tab === "signup"
          ? await createAccount(targetUsername, password)
          : await signInAccount(targetUsername, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setPassword("");
      setConfirmPassword("");
      if (tab === "signup" && res.recoveryKey) {
        setShownRecovery({
          key: res.recoveryKey,
          account: res.account,
          isSignup: true,
          importLegacy: importLegacy && legacyGameCount > 0,
          continueAfter: true,
        });
      } else {
        onAuthSuccess(res.account, false, { importLegacy: false });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resetMessages();
    const targetUsername = selectedAccount
      ? selectedAccount.username
      : username;
    if (newPassword !== confirmNewPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await resetPasswordWithRecoveryKey(
        targetUsername,
        recoveryInput,
        newPassword,
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRecoveryInput("");
      setNewPassword("");
      setConfirmNewPassword("");
      setShownRecovery({
        key: res.recoveryKey || "",
        account: res.account,
        isSignup: false,
        importLegacy: false,
        continueAfter: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resetMessages();
    if (!activeUser) return;
    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await changeAccountPassword(
        activeUser.id,
        currentPassword,
        newPassword,
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setSuccessMsg("Password updated successfully.");
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateKey = async () => {
    if (!activeUser) return;
    resetMessages();
    setBusy(true);
    try {
      const res = await regenerateRecoveryKey(activeUser.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setHasKey(true);
      setShownRecovery({
        key: res.recoveryKey,
        account: activeUser,
        continueAfter: false,
      });
    } finally {
      setBusy(false);
    }
  };

  if (shownRecovery) {
    return (
      <div className="mx-auto flex min-h-screen max-w-[440px] flex-col justify-center px-4 py-10">
        <div className="rounded-xl border border-line bg-bg p-6">
          <h1 className="m-0 mb-2 text-[1.4rem] font-bold">
            Save your recovery key
          </h1>
          <p className="mb-4 text-[13.5px] leading-relaxed opacity-80">
            Because Chesstard works offline with no email server, this key is the
            only way to reset your password if you forget it. Store it somewhere
            safe.
          </p>

          <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-ink bg-line/30 px-3.5 py-3">
            <code className="select-all font-mono text-[15px] font-bold tracking-wider">
              {shownRecovery.key}
            </code>
            <button
              type="button"
              className="btn min-h-[32px] px-2.5 py-1 text-[12px]"
              onClick={() => void handleCopyKey(shownRecovery.key)}
            >
              {copiedKey ? "Copied" : "Copy"}
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={() => {
              const info = shownRecovery;
              setShownRecovery(null);
              setCopiedKey(false);
              if (info.continueAfter) {
                onAuthSuccess(info.account, !!info.isSignup, {
                  importLegacy: !!info.importLegacy,
                });
              } else {
                setSuccessMsg("Recovery key generated and saved.");
              }
            }}
          >
            {shownRecovery.continueAfter
              ? "I’ve saved it — continue"
              : "Done"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      id="auth"
      className="mx-auto flex min-h-screen max-w-[460px] flex-col justify-center px-4 py-10"
    >
      <div className="mb-4 flex items-center gap-3">
        {!isGate && <BackButton onClick={onClose} />}
        <h1 className="m-0 flex-1 text-[1.5rem] font-bold">
          {isGate ? (
            <span className="inline-flex items-center gap-2.5">
              <BrandLogo size={32} className="flex-none" />
              <span>Chesstard</span>
            </span>
          ) : (
            "Accounts"
          )}
        </h1>
      </div>

      {isGate ? (
        <p className="mb-4 text-[14px] leading-relaxed opacity-80">
          {notice ||
            (existingAccounts.length > 0
              ? "Sign in to access your notebook, create games, or upload PGNs."
              : "Create a local account to start creating and uploading games.")}
        </p>
      ) : (
        <p className="mb-4 text-[13px] leading-relaxed opacity-75">
          Each account has its own private notebook, settings, and review
          history on this device. Passwords are protected with salted
          PBKDF2-SHA256 hashing.
        </p>
      )}

      {activeUser && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-line px-3.5 py-2.5 text-[14px]">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-[0.05em] opacity-55">
              Signed in as
            </div>
            <strong className="truncate">{activeUser.username}</strong>
          </div>
          <button
            type="button"
            className="btn whitespace-nowrap px-3 text-[13px]"
            onClick={onSignOut}
          >
            Sign out
          </button>
        </div>
      )}

      <div
        role="group"
        aria-label="Account mode"
        className="mb-4 flex gap-1 rounded-[10px] border border-line p-1"
      >
        {activeUser && (
          <button
            type="button"
            aria-pressed={tab === "security"}
            className={`flex-1 cursor-pointer rounded-[7px] border-0 p-2 text-[13.5px] ${
              tab === "security"
                ? "bg-ink text-bg"
                : "bg-transparent text-inherit"
            }`}
            onClick={() => {
              setTab("security");
              resetMessages();
            }}
          >
            Password
          </button>
        )}
        <button
          type="button"
          aria-pressed={tab === "signin"}
          className={`flex-1 cursor-pointer rounded-[7px] border-0 p-2 text-[13.5px] ${
            tab === "signin" ? "bg-ink text-bg" : "bg-transparent text-inherit"
          }`}
          onClick={() => {
            setTab("signin");
            resetMessages();
            if (!selectedAccount && existingAccounts.length > 0) {
              setSelectedAccount(existingAccounts[0]);
              setUsername(existingAccounts[0].username);
            }
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          aria-pressed={tab === "signup"}
          className={`flex-1 cursor-pointer rounded-[7px] border-0 p-2 text-[13.5px] ${
            tab === "signup" ? "bg-ink text-bg" : "bg-transparent text-inherit"
          }`}
          onClick={() => {
            setTab("signup");
            setSelectedAccount(null);
            setUsername("");
            setPassword("");
            resetMessages();
          }}
        >
          Create
        </button>
      </div>

      {tab === "security" && activeUser && (
        <div className="grid gap-5">
          <form
            className="grid gap-3"
            onSubmit={(e) => void handleChangePassword(e)}
          >
            <div className="text-[13px] font-semibold">Change password</div>
            <label className="grid gap-1 text-[13px]">
              <span>Current password</span>
              <input
                type="password"
                className="field w-full"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </label>
            <label className="grid gap-1 text-[13px]">
              <span>New password</span>
              <input
                type="password"
                className="field w-full"
                autoComplete="new-password"
                placeholder="At least 4 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </label>
            <label className="grid gap-1 text-[13px]">
              <span>Confirm new password</span>
              <input
                type="password"
                className="field w-full"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
              />
            </label>

            {error && <p className="m-0 text-[13px] text-red-500">{error}</p>}
            {successMsg && (
              <p className="m-0 text-[13px] text-[#3f9b4a]">{successMsg}</p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary w-full"
            >
              {busy ? "Updating..." : "Update password"}
            </button>
          </form>

          <div className="border-t border-line pt-4">
            <div className="mb-1 text-[13px] font-semibold">Recovery key</div>
            <p className="mb-3 text-[12.5px] leading-relaxed opacity-75">
              {hasKey
                ? "A recovery key is active for this account. Regenerating it replaces the previous key."
                : "No recovery key is set yet for this account. Generate one now so you can reset your password if you ever forget it."}
            </p>
            <button
              type="button"
              disabled={busy}
              className="btn w-full text-[13px]"
              onClick={() => void handleRegenerateKey()}
            >
              {hasKey ? "Regenerate recovery key" : "Generate recovery key"}
            </button>
          </div>
        </div>
      )}

      {(tab === "signin" || tab === "forgot") &&
        existingAccounts.length > 0 && (
          <div className="mb-4">
            <div className="mb-2 text-[12px] font-medium uppercase tracking-[0.05em] opacity-60">
              {existingAccounts.length === 1
                ? "Account on this device"
                : "Choose an account"}
            </div>
            <div className="grid gap-1.5">
              {existingAccounts.map((acc) => {
                const isSelected = selectedAccount?.id === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-[14px] transition-colors ${
                      isSelected
                        ? "border-ink bg-line/40 font-medium"
                        : "border-line bg-bg hover:border-ink"
                    }`}
                    onClick={() => handleSelectAccount(acc)}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-ink text-[12px] font-bold uppercase text-bg">
                        {acc.username.slice(0, 1)}
                      </span>
                      <span className="truncate">{acc.username}</span>
                    </span>
                    {isSelected && (
                      <span className="text-[11.5px] opacity-65">Selected</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {tab === "forgot" && (
        <form
          className="grid gap-3"
          onSubmit={(e) => void handleForgotSubmit(e)}
        >
          <div className="text-[13px] font-semibold">
            Reset password with recovery key
          </div>
          {!selectedAccount && (
            <label className="grid gap-1 text-[13px]">
              <span>Username</span>
              <input
                className="field w-full"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </label>
          )}
          <label className="grid gap-1 text-[13px]">
            <span>Recovery key</span>
            <input
              className="field w-full font-mono text-[13px]"
              placeholder="CN-XXXX-XXXX-XXXX"
              value={recoveryInput}
              onChange={(e) => setRecoveryInput(e.target.value)}
              required
            />
          </label>
          <label className="grid gap-1 text-[13px]">
            <span>New password</span>
            <input
              type="password"
              className="field w-full"
              autoComplete="new-password"
              placeholder="At least 4 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </label>
          <label className="grid gap-1 text-[13px]">
            <span>Confirm new password</span>
            <input
              type="password"
              className="field w-full"
              autoComplete="new-password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              required
            />
          </label>

          {error && <p className="m-0 text-[13px] text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="btn btn-primary mt-1 w-full"
          >
            {busy ? "Resetting..." : "Reset password & sign in"}
          </button>
          <button
            type="button"
            className="btn w-full text-[13px]"
            onClick={() => {
              setTab("signin");
              resetMessages();
            }}
          >
            Back to sign in
          </button>
        </form>
      )}

      {(tab === "signin" || tab === "signup") &&
        (tab === "signin" && existingAccounts.length === 0 ? (
          <div className="rounded-lg border border-line p-4 text-center text-[13.5px]">
            <p className="m-0 mb-3 opacity-80">
              No accounts exist on this device yet.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setTab("signup");
                resetMessages();
              }}
            >
              Create your first account
            </button>
          </div>
        ) : (
          <form
            className="grid gap-3"
            onSubmit={(e) => void handleAuthSubmit(e)}
          >
            {tab === "signin" && selectedAccount ? (
              <div className="flex items-center justify-between text-[13px] opacity-80">
                <span>
                  Enter password for <strong>{selectedAccount.username}</strong>
                </span>
                <button
                  type="button"
                  className="cursor-pointer border-0 bg-transparent p-0 text-[12px] underline underline-offset-2 opacity-75 hover:opacity-100"
                  onClick={() => {
                    setSelectedAccount(null);
                    setUsername("");
                    setPassword("");
                    resetMessages();
                    requestAnimationFrame(() => usernameRef.current?.focus());
                  }}
                >
                  Use different username
                </button>
              </div>
            ) : (
              <label className="grid gap-1 text-[13px]">
                <span>Username</span>
                <input
                  ref={usernameRef}
                  className="field w-full"
                  autoComplete="username"
                  placeholder="e.g. rishi"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </label>
            )}

            <label className="grid gap-1 text-[13px]">
              <span className="flex items-center justify-between">
                <span>Password</span>
                {tab === "signin" && (
                  <button
                    type="button"
                    className="cursor-pointer border-0 bg-transparent p-0 text-[12px] opacity-70 underline underline-offset-2 hover:opacity-100"
                    onClick={() => {
                      setTab("forgot");
                      setNewPassword("");
                      setConfirmNewPassword("");
                      resetMessages();
                    }}
                  >
                    Forgot password?
                  </button>
                )}
              </span>
              <input
                ref={passwordRef}
                type="password"
                className="field w-full"
                autoComplete={
                  tab === "signup" ? "new-password" : "current-password"
                }
                placeholder={
                  tab === "signup" ? "At least 4 characters" : "Enter password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            {tab === "signup" && (
              <label className="grid gap-1 text-[13px]">
                <span>Confirm password</span>
                <input
                  type="password"
                  className="field w-full"
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </label>
            )}

            {tab === "signup" && legacyGameCount > 0 && (
              <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-ink"
                  checked={importLegacy}
                  onChange={(e) => setImportLegacy(e.target.checked)}
                />
                <span>
                  Move {legacyGameCount} existing game(s) from this browser into
                  this account
                </span>
              </label>
            )}

            {error && <p className="m-0 text-[13px] text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary mt-1 w-full"
            >
              {busy
                ? "Working..."
                : tab === "signup"
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>
        ))}

      {isGate && (
        <p className="mt-5 text-center text-[12px] opacity-55">
          Passwords &amp; recovery keys are salted &amp; hashed with
          PBKDF2-SHA256 locally in this browser.
        </p>
      )}
    </div>
  );
}
