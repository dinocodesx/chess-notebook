import { useEffect, useState } from "react";
import {
  APP_VERSION,
  ON_OFF,
  REVIEW_SETTINGS_ROWS,
  SETTINGS_SCHEMA,
} from "../../lib/constants.js";
import {
  isPluginEnabled,
  TOOL_PLUGIN_GROUPS,
  TOOL_PLUGINS,
} from "../../lib/plugins.js";
import { estimateStorageUsage, formatBytes } from "../../lib/storage/db.js";
import { getStoredTime } from "../../lib/storage/storage.js";
import {
  DEFAULT_ACCENT_COLOR,
  normalizeHexColor,
} from "../../lib/themeColor.js";
import DangerButton from "../ui/DangerButton.jsx";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";
import ToggleSwitch from "../ui/ToggleSwitch.jsx";

export default function SettingsView({
  items,
  settings,
  activeUser,
  sidebarDesktopOpen,
  onChangeSetting,
  onTogglePlugin,
  onSetAllPlugins,
  onToggleSidebar,
  onOpenAuth,
  onSignOut,
  onDeleteAccount,
  onExportAll,
  onExportAllPgn,
  onImportTrigger,
  onOpenPgnImport,
  onOpenFenBuilder,
  onOpenLibrary,
  onDeleteAll,
  onClearAllData,
  botArchiveCount = 0,
  exportStamp,
}) {
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [swReady, setSwReady] = useState(false);
  const [storageInfo, setStorageInfo] = useState(null);
  const activeAccent =
    normalizeHexColor(settings.accentColor) || DEFAULT_ACCENT_COLOR;
  const [accentDraft, setAccentDraft] = useState(activeAccent);
  const [accentError, setAccentError] = useState("");

  useEffect(() => {
    setAccentDraft(activeAccent);
    setAccentError("");
  }, [activeAccent]);

  const handleAccentInput = (raw) => {
    setAccentDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setAccentError("Enter a valid hex color (e.g. #80B74D).");
      return;
    }
    const normalized = normalizeHexColor(trimmed);
    if (normalized) {
      setAccentError("");
      if (normalized !== activeAccent) {
        onChangeSetting("accentColor", normalized);
      }
    } else {
      setAccentError("Enter a valid hex color (e.g. #80B74D).");
    }
  };

  const handleAccentBlur = () => {
    const normalized = normalizeHexColor(accentDraft);
    if (normalized) {
      setAccentDraft(normalized);
      setAccentError("");
      if (normalized !== activeAccent) {
        onChangeSetting("accentColor", normalized);
      }
    } else {
      setAccentDraft(activeAccent);
      setAccentError("");
    }
  };

  const handleAccentReset = () => {
    setAccentDraft(DEFAULT_ACCENT_COLOR);
    setAccentError("");
    if (activeAccent !== DEFAULT_ACCENT_COLOR) {
      onChangeSetting("accentColor", DEFAULT_ACCENT_COLOR);
    }
  };

  const pgnEnabled = isPluginEnabled(settings.plugins, "pgn");
  const fenEnabled = isPluginEnabled(settings.plugins, "fen");
  const enabledCount = TOOL_PLUGINS.filter((p) =>
    isPluginEnabled(settings.plugins, p.id),
  ).length;

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg && (reg.active || reg.waiting || reg.installing)) {
            setSwReady(true);
          }
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    estimateStorageUsage(items)
      .then((info) => {
        if (active) setStorageInfo(info);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [items]);

  const exportedAt = exportStamp || getStoredTime("exportedAt", activeUser?.id);
  const lastExportLabel = exportedAt
    ? new Date(exportedAt).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "never";

  const renderSettingRow = ([key, label, opts]) => {
    if (opts === ON_OFF) {
      const id = `setting-${key}`;
      return (
        <div
          key={key}
          className="flex items-center justify-between gap-3 py-1.5"
        >
          <label htmlFor={id} className="cursor-pointer">
            {label}
          </label>
          <ToggleSwitch
            id={id}
            checked={!!+settings[key]}
            label={label}
            onChange={(next) => onChangeSetting(key, next ? 1 : 0)}
          />
        </div>
      );
    }
    return (
      <label
        key={key}
        className="flex items-center justify-between gap-3 py-1.5"
      >
        <span>{label}</span>
        <select
          className="h-[40px] min-w-[170px] rounded-md border border-line bg-bg px-3 text-ink"
          value={settings[key]}
          onChange={(e) => onChangeSetting(key, e.target.value)}
        >
          {opts.map(([val, text]) => (
            <option key={val} value={val}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  };

  return (
    <div id="settings" className="mx-auto max-w-[760px] px-4 pb-10">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <SidebarToggleButton
          open={false}
          className={`btn flex w-[38px] items-center justify-center px-0 ${
            sidebarDesktopOpen ? "min-[900px]:hidden" : ""
          }`}
          onClick={onToggleSidebar}
        />
        <h1 className="m-0 flex-1 text-[1.6rem] font-bold">Settings</h1>
      </div>

      <section className="border-b border-line py-4">
        <h2 className="mb-1 text-[1.1rem] font-bold">Account</h2>
        <p className="mb-3 text-[14px] opacity-80">
          {activeUser ? (
            <>
              Signed in locally as <strong>{activeUser.username}</strong>.
            </>
          ) : (
            "Using the default Guest notebook. Create an account for separate notebooks on this device."
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn text-[13px]"
            onClick={onOpenAuth}
          >
            {activeUser ? "Switch / manage accounts" : "Sign in / Create account"}
          </button>
          {activeUser && (
            <>
              <button
                type="button"
                className="btn text-[13px]"
                onClick={onSignOut}
              >
                Sign out
              </button>
              <DangerButton
                label="Delete account"
                className="btn text-[13px]"
                onConfirm={onDeleteAccount}
              />
            </>
          )}
        </div>
      </section>

      <section className="border-b border-line py-4">
        <h2 className="mb-1 text-[1.1rem] font-bold">Online accounts</h2>
        <p className="mb-3 text-[13px] opacity-70">
          Saved permanently on this device for your account and pre-filled when
          importing games from Chess.com or Lichess.
        </p>
        <div className="grid gap-2.5">
          {[
            {
              key: "chessComUsername",
              id: "chesscom-username",
              label: "Chess.com username",
              placeholder: "e.g. hikaru",
            },
            {
              key: "lichessUsername",
              id: "lichess-username",
              label: "Lichess username",
              placeholder: "e.g. DrNykterstein",
            },
          ].map(({ key, id, label, placeholder }) => {
            const val = settings[key] || "";
            return (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-3 py-1"
              >
                <div>
                  <label htmlFor={id}>{label}</label>
                  <div className="text-[12px] text-muted">
                    {val ? `Saved: ${val}` : "Not set"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id={id}
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder={placeholder}
                    aria-label={label}
                    className="h-[40px] w-[190px] rounded-md border border-line bg-bg px-3 text-[13.5px] text-ink placeholder:text-muted focus:border-line-strong"
                    value={val}
                    onChange={(e) =>
                      onChangeSetting(key, e.target.value.trim())
                    }
                  />
                  <button
                    type="button"
                    className="btn min-h-[40px] px-3 text-[13px]"
                    disabled={!val}
                    onClick={() => onChangeSetting(key, "")}
                  >
                    Clear
                  </button>
                </div>
              </div>
            );
          })}
          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div>
              <label htmlFor="default-online-platform">Default platform</label>
              <div className="text-[12px] text-muted">
                Selected by default when fetching games in Analyze
              </div>
            </div>
            <select
              id="default-online-platform"
              className="h-[40px] min-w-[170px] rounded-md border border-line bg-bg px-3 text-ink"
              value={settings.defaultOnlinePlatform || "chess.com"}
              onChange={(e) =>
                onChangeSetting("defaultOnlinePlatform", e.target.value)
              }
            >
              <option value="chess.com">Chess.com</option>
              <option value="lichess">Lichess</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-3 py-1">
            <div>
              <label
                htmlFor="setting-autoFetchOnlineGames"
                className="cursor-pointer"
              >
                Auto-fetch recent games
              </label>
              <div className="text-[12px] text-muted">
                Load games immediately when opening Analyze
              </div>
            </div>
            <ToggleSwitch
              id="setting-autoFetchOnlineGames"
              checked={!!+settings.autoFetchOnlineGames}
              label="Auto-fetch recent games"
              onChange={(next) =>
                onChangeSetting("autoFetchOnlineGames", next ? 1 : 0)
              }
            />
          </div>
        </div>
      </section>

      {SETTINGS_SCHEMA.map(([title, rows], idx) => (
        <section
          key={title}
          className={`${idx === 0 ? "" : "border-t border-line"} py-4`}
        >
          <h2 className="mb-2 text-[1.1rem] font-bold">{title}</h2>
          {rows.map(renderSettingRow)}
          {title === "Appearance" && (
            <div className="py-1.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label htmlFor="accent-color-hex">Accent color</label>
                  <div className="text-[12px] text-muted">
                    Default: {DEFAULT_ACCENT_COLOR}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Pick accent color"
                    className="h-[40px] w-[44px] cursor-pointer rounded-md border border-line bg-bg p-1"
                    value={activeAccent}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase();
                      setAccentDraft(next);
                      setAccentError("");
                      onChangeSetting("accentColor", next);
                    }}
                  />
                  <input
                    id="accent-color-hex"
                    type="text"
                    inputMode="text"
                    spellCheck={false}
                    maxLength={7}
                    placeholder={DEFAULT_ACCENT_COLOR}
                    aria-label="Accent color hex value"
                    aria-invalid={accentError ? "true" : undefined}
                    className={`h-[40px] w-[112px] rounded-md border bg-bg px-2.5 font-mono text-[13.5px] uppercase text-ink placeholder:text-muted ${
                      accentError ? "border-blunder" : "border-line"
                    }`}
                    value={accentDraft}
                    onChange={(e) => handleAccentInput(e.target.value)}
                    onBlur={handleAccentBlur}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const normalized = normalizeHexColor(accentDraft);
                        if (normalized) {
                          setAccentDraft(normalized);
                          setAccentError("");
                          onChangeSetting("accentColor", normalized);
                          e.currentTarget.blur();
                        } else {
                          setAccentError(
                            "Enter a valid hex color (e.g. #80B74D).",
                          );
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn min-h-[40px] px-3 text-[13px]"
                    disabled={
                      activeAccent === DEFAULT_ACCENT_COLOR &&
                      accentDraft.trim().toUpperCase() === DEFAULT_ACCENT_COLOR
                    }
                    onClick={handleAccentReset}
                  >
                    Reset
                  </button>
                </div>
              </div>
              {accentError && (
                <p className="m-0 mt-1 text-right text-[12px] text-blunder">
                  {accentError}
                </p>
              )}
            </div>
          )}
        </section>
      ))}

      <section className="border-t border-line py-4">
        <h2 className="mb-1 text-[1.1rem] font-bold">
          Spaced repetition review
        </h2>
        <p className="mb-2 text-[13px] opacity-70">
          Optional: turn on review scheduling to track weak lines and surface
          what is due in the sidebar.
        </p>
        <div className="flex items-center justify-between gap-3 py-1.5">
          <label htmlFor="setting-reviewEnabled" className="cursor-pointer">
            Enable review scheduling
          </label>
          <ToggleSwitch
            id="setting-reviewEnabled"
            checked={!!+settings.reviewEnabled}
            label="Enable review scheduling"
            onChange={(next) => onChangeSetting("reviewEnabled", next ? 1 : 0)}
          />
        </div>

        {!!+settings.reviewEnabled && (
          <div className="mt-1 border-l-2 border-line pl-3">
            {REVIEW_SETTINGS_ROWS.map(renderSettingRow)}
          </div>
        )}
      </section>

      <section className="border-t border-line py-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-[1.1rem] font-bold">
            Tool plugins{" "}
            <span className="ml-1 text-[13px] font-medium text-muted">
              ({enabledCount}/{TOOL_PLUGINS.length} on)
            </span>
          </h2>
          <div className="flex gap-1.5">
            <button
              type="button"
              className="btn min-h-[30px] px-2.5 py-1 text-[12px]"
              disabled={enabledCount === TOOL_PLUGINS.length}
              onClick={() => onSetAllPlugins?.(true)}
            >
              Enable all
            </button>
            <button
              type="button"
              className="btn min-h-[30px] px-2.5 py-1 text-[12px]"
              disabled={enabledCount === 0}
              onClick={() => onSetAllPlugins?.(false)}
            >
              Disable all
            </button>
          </div>
        </div>
        <p className="mb-3 text-[13px] opacity-70">
          Turn optional tools on or off to keep the sidebar focused. Library
          packs is always available.
        </p>
        <div className="grid gap-4">
          {TOOL_PLUGIN_GROUPS.map((group) => {
            const groupOn = group.plugins.filter((p) =>
              isPluginEnabled(settings.plugins, p.id),
            ).length;
            return (
              <div key={group.id}>
                <div className="mb-1.5 flex items-center justify-between px-0.5">
                  <h3 className="m-0 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted">
                    {group.label}
                  </h3>
                  <span className="text-[11.5px] text-muted">
                    {groupOn}/{group.plugins.length} on
                  </span>
                </div>
                <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                  {group.plugins.map((plugin) => {
                    const enabled = isPluginEnabled(
                      settings.plugins,
                      plugin.id,
                    );
                    return (
                      <div
                        key={plugin.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-ink">
                            {plugin.name}
                          </div>
                          <div className="text-[12.5px] text-muted">
                            {plugin.description}
                          </div>
                        </div>
                        <ToggleSwitch
                          checked={enabled}
                          label={`Toggle ${plugin.name}`}
                          onChange={(next) => onTogglePlugin?.(plugin.id, next)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-line py-4">
        <h2 className="mb-2 text-[1.1rem] font-bold">Tools</h2>
        <div className="flex flex-wrap gap-2">
          {pgnEnabled && (
            <button
              type="button"
              className="btn text-[13px]"
              onClick={onOpenPgnImport}
            >
              Import PGN
            </button>
          )}
          {fenEnabled && (
            <button
              type="button"
              className="btn text-[13px]"
              onClick={onOpenFenBuilder}
            >
              Position to FEN
            </button>
          )}
          <button
            type="button"
            className="btn text-[13px]"
            onClick={onOpenLibrary}
          >
            Library packs
          </button>
        </div>
      </section>

      <section className="border-t border-line py-4">
        <h2 className="mb-2 text-[1.1rem] font-bold">Data and backup</h2>
        <p className="mb-1 text-[14px]">Last full export: {lastExportLabel}</p>
        {storageInfo && (
          <p className="mb-3 text-[13px] opacity-70">
            Notebook size: {formatBytes(storageInfo.approxBytes)} ({items.length}{" "}
            variation{items.length === 1 ? "" : "s"})
            {storageInfo.quota > 0
              ? ` · Browser storage: ${formatBytes(storageInfo.usage)} / ${formatBytes(storageInfo.quota)}`
              : ""}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn text-[13px]"
            onClick={onExportAll}
          >
            Export backup (.txt)
          </button>
          <button
            type="button"
            className="btn text-[13px]"
            onClick={onExportAllPgn}
          >
            Export all as PGN
          </button>
          <button
            type="button"
            className="btn text-[13px]"
            onClick={onImportTrigger}
          >
            Import files
          </button>
        </div>
      </section>

      <section className="border-t border-line py-4">
        <h2 className="mb-2 text-[1.1rem] font-bold">Offline access</h2>
        <p className="m-0 text-[14px]">
          Status: <strong>{online ? "Online" : "Offline"}</strong> ·{" "}
          {swReady
            ? "Ready to open without internet."
            : "Offline cache installs automatically on the deployed site."}
        </p>
      </section>

      <section className="border-t border-line py-4">
        <h2 className="mb-2 text-[1.1rem] font-bold">About</h2>
        <p className="m-0 text-[14px]">
          Chess Notebook · <strong>v{APP_VERSION}</strong>
        </p>
      </section>

      <section className="border-t border-line py-4">
        <h2 className="mb-2 text-[1.1rem] font-bold">Danger zone</h2>
        <p className="mb-3 text-[14px] text-muted">
          Export a backup before deleting.{" "}
          {items.length} notebook variation{items.length === 1 ? "" : "s"}
          {botArchiveCount > 0
            ? ` and ${botArchiveCount} archived bot game${botArchiveCount === 1 ? "" : "s"}`
            : ""}{" "}
          stored in this browser.
        </p>
        <div className="flex flex-wrap gap-2">
          <DangerButton
            label="Delete all games"
            onConfirm={onDeleteAll}
          />
          <DangerButton
            label="Clear all data"
            confirmLabel="Press again to clear all data"
            onConfirm={onClearAllData}
          />
        </div>
      </section>
    </div>
  );
}
