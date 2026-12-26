import { useEffect, useRef, useState } from "react";

export default function MoreMenu({ label, trigger, className, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={ref} className="more relative">
      <button
        type="button"
        className={
          className ||
          (trigger
            ? "btn whitespace-nowrap"
            : "btn flex w-[34px] items-center justify-center px-0 text-[13px]")
        }
        aria-label={trigger ? undefined : `More options for ${label}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger || "⋮"}
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+4px)] z-[5] grid min-w-[200px] rounded-lg border border-line bg-bg p-1 shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}
