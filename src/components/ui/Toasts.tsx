interface ToastsProps {
  statusMsg: string;
  undoCount: number;
  onUndo: () => void;
  updateReady: boolean;
  onApplyUpdate: () => void;
}

export default function Toasts({
  statusMsg,
  undoCount,
  onUndo,
  updateReady,
  onApplyUpdate,
}: ToastsProps) {
  return (
    <>
      <div
        aria-live="polite"
        className={
          statusMsg
            ? "fixed bottom-[calc(20px+env(safe-area-inset-bottom,0px))] left-1/2 z-20 w-max max-w-[90vw] -translate-x-1/2 rounded-lg border border-line-strong bg-elevated px-4 py-[10px] font-medium text-ink shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
            : ""
        }
      >
        {statusMsg}
      </div>
      {undoCount > 0 && (
        <div className="fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] left-1/2 z-[21] flex -translate-x-1/2 items-center gap-4 whitespace-nowrap rounded-lg border border-line-strong bg-surface py-2 pl-4 pr-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
          <span>Deleted {undoCount} variation(s)</span>
          <button
            type="button"
            className="btn btn-primary min-h-[32px] px-3 py-1 text-[13px]"
            onClick={onUndo}
          >
            Undo
          </button>
        </div>
      )}
      {updateReady && (
        <div className="fixed right-4 top-4 z-50 flex items-center gap-3 rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-[13px] shadow-[0_10px_28px_rgba(0,0,0,0.3)]">
          <span>New version ready</span>
          <button
            type="button"
            className="btn btn-primary min-h-[28px] px-2.5 py-1 text-[12px]"
            onClick={onApplyUpdate}
          >
            Refresh
          </button>
        </div>
      )}
    </>
  );
}
