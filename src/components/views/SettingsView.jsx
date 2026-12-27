import { useEffect, useState } from "react";
import { REVIEW_SETTINGS_ROWS, SETTINGS_SCHEMA } from "../../lib/constants.js";
import { estimateStorageUsage, formatBytes } from "../../lib/storage/db.js";
import { getStoredTime } from "../../lib/storage/storage.js";
import DangerButton from "../ui/DangerButton.jsx";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";

export default function SettingsView({
  items,
  settings,
  activeUser,
  sidebarDesktopOpen,
  onChangeSetting,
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

      {SETTINGS_SCHEMA.map(([title, rows], idx) => (
        <section
          key={title}
          className={`${idx === 0 ? "" : "border-t border-line"} py-4`}
        >
          <h2 className="mb-2 text-[1.1rem] font-bold">{title}</h2>
          {rows.map(([key, label, opts]) => (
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
          ))}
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
        <label className="flex items-center justify-between gap-3 py-1.5">
          <span>Enable review scheduling</span>
          <select
            className="h-[40px] min-w-[170px] rounded-md border border-line bg-bg px-3 text-ink"
            value={settings.reviewEnabled}
            onChange={(e) => onChangeSetting("reviewEnabled", e.target.value)}
          >
            <option value={0}>Off</option>
            <option value={1}>On</option>
          </select>
        </label>

        {!!+settings.reviewEnabled && (
          <div className="mt-1 border-l-2 border-line pl-3">
            {REVIEW_SETTINGS_ROWS.map(([key, label, opts]) => (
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
            ))}
          </div>
        )}
      </section>

      <section className="border-t border-line py-4">
        <h2 className="mb-2 text-[1.1rem] font-bold">Tools</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn text-[13px]"
            onClick={onOpenPgnImport}
          >
            Import PGN
          </button>
          <button
            type="button"
            className="btn text-[13px]"
            onClick={onOpenFenBuilder}
          >
            Position to FEN
          </button>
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
