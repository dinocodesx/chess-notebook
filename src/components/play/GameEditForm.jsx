import { PHASES } from "../../lib/constants.js";
import FlagPicker from "../chess/FlagPicker.jsx";

export default function GameEditForm({
  form,
  onUpdateForm,
  onChangeSide,
  onApplyPgnOrFen,
  onOpenFenBuilder,
  onSave,
}) {
  return (
    <div className="flex w-full flex-wrap gap-2">
      <input
        className="field w-full"
        placeholder="Game or opening name"
        aria-label="Game name"
        value={form.name}
        onChange={(e) => onUpdateForm({ name: e.target.value })}
      />
      <input
        className="field w-full"
        placeholder="Variation name"
        aria-label="Variation name"
        value={form.vari}
        onChange={(e) => onUpdateForm({ vari: e.target.value })}
      />
      <select
        className="field-select w-full"
        aria-label="Phase of game"
        value={form.kind}
        onChange={(e) => onUpdateForm({ kind: e.target.value })}
      >
        {PHASES.map((k) => (
          <option key={k} value={k}>
            {k}
          </option>
        ))}
      </select>
      <select
        className="field-select w-full"
        aria-label="You play as"
        value={form.side}
        onChange={(e) => onChangeSide(e.target.value)}
      >
        <option value="w">Play as White</option>
        <option value="b">Play as Black</option>
      </select>

      {form.kind === "Games" && (
        <div className="grid w-full gap-2">
          <div className="flex w-full gap-2">
            <input
              className="field min-w-0 flex-1"
              placeholder="White player, e.g. GM Anand"
              aria-label="White player"
              value={form.white}
              onChange={(e) => onUpdateForm({ white: e.target.value })}
            />
            <FlagPicker
              value={form.whiteFlag}
              ariaLabel="White player flag"
              onChange={(code) => onUpdateForm({ whiteFlag: code })}
            />
          </div>
          <div className="flex w-full gap-2">
            <input
              className="field min-w-0 flex-1"
              placeholder="Black player, e.g. GM Carlsen"
              aria-label="Black player"
              value={form.black}
              onChange={(e) => onUpdateForm({ black: e.target.value })}
            />
            <FlagPicker
              value={form.blackFlag}
              ariaLabel="Black player flag"
              onChange={(code) => onUpdateForm({ blackFlag: code })}
            />
          </div>
          <input
            className="field w-full"
            placeholder="Location or event, e.g. Paris"
            aria-label="Location or event"
            value={form.place}
            onChange={(e) => onUpdateForm({ place: e.target.value })}
          />
          <input
            className="field w-full"
            inputMode="numeric"
            maxLength={4}
            placeholder="Year"
            aria-label="Year"
            value={form.year}
            onChange={(e) => onUpdateForm({ year: e.target.value })}
          />
        </div>
      )}

      <div className="flex w-full gap-2">
        <input
          className="field min-w-0 flex-1"
          placeholder="Start position (FEN), blank for normal"
          aria-label="Start position"
          value={form.fen}
          onChange={(e) => onUpdateForm({ fen: e.target.value })}
          onBlur={(e) => onApplyPgnOrFen(form.pgn, e.target.value)}
        />
        {onOpenFenBuilder && (
          <button
            type="button"
            className="btn whitespace-nowrap px-3 text-[13px]"
            onClick={onOpenFenBuilder}
          >
            Build FEN
          </button>
        )}
      </div>
      <textarea
        className="field-area w-full"
        rows={3}
        placeholder="Moves: 1. e4 e5 2. Nf3"
        aria-label="Moves"
        value={form.pgn}
        onChange={(e) => onUpdateForm({ pgn: e.target.value })}
        onBlur={(e) => onApplyPgnOrFen(e.target.value, form.fen)}
      />
      <textarea
        className="field-area w-full"
        rows={4}
        placeholder="Notes: plans, ideas, traps"
        aria-label="Notes"
        value={form.notes}
        onChange={(e) => onUpdateForm({ notes: e.target.value })}
      />
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => onSave(false)}
      >
        Save
      </button>
      <button type="button" className="btn" onClick={() => onSave(true)}>
        Save as new variation
      </button>
    </div>
  );
}
