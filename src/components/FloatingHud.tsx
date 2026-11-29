import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Sparkles, Check, X } from "lucide-react";
import SukiLogo from "./SukiLogo";

type HudMode = "idle" | "recording" | "processing" | "error" | "warning";

interface HudPayload {
  mode?: HudMode;
  isRecording?: boolean;
  isProcessing?: boolean;
  message?: string;
  error?: string | null;
}

export default function FloatingHud() {
  const [mode, setMode] = useState<HudMode>("idle");
  const [seconds, setSeconds] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>("Dictation failed");
  const [warningMessage, setWarningMessage] = useState<string>("");

  useEffect(() => {
    // Check initial recording state on mount
    invoke<boolean>("is_recording")
      .then((rec) => {
        if (rec) setMode("recording");
      })
      .catch(() => {});

    // Listen for state changes emitted by the Dashboard / Backend
    const unlistenStatePromise = listen<HudPayload>("hud-state", (event) => {
      const payload = event.payload || {};
      let nextMode: HudMode = "idle";

      if (payload.mode) {
        nextMode = payload.mode;
      } else if (payload.isRecording) {
        nextMode = "recording";
      } else if (payload.isProcessing) {
        nextMode = "processing";
      } else if (payload.error) {
        nextMode = "error";
      }

      setMode(nextMode);

      if (nextMode === "recording") {
        setSeconds(0);
      } else if (nextMode === "error") {
        setErrorMessage(payload.message || payload.error || "Dictation failed");
        setTimeout(() => setMode("idle"), 3000);
      }
    });

    const unlistenWarningPromise = listen<{ message: string }>("hud-warning", (event) => {
      setWarningMessage(event.payload.message);
      setMode("warning");
      setTimeout(() => setMode("idle"), 3000);
    });

    return () => {
      unlistenStatePromise.then((unlisten) => unlisten());
      unlistenWarningPromise.then((unlisten) => unlisten());
    };
  }, []);

  // Accurate duration calculation during recording
  useEffect(() => {
    if (mode !== "recording") return;
    const startTime = Date.now();
    setSeconds(0);
    const timer = setInterval(() => {
      setSeconds((Date.now() - startTime) / 1000);
    }, 100);
    return () => clearInterval(timer);
  }, [mode]);

  // Finish and paste into active window
  const handleKeep = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setMode("processing");
      const customVocab = (() => {
        try {
          const saved = localStorage.getItem("suki_custom_vocab");
          if (saved) {
            const arr = JSON.parse(saved);
            if (Array.isArray(arr)) return arr.join(", ");
          }
        } catch (_) {}
        return "";
      })();
      const toneRules = (() => {
        try {
          const saved = localStorage.getItem("suki_tone_profiles");
          if (saved) {
            return JSON.parse(saved);
          }
        } catch (_) {}
        return undefined;
      })();
      const language = localStorage.getItem("suki_selected_lang") || undefined;
      const cleanupLevel = localStorage.getItem("suki_cleanup_level") || "medium";
      const stylePreset = localStorage.getItem("suki_style_preset") || "casual";
      const transformMode = localStorage.getItem("suki_transform_mode") || "standard";
      const sendWindowTitle = localStorage.getItem("suki_send_window_title") !== "false";
      const dontLogKeywords = (() => {
        try {
          const saved = localStorage.getItem("suki_dont_log_keywords");
          if (saved) return JSON.parse(saved);
        } catch (_) {}
        return undefined;
      })();

      await invoke("stop_and_transcribe", {
        customVocab,
        toneRules,
        language,
        cleanupLevel,
        stylePreset,
        transformMode,
        sendWindowTitle,
        dontLogKeywords,
      });
    } catch (err) {
      console.error("Keep error:", err);
      setErrorMessage(String(err));
      setMode("error");
      setTimeout(() => setMode("idle"), 3000);
    }
  };

  // Discard and cancel recording without pasting
  const handleDiscard = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await invoke("cancel_recording");
      setMode("idle");
    } catch (err) {
      console.error("Discard error:", err);
      setMode("idle");
    }
  };

  // Esc key down: Discard recording immediately
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.key === "Escape" && mode === "recording") {
        e.preventDefault();
        await handleDiscard();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mode]);

  // Start recording when clicking the idle pill
  const handleStart = async () => {
    try {
      const deviceName = localStorage.getItem("suki_selected_mic") || undefined;
      await invoke("start_recording", { deviceName });
      setMode("recording");
    } catch (err) {
      console.error("Start error:", err);
      setErrorMessage(String(err));
      setMode("error");
      setTimeout(() => setMode("idle"), 3000);
    }
  };

  return (
    <div
      className="w-screen h-screen bg-transparent flex items-center justify-center select-none overflow-hidden"
      data-tauri-drag-region
    >
      <div
        className={`flex items-center justify-between px-3 py-1.5 rounded-full backdrop-blur-md border transition-all duration-200 ease-spring w-[252px] h-[42px] ${
          mode === "error"
            ? "bg-suki-surface/95 border-suki-terracotta/70 text-suki-ivory cursor-pointer shadow-pill"
            : mode === "warning"
            ? "bg-suki-surface/95 border-suki-amber/70 text-suki-ivory cursor-pointer shadow-pill"
            : mode === "processing"
            ? "bg-suki-surface/95 border-suki-amber/45 text-suki-ivory shadow-pill"
            : mode === "recording"
            ? "bg-suki-surface/95 border-suki-line/80 text-suki-ivory shadow-pill"
            : "bg-suki-surface/95 border-suki-line/80 text-suki-ivory shadow-pill hover:bg-suki-raised/95 hover:border-suki-champagne/40 cursor-pointer"
        }`}
        onClick={
          mode === "idle"
            ? handleStart
            : mode === "error" || mode === "warning"
              ? () => setMode("idle")
              : undefined
        }
      >
        {mode === "recording" && (
          <>
            <div className="flex w-[58px] shrink-0 items-center gap-1.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-suki-terracotta opacity-50"></span>
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-suki-terracotta"></span>
              </span>
              <span className="tabular-nums text-[11px] font-mono font-medium text-suki-ivory">
                {seconds.toFixed(1)}s
              </span>
            </div>

            <div className="flex h-4 items-center gap-1">
              {[0.4, 0.9, 0.6, 1.0, 0.5].map((scale, idx) => (
                <span
                  key={idx}
                  className={`suki-wave-bar h-3 w-1 rounded-full ${
                    idx % 2 === 0 ? "bg-suki-emerald" : "bg-suki-champagne"
                  }`}
                  style={{
                    animationDelay: `${idx * 110}ms`,
                    animationDuration: `${0.9 + scale * 0.4}s`,
                  }}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5 pl-1">
              <button
                onClick={handleDiscard}
                title="Discard audio (Cancel)"
                className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-suki-terracotta/30 bg-suki-terracotta/10 text-suki-terracotta transition-all duration-200 ease-spring hover:bg-suki-terracotta/20 active:scale-[0.96]"
              >
                <X className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={handleKeep}
                title="Finish & Paste into active window (Keep)"
                className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-suki-emerald/40 bg-suki-emeraldDeep text-suki-ivory shadow-tactile transition-all duration-200 ease-spring hover:bg-suki-emerald/30 active:scale-[0.96]"
              >
                <Check className="h-4 w-4 stroke-[2.8]" />
              </button>
            </div>
          </>
        )}

        {mode === "processing" && (
          <div className="flex items-center justify-center w-full gap-2">
            <Sparkles className="h-4 w-4 animate-pulse text-suki-amber" />
            <span className="text-xs font-medium text-suki-amber">
              Polishing thought...
            </span>
          </div>
        )}

        {mode === "warning" && (
          <div className="flex w-full items-center justify-between px-2 gap-1.5 overflow-hidden" title={warningMessage}>
            <span className="truncate text-[11px] font-medium text-suki-amber">
              {warningMessage || "Warning"}
            </span>
            <X className="h-3.5 w-3.5 shrink-0 text-suki-muted" />
          </div>
        )}

        {mode === "error" && (
          <div className="flex w-full items-center justify-between px-2 gap-1.5 overflow-hidden" title={errorMessage}>
            <span className="truncate text-[11px] font-medium text-suki-terracotta">
              {errorMessage}
            </span>
            <X className="h-3.5 w-3.5 shrink-0 text-suki-muted" />
          </div>
        )}

        {mode === "idle" && (
          <div className="flex w-full items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <SukiLogo size={16} />
              <span className="text-xs font-medium text-suki-sand">Click to dictate</span>
            </div>
            <span className="rounded-md bg-suki-raised/80 px-1.5 py-0.5 font-mono text-[10px] text-suki-champagne">
              Ready
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
