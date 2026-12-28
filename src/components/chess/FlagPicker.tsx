import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  COUNTRIES,
  countryCodeToFlag,
  getCountryName,
} from "../../lib/data/countries";

interface FlagPickerProps {
  value: string;
  onChange: (code: string) => void;
  ariaLabel: string;
}

export default function FlagPicker({
  value,
  onChange,
  ariaLabel,
}: FlagPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      ([code, name]) =>
        name.toLowerCase().includes(q) || code.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIdx(0);
    requestAnimationFrame(() => inputRef.current?.focus());

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const item = listRef.current.querySelector<HTMLElement>(
      `[data-idx="${activeIdx}"]`,
    );
    if (item) item.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

  const selectCode = (code: string) => {
    onChange(code);
    setOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[activeIdx]) {
        selectCode(filtered[activeIdx][0]);
      }
    }
  };

  const flagEmoji = countryCodeToFlag(value);
  const countryName = getCountryName(value);

  return (
    <div ref={containerRef} className="relative flex-none">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={countryName ? `${flagEmoji} ${countryName}` : "Choose flag"}
        className="field flex w-[96px] cursor-pointer items-center justify-between gap-1 px-2.5 text-[13px]"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {flagEmoji ? (
            <>
              <span className="text-[1.1em] leading-none">{flagEmoji}</span>
              <span className="font-medium">{value}</span>
            </>
          ) : (
            <span className="opacity-65">Flag</span>
          )}
        </span>
        <svg
          width="11"
          height="7"
          viewBox="0 0 12 8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          className="flex-none opacity-60"
          aria-hidden="true"
        >
          <path d="M1 1.5l5 5 5-5" />
        </svg>
      </button>

      {open && (
        <div
          className="absolute right-0 top-[calc(100%+4px)] z-30 w-[240px] rounded-lg border border-line bg-bg p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.3)]"
          onKeyDown={handleKeyDown}
        >
          <input
            ref={inputRef}
            className="mb-1.5 h-[34px] w-full rounded-md border border-line bg-bg px-2.5 text-[13px] text-ink"
            placeholder="Search country or code..."
            aria-label="Search country"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <div
            ref={listRef}
            role="listbox"
            className="max-h-[220px] overflow-y-auto"
          >
            {value && !query.trim() && (
              <button
                type="button"
                className="flex w-full cursor-pointer items-center justify-between rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-[13px] text-ink opacity-75 hover:bg-line"
                onClick={() => selectCode("")}
              >
                <span>No flag</span>
                <span className="text-[11px]">Clear</span>
              </button>
            )}

            {filtered.length > 0 ? (
              filtered.map(([code, name], idx) => {
                const isSelected = value === code;
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-idx={idx}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border-0 px-2 py-1.5 text-left text-[13px] text-ink ${
                      isSelected
                        ? "bg-ink text-bg"
                        : isActive
                          ? "bg-line"
                          : "bg-transparent hover:bg-line"
                    }`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => selectCode(code)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex-none text-[1.1em] leading-none">
                        {countryCodeToFlag(code)}
                      </span>
                      <span className="truncate">{name}</span>
                    </span>
                    <span
                      className={`flex-none text-[11px] ${
                        isSelected ? "opacity-80" : "opacity-55"
                      }`}
                    >
                      {code}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="m-0 px-2 py-3 text-center text-[12px] opacity-65">
                No matching countries
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
