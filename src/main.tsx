import { StrictMode, Component, ErrorInfo, ReactNode } from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import Dashboard from "./components/Dashboard";
import FloatingHud from "./components/FloatingHud";
import "./index.css";

// Global error handlers so nothing fails silently into a white screen
window.addEventListener("error", (event) => {
  console.error("Window Error:", event.error || event.message);
  const root = document.getElementById("root");
  if (root && (!root.innerHTML || root.innerHTML.trim() === "")) {
    root.innerHTML = `
      <div style="padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #fff5f5; color: #991b1b; min-height: 100vh;">
        <h2 style="margin: 0 0 12px 0; font-size: 18px;">Application Startup Exception</h2>
        <pre style="background: #ffffff; padding: 12px; border-radius: 8px; border: 1px solid #fecaca; font-size: 12px; overflow: auto; white-space: pre-wrap;">${event.error?.stack || event.message || String(event)}</pre>
      </div>
    `;
  }
});

window.addEventListener("unhandledrejection", (event) => {
  console.error("Unhandled Rejection:", event.reason);
});

class RootErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null; info: ErrorInfo | null }
> {
  state = { error: null, info: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, info);
    this.setState({ info });
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          padding: 24,
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          background: "#fff5f5",
          color: "#991b1b",
          minHeight: "100vh",
        }}>
          <h2 style={{ margin: "0 0 12px 0", fontSize: 18 }}>React Render Exception</h2>
          <pre style={{
            background: "#ffffff",
            padding: 12,
            borderRadius: 8,
            border: "1px solid #fecaca",
            fontSize: 12,
            overflow: "auto",
            whiteSpace: "pre-wrap",
          }}>
            {(this.state.error as any)?.stack || String(this.state.error)}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

const isHud =
  window.location.search.includes("window=hud") ||
  window.location.hash.includes("hud") ||
  (() => {
    try {
      const currentWindow = getCurrentWebviewWindow();
      return currentWindow?.label === "hud";
    } catch (err) {
      console.warn("Could not determine window label, defaulting to main dashboard:", err);
      return false;
    }
  })();

if (isHud) {
  document.documentElement.classList.add("hud-window");
  document.documentElement.style.background = "transparent";
  document.body.style.background = "transparent";
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <RootErrorBoundary>
      {isHud ? <FloatingHud /> : <Dashboard />}
    </RootErrorBoundary>
  </StrictMode>
);
