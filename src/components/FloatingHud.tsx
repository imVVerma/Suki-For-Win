import { useEffect, useState, useRef } from "react";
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
  const modeRef = useRef<HudMode>(mode);
  modeRef.current = mode;

  useEffect(() => {
    // Initial sync
    invoke<boolean>("is_recording")
      .then((rec) => {
        if (rec) setMode("recording");
      })
      .catch(() => {});

    // Active polling fallback to guarantee HUD stays in lockstep with the Rust audio engine
    const pollInterval = setInterval(() => {
      invoke<boolean>("is_recording")
        .then((rec) => {
          if (rec && modeRef.current !== "recording") {
            setMode("recording");
          } else if (!rec && modeRef.current === "recording") {
            setMode("idle");
          }
        })
        .catch(() => {});
    }, 250);

    // Listen for state changes emitted by Dashboard / Rust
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
        const rawErr = payload.message || payload.error;
        const msg =
          typeof rawErr === "string"
            ? rawErr
            : typeof (rawErr as any)?.message === "string"
            ? (rawErr as any).message
            : "Dictation failed";
        setErrorMessage(msg);
        setTimeout(() => setMode("idle"), 3000);
      }
    });

    const unlistenWarningPromise = listen<any>("hud-warning", (event) => {
      const raw = event.payload;
      const msg =
        typeof raw === "string"
          ? raw
          : typeof raw?.message === "string"
          ? raw.message
          : typeof raw?.error === "string"
          ? raw.error
          : "Warning";
      setWarningMessage(msg);
      setMode("warning");
      setTimeout(() => setMode("idle"), 3000);
    });

    return () => {
      clearInterval(pollInterval);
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
      className="w-full h-full min-w-[320px] min-h-[60px] bg-transparent flex items-center justify-center select-none overflow-hidden"
      data-tauri-drag-region
    >
      <div
        data-tauri-drag-region
        className={`flex items-center justify-between px-3.5 py-1.5 rounded-full backdrop-blur-xl border transition-all duration-200 ease-spring w-[284px] h-[46px] shadow-pill ${
          mode === "error"
            ? "bg-[#201D19]/95 border-[#C98268]/80 text-[#F2E9DA] cursor-pointer"
            : mode === "warning"
            ? "bg-[#201D19]/95 border-[#D6AB68]/80 text-[#F2E9DA] cursor-pointer"
            : mode === "processing"
            ? "bg-[#201D19]/95 border-[#D6AB68]/50 text-[#F2E9DA]"
            : mode === "recording"
            ? "bg-[#201D19]/95 border-[#D6AB68]/40 text-[#F2E9DA]"
            : "bg-[#201D19]/95 border-[#40382F]/90 text-[#F2E9DA] hover:bg-[#29241E]/95 hover:border-[#D9C18C]/50 cursor-pointer"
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
            <div className="flex w-[64px] shrink-0 items-center gap-1.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C98268] opacity-60"></span>
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#C98268]"></span>
              </span>
              <span className="tabular-nums text-xs font-mono font-semibold text-[#F2E9DA]">
                {seconds.toFixed(1)}s
              </span>
            </div>

            <div className="flex h-4 items-center gap-1">
              {[0.4, 0.9, 0.6, 1.0, 0.5].map((scale, idx) => (
                <span
                  key={idx}
                  className={`suki-wave-bar h-3.5 w-1 rounded-full ${
                    idx % 2 === 0 ? "bg-[#78A989]" : "bg-[#D9C18C]"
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
                title="Discard audio (Esc)"
                className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-[#C98268]/40 bg-[#C98268]/15 text-[#C98268] transition-all duration-200 ease-spring hover:bg-[#C98268]/30 active:scale-[0.94]"
              >
                <X className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={handleKeep}
                title="Finish & Paste into active window (Enter)"
                className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-[#78A989]/50 bg-[#315B45] text-[#F2E9DA] shadow-tactile transition-all duration-200 ease-spring hover:bg-[#78A989]/40 active:scale-[0.94]"
              >
                <Check className="h-4 w-4 stroke-[2.8]" />
              </button>
            </div>
          </>
        )}

        {mode === "processing" && (
          <div className="flex items-center justify-center w-full gap-2">
            <Sparkles className="h-4 w-4 animate-pulse text-[#D6AB68]" />
            <span className="text-xs font-medium text-[#D6AB68]">
              Polishing thought...
            </span>
          </div>
        )}

        {mode === "warning" && (
          <div
            className="flex w-full items-center justify-between px-1 gap-1.5 overflow-hidden"
            title={typeof warningMessage === "string" ? warningMessage : (warningMessage as any)?.message || "Warning"}
          >
            <span className="truncate text-[11px] font-medium text-[#D6AB68]">
              {typeof warningMessage === "string" ? warningMessage : (warningMessage as any)?.message || "Warning"}
            </span>
            <X className="h-3.5 w-3.5 shrink-0 text-[#948978]" />
          </div>
        )}

        {mode === "error" && (
          <div
            className="flex w-full items-center justify-between px-1 gap-1.5 overflow-hidden"
            title={typeof errorMessage === "string" ? errorMessage : (errorMessage as any)?.message || "Error"}
          >
            <span className="truncate text-[11px] font-medium text-[#C98268]">
              {typeof errorMessage === "string" ? errorMessage : (errorMessage as any)?.message || "Dictation failed"}
            </span>
            <X className="h-3.5 w-3.5 shrink-0 text-[#948978]" />
          </div>
        )}

        {mode === "idle" && (
          <div className="flex w-full items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <SukiLogo size={18} />
              <span className="text-xs font-medium text-[#C8BBA7]">Click to dictate</span>
            </div>
            <span className="rounded-md bg-[#29241E] px-2 py-0.5 font-mono text-[10px] text-[#D9C18C] border border-[#40382F]/70">
              Ready
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
