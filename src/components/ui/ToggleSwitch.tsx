interface ToggleSwitchProps {
  id?: string;
  checked: boolean;
  label: string;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
}

export default function ToggleSwitch({
  id,
  checked,
  label,
  onChange,
  disabled = false,
}: ToggleSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="relative inline-flex h-[26px] w-[46px] flex-none cursor-pointer items-center rounded-full border transition-colors duration-150 disabled:cursor-default disabled:opacity-40"
      style={{
        background: checked ? "var(--accent)" : "var(--surface-hover)",
        borderColor: checked ? "var(--accent)" : "var(--line-strong)",
      }}
      onClick={() => onChange?.(!checked)}
    >
      <span
        className={`inline-block h-[18px] w-[18px] rounded-full transition-transform duration-150 ${
          checked ? "translate-x-[23px]" : "translate-x-[3px]"
        }`}
        style={{
          background: checked ? "var(--accent-ink)" : "var(--ink-muted)",
        }}
      />
    </button>
  );
}
