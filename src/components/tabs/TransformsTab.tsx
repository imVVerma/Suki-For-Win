import { useState } from "react";
import { Sparkles, Bot, Copy, Check } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { TransformMode } from "../../types";

interface TransformsTabProps {
  isDark: boolean;
  apiKey: string;
  transformMode: TransformMode;
  onSelectTransformMode: (mode: TransformMode) => void;
  onShowBanner: (msg: string) => void;
}

export default function TransformsTab({
  isDark,
  apiKey,
  transformMode,
  onSelectTransformMode,
  onShowBanner,
}: TransformsTabProps) {
  const [sandboxInput, setSandboxInput] = useState(
    "um so basically we need to like re-architect the database queries because right now they take like three seconds and users are complaining"
  );
  const [sandboxOutput, setSandboxOutput] = useState("");
  const [isTransforming, setIsTransforming] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const cardBg = isDark ? "bg-[#201D19] border-[#38332B]" : "bg-white border-[#E7E3DA]";
  const cardSubtleBg = isDark ? "bg-[#2A2520] border-[#3E3830]" : "bg-[#F7F5F0] border-[#E2DFD9]";
  const textMuted = isDark ? "text-[#A09483]" : "text-[#78716C]";
  const accentTeal = isDark ? "text-[#78A989]" : "text-[#115E59]";
  const buttonPrimary = isDark
    ? "bg-[#78A989] text-[#171512] hover:bg-[#8AB89A]"
    : "bg-[#115E59] text-white hover:bg-[#0D4B47]";

  const handleRunSandboxTransform = async (mode: "polish" | "prompt_engineer") => {
    if (!sandboxInput.trim()) return;
    if (!apiKey.trim()) {
      onShowBanner("Please add your Groq API key in Settings first.");
      return;
    }
    setIsTransforming(true);
    try {
      const res = await invoke<string>("run_text_transform", {
        apiKey,
        text: sandboxInput,
        mode,
      });
      setSandboxOutput(res);
      onShowBanner(`Transformed via ${mode === "polish" ? "Polish" : "Prompt Engineer"}`);
    } catch (err) {
      console.error("Transform error:", err);
      onShowBanner(`Transform failed: ${String(err)}`);
    } finally {
      setIsTransforming(false);
    }
  };

  const copyOutput = () => {
    if (!sandboxOutput) return;
    navigator.clipboard.writeText(sandboxOutput);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
      <div>
        <h2 className="font-serif text-3xl font-semibold tracking-tight">
          Transform your text to sound however you want.
        </h2>
        <p className={`text-xs mt-1 ${textMuted}`}>
          Apply intelligent transformations to restructure raw voice thoughts into optimal LLM prompts or polished copy.
        </p>
      </div>

      {/* 3 Visual Showcase Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Original */}
        <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-amber-500 block mb-2">
              Raw Spoken Thought
            </span>
            <h3 className="font-serif text-base font-semibold">Original</h3>
            <div className={`p-4 rounded-xl border mt-3 text-xs leading-relaxed font-mono ${cardSubtleBg}`}>
              "um so basically we need to like re-architect the database queries because right now they take like three seconds and users are complaining"
            </div>
          </div>
          <span className={`text-[11px] mt-4 block ${textMuted}`}>Unfiltered transcription</span>
        </div>

        {/* Polish */}
        <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-purple-500 block mb-2">
              Improve Clarity & Conciseness
            </span>
            <h3 className="font-serif text-base font-semibold">Polish 🪄</h3>
            <div className={`p-4 rounded-xl border mt-3 text-xs leading-relaxed ${cardSubtleBg}`}>
              <span className="line-through opacity-40">um so basically </span>
              <span>We need to optimize the database queries; current </span>
              <span className="font-semibold text-purple-500">3-second latency</span>
              <span> is degrading user experience.</span>
            </div>
          </div>
          <span className={`text-[11px] mt-4 block ${textMuted}`}>Tightened syntax & punchy flow</span>
        </div>

        {/* Prompt Engineer */}
        <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-emerald-500 block mb-2">
              Constructs Optimal Prompts
            </span>
            <h3 className="font-serif text-base font-semibold">Prompt Engineer 🤖</h3>
            <div className={`p-4 rounded-xl border mt-3 text-xs font-mono leading-relaxed space-y-1 ${cardSubtleBg}`}>
              <div><span className="font-bold text-emerald-600">Role:</span> Senior Database Architect</div>
              <div><span className="font-bold text-emerald-600">Task:</span> Refactor slow queries</div>
              <div><span className="font-bold text-emerald-600">Key points:</span> 3s latency, indexing</div>
              <div><span className="font-bold text-emerald-600">Tone:</span> Direct & actionable</div>
            </div>
          </div>
          <span className={`text-[11px] mt-4 block ${textMuted}`}>Structured format for LLMs</span>
        </div>
      </div>

      {/* Default Dictation Transform Selector */}
      <div className={`p-6 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
        <div>
          <h3 className="text-sm font-semibold">Default Dictation Transform</h3>
          <p className={`text-xs mt-0.5 ${textMuted}`}>
            Select which transformation pipeline Suki should execute by default when you speak.
          </p>
        </div>

        <div
          className={`inline-flex p-1 rounded-xl border ${
            isDark ? "bg-[#29241E] border-[#40382F]" : "bg-[#EDE9DF] border-[#DFD9CD]"
          }`}
        >
          {[
            { id: "standard" as TransformMode, label: "Standard" },
            { id: "polish" as TransformMode, label: "Polish 🪄" },
            { id: "prompt_engineer" as TransformMode, label: "Prompt Engineer 🤖" },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => onSelectTransformMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                transformMode === m.id
                  ? isDark
                    ? "bg-[#201D19] text-[#F2E9DA] shadow-sm font-semibold"
                    : "bg-white text-[#115E59] shadow-sm font-semibold"
                  : textMuted
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive "Try It Out" Transform Sandbox */}
      <div className={`p-6 rounded-2xl border flex flex-col gap-4 ${cardBg}`}>
        <div className="flex items-center justify-between pb-3 border-b border-current/10">
          <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${accentTeal}`} />
            Interactive Transform Sandbox
          </h3>
          <span className={`text-xs ${textMuted}`}>
            Test transforms on arbitrary text without changing active settings.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Input */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold">Input Text (type or paste messy thought):</label>
            <textarea
              rows={6}
              value={sandboxInput}
              onChange={(e) => setSandboxInput(e.target.value)}
              className={`w-full p-3 rounded-xl border text-xs outline-none ${
                isDark
                  ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                  : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
              }`}
            />
            <div className="flex items-center gap-2 mt-1">
              <button
                onClick={() => handleRunSandboxTransform("polish")}
                disabled={isTransforming}
                className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${buttonPrimary}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isTransforming ? "Processing..." : "Run Polish 🪄"}
              </button>
              <button
                onClick={() => handleRunSandboxTransform("prompt_engineer")}
                disabled={isTransforming}
                className={`px-4 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-all whitespace-nowrap ${cardSubtleBg}`}
              >
                <Bot className="w-3.5 h-3.5" />
                Prompt Engineer 🤖
              </button>
            </div>
          </div>

          {/* Output */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">Transformed Output:</label>
              {sandboxOutput && (
                <button
                  onClick={copyOutput}
                  className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg border ${cardSubtleBg}`}
                >
                  {isCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{isCopied ? "Copied" : "Copy"}</span>
                </button>
              )}
            </div>
            <div
              className={`w-full min-h-[148px] p-3 rounded-xl border text-xs leading-relaxed whitespace-pre-wrap select-text selectable-text font-serif ${cardSubtleBg}`}
            >
              {sandboxOutput ? (
                sandboxOutput
              ) : (
                <span className={`italic opacity-50 select-none`}>
                  Transformed text will appear here once you click Polish or Prompt Engineer above...
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
