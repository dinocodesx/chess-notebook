import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

interface MoreMenuProps {
  label?: string;
  trigger?: ReactNode;
  className?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}

export default function MoreMenu({
  label,
  trigger,
  className,
  children,
}: MoreMenuProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, ready: false });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    const menu = menuRef.current;
    if (!btn || !menu) return;

    const btnRect = btn.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const pad = 8;
    const gap = 6;

    let left = btnRect.right - menuRect.width;
    if (left < pad) left = pad;
    if (left + menuRect.width > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - menuRect.width - pad);
    }

    const spaceBelow = window.innerHeight - btnRect.bottom - pad;
    const spaceAbove = btnRect.top - pad;
    const openUp = spaceBelow < menuRect.height + gap && spaceAbove > spaceBelow;

    let top = openUp
      ? btnRect.top - menuRect.height - gap
      : btnRect.bottom + gap;
    if (top < pad) top = pad;
    if (top + menuRect.height > window.innerHeight - pad) {
      top = Math.max(pad, window.innerHeight - menuRect.height - pad);
    }

    setPos({ top, left, ready: true });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        (target && triggerRef.current?.contains(target)) ||
        (target && menuRef.current?.contains(target))
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onViewportChange = () => setOpen(false);

    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="more relative">
      <button
        ref={triggerRef}
        type="button"
        className={
          className ||
          (trigger
            ? "btn whitespace-nowrap"
            : "btn flex w-[34px] items-center justify-center px-0 text-[13px]")
        }
        aria-label={trigger ? undefined : `More options for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setPos((prev) => ({ ...prev, ready: false }));
          setOpen((v) => !v);
        }}
      >
        {trigger || "⋮"}
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className="more-menu"
            style={{
              top: pos.top,
              left: pos.left,
              visibility: pos.ready ? "visible" : "hidden",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {typeof children === "function" ? children(close) : children}
          </div>,
          document.body,
        )}
    </div>
  );
}
