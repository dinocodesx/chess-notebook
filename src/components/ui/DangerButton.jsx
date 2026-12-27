import { useEffect, useRef, useState } from "react";

export default function DangerButton({
  label,
  confirmLabel = "Press again to delete",
  onConfirm,
  className = "btn",
}) {
  const [armed, setArmed] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function handleClick() {
    if (armed) {
      clearTimeout(timerRef.current);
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
