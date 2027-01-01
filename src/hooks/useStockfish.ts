import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StockfishEngine } from "../lib/engine/engine";

/**
 * Manages a lazily instantiated Stockfish WASM worker tied to component lifecycle.
 * Provides safe cancellation and error reporting via a monotonic run counter.
 */
export function useStockfish() {
  const engineRef = useRef<StockfishEngine | null>(null);
  const runIdRef = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new StockfishEngine();
    }
    return engineRef.current;
  }, []);

  const stop = useCallback(() => {
    runIdRef.current++;
    engineRef.current?.stop();
    setBusy(false);
  }, []);

  const nextRunId = useCallback(() => ++runIdRef.current, []);

  const isCurrentRun = useCallback((id: number) => id === runIdRef.current, []);

  useEffect(() => {
    return () => {
      runIdRef.current++;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  return useMemo(
    () => ({
      getEngine,
      stop,
      nextRunId,
      isCurrentRun,
      busy,
      setBusy,
      error,
      setError,
    }),
    [getEngine, stop, nextRunId, isCurrentRun, busy, error],
  );
}
