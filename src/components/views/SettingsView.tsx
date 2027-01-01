import { useEffect, useMemo, useRef, useState } from "react";
import featureDoc from "../../../FEATURE.md?raw";
import type {
  AccountSummary,
  GameItem,
  Settings,
  ToolPluginId,
} from "../../types";
import { copyText } from "../../lib/browserUtils";
import {
  APP_VERSION,
  MAX_PINNED_GAMES,
  ON_OFF,
  SETTINGS_SCHEMA,
  type SettingRowDef,
} from "../../lib/constants";
import {
  isPluginEnabled,
  TOOL_PLUGIN_GROUPS,
  TOOL_PLUGINS,
} from "../../lib/plugins";
import {
  estimateStorageUsage,
  formatBytes,
  type StorageUsageInfo,
} from "../../lib/storage/db";
import { getStoredTime } from "../../lib/storage/storage";
import {
  DEFAULT_ACCENT_COLOR,
  normalizeHexColor,
} from "../../lib/themeColor";
import BackButton from "../ui/BackButton";
import DangerButton from "../ui/DangerButton";
import MarkdownGuide from "../ui/MarkdownGuide";
import PinIcon from "../ui/PinIcon";
import SidebarToggleButton from "../ui/SidebarToggleButton";
import ToggleSwitch from "../ui/ToggleSwitch";

const SCHEMA_BY_TITLE = Object.fromEntries(SETTINGS_SCHEMA) as Record<
  string,
  readonly SettingRowDef[]
>;

function GroupHeader({ label, meta }: { label: string; meta?: string }) {
  return (
    <div className="mb-1.5 flex items-center justify-between px-0.5">
      <h3 className="m-0 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted">
        {label}
      </h3>
      {meta && <span className="text-[11.5px] text-muted">{meta}</span>}
    </div>
  );
}

interface SettingsViewProps {
  items: readonly GameItem[];
  settings: Settings;
  activeUser: AccountSummary | null;
  pinnedGames?: readonly string[];
  groupCounts?: Record<string, number>;
  groupKinds?: Record<string, string>;
  onTogglePin?: (name: string) => void;
  onMovePin?: (name: string, direction: number) => void;
  onClearPins?: () => void;
  sidebarDesktopOpen: boolean;
  onChangeSetting: (key: keyof Settings, value: string | number) => void;
  onTogglePlugin?: (pluginId: ToolPluginId, enabled: boolean) => void;
  onSetAllPlugins?: (enabled: boolean) => void;
  onToggleSidebar: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
  onExportAll: () => void;
  onExportAllPgn: () => void;
  onImportTrigger: () => void;
  onDeleteAll: () => void;
  onClearAllData: () => void;
  botArchiveCount?: number;
  exportStamp: number;
}

export default function SettingsView({
  items,
  settings,
  activeUser,
  pinnedGames = [],
  groupCounts = {},
  groupKinds = {},
  onTogglePin,
  onMovePin,
  onClearPins,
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
  onDeleteAll,
  onClearAllData,
  botArchiveCount = 0,
  exportStamp,
}: SettingsViewProps) {
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [swReady, setSwReady] = useState(false);
  const [storageInfo, setStorageInfo] = useState<StorageUsageInfo | null>(null);
  const [selectedPinToAdd, setSelectedPinToAdd] = useState("");
  const [showFeatures, setShowFeatures] = useState(false);
  const [featuresRaw, setFeaturesRaw] = useState(false);
  const [featuresCopied, setFeaturesCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showFeatures) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowFeatures(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showFeatures]);

  const handleCopyFeatures = async () => {
    const ok = await copyText(featureDoc);
    if (!ok) return;
    setFeaturesCopied(true);
    if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setFeaturesCopied(false), 2000);
  };

  const availableToPin = useMemo(() => {
    const pinnedSet = new Set(pinnedGames);
    return Object.keys(groupCounts)
      .filter((name) => !pinnedSet.has(name))
      .sort((a, b) => a.localeCompare(b));
  }, [groupCounts, pinnedGames]);

  const pinLimitReached = pinnedGames.length >= MAX_PINNED_GAMES;

  const handleAddSelectedPin = () => {
    const target = selectedPinToAdd || availableToPin[0] || "";
    if (!target || pinLimitReached) return;
    onTogglePin?.(target);
    setSelectedPinToAdd("");
  };

  const activeAccent =
    normalizeHexColor(settings.accentColor) || DEFAULT_ACCENT_COLOR;
  const [accentDraft, setAccentDraft] = useState(activeAccent);
  const [accentError, setAccentError] = useState("");

  useEffect(() => {
    setAccentDraft(activeAccent);
    setAccentError("");
  }, [activeAccent]);

  const handleAccentInput = (raw: string) => {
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

  const exportedAt =
    exportStamp || getStoredTime("exportedAt", activeUser?.id ?? null);
  const lastExportLabel = exportedAt
    ? new Date(exportedAt).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "never";

  const renderSettingRow = ([key, label, opts]: SettingRowDef) => {
    const rawValue = settings[key];
    if (opts === ON_OFF) {
      const id = `setting-${key}`;
      return (
        <div
          key={key}
          className="flex items-center justify-between gap-3 px-4 py-3"
        >
          <label htmlFor={id} className="cursor-pointer text-[14px]">
            {label}
          </label>
          <ToggleSwitch
            id={id}
            checked={!!+rawValue}
            label={label}
            onChange={(next) => onChangeSetting(key, next ? 1 : 0)}
          />
        </div>
      );
    }
    const selectValue =
      typeof rawValue === "string" || typeof rawValue === "number"
        ? rawValue
        : "";
    return (
      <label
        key={key}
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
      >
        <span className="text-[14px]">{label}</span>
        <select
          className="h-[38px] min-w-[170px] rounded-md border border-line bg-bg px-3 text-[13.5px] text-ink"
          value={selectValue}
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

  const appearanceRows = SCHEMA_BY_TITLE.Appearance || [];
  const boardRows = SCHEMA_BY_TITLE.Board || [];
  const soundRows = SCHEMA_BY_TITLE.Sound || [];
  const practiceRows = SCHEMA_BY_TITLE.Practice || [];
  const goalsRows = SCHEMA_BY_TITLE.Goals || [];
  const defaultGameRows = SCHEMA_BY_TITLE["Defaults for a new game"] || [];
  const backupRows = SCHEMA_BY_TITLE["Backup reminder"] || [];

  const onlineUserFields: ReadonlyArray<{
    key: "chessComUsername" | "lichessUsername";
    id: string;
    label: string;
    placeholder: string;
  }> = [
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
  ];

  if (showFeatures) {
    return (
      <div id="feature-guide" className="mx-auto max-w-[840px] px-4 pb-12">
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
          <div className="flex min-w-0 items-center gap-2.5">
            <BackButton
              label="Settings"
              onClick={() => setShowFeatures(false)}
            />
            <h1 className="m-0 truncate font-mono text-[1.25rem] font-bold">
              FEATURE.md
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Document view"
              className="flex gap-0.5 rounded-lg border border-line bg-surface p-0.5 text-[12.5px]"
            >
              <button
                type="button"
                aria-pressed={!featuresRaw}
                className={`cursor-pointer rounded-md border-0 px-2.5 py-1 font-medium ${
                  !featuresRaw
                    ? "bg-elevated text-ink shadow-sm"
                    : "bg-transparent text-muted hover:text-ink"
                }`}
                onClick={() => setFeaturesRaw(false)}
              >
                Formatted
              </button>
              <button
                type="button"
                aria-pressed={featuresRaw}
                className={`cursor-pointer rounded-md border-0 px-2.5 py-1 font-medium ${
                  featuresRaw
                    ? "bg-elevated text-ink shadow-sm"
                    : "bg-transparent text-muted hover:text-ink"
                }`}
                onClick={() => setFeaturesRaw(true)}
              >
                Raw
              </button>
            </div>
            <button
              type="button"
              className="btn min-h-[34px] px-3 py-1 text-[12.5px]"
              onClick={() => {
                void handleCopyFeatures();
              }}
            >
              {featuresCopied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <article className="mt-5 rounded-xl border border-line bg-surface p-5 sm:p-6">
          {featuresRaw ? (
            <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-words font-mono text-[12.5px] leading-relaxed text-ink">
              {featureDoc}
            </pre>
          ) : (
            <MarkdownGuide
              content={featureDoc}
              allItems={items}
              onOpenGame={() => {}}
              onOpenGroup={() => {}}
            />
          )}
        </article>
      </div>
    );
  }

  return (
    <div id="settings" className="mx-auto max-w-[760px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <SidebarToggleButton
          open={false}
          className={`btn flex w-[38px] items-center justify-center px-0 ${
            sidebarDesktopOpen ? "min-[900px]:hidden" : ""
          }`}
          onClick={onToggleSidebar}
        />
        <h1 className="m-0 flex-1 text-[1.5rem] font-bold">Settings</h1>
      </div>

      <section className="py-5">
        <h2 className="m-0 mb-2.5 text-[1.05rem] font-bold">Account</h2>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="m-0 mb-3 text-[13.5px] text-muted">
            {activeUser ? (
              <>
                Signed in locally as{" "}
                <strong className="text-ink">{activeUser.username}</strong>.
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
              {activeUser
                ? "Switch / manage accounts"
                : "Sign in / Create account"}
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
        </div>
      </section>

      <section className="border-t border-line py-5">
        <h2 className="m-0 mb-1 text-[1.05rem] font-bold">
          Online &amp; Analysis
        </h2>
        <p className="m-0 mb-3 text-[13px] text-muted">
          Saved permanently on this device and used when fetching recent games
          in Analyze.
        </p>
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <label
                htmlFor="setting-autoFetchOnlineGames"
                className="cursor-pointer text-[14px]"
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

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
            <div>
              <label
                htmlFor="default-online-platform"
                className="text-[14px]"
              >
                Default platform
              </label>
              <div className="text-[12px] text-muted">
                Selected by default when fetching games in Analyze
              </div>
            </div>
            <select
              id="default-online-platform"
              className="h-[38px] min-w-[170px] rounded-md border border-line bg-bg px-3 text-[13.5px] text-ink"
              value={settings.defaultOnlinePlatform || "chess.com"}
              onChange={(e) =>
                onChangeSetting("defaultOnlinePlatform", e.target.value)
              }
            >
              <option value="chess.com">Chess.com</option>
              <option value="lichess">Lichess</option>
            </select>
          </div>

          {onlineUserFields.map(({ key, id, label, placeholder }) => {
            const val = settings[key] || "";
            return (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
              >
                <div>
                  <label htmlFor={id} className="text-[14px]">
                    {label}
                  </label>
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
                    className="h-[38px] w-[190px] rounded-md border border-line bg-bg px-3 text-[13.5px] text-ink placeholder:text-muted focus:border-line-strong"
                    value={val}
                    onChange={(e) =>
                      onChangeSetting(key, e.target.value.trim())
                    }
                  />
                  <button
                    type="button"
                    className="btn min-h-[38px] px-3 text-[13px]"
                    disabled={!val}
                    onClick={() => onChangeSetting(key, "")}
                  >
                    Clear
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-line py-5">
        <h2 className="m-0 mb-3 text-[1.05rem] font-bold">
          Appearance &amp; Sound
        </h2>
        <div className="grid gap-4">
          <div>
            <GroupHeader label="Appearance" />
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {appearanceRows.map(renderSettingRow)}
              <div className="px-4 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <label
                      htmlFor="accent-color-hex"
                      className="text-[14px]"
                    >
                      Accent color
                    </label>
                    <div className="text-[12px] text-muted">
                      Default: {DEFAULT_ACCENT_COLOR}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Pick accent color"
                      className="h-[38px] w-[42px] cursor-pointer rounded-md border border-line bg-bg p-1"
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
                      className={`h-[38px] w-[112px] rounded-md border bg-bg px-2.5 font-mono text-[13.5px] uppercase text-ink placeholder:text-muted ${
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
                      className="btn min-h-[38px] px-3 text-[13px]"
                      disabled={
                        activeAccent === DEFAULT_ACCENT_COLOR &&
                        accentDraft.trim().toUpperCase() ===
                          DEFAULT_ACCENT_COLOR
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
            </div>
          </div>

          <div>
            <GroupHeader label="Board" />
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {boardRows.map(renderSettingRow)}
            </div>
          </div>

          <div>
            <GroupHeader label="Sound" />
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {soundRows.map(renderSettingRow)}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line py-5">
        <h2 className="m-0 mb-3 text-[1.05rem] font-bold">
          Practice &amp; Goals
        </h2>
        <div className="grid gap-4">
          <div>
            <GroupHeader label="Practice" />
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {practiceRows.map(renderSettingRow)}
            </div>
          </div>

          <div>
            <GroupHeader label="Goals & Defaults" />
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {goalsRows.map(renderSettingRow)}
              {defaultGameRows.map(renderSettingRow)}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line py-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-[1.05rem] font-bold">
            Pinned games{" "}
            <span className="ml-1 text-[13px] font-medium tabular-nums text-muted">
              ({pinnedGames.length}/{MAX_PINNED_GAMES})
            </span>
          </h2>
          {pinnedGames.length > 0 && (
            <DangerButton
              label="Unpin all"
              confirmLabel="Press again to unpin all"
              className="btn min-h-[30px] px-2.5 py-1 text-[12px]"
              onConfirm={() => onClearPins?.()}
            />
          )}
        </div>
        <p className="m-0 mb-3 text-[13px] text-muted">
          Manage the games pinned below Practice in the sidebar. Reorder them,
          unpin entries, or pin up to {MAX_PINNED_GAMES} games from your
          notebook.
        </p>

        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          {pinnedGames.length > 0 ? (
            <div className="divide-y divide-line">
              {pinnedGames.map((name, idx) => {
                const count = groupCounts[name] || 0;
                const kind = groupKinds[name] || "Games";
                return (
                  <div
                    key={name}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <PinIcon filled size={14} className="text-accent" />
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-semibold text-ink">
                          {name}
                        </div>
                        <div className="text-[12px] text-muted">
                          {count} {count === 1 ? "variation" : "variations"} ·{" "}
                          {kind}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-none items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${name} up`}
                        title="Move up"
                        disabled={idx === 0}
                        className="btn flex min-h-[32px] w-[32px] items-center justify-center px-0 text-[13px]"
                        onClick={() => onMovePin?.(name, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${name} down`}
                        title="Move down"
                        disabled={idx === pinnedGames.length - 1}
                        className="btn flex min-h-[32px] w-[32px] items-center justify-center px-0 text-[13px]"
                        onClick={() => onMovePin?.(name, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        aria-label={`Unpin ${name}`}
                        className="btn min-h-[32px] px-2.5 py-1 text-[12px]"
                        onClick={() => onTogglePin?.(name)}
                      >
                        Unpin
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-4 text-[13.5px] text-muted">
              No games pinned yet. Add one below or click the pin icon on any
              game in Practice.
            </div>
          )}

          <div className="border-t border-line bg-elevated px-4 py-3">
            {pinLimitReached ? (
              <p className="m-0 text-[12.5px] text-muted">
                Maximum of {MAX_PINNED_GAMES} pinned games reached. Unpin one to
                add another.
              </p>
            ) : availableToPin.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Choose a game to pin"
                  className="h-[38px] min-w-[200px] flex-1 rounded-md border border-line bg-bg px-3 text-[13.5px] text-ink"
                  value={
                    availableToPin.includes(selectedPinToAdd)
                      ? selectedPinToAdd
                      : availableToPin[0]
                  }
                  onChange={(e) => setSelectedPinToAdd(e.target.value)}
                >
                  {availableToPin.map((name) => (
                    <option key={name} value={name}>
                      {name} ({groupCounts[name] || 0})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-primary min-h-[38px] whitespace-nowrap px-3.5 text-[13px]"
                  onClick={handleAddSelectedPin}
                >
                  Pin game
                </button>
              </div>
            ) : (
              <p className="m-0 text-[12.5px] text-muted">
                {items.length > 0
                  ? "Every game in your notebook is currently pinned."
                  : "Import a pack or create a game to pin it to the sidebar."}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-line py-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-[1.05rem] font-bold">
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
        <p className="m-0 mb-3 text-[13px] text-muted">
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
                <GroupHeader
                  label={group.label}
                  meta={`${groupOn}/${group.plugins.length} on`}
                />
                <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                  {group.plugins.map((plugin) => {
                    const enabled = isPluginEnabled(
                      settings.plugins,
                      plugin.id,
                    );
                    return (
                      <div
                        key={plugin.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5"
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

      <section className="border-t border-line py-5">
        <h2 className="m-0 mb-3 text-[1.05rem] font-bold">Data &amp; Backup</h2>
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {backupRows.map(renderSettingRow)}
          <div className="p-4">
            <p className="m-0 mb-1 text-[14px]">
              Last full export: <strong>{lastExportLabel}</strong>
            </p>
            {storageInfo && (
              <p className="m-0 mb-3 text-[12.5px] text-muted">
                Notebook size: {formatBytes(storageInfo.approxBytes)} (
                {items.length} variation{items.length === 1 ? "" : "s"})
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
          </div>
        </div>
      </section>

      <section className="border-t border-line py-5">
        <h2 className="m-0 mb-3 text-[1.05rem] font-bold">About</h2>
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-[14px]">
            <span>Chesstard</span>
            <strong className="font-mono">v{APP_VERSION}</strong>
          </div>
          <div className="px-4 py-3 text-[13.5px]">
            Status: <strong>{online ? "Online" : "Offline"}</strong>{" "}
            <span className="text-muted">
              ·{" "}
              {swReady
                ? "Ready to open without internet."
                : "Offline cache installs automatically on the deployed site."}
            </span>
          </div>
        </div>
      </section>

      <section className="border-t border-line py-5">
        <h2 className="m-0 mb-3 text-[1.05rem] font-bold text-blunder">
          Danger zone
        </h2>
        <div
          className="rounded-lg border bg-surface p-4"
          style={{
            borderColor: "color-mix(in srgb, var(--blunder) 45%, transparent)",
          }}
        >
          <p className="m-0 mb-3 text-[13.5px] text-muted">
            Export a backup before deleting. {items.length} notebook variation
            {items.length === 1 ? "" : "s"}
            {botArchiveCount > 0
              ? ` and ${botArchiveCount} archived bot game${botArchiveCount === 1 ? "" : "s"}`
              : ""}{" "}
            stored in this browser.
          </p>
          <div className="flex flex-wrap gap-2">
            <DangerButton label="Delete all games" onConfirm={onDeleteAll} />
            <DangerButton
              label="Clear all data"
              confirmLabel="Press again to clear all data"
              onConfirm={onClearAllData}
            />
          </div>
        </div>
      </section>

      <section className="border-t border-line py-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3.5">
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-ink">
              Feature guide
            </div>
            <div className="text-[12.5px] text-muted">
              Browse the full documentation and shortcuts in{" "}
              <code className="font-mono text-[12px]">FEATURE.md</code>.
            </div>
          </div>
          <button
            type="button"
            className="btn whitespace-nowrap text-[13px]"
            onClick={() => {
              setFeaturesRaw(false);
              setShowFeatures(true);
            }}
          >
            View FEATURE.md
          </button>
        </div>
      </section>
    </div>
  );
}
