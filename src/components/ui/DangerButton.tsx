import { useEffect, useRef, useState } from "react";

interface DangerButtonProps {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  className?: string;
}

export default function DangerButton({
  label,
  confirmLabel = "Press again to delete",
  onConfirm,
  className = "btn",
}: DangerButtonProps) {
  const [armed, setArmed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  function handleClick() {
    if (armed) {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    timerRef.current = setTimeout(() => setArmed(false), 3000);
  }

  return (
    <button
      type="button"
      className={`${className} btn-danger${armed ? " btn-danger-armed" : ""}`}
      onClick={handleClick}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}
