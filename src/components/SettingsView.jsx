import { SETTINGS_SCHEMA } from "../lib/constants.js";
import { getStoredTime } from "../lib/storage.js";
import DangerButton from "./DangerButton.jsx";

export default function SettingsView({
  settings,
  onChangeSetting,
  onClose,
  onExportAll,
  onImportTrigger,
  onDeleteAll,
  exportStamp,
}) {
  const exportedAt = exportStamp || getStoredTime("exportedAt");
  const lastExportLabel = exportedAt
    ? new Date(exportedAt).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "never";

  return (
    <div id="settings" className="mx-auto max-w-[760px] px-4 py-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="m-0 flex-1 text-[1.6rem] font-bold">Settings</h1>
        <button type="button" className="btn" onClick={onClose}>
          All games
        </button>
      </div>

      {SETTINGS_SCHEMA.map(([title, rows]) => (
        <section key={title} className="border-t border-line py-4">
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
        <h2 className="mb-2 text-[1.1rem] font-bold">Data and backup</h2>
        <p className="mb-3">Last full export: {lastExportLabel}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn text-[13px]"
            onClick={onExportAll}
          >
            Export all games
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
        <h2 className="mb-2 text-[1.1rem] font-bold">Danger zone</h2>
        <p className="mb-3">
          Export a backup before deleting. This removes every game in this
          browser.
        </p>
        <DangerButton label="Delete all games" onConfirm={onDeleteAll} />
      </section>
    </div>
  );
}
