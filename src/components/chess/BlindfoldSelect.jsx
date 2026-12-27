export default function BlindfoldSelect({ value, onChange, className = "" }) {
  return (
    <select
      className={`field-select h-[38px] text-[13px] font-medium ${className}`}
      aria-label="Blindfold mode"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="off">Pieces: Normal</option>
      <option value="fade">Pieces: Faded</option>
      <option value="hidden">Pieces: Blindfold</option>
    </select>
  );
}
