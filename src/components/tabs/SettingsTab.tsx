import { useState } from "react";
import {
  Keyboard,
  Mic,
  Globe,
  KeyRound,
  Sliders,
  Lock,
  Eye,
  EyeOff,
  Check,
  X,
  Plus,
  Power,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { ThemeMode, HotkeyMode } from "../../types";

const LANGUAGE_TIERS = [
  {
    tier: "Tier 1: Global & English",
    description: "Maximum Whisper accuracy with acoustic tuning",
    languages: [
      { code: "en", name: "English (US/UK/Global)" },
      { code: "auto", name: "Auto-detect (Universal)" },
    ],
  },
  {
    tier: "Tier 2: Major European & Asian Languages",
    description: "High accuracy multilingual Whisper transcription",
    languages: [
      { code: "es", name: "Spanish (Español)" },
      { code: "fr", name: "French (Français)" },
      { code: "de", name: "German (Deutsch)" },
      { code: "it", name: "Italian (Italiano)" },
      { code: "pt", name: "Portuguese (Português)" },
      { code: "nl", name: "Dutch (Nederlands)" },
      { code: "hi", name: "Hindi (हिन्दी)" },
      { code: "ja", name: "Japanese (日本語)" },
      { code: "ko", name: "Korean (한국어)" },
      { code: "zh", name: "Chinese (中文)" },
      { code: "ru", name: "Russian (Русский)" },
      { code: "ar", name: "Arabic (العربية)" },
    ],
  },
];

interface SettingsTabProps {
  isDark: boolean;
  hotkey: string;
  hotkeyMode: HotkeyMode;
  hotkeyStatus: { registered: boolean; error: string | null };
  selectedMic: string;
  availableMics: string[];
  selectedLang: string;
  apiKey: string;
  theme: ThemeMode;
  autoStart: boolean;
  retentionDays: number;
  sendWindowTitle: boolean;
  dontLogKeywords: string[];
  onSaveHotkey: (newKey: string) => void;
  onSelectHotkeyMode: (mode: HotkeyMode) => void;
  onSelectMic: (mic: string) => void;
  onRefreshMics: () => void;
  onSelectLanguage: (code: string, label: string) => void;
  onSaveApiKey: (key: string) => Promise<void>;
  onSelectTheme: (theme: ThemeMode) => void;
  onToggleAutoStart: () => void;
  onUpdateRetention: (days: number) => void;
  onToggleSendWindowTitle: () => void;
  onAddDontLogKeyword: (kw: string) => void;
  onRemoveDontLogKeyword: (kw: string) => void;
  onShowBanner: (msg: string) => void;
}

export default function SettingsTab({
  isDark,
  hotkey,
  hotkeyMode,
  hotkeyStatus,
  selectedMic,
  availableMics,
  selectedLang,
  apiKey,
  theme,
  autoStart,
  retentionDays,
  sendWindowTitle,
  dontLogKeywords,
  onSaveHotkey,
  onSelectHotkeyMode,
  onSelectMic,
  onRefreshMics,
  onSelectLanguage,
  onSaveApiKey,
  onSelectTheme,
  onToggleAutoStart,
  onUpdateRetention,
  onToggleSendWindowTitle,
  onAddDontLogKeyword,
  onRemoveDontLogKeyword,
  onShowBanner,
}: SettingsTabProps) {
  const [activeModal, setActiveModal] = useState<
    "none" | "shortcuts" | "microphone" | "languages" | "api_key" | "theme" | "privacy"
  >("none");

  // Shortcut modal state
  const [tempKeyInput, setTempKeyInput] = useState(hotkey);

  // API Key modal state
  const [tempApiKeyInput, setTempApiKeyInput] = useState(apiKey);
  const [showKeySecret, setShowKeySecret] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Privacy modal state
  const [newKeywordInput, setNewKeywordInput] = useState("");

  const cardBg = isDark ? "bg-[#201D19] border-[#38332B]" : "bg-white border-[#E7E3DA]";
  const cardSubtleBg = isDark ? "bg-[#2A2520] border-[#3E3830]" : "bg-[#F7F5F0] border-[#E2DFD9]";
  const textMuted = isDark ? "text-[#A09483]" : "text-[#78716C]";
  const accentTeal = isDark ? "text-[#78A989]" : "text-[#115E59]";
  const accentBg = isDark ? "bg-[#78A989]/15" : "bg-[#115E59]/10";
  const accentBorder = isDark ? "border-[#78A989]" : "border-[#115E59]";
  const buttonPrimary = isDark
    ? "bg-[#78A989] text-[#171512] hover:bg-[#8AB89A]"
    : "bg-[#115E59] text-white hover:bg-[#0D4B47]";

  const selectedLangName =
    LANGUAGE_TIERS.flatMap((t) => t.languages).find((l) => l.code === selectedLang)?.name ||
    selectedLang;

  const handleTestKey = async () => {
    const trimmed = tempApiKeyInput.trim();
    if (!trimmed) {
      setTestResult({ success: false, message: "Please enter an API key first." });
      return;
    }
    setIsTestingKey(true);
    setTestResult(null);
    try {
      const res = await invoke<string>("test_groq_api_key", { apiKey: trimmed });
      setTestResult({ success: true, message: res });
    } catch (err) {
      setTestResult({ success: false, message: String(err) });
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleSaveKey = async () => {
    const trimmed = tempApiKeyInput.trim();
    await onSaveApiKey(trimmed);
    onShowBanner("API key updated in Windows Credential Manager.");
    setActiveModal("none");
  };

  const handleQuit = async () => {
    try {
      await invoke("quit_app");
    } catch (err) {
      console.error("Quit error:", err);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      <div>
        <h2 className="font-serif text-3xl font-semibold tracking-tight">Settings</h2>
        <p className={`text-xs mt-1 ${textMuted}`}>
          Manage hardware microphone input, Whisper accuracy languages, shortcuts, and API configuration.
        </p>
      </div>

      {/* Main Settings Card */}
      <div className={`rounded-2xl border divide-y divide-current/10 ${cardBg}`}>
        {/* Row 1: Global Shortcut */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
              <Keyboard className={`w-5 h-5 ${accentTeal}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Global Shortcut</h3>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                {hotkeyMode === "toggle" ? "Hands-Free Toggle" : "Hold-to-Talk"}:{" "}
                <span className="font-mono font-medium text-current">{hotkey}</span>
                {!hotkeyStatus.registered && hotkeyStatus.error && (
                  <span className="text-red-500 text-[10px] ml-2">({hotkeyStatus.error})</span>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setTempKeyInput(hotkey);
              setActiveModal("shortcuts");
            }}
            className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all whitespace-nowrap ${cardSubtleBg}`}
          >
            Change
          </button>
        </div>

        {/* Row 2: Microphone Input */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
              <Mic className={`w-5 h-5 ${accentTeal}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Microphone</h3>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                {selectedMic ? selectedMic : "Auto-detect (Windows Default Microphone)"}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              onRefreshMics();
              setActiveModal("microphone");
            }}
            className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all whitespace-nowrap ${cardSubtleBg}`}
          >
            Change
          </button>
        </div>

        {/* Row 3: My Languages */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
              <Globe className={`w-5 h-5 ${accentTeal}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold">My Languages</h3>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                {selectedLangName} ({selectedLang}) · Tier 1 High Accuracy
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveModal("languages")}
            className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all whitespace-nowrap ${cardSubtleBg}`}
          >
            Change
          </button>
        </div>

        {/* Row 4: Dictation Activation Mode (Segmented Control) */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold">Dictation Trigger Mode</h3>
            <p className={`text-xs mt-0.5 ${textMuted}`}>
              Choose how the hotkey behaves when speaking.
            </p>
          </div>
          <div
            className={`inline-flex p-1 rounded-xl border self-start sm:self-center ${
              isDark ? "bg-[#29241E] border-[#40382F]" : "bg-[#EDE9DF] border-[#DFD9CD]"
            }`}
          >
            <button
              onClick={() => onSelectHotkeyMode("toggle")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                hotkeyMode === "toggle"
                  ? isDark
                    ? "bg-[#201D19] text-[#F2E9DA] shadow-sm font-semibold"
                    : "bg-white text-[#115E59] shadow-sm font-semibold"
                  : textMuted
              }`}
            >
              Toggle (Press to Speak)
            </button>
            <button
              onClick={() => onSelectHotkeyMode("hold")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                hotkeyMode === "hold"
                  ? isDark
                    ? "bg-[#201D19] text-[#F2E9DA] shadow-sm font-semibold"
                    : "bg-white text-[#115E59] shadow-sm font-semibold"
                  : textMuted
              }`}
            >
              Hold to Talk (Push-to-Talk)
            </button>
          </div>
        </div>

        {/* Row 5: Theme & Startup */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
              <Sliders className={`w-5 h-5 ${accentTeal}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Theme & Startup</h3>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                {theme === "light" ? "Warm Cream" : "Warm Obsidian"} theme ·{" "}
                {autoStart ? "Launch on startup enabled" : "Manual launch"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveModal("theme")}
            className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all whitespace-nowrap ${cardSubtleBg}`}
          >
            Change
          </button>
        </div>

        {/* Row 6: Privacy & Data Storage */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
              <Lock className={`w-5 h-5 ${accentTeal}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Privacy, Retention & Security</h3>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                Retention: {retentionDays > 0 ? `${retentionDays} days` : "Keep forever"} · Window titles:{" "}
                {sendWindowTitle ? "Sent to LLM" : "Hidden (Strict Privacy)"} · Don't-log:{" "}
                {dontLogKeywords.length} sensitive apps
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveModal("privacy")}
            className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all whitespace-nowrap ${cardSubtleBg}`}
          >
            Configure
          </button>
        </div>

        {/* Row 7: Groq API Key & Model */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
              <KeyRound className={`w-5 h-5 ${accentTeal}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Groq API Key (Windows Credential Manager)</h3>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                {apiKey
                  ? `${apiKey.slice(0, 7)}••••••••${apiKey.slice(-4)} · Whisper Large v3 + Llama 3.3 70B`
                  : "Not configured (Required for voice transcription)"}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setTempApiKeyInput(apiKey);
              setTestResult(null);
              setActiveModal("api_key");
            }}
            className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all whitespace-nowrap ${cardSubtleBg}`}
          >
            Configure Key
          </button>
        </div>

        {/* Row 8: Quit Suki */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl border border-red-500/20 bg-red-500/10 flex items-center justify-center flex-shrink-0 text-red-500">
              <Power className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-red-500">Quit Suki</h3>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                Close all windows and completely exit background process and global hotkeys.
              </p>
            </div>
          </div>
          <button
            onClick={handleQuit}
            className="px-4 py-1.5 rounded-xl border text-xs font-medium text-red-500 border-red-500/30 hover:bg-red-500/10 transition-all whitespace-nowrap"
          >
            Quit Suki
          </button>
        </div>
      </div>

      {/* Application Boundaries & Diagnostics */}
      <div className={`p-6 rounded-2xl border flex flex-col gap-3 text-xs ${cardSubtleBg}`}>
        <span className={`text-[10px] uppercase font-mono tracking-wider font-semibold ${textMuted}`}>
          Suki Architectural Guarantees
        </span>
        <ul className={`list-disc list-inside space-y-1 ${textMuted}`}>
          <li>In-memory audio processing (no unencrypted raw WAV files saved to disk)</li>
          <li>Isolated SQLite database strictly located at <code className="font-mono">%APPDATA%\Suki\suki_store.db</code></li>
          <li>Non-activating floating HUD using Win32 <code className="font-mono">WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW</code></li>
          <li>Zero external binary dependencies (no FFmpeg or SoX subprocess spawning)</li>
        </ul>
      </div>

      {/* ----------------------------------------------------------------------- */}
      {/* MODALS */}
      {/* ----------------------------------------------------------------------- */}

      {/* Modal 1: Shortcuts */}
      {activeModal === "shortcuts" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <h3 className="font-serif text-lg font-semibold">Change Global Shortcut</h3>
              <button onClick={() => setActiveModal("none")} className={`p-1 rounded-lg ${textMuted} hover:text-current`}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs">
              <p className={textMuted}>
                Press your desired key combination below (e.g., <code className="font-mono">Control+Shift+Space</code> or <code className="font-mono">Alt+Space</code>).
              </p>
              <input
                type="text"
                value={tempKeyInput}
                onChange={(e) => setTempKeyInput(e.target.value)}
                placeholder="Control+Shift+Space"
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none font-mono ${
                  isDark
                    ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                    : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                }`}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-current/10">
              <button onClick={() => setActiveModal("none")} className={`px-4 py-2 rounded-xl text-xs font-medium border ${cardSubtleBg}`}>
                Cancel
              </button>
              <button
                onClick={() => {
                  onSaveHotkey(tempKeyInput);
                  setActiveModal("none");
                }}
                className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}
              >
                Save Shortcut
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Microphone */}
      {activeModal === "microphone" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <h3 className="font-serif text-lg font-semibold">Select Input Microphone</h3>
              <button onClick={() => setActiveModal("none")} className={`p-1 rounded-lg ${textMuted} hover:text-current`}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
              {availableMics.map((mic) => {
                const isSelected = selectedMic === mic;
                return (
                  <div
                    key={mic}
                    onClick={() => {
                      onSelectMic(mic);
                      setActiveModal("none");
                    }}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all text-xs ${
                      isSelected
                        ? `${accentBorder} ${accentBg} font-semibold ring-1 ring-emerald-500/40`
                        : `${cardSubtleBg} hover:bg-black/5`
                    }`}
                  >
                    <span className="truncate">{mic}</span>
                    {isSelected && <Check className="w-4 h-4 text-emerald-500 flex-shrink-0 ml-2" />}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2 border-t border-current/10">
              <button onClick={() => setActiveModal("none")} className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Languages */}
      {activeModal === "languages" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-lg p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 max-h-[85vh] ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <div>
                <h3 className="font-serif text-lg font-semibold">Select Dictation Language</h3>
                <p className={`text-xs mt-0.5 ${textMuted}`}>
                  Pin language codes directly to Whisper multipart payloads for higher accuracy.
                </p>
              </div>
              <button onClick={() => setActiveModal("none")} className={`p-1 rounded-lg ${textMuted} hover:text-current`}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-5 overflow-y-auto pr-1">
              {LANGUAGE_TIERS.map((tierGroup) => (
                <div key={tierGroup.tier} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-emerald-500">{tierGroup.tier}</span>
                    <span className={`text-[10px] ${textMuted}`}>{tierGroup.description}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {tierGroup.languages.map((lang) => {
                      const isSelected = selectedLang === lang.code;
                      return (
                        <div
                          key={lang.code}
                          onClick={() => {
                            onSelectLanguage(lang.code, lang.name);
                            setActiveModal("none");
                          }}
                          className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all text-xs ${
                            isSelected
                              ? `${accentBorder} ${accentBg} font-semibold ring-1 ring-emerald-500/40`
                              : `${cardSubtleBg} hover:bg-black/5`
                          }`}
                        >
                          <span className="truncate">{lang.name}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 ml-1" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2 border-t border-current/10">
              <button onClick={() => setActiveModal("none")} className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Groq API Key & Test Key */}
      {activeModal === "api_key" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <h3 className="font-serif text-lg font-semibold">Groq API Key</h3>
              <button onClick={() => setActiveModal("none")} className={`p-1 rounded-lg ${textMuted} hover:text-current`}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs">
              <p className={textMuted}>
                Suki uses Groq's LPUs for near-instantaneous transcription (<span className="text-emerald-500 font-medium">Whisper Large v3</span>) and high-speed editing (<span className="text-emerald-500 font-medium">Llama 3.3 70B</span>).
              </p>

              <div>
                <label className="font-semibold block mb-1">Enter your Groq Key (starts with gsk_)</label>
                <div className="relative">
                  <input
                    type={showKeySecret ? "text" : "password"}
                    placeholder="gsk_••••••••••••••••••••••••"
                    value={tempApiKeyInput}
                    onChange={(e) => {
                      setTempApiKeyInput(e.target.value);
                      setTestResult(null);
                    }}
                    className={`w-full pl-3 pr-10 py-2 rounded-xl border text-xs outline-none font-mono ${
                      isDark
                        ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                        : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeySecret((prev) => !prev)}
                    className={`absolute right-3 top-2.5 ${textMuted} hover:text-current`}
                    title={showKeySecret ? "Hide secret" : "Show secret"}
                  >
                    {showKeySecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Test Key Status */}
              {testResult && (
                <div
                  className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                    testResult.success
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600"
                      : "bg-red-500/15 border-red-500/30 text-red-600"
                  }`}
                >
                  {testResult.success ? (
                    <Check className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-500" />
                  ) : (
                    <X className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleTestKey}
                  disabled={isTestingKey || !tempApiKeyInput.trim()}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${cardSubtleBg}`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  {isTestingKey ? "Testing..." : "Test Key"}
                </button>

                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center gap-1.5 underline ${accentTeal}`}
                >
                  Get free key
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-current/10">
              <button onClick={() => setActiveModal("none")} className={`px-4 py-2 rounded-xl text-xs font-medium border ${cardSubtleBg}`}>
                Cancel
              </button>
              <button
                onClick={handleSaveKey}
                className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap ${buttonPrimary}`}
              >
                Save to Windows Credential Manager
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Theme & Startup */}
      {activeModal === "theme" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <h3 className="font-serif text-lg font-semibold">Theme & Startup Configuration</h3>
              <button onClick={() => setActiveModal("none")} className={`p-1 rounded-lg ${textMuted} hover:text-current`}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              <div>
                <label className="font-semibold block mb-1.5">Editorial Theme</label>
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => onSelectTheme("light")}
                    className={`p-4 rounded-xl border flex flex-col gap-2 cursor-pointer transition-all ${
                      theme === "light"
                        ? "border-[#115E59] bg-[#EDE9DF] ring-2 ring-[#115E59]/30"
                        : "bg-[#FAF8F5] border-[#E2DFD9]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#1C1917]">Warm Cream</span>
                      {theme === "light" && <Check className="w-4 h-4 text-[#115E59]" />}
                    </div>
                    <span className="text-[10px] text-[#78716C]">
                      Editorial serif luxury aesthetic
                    </span>
                  </div>

                  <div
                    onClick={() => onSelectTheme("dark")}
                    className={`p-4 rounded-xl border flex flex-col gap-2 cursor-pointer transition-all ${
                      theme === "dark"
                        ? "border-[#78A989] bg-[#29241E] ring-2 ring-[#78A989]/30"
                        : "bg-[#171512] border-[#40382F]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F2E9DA]">Warm Obsidian</span>
                      {theme === "dark" && <Check className="w-4 h-4 text-[#78A989]" />}
                    </div>
                    <span className="text-[10px] text-[#948978]">
                      Deep dark tactile workspace
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1.5">Windows Startup</label>
                <div
                  onClick={onToggleAutoStart}
                  className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer ${cardSubtleBg}`}
                >
                  <div>
                    <span className="font-medium block">Launch on Windows Startup</span>
                    <span className={`text-[10px] block mt-0.5 ${textMuted}`}>
                      Starts Suki silently in the system tray when logging in
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoStart}
                    onChange={() => {}}
                    className="w-4 h-4 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-current/10">
              <button onClick={() => setActiveModal("none")} className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 6: Privacy & Retention */}
      {activeModal === "privacy" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-lg p-6 rounded-2xl border shadow-2xl flex flex-col gap-5 max-h-[85vh] overflow-y-auto ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <div>
                <h3 className="font-serif text-lg font-semibold">Privacy & Data Governance</h3>
                <p className={`text-xs mt-0.5 ${textMuted}`}>
                  Control local SQLite retention, sensitive app filtering, and metadata transmission.
                </p>
              </div>
              <button onClick={() => setActiveModal("none")} className={`p-1 rounded-lg ${textMuted} hover:text-current`}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Retention */}
            <div>
              <label className="font-semibold text-xs block mb-1">Local History Retention</label>
              <p className={`text-[11px] mb-2 ${textMuted}`}>
                Dictations older than the selected threshold are automatically purged from SQLite.
              </p>
              <div className="grid grid-cols-5 gap-1.5 text-xs">
                {[
                  { label: "7 Days", val: 7 },
                  { label: "14 Days", val: 14 },
                  { label: "30 Days", val: 30 },
                  { label: "90 Days", val: 90 },
                  { label: "Forever", val: 0 },
                ].map((item) => (
                  <button
                    key={item.val}
                    onClick={() => onUpdateRetention(item.val)}
                    className={`py-2 px-1 rounded-xl border text-center font-medium transition-all text-[11px] whitespace-nowrap ${
                      retentionDays === item.val
                        ? `${accentBorder} ${accentBg} ring-1 ring-emerald-500/40 font-semibold`
                        : `${cardSubtleBg} hover:bg-black/5`
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Window title sending */}
            <div
              onClick={onToggleSendWindowTitle}
              className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${cardSubtleBg}`}
            >
              <div>
                <span className="font-semibold text-xs block">Send Window Title to AI Model</span>
                <span className={`text-[11px] block mt-0.5 ${textMuted}`}>
                  {sendWindowTitle
                    ? "Active app title (e.g. 'Slack' or 'VS Code') is passed to Groq for tone formatting."
                    : "Strict Privacy: App title is replaced with 'Text Editor' so active window details never leave your PC."}
                </span>
              </div>
              <input
                type="checkbox"
                checked={sendWindowTitle}
                onChange={() => {}}
                className="w-4 h-4 rounded cursor-pointer ml-3 flex-shrink-0"
              />
            </div>

            {/* Sensitive App "Don't-Log" Filter */}
            <div>
              <label className="font-semibold text-xs block mb-1">
                Sensitive Apps "Don't Log" Filter
              </label>
              <p className={`text-[11px] mb-2 ${textMuted}`}>
                When typing inside applications matching these titles, dictations are pasted at cursor but <strong>never saved to SQLite history</strong>.
              </p>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {dontLogKeywords.map((kw) => (
                  <span
                    key={kw}
                    className={`text-xs px-2.5 py-1 rounded-lg border flex items-center gap-1.5 ${cardSubtleBg}`}
                  >
                    <span className="font-mono">{kw}</span>
                    <button
                      onClick={() => onRemoveDontLogKeyword(kw)}
                      className="text-red-500 hover:text-red-700 font-bold ml-1"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="e.g. Bitwarden, Vault, Banking"
                  value={newKeywordInput}
                  onChange={(e) => setNewKeywordInput(e.target.value)}
                  className={`flex-1 px-3 py-2 rounded-xl border text-xs outline-none ${
                    isDark
                      ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                      : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                  }`}
                />
                <button
                  onClick={() => {
                    if (newKeywordInput.trim()) {
                      onAddDontLogKeyword(newKeywordInput.trim());
                      setNewKeywordInput("");
                    }
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1 whitespace-nowrap ${cardSubtleBg}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add App
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-current/10">
              <button onClick={() => setActiveModal("none")} className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
