import { Component, StrictMode, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Chesstard render error:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto flex min-h-screen max-w-[460px] flex-col justify-center gap-3 px-4 py-10 text-ink">
        <h1 className="m-0 text-[1.35rem] font-bold">Something went wrong</h1>
        <p className="m-0 text-[13.5px] leading-relaxed text-muted">
          Chesstard hit an unexpected error while rendering. Reloading usually
          clears stale cached assets after an update.
        </p>
        <pre className="m-0 max-h-[160px] overflow-auto rounded-lg border border-line bg-surface p-3 text-[12px] text-blunder">
          {this.state.error.message || String(this.state.error)}
        </pre>
        <button
          type="button"
          className="btn btn-primary self-start"
          onClick={() => window.location.reload()}
        >
          Reload page
        </button>
      </div>
    );
  }
}

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found.");
}

createRoot(rootEl).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) {
          window.dispatchEvent(
            new CustomEvent("sw-update-available", { detail: reg }),
          );
        }
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (
              worker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              window.dispatchEvent(
                new CustomEvent("sw-update-available", { detail: reg }),
              );
            }
          });
        });
      })
      .catch(() => {
        // Service worker registration can fail in private browsing or unsupported contexts
      });
  });
}
