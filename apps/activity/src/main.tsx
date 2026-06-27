import { Component, StrictMode, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { reportClientEvent } from "./discord";
import "./styles.css";

declare global {
  interface Window {
    __clocktowerBooted?: boolean;
  }
}

interface ErrorBoundaryState {
  error?: Error;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = {};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportClientEvent("react-error-boundary", error.message);
    console.error("Clocktower Activity render failed", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="app-shell">
          <section className="panel boot-error" aria-label="Activity boot error">
            <h1>Storyteller OS</h1>
            <h2>Activity render error</h2>
            <pre>{this.state.error.message}</pre>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

reportClientEvent("main-loaded");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
