import { useEffect, useState, useRef, useMemo } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import {
  register,
  unregister,
  unregisterAll,
  ShortcutEvent,
} from "@tauri-apps/plugin-global-shortcut";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import {
  Mic,
  Sparkles,
  Settings,
  Copy,
  Check,
  KeyRound,
  Search,
  ExternalLink,
  Info,
  Keyboard,
  BookOpen,
  Plus,
  X,
  Sliders,
  Trash2,
  BarChart3,
  Download,
  Scissors,
  Star,
  FileText,
  Activity,
  Flame,
  Globe,
  Sun,
  Moon,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowRight,
  MessageSquare,
  Mail,
  Briefcase,
  Laptop,
} from "lucide-react";
import SukiLogo from "./SukiLogo";

export interface DictationEntry {
  id: number;
  timestamp: string;
  raw_text: string;
  polished_text: string;
  active_app: string;
  duration_sec: number;
  word_count: number;
}

export interface DailyDigestJson {
  headline: string;
  work_by_app: Array<{
    app: string;
    highlights: string[];
  }>;
  action_items: Array<{
    task: string;
    context: string;
    priority: "High" | "Medium" | "Low" | string;
  }>;
  coaching_tip: {
    observation: string;
    tip: string;
    clarity_score: number;
  };
}

export interface ToneProfileRule {
  id: string;
  name: string;
  keywords: string[];
  prompt_rule: string;
}

export interface SnippetItem {
  id: string;
  trigger: string;
  replacement: string;
}

export const DEFAULT_TONE_PROFILES: ToneProfileRule[] = [
  {
    id: "code",
    name: "Code & Terminal Mode",
    keywords: ["Visual Studio Code", "Cursor", "PowerShell", "Ubuntu", "WSL", "GitHub"],
    prompt_rule:
      "Preserve technical terms, camelCase/snake_case identifiers, and CLI commands accurately. Do not auto-capitalize CLI flags or code snippets.",
  },
  {
    id: "pro",
    name: "Professional & Academic",
    keywords: ["Gmail", "Outlook", "Slack", "Teams", "Notion", "Docs", "LinkedIn"],
    prompt_rule:
      "Use crisp, well-structured professional grammar, proper capitalization, and clean bullet points if multiple items are listed.",
  },
  {
    id: "casual",
    name: "Casual Chat Mode",
    keywords: ["WhatsApp", "Discord", "Telegram", "Instagram"],
    prompt_rule:
      "Keep the tone warm, conversational, and natural. Avoid overly stiff corporate phrasing or unnecessary trailing periods on short one-liners.",
  },
];

export function normalizeShortcut(keyStr: string): string {
  let s = (keyStr || "").trim();
  s = s.replace(/CommandOrControl/gi, "Control");
  s = s.replace(/Ctrl/gi, "Control");
  s = s.replace(/Cmd/gi, "Super");
  s = s.replace(/Win/gi, "Super");
  return s || "Control+Shift+Space";
}

const DEFAULT_DICTIONARY_WORDS = [
  "Vaibhav Verma",
  "Plaksha University",
  "EkagraAI",
  "ConfAI '26",
  "Suki-Win",
  "Tauri",
  "Supabase",
  "PyTorch",
  "FastAPI",
  "TypeScript",
  "TailwindCSS",
  "Next.js",
];

const DEFAULT_SNIPPETS: SnippetItem[] = [
  {
    id: "snip_1",
    trigger: "my linkedin",
    replacement: "https://www.linkedin.com/in/vaibhavverma",
  },
  {
    id: "snip_2",
    trigger: "rewrite prompt",
    replacement:
      "Please rewrite the following text for maximum clarity, punchy pacing, and concise professional tone:",
  },
  {
    id: "snip_3",
    trigger: "meeting intro",
    replacement:
      "Thanks for taking the time to connect today! Here is a brief recap of our agenda and key outcomes:",
  },
  {
    id: "snip_4",
    trigger: "my email",
    replacement: "vaibhav@example.com",
  },
];

const SUGGESTED_VOCAB = [
  "PostgreSQL",
  "Kubernetes",
  "GraphQL",
  "OAuth2",
  "WebAssembly",
  "Redis",
  "Datadog",
  "Groq",
  "Whisper",
  "Llama",
  "Docker",
  "Vite",
];

export const LANGUAGE_TIERS = [
  {
    tier: "Tier 1: High Accuracy",
    description: "Whisper native near-flawless recognition (<4% WER)",
    color: "emerald",
    languages: [
      { code: "en", name: "English (US / Global)" },
      { code: "hi", name: "Hindi (हिन्दी)" },
      { code: "auto", name: "Hinglish (Auto-detect)" },
      { code: "es", name: "Spanish (Español)" },
      { code: "fr", name: "French (Français)" },
      { code: "de", name: "German (Deutsch)" },
      { code: "ja", name: "Japanese (日本語)" },
      { code: "it", name: "Italian (Italiano)" },
      { code: "pt", name: "Portuguese (Português)" },
    ],
  },
  {
    tier: "Tier 2: Good Accuracy",
    description: "Strong recognition with automatic punctuation (<10% WER)",
    color: "amber",
    languages: [
      { code: "pa", name: "Punjabi (ਪੰਜਾਬੀ)" },
      { code: "bn", name: "Bengali (বাংলা)" },
      { code: "ta", name: "Tamil (தமிழ்)" },
      { code: "te", name: "Telugu (తెలుగు)" },
      { code: "mr", name: "Marathi (मराठी)" },
      { code: "ko", name: "Korean (한국어)" },
      { code: "zh", name: "Chinese (中文)" },
      { code: "ar", name: "Arabic (العربية)" },
      { code: "ru", name: "Russian (Русский)" },
      { code: "nl", name: "Dutch (Nederlands)" },
    ],
  },
  {
    tier: "Tier 3: Experimental",
    description: "LLM-assisted phonetic correction (<18% WER)",
    color: "terracotta",
    languages: [
      { code: "gu", name: "Gujarati (ગુજરાતી)" },
      { code: "kn", name: "Kannada (ಕನ್ನಡ)" },
      { code: "ml", name: "Malayalam (മലയാളം)" },
      { code: "ur", name: "Urdu (اردو)" },
      { code: "sa", name: "Sanskrit (संस्कृतम्)" },
      { code: "tr", name: "Turkish (Türkçe)" },
      { code: "vi", name: "Vietnamese (Tiếng Việt)" },
    ],
  },
];

export default function Dashboard() {
  // Navigation Tabs: 'dictation' | 'insights' | 'dictionary' | 'snippets' | 'style' | 'transforms' | 'settings'
  const [activeTab, setActiveTab] = useState<
    "dictation" | "insights" | "dictionary" | "snippets" | "style" | "transforms" | "settings"
  >("insights");

  // Insights Sub-tabs: 'usage' | 'voice'
  const [insightsSubTab, setInsightsSubTab] = useState<"usage" | "voice">("usage");

  // Style Sub-tabs: 'personal' | 'work' | 'email' | 'other' | 'cleanup'
  const [styleSubTab, setStyleSubTab] = useState<
    "personal" | "work" | "email" | "other" | "cleanup"
  >("personal");

  // Theme: Warm Cream ('light') vs Warm Obsidian ('dark')
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return (localStorage.getItem("suki_theme") as "light" | "dark") || "light";
  });

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("suki_theme", next);
  };

  // State: Dictation entries & search
  const [entries, setEntries] = useState<DictationEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [dictationViewVerbatim, setDictationViewVerbatim] = useState<Record<number, boolean>>({});

  // State: API Key (stored in Windows Credential Manager via keyring crate, never in localStorage)
  const [apiKey, setApiKey] = useState<string>("");

  // State: Privacy & Retention (PR 4)
  const [retentionDays, setRetentionDays] = useState<number>(() => {
    return Number(localStorage.getItem("suki_retention_days")) || 30;
  });
  const [sendWindowTitle, setSendWindowTitle] = useState<boolean>(() => {
    const saved = localStorage.getItem("suki_send_window_title");
    return saved !== null ? saved === "true" : true;
  });
  const [dontLogKeywords, setDontLogKeywords] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("suki_dont_log_keywords");
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [
      "1Password",
      "Bitwarden",
      "KeePass",
      "LastPass",
      "Dashlane",
      "Bank",
      "Chase",
      "PayPal",
      "Vault",
    ];
  });
  const [newDontLogInput, setNewDontLogInput] = useState<string>("");

  // State: Hotkey & Mode
  const [hotkey, setHotkey] = useState<string>(() => {
    const saved = localStorage.getItem("suki_hotkey");
    if (!saved || saved.toLowerCase().includes("commandorcontrol")) {
      const defaultKey = "Control+Shift+Space";
      localStorage.setItem("suki_hotkey", defaultKey);
      return defaultKey;
    }
    return normalizeShortcut(saved);
  });
  const [hotkeyMode, setHotkeyMode] = useState<"toggle" | "hold">(
    () => (localStorage.getItem("suki_hotkey_mode") as "toggle" | "hold") || "toggle"
  );
  const [hotkeyStatus, setHotkeyStatus] = useState<{
    registered: boolean;
    error?: string;
  }>({ registered: false });
  const [isRecordingShortcut, setIsRecordingShortcut] = useState<boolean>(false);
  const [autoStart, setAutoStart] = useState<boolean>(false);

  // Hardware Audio Devices State
  const [availableMics, setAvailableMics] = useState<string[]>([]);
  const [selectedMic, setSelectedMic] = useState<string>(
    () => localStorage.getItem("suki_selected_mic") || ""
  );

  // Language State
  const [selectedLang, setSelectedLang] = useState<string>(
    () => localStorage.getItem("suki_selected_lang") || "en"
  );

  // Cleanup Level State: 'none' | 'light' | 'medium'
  const [cleanupLevel, setCleanupLevel] = useState<"none" | "light" | "medium">(
    () => (localStorage.getItem("suki_cleanup_level") as "none" | "light" | "medium") || "light"
  );

  // Style Presets State
  const [stylePresetPersonal, setStylePresetPersonal] = useState<"formal" | "casual" | "very_casual">(
    () => (localStorage.getItem("suki_style_preset_personal") as "formal" | "casual" | "very_casual") || "casual"
  );
  const [stylePresetWork, setStylePresetWork] = useState<"formal" | "casual" | "excited">(
    () => (localStorage.getItem("suki_style_preset_work") as "formal" | "casual" | "excited") || "casual"
  );
  const [stylePresetEmail, setStylePresetEmail] = useState<"formal" | "casual" | "excited">(
    () => (localStorage.getItem("suki_style_preset_email") as "formal" | "casual" | "excited") || "formal"
  );

  // Active default style preset sent to backend
  const activeStylePreset = useMemo(() => {
    if (styleSubTab === "personal") return stylePresetPersonal;
    if (styleSubTab === "work") return stylePresetWork;
    if (styleSubTab === "email") return stylePresetEmail;
    return "casual";
  }, [styleSubTab, stylePresetPersonal, stylePresetWork, stylePresetEmail]);

  // Transforms State: 'standard' | 'polish' | 'prompt_engineer'
  const [transformMode, setTransformMode] = useState<"standard" | "polish" | "prompt_engineer">(
    () =>
      (localStorage.getItem("suki_transform_mode") as
        | "standard"
        | "polish"
        | "prompt_engineer") || "standard"
  );

  // Transform Sandbox State
  const [sandboxInput, setSandboxInput] = useState<string>(
    "um so basically we need to like optimize the database query latency because right now queries take over 3 seconds and users are noticing it"
  );
  const [sandboxOutput, setSandboxOutput] = useState<string>("");
  const [isTransforming, setIsTransforming] = useState<boolean>(false);
  const [copiedSandbox, setCopiedSandbox] = useState<boolean>(false);

  // Dictionary Words State
  const [dictionaryWords, setDictionaryWords] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("suki_dictionary_words");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const legacy = localStorage.getItem("suki_custom_vocab");
      if (legacy) {
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return DEFAULT_DICTIONARY_WORDS;
  });
  const [newWordInput, setNewWordInput] = useState<string>("");
  const [dictSearchQuery, setDictSearchQuery] = useState<string>("");

  // Snippets State
  const [snippets, setSnippets] = useState<SnippetItem[]>(() => {
    try {
      const saved = localStorage.getItem("suki_snippets");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return DEFAULT_SNIPPETS;
  });
  const [snippetSearchQuery, setSnippetSearchQuery] = useState<string>("");
  const [showAddSnippetModal, setShowAddSnippetModal] = useState<boolean>(false);
  const [newSnippetTrigger, setNewSnippetTrigger] = useState<string>("");
  const [newSnippetReplacement, setNewSnippetReplacement] = useState<string>("");

  // Settings Modals State
  const [activeSettingsModal, setActiveSettingsModal] = useState<
    "none" | "shortcuts" | "microphone" | "languages" | "api_key" | "theme" | "privacy"
  >("none");
  const [tempApiKeyInput, setTempApiKeyInput] = useState<string>("");
  const [showKeySecret, setShowKeySecret] = useState<boolean>(false);

  // Load API key securely from Windows Credential Manager on mount
  useEffect(() => {
    invoke<string>("get_api_key")
      .then((key) => {
        if (key && key.trim()) {
          setApiKey(key.trim());
          setTempApiKeyInput(key.trim());
        } else {
          // Migrate any existing plaintext key from localStorage into Windows Credential Manager
          const legacy = localStorage.getItem("suki_groq_api_key");
          if (legacy && legacy.trim()) {
            const trimmed = legacy.trim();
            setApiKey(trimmed);
            setTempApiKeyInput(trimmed);
            invoke("set_api_key", { key: trimmed }).catch(console.error);
            localStorage.removeItem("suki_groq_api_key");
          }
        }
      })
      .catch((err) => console.warn("Failed to fetch secure API key:", err));

    // Execute retention cleanup on mount
    const days = Number(localStorage.getItem("suki_retention_days")) || 30;
    if (days > 0) {
      invoke<number>("clean_old_dictations", { retentionDays: days }).catch(() => {});
    }
  }, []);

  const handleDeleteDictation = async (id: number) => {
    try {
      await invoke("delete_dictation", { id });
      setEntries((prev) => prev.filter((e) => e.id !== id));
      setStatusBanner("Dictation entry deleted.");
      setTimeout(() => setStatusBanner(null), 3000);
    } catch (err) {
      console.error("Failed to delete dictation:", err);
      setStatusBanner(`Failed to delete entry: ${String(err)}`);
    }
  };

  const handleClearAllDictations = async () => {
    if (!window.confirm("Are you sure you want to permanently delete all dictation history?")) {
      return;
    }
    try {
      await invoke("clear_all_dictations");
      setEntries([]);
      setStatusBanner("All dictation history cleared.");
      setTimeout(() => setStatusBanner(null), 3000);
    } catch (err) {
      console.error("Failed to clear history:", err);
      setStatusBanner(`Failed to clear history: ${String(err)}`);
    }
  };

  const handleUpdateRetention = async (days: number) => {
    setRetentionDays(days);
    localStorage.setItem("suki_retention_days", String(days));
    try {
      const purged = await invoke<number>("clean_old_dictations", { retentionDays: days });
      if (purged > 0) {
        setStatusBanner(`Cleaned ${purged} old entries per ${days}-day retention policy.`);
        fetchHistory();
      }
    } catch (err) {
      console.error("Retention cleanup error:", err);
    }
  };

  const handleToggleSendWindowTitle = () => {
    const next = !sendWindowTitle;
    setSendWindowTitle(next);
    localStorage.setItem("suki_send_window_title", String(next));
  };

  const addDontLogKeyword = (kw: string) => {
    const trimmed = kw.trim();
    if (!trimmed || dontLogKeywords.map((k) => k.toLowerCase()).includes(trimmed.toLowerCase())) return;
    const updated = [...dontLogKeywords, trimmed];
    setDontLogKeywords(updated);
    localStorage.setItem("suki_dont_log_keywords", JSON.stringify(updated));
    setNewDontLogInput("");
  };

  const removeDontLogKeyword = (kwToRemove: string) => {
    const updated = dontLogKeywords.filter((k) => k.toLowerCase() !== kwToRemove.toLowerCase());
    setDontLogKeywords(updated);
    localStorage.setItem("suki_dont_log_keywords", JSON.stringify(updated));
  };

  // Sync dictionary & snippets to localStorage and combined vocab string
  const syncVocabStores = (newWords: string[], newSnips: SnippetItem[]) => {
    setDictionaryWords(newWords);
    setSnippets(newSnips);
    localStorage.setItem("suki_dictionary_words", JSON.stringify(newWords));
    localStorage.setItem("suki_snippets", JSON.stringify(newSnips));

    // Combine for Whisper prompt & LLM instructions
    const combined = [
      ...newWords,
      ...newSnips.map((s) => `${s.trigger} -> ${s.replacement}`),
    ];
    localStorage.setItem("suki_custom_vocab", JSON.stringify(combined));
  };

  const addDictionaryWord = (word: string) => {
    const trimmed = word.trim();
    if (!trimmed || dictionaryWords.includes(trimmed)) return;
    const updated = [...dictionaryWords, trimmed];
    syncVocabStores(updated, snippets);
    setNewWordInput("");
  };

  const removeDictionaryWord = (wordToRemove: string) => {
    const updated = dictionaryWords.filter((w) => w !== wordToRemove);
    syncVocabStores(updated, snippets);
  };

  const addSnippet = () => {
    const trigger = newSnippetTrigger.trim();
    const replacement = newSnippetReplacement.trim();
    if (!trigger || !replacement) return;
    const newSnip: SnippetItem = {
      id: "snip_" + Date.now(),
      trigger,
      replacement,
    };
    const updated = [...snippets, newSnip];
    syncVocabStores(dictionaryWords, updated);
    setNewSnippetTrigger("");
    setNewSnippetReplacement("");
    setShowAddSnippetModal(false);
  };

  const removeSnippet = (idToRemove: string) => {
    const updated = snippets.filter((s) => s.id !== idToRemove);
    syncVocabStores(dictionaryWords, updated);
  };

  // Audio & Dictation state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // AI Daily Digest State
  const [digestMarkdown, setDigestMarkdown] = useState<string>("");
  const [digestJson, setDigestJson] = useState<DailyDigestJson | null>(() => {
    try {
      const cached = localStorage.getItem("suki_cached_digest_json");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === "object" && parsed.headline) {
          return parsed;
        }
      }
    } catch (_) {}
    return null;
  });
  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem("suki_completed_action_items");
      return saved ? JSON.parse(saved) : {};
    } catch (_) {
      return {};
    }
  });
  const [isGeneratingDigest, setIsGeneratingDigest] = useState<boolean>(false);

  const toggleTaskCompleted = (taskId: string) => {
    setCompletedTasks((prev) => {
      const updated = { ...prev, [taskId]: !prev[taskId] };
      localStorage.setItem("suki_completed_action_items", JSON.stringify(updated));
      return updated;
    });
  };

  // Tone profiles (preserved for power users)
  const [toneProfiles] = useState<ToneProfileRule[]>(() => {
    try {
      const saved = localStorage.getItem("suki_tone_profiles");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return DEFAULT_TONE_PROFILES;
  });

  const recordingRef = useRef<boolean>(false);
  const apiKeyRef = useRef<string>(apiKey);
  const hotkeyModeRef = useRef<"toggle" | "hold">(hotkeyMode);
  const selectedMicRef = useRef<string>(selectedMic);
  const selectedLangRef = useRef<string>(selectedLang);
  const cleanupLevelRef = useRef<string>(cleanupLevel);
  const activeStylePresetRef = useRef<string>(activeStylePreset);
  const transformModeRef = useRef<string>(transformMode);
  const sendWindowTitleRef = useRef<boolean>(sendWindowTitle);
  const dontLogKeywordsRef = useRef<string[]>(dontLogKeywords);

  apiKeyRef.current = apiKey;
  hotkeyModeRef.current = hotkeyMode;
  selectedMicRef.current = selectedMic;
  selectedLangRef.current = selectedLang;
  cleanupLevelRef.current = cleanupLevel;
  activeStylePresetRef.current = activeStylePreset;
  transformModeRef.current = transformMode;
  sendWindowTitleRef.current = sendWindowTitle;
  dontLogKeywordsRef.current = dontLogKeywords;

  // Autostart status on mount
  useEffect(() => {
    isEnabled()
      .then((enabled) => setAutoStart(enabled))
      .catch((err) => console.warn("Autostart check failed:", err));
  }, []);

  const handleToggleAutoStart = async () => {
    try {
      if (autoStart) {
        await disable();
        setAutoStart(false);
      } else {
        await enable();
        setAutoStart(true);
      }
    } catch (err) {
      console.error("Failed to toggle Windows autostart:", err);
    }
  };

  // Enumerate input devices from Rust backend
  const refreshInputDevices = async () => {
    try {
      const devices = await invoke<string[]>("list_input_devices");
      setAvailableMics(devices);
    } catch (err) {
      console.warn("Failed to enumerate input devices:", err);
    }
  };

  useEffect(() => {
    refreshInputDevices();
  }, []);

  const fetchHistory = async () => {
    try {
      const data = await invoke<DictationEntry[]>("get_recent_dictations");
      setEntries(data);
    } catch (err) {
      console.error("Failed to load history:", err);
    }
  };

  // Sync API key to Rust backend store on mount and change
  useEffect(() => {
    if (apiKey) {
      invoke("set_api_key", { key: apiKey }).catch((err) =>
        console.error("Failed to sync API key to backend:", err)
      );
    }
  }, [apiKey]);

  // Initial history fetch and listen for dictation-added / hud-state events
  useEffect(() => {
    fetchHistory();

    const unlistenDictationPromise = listen("dictation-added", () => {
      fetchHistory();
      recordingRef.current = false;
      setIsRecording(false);
    });

    const unlistenHudPromise = listen<{ mode: string; message?: string }>("hud-state", (event) => {
      if (event.payload.mode === "recording") {
        recordingRef.current = true;
        setIsRecording(true);
      } else if (event.payload.mode === "idle" || event.payload.mode === "error") {
        recordingRef.current = false;
        setIsRecording(false);
        if (event.payload.mode === "error" && event.payload.message) {
          setStatusBanner(event.payload.message);
        }
      }
    });

    const unlistenWarningPromise = listen<{ message: string }>("hud-warning", (event) => {
      setStatusBanner(event.payload.message);
    });

    return () => {
      unlistenDictationPromise.then((fn) => fn());
      unlistenHudPromise.then((fn) => fn());
      unlistenWarningPromise.then((fn) => fn());
    };
  }, []);

  // Register Global Hotkey
  useEffect(() => {
    let isMounted = true;

    const registerEscapeShortcut = async () => {
      try {
        await register("Escape", async (escEvent: ShortcutEvent) => {
          if (escEvent.state === "Pressed" && recordingRef.current) {
            console.log("Global Escape pressed: discarding recording");
            recordingRef.current = false;
            setIsRecording(false);
            try {
              await invoke("cancel_recording");
              await emit("hud-state", { mode: "idle" });
              await unregister("Escape");
            } catch (err) {
              console.error("Failed to cancel on Escape:", err);
            }
          }
        });
      } catch (_) {}
    };

    const unregisterEscapeShortcut = async () => {
      try {
        await unregister("Escape");
      } catch (_) {}
    };

    const setupShortcut = async () => {
      try {
        await unregisterAll();
        const cleanKey = normalizeShortcut(hotkey);
        await register(cleanKey, async (event: ShortcutEvent) => {
          if (!isMounted) return;

          const mode = hotkeyModeRef.current;

          if (mode === "toggle") {
            if (event.state === "Pressed") {
              if (!recordingRef.current) {
                // 1st press = Start Recording
                if (!apiKeyRef.current) {
                  setStatusBanner("Please add your Groq API key in Settings first.");
                  setActiveTab("settings");
                  setActiveSettingsModal("api_key");
                  return;
                }
                recordingRef.current = true;
                setIsRecording(true);
                await emit("hud-state", { mode: "recording" });
                try {
                  await invoke("start_recording", {
                    deviceName: selectedMicRef.current || null,
                  });
                  await registerEscapeShortcut();
                } catch (err) {
                  console.error("Audio capture start error:", err);
                  recordingRef.current = false;
                  setIsRecording(false);
                  setStatusBanner(`Audio start error: ${String(err)}`);
                  await unregisterEscapeShortcut();
                }
              } else {
                // 2nd press = Keep (transcribe + paste)
                recordingRef.current = false;
                setIsRecording(false);
                await unregisterEscapeShortcut();
                await emit("hud-state", { mode: "processing" });
                try {
                  await invoke<DictationEntry>("stop_and_transcribe", {
                    apiKey: apiKeyRef.current,
                    customVocab: localStorage.getItem("suki_custom_vocab") || "",
                    toneRules: toneProfiles,
                    language: selectedLangRef.current || null,
                    cleanupLevel: cleanupLevelRef.current || "light",
                    stylePreset: activeStylePresetRef.current || "casual",
                    transformMode: transformModeRef.current || "standard",
                    dontLogKeywords: dontLogKeywordsRef.current,
                    sendWindowTitle: sendWindowTitleRef.current,
                  });
                  await fetchHistory();
                  setStatusBanner(null);
                } catch (err) {
                  console.error("Transcription failed:", err);
                  await emit("hud-state", { mode: "error" });
                  setStatusBanner(`Transcription error: ${String(err)}`);
                }
              }
            }
          } else {
            // Push-to-talk hold mode: Press = start, Release = Keep (transcribe + paste)
            if (event.state === "Pressed" && !recordingRef.current) {
              if (!apiKeyRef.current) {
                setStatusBanner("Please add your Groq API key in Settings first.");
                setActiveTab("settings");
                setActiveSettingsModal("api_key");
                return;
              }
              recordingRef.current = true;
              setIsRecording(true);
              await emit("hud-state", { mode: "recording" });
              try {
                await invoke("start_recording", {
                  deviceName: selectedMicRef.current || null,
                });
                await registerEscapeShortcut();
              } catch (err) {
                console.error("Audio capture start error:", err);
                recordingRef.current = false;
                setIsRecording(false);
                setStatusBanner(`Audio start error: ${String(err)}`);
                await unregisterEscapeShortcut();
              }
            } else if (event.state === "Released" && recordingRef.current) {
              recordingRef.current = false;
              setIsRecording(false);
              await unregisterEscapeShortcut();
              await emit("hud-state", { mode: "processing" });
              try {
                await invoke<DictationEntry>("stop_and_transcribe", {
                  apiKey: apiKeyRef.current,
                  customVocab: localStorage.getItem("suki_custom_vocab") || "",
                  toneRules: toneProfiles,
                  language: selectedLangRef.current || null,
                  cleanupLevel: cleanupLevelRef.current || "light",
                  stylePreset: activeStylePresetRef.current || "casual",
                  transformMode: transformModeRef.current || "standard",
                  dontLogKeywords: dontLogKeywordsRef.current,
                  sendWindowTitle: sendWindowTitleRef.current,
                });
                await fetchHistory();
                setStatusBanner(null);
              } catch (err) {
                console.error("Transcription failed:", err);
                await emit("hud-state", { mode: "error" });
                setStatusBanner(`Transcription error: ${String(err)}`);
              }
            }
          }
        });
        if (isMounted) {
          setHotkeyStatus({ registered: true });
        }
      } catch (err) {
        console.warn("Global shortcut registration failed:", err);
        if (isMounted) {
          setHotkeyStatus({ registered: false, error: String(err) });
        }
      }
    };

    // Global Esc listener fallback in window
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.key === "Escape" && recordingRef.current) {
        e.preventDefault();
        recordingRef.current = false;
        setIsRecording(false);
        await unregisterEscapeShortcut();
        try {
          await invoke("cancel_recording");
          await emit("hud-state", { mode: "idle" });
        } catch (err) {
          console.error("Discard on Escape failed:", err);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    setupShortcut();
    return () => {
      isMounted = false;
      window.removeEventListener("keydown", handleKeyDown);
      unregisterAll().catch(() => {});
    };
  }, [hotkey, hotkeyMode, toneProfiles]);

  // Keydown listener for shortcut recording in Settings
  useEffect(() => {
    if (!isRecordingShortcut) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === "Escape") {
        setIsRecordingShortcut(false);
        return;
      }

      const modifiers: string[] = [];
      if (e.ctrlKey) modifiers.push("Control");
      if (e.altKey) modifiers.push("Alt");
      if (e.shiftKey) modifiers.push("Shift");
      if (e.metaKey) modifiers.push("Super");

      let key = e.key;
      if (["Control", "Alt", "Shift", "Meta"].includes(key)) {
        return;
      }

      if (key === " ") key = "Space";
      else if (key.length === 1) key = key.toUpperCase();

      const combination = [...modifiers, key].join("+");
      const normalized = normalizeShortcut(combination);
      setHotkey(normalized);
      localStorage.setItem("suki_hotkey", normalized);
      setIsRecordingShortcut(false);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isRecordingShortcut]);

  // Toggle manual test dictation
  const toggleManualDictation = async () => {
    if (!apiKey) {
      setStatusBanner("Enter your Groq API key in Settings first.");
      setActiveTab("settings");
      setActiveSettingsModal("api_key");
      return;
    }

    if (!isRecording) {
      recordingRef.current = true;
      setIsRecording(true);
      await emit("hud-state", { mode: "recording" });
      try {
        await invoke("start_recording", {
          deviceName: selectedMic || null,
        });
      } catch (err) {
        recordingRef.current = false;
        setIsRecording(false);
        setStatusBanner(String(err));
      }
    } else {
      recordingRef.current = false;
      setIsRecording(false);
      await emit("hud-state", { mode: "processing" });
      try {
        await invoke("stop_and_transcribe", {
          apiKey,
          customVocab: localStorage.getItem("suki_custom_vocab") || "",
          toneRules: toneProfiles,
          language: selectedLang || null,
          cleanupLevel,
          stylePreset: activeStylePreset,
          transformMode,
          dontLogKeywords: dontLogKeywordsRef.current,
          sendWindowTitle: sendWindowTitleRef.current,
        });
        await fetchHistory();
        setStatusBanner(null);
      } catch (err) {
        setStatusBanner(String(err));
      }
    }
  };

  // Run transform in sandbox
  const handleRunSandboxTransform = async (mode: "polish" | "prompt_engineer") => {
    if (!apiKey) {
      setStatusBanner("Enter your Groq API key in Settings first.");
      setActiveTab("settings");
      setActiveSettingsModal("api_key");
      return;
    }
    if (!sandboxInput.trim()) return;

    setIsTransforming(true);
    try {
      const res = await invoke<string>("run_text_transform", {
        apiKey,
        text: sandboxInput,
        mode,
      });
      setSandboxOutput(res);
    } catch (err) {
      setStatusBanner(`Transform error: ${String(err)}`);
    } finally {
      setIsTransforming(false);
    }
  };

  // Daily Digest generation
  const handleGenerateDigest = async () => {
    if (!apiKey) {
      setStatusBanner("Enter your Groq API key in Settings first.");
      setActiveTab("settings");
      setActiveSettingsModal("api_key");
      return;
    }
    if (entries.length === 0) {
      setStatusBanner("No dictation entries to summarize yet. Dictate a few thoughts first!");
      return;
    }

    setIsGeneratingDigest(true);
    setStatusBanner(null);
    try {
      const joinedLogs = entries
        .slice(0, 50)
        .map(
          (e) =>
            `[${e.timestamp}] (App: ${e.active_app || "Desktop"}): ${e.polished_text}`
        )
        .join("\n");

      const summary = await invoke<string>("generate_daily_digest_cmd", {
        apiKey,
        joinedLogs,
      });

      try {
        const parsed = JSON.parse(summary);
        if (parsed && typeof parsed === "object" && (parsed.headline || parsed.work_by_app)) {
          setDigestJson(parsed as DailyDigestJson);
          setDigestMarkdown("");
          localStorage.setItem("suki_cached_digest_json", summary);
        } else {
          setDigestJson(null);
          setDigestMarkdown(summary);
        }
      } catch {
        setDigestJson(null);
        setDigestMarkdown(summary);
      }
    } catch (err) {
      setDigestMarkdown(`Failed to generate summary: ${String(err)}`);
      setStatusBanner(`Digest generation failed: ${String(err)}`);
    } finally {
      setIsGeneratingDigest(false);
    }
  };

  const handleExportMarkdown = () => {
    let md = `# Suki Voice Intelligence & Daily Digest\nGenerated: ${new Date().toLocaleString()}\n\n`;
    md += `## 🎙️ Speaking Analytics\n`;
    md += `- **Today's Words:** ${analytics.todayWords} (${analytics.todaySessions} sessions)\n`;
    md += `- **7-Day Words:** ${analytics.weekWords} (Daily average: ${analytics.weekDailyAvg})\n`;
    md += `- **Speaking Cadence:** ${analytics.avgWpm} WPM (Peak: ${analytics.peakWpm} WPM)\n`;
    md += `- **Words Corrected by Suki:** ${analytics.totalTrimmedWords} words\n\n`;

    if (digestJson) {
      md += `## 📋 Executive Summary\n${digestJson.headline}\n\n`;
      if (digestJson.work_by_app?.length > 0) {
        md += `## 💻 Work Accomplished by App\n`;
        for (const w of digestJson.work_by_app) {
          md += `### ${w.app}\n`;
          for (const h of w.highlights) {
            md += `- ${h}\n`;
          }
        }
        md += `\n`;
      }
      if (digestJson.action_items?.length > 0) {
        md += `## ✅ Action Items\n`;
        for (const a of digestJson.action_items) {
          const key = `${a.task}-${a.context}`;
          const done = completedTasks[key] ? "[x]" : "[ ]";
          md += `- ${done} **[${a.priority}]** ${a.task} _(${a.context})_\n`;
        }
        md += `\n`;
      }
      if (digestJson.coaching_tip) {
        md += `## 🎯 Speaking Coach (${digestJson.coaching_tip.clarity_score}/5 Stars)\n`;
        md += `- **Observation:** ${digestJson.coaching_tip.observation}\n`;
        md += `- **Recommendation:** ${digestJson.coaching_tip.tip}\n\n`;
      }
    } else if (digestMarkdown) {
      md += `## 📝 Summary Notes\n${digestMarkdown}\n\n`;
    }

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `suki-digest-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    let csv = "ID,Timestamp,Active App,Duration (s),Word Count,Polished Text,Raw Text\n";
    for (const e of entries) {
      const cleanApp = `"${(e.active_app || "").replace(/"/g, '""')}"`;
      const cleanPolished = `"${(e.polished_text || "").replace(/"/g, '""')}"`;
      const cleanRaw = `"${(e.raw_text || "").replace(/"/g, '""')}"`;
      csv += `${e.id},"${e.timestamp}",${cleanApp},${e.duration_sec},${e.word_count},${cleanPolished},${cleanRaw}\n`;
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `suki-dictations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyText = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Filtered dictation entries
  const filteredEntries = useMemo(() => {
    if (!searchQuery.trim()) return entries;
    const q = searchQuery.toLowerCase();
    return entries.filter(
      (e) =>
        e.polished_text.toLowerCase().includes(q) ||
        e.raw_text.toLowerCase().includes(q) ||
        (e.active_app && e.active_app.toLowerCase().includes(q))
    );
  }, [entries, searchQuery]);

  const totalWords = useMemo(
    () => entries.reduce((acc, item) => acc + item.word_count, 0),
    [entries]
  );

  // Advanced Analytics & Heatmap calculation
  const analytics = useMemo(() => {
    const parseTimestamp = (ts: string): Date => {
      if (!ts || ts === "Just now") return new Date();
      const normalized = ts.includes("T") ? ts : ts.replace(" ", "T") + (ts.endsWith("Z") ? "" : "Z");
      const parsed = new Date(normalized);
      return isNaN(parsed.getTime()) ? new Date(ts) : parsed;
    };

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = startOfToday - 29 * 24 * 60 * 60 * 1000;

    let todayWords = 0;
    let todaySessions = 0;
    let todaySeconds = 0;

    let weekWords = 0;
    let weekSessions = 0;

    let monthWords = 0;
    let monthSeconds = 0;
    let monthSessions = 0;

    let peakWpm = 0;
    let totalTrimmedWords = 0;

    const dayBars: { dateStr: string; dayLabel: string; words: number; sessions: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startOfToday - i * 24 * 60 * 60 * 1000);
      const dayLabel = i === 0 ? "Today" : d.toLocaleDateString(undefined, { weekday: "short" });
      const dateStr = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      dayBars.push({ dateStr, dayLabel, words: 0, sessions: 0 });
    }

    // App categories mapping
    const appCategories: Record<string, { label: string; count: number; words: number }> = {
      ide: { label: "AI Prompts / IDE", count: 0, words: 0 },
      personal: { label: "Personal Messages", count: 0, words: 0 },
      email: { label: "Emails", count: 0, words: 0 },
      work: { label: "Work Messages", count: 0, words: 0 },
      docs: { label: "Documents", count: 0, words: 0 },
      other: { label: "Other Tasks", count: 0, words: 0 },
    };

    const uniqueApps = new Set<string>();

    // Activity heatmap grid for the past 14 weeks (98 days)
    const daysInHeatmap = 98;
    const heatmapMap: Record<string, number> = {};
    for (let i = 0; i < daysInHeatmap; i++) {
      const d = new Date(startOfToday - (daysInHeatmap - 1 - i) * 24 * 60 * 60 * 1000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      heatmapMap[key] = 0;
    }

    const fillerTargets = [
      "um",
      "uh",
      "like",
      "you know",
      "basically",
      "actually",
      "literally",
      "sort of",
      "kind of",
      "i mean",
    ];
    const fillerCounts: Record<string, number> = {};
    fillerTargets.forEach((f) => (fillerCounts[f] = 0));

    const vocabFrequencies: Record<string, number> = {};
    const stopWords = new Set([
      "the", "and", "to", "of", "in", "is", "it", "for", "that", "with",
      "on", "as", "are", "this", "by", "be", "at", "or", "from", "an",
      "have", "can", "we", "you", "i", "my", "so", "not", "but", "what",
      "how", "does", "why", "here", "there", "then", "if", "all", "your",
      "they", "our", "me", "him", "her", "them", "which", "will", "would",
      "could", "should", "been", "has", "had", "do", "did", "just", "also",
      "about", "into", "more", "some", "any", "no", "up", "out", "when",
    ]);

    for (const entry of entries) {
      const date = parseTimestamp(entry.timestamp);
      const time = date.getTime();
      const entryWords = entry.word_count || 0;
      const entrySecs = entry.duration_sec || 0;
      const appName = (entry.active_app || "").toLowerCase();
      if (entry.active_app) uniqueApps.add(entry.active_app);

      // App categorization
      if (
        appName.includes("code") ||
        appName.includes("cursor") ||
        appName.includes("terminal") ||
        appName.includes("powershell") ||
        appName.includes("cmd") ||
        appName.includes("bash") ||
        appName.includes("intellij")
      ) {
        appCategories.ide.count += 1;
        appCategories.ide.words += entryWords;
      } else if (
        appName.includes("whatsapp") ||
        appName.includes("telegram") ||
        appName.includes("discord") ||
        appName.includes("instagram") ||
        appName.includes("messenger")
      ) {
        appCategories.personal.count += 1;
        appCategories.personal.words += entryWords;
      } else if (
        appName.includes("gmail") ||
        appName.includes("outlook") ||
        appName.includes("mail") ||
        appName.includes("thunderbird")
      ) {
        appCategories.email.count += 1;
        appCategories.email.words += entryWords;
      } else if (
        appName.includes("slack") ||
        appName.includes("teams") ||
        appName.includes("zoom") ||
        appName.includes("meet")
      ) {
        appCategories.work.count += 1;
        appCategories.work.words += entryWords;
      } else if (
        appName.includes("notion") ||
        appName.includes("word") ||
        appName.includes("docs") ||
        appName.includes("obsidian") ||
        appName.includes("excel") ||
        appName.includes("sheets")
      ) {
        appCategories.docs.count += 1;
        appCategories.docs.words += entryWords;
      } else {
        appCategories.other.count += 1;
        appCategories.other.words += entryWords;
      }

      // Heatmap accumulation
      const dayKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      if (heatmapMap[dayKey] !== undefined) {
        heatmapMap[dayKey] += entryWords;
      }

      if (entrySecs >= 2 && entryWords > 0) {
        const sessionWpm = Math.round((entryWords / entrySecs) * 60);
        if (sessionWpm > peakWpm && sessionWpm < 600) {
          peakWpm = sessionWpm;
        }
      }

      if (time >= startOfToday) {
        todayWords += entryWords;
        todaySessions += 1;
        todaySeconds += entrySecs;
      }

      if (time >= sevenDaysAgo) {
        weekWords += entryWords;
        weekSessions += 1;
      }

      if (time >= thirtyDaysAgo) {
        monthWords += entryWords;
        monthSeconds += entrySecs;
        monthSessions += 1;
      }

      for (let i = 0; i < 7; i++) {
        const barStart = startOfToday - (6 - i) * 24 * 60 * 60 * 1000;
        const barEnd = barStart + 24 * 60 * 60 * 1000;
        if (time >= barStart && time < barEnd) {
          dayBars[i].words += entryWords;
          dayBars[i].sessions += 1;
          break;
        }
      }

      const rawTokens = (entry.raw_text || "").trim().split(/\s+/).filter(Boolean).length;
      if (rawTokens > entryWords) {
        totalTrimmedWords += rawTokens - entryWords;
      }

      const rawLower = (entry.raw_text || "").toLowerCase();
      for (const filler of fillerTargets) {
        const escaped = filler.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`\\b${escaped}\\b`, "gi");
        const matches = rawLower.match(regex);
        if (matches) {
          fillerCounts[filler] += matches.length;
        }
      }

      const words = (entry.polished_text || "")
        .toLowerCase()
        .replace(/[^\w\s-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !stopWords.has(w) && !/^\d+$/.test(w));

      for (const w of words) {
        vocabFrequencies[w] = (vocabFrequencies[w] || 0) + 1;
      }
    }

    // Streak calculation
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;

    const sortedDays = Object.keys(heatmapMap).sort();
    for (let i = sortedDays.length - 1; i >= 0; i--) {
      const dKey = sortedDays[i];
      if (heatmapMap[dKey] > 0) {
        currentStreak++;
      } else {
        // If today has 0 dictations, check if yesterday had
        if (i === sortedDays.length - 1) continue;
        break;
      }
    }

    for (const dKey of sortedDays) {
      if (heatmapMap[dKey] > 0) {
        tempStreak++;
        if (tempStreak > longestStreak) longestStreak = tempStreak;
      } else {
        tempStreak = 0;
      }
    }

    const topFillers = Object.entries(fillerCounts)
      .filter(([_, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word, count]) => ({ word, count }));

    const totalFillersFound = Object.values(fillerCounts).reduce((a, b) => a + b, 0);

    const topVocab = Object.entries(vocabFrequencies)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([word, count]) => ({ word, count }));

    const totalWordsCount = entries.reduce((acc, item) => acc + item.word_count, 0);
    const totalSecondsCount = entries.reduce((acc, item) => acc + item.duration_sec, 0);
    const avgWpmOverall = totalSecondsCount > 5 ? Math.round((totalWordsCount / totalSecondsCount) * 60) : 142;

    const totalAppWords = Object.values(appCategories).reduce((a, b) => a + b.words, 0) || 1;

    return {
      todayWords,
      todaySessions,
      todayMinutes: Math.round((todaySeconds / 60) * 10) / 10,
      weekWords,
      weekDailyAvg: Math.round(weekWords / 7),
      monthWords,
      monthMinutes: Math.round(monthSeconds / 60),
      avgWpm: avgWpmOverall,
      peakWpm: peakWpm || Math.round(avgWpmOverall * 1.3),
      dayBars,
      topFillers,
      totalFillersFound,
      totalTrimmedWords,
      topVocab,
      appCategories,
      totalApps: uniqueApps.size || 1,
      totalAppWords,
      heatmapMap,
      currentStreak: currentStreak || (entries.length > 0 ? 1 : 0),
      longestStreak: longestStreak || (entries.length > 0 ? 1 : 0),
    };
  }, [entries]);

  // Language helper
  const selectedLangObj = useMemo(() => {
    for (const tier of LANGUAGE_TIERS) {
      const match = tier.languages.find((l) => l.code === selectedLang);
      if (match) return match;
    }
    return { code: "en", name: "English (US / Global)" };
  }, [selectedLang]);

  // Color theme helpers
  const isDark = theme === "dark";
  const bgCanvas = isDark ? "suki-dashboard-dark" : "suki-dashboard-light";
  const cardBg = isDark
    ? "bg-[#201D19] border-[#40382F]/70 text-[#F2E9DA]"
    : "bg-white border-[#E5E0D5] text-[#1C1917] shadow-cardLight";
  const cardSubtleBg = isDark
    ? "bg-[#29241E] border-[#40382F]/60"
    : "bg-[#F7F5F0] border-[#E8E4DA]";
  const textMuted = isDark ? "text-[#948978]" : "text-[#78716C]";
  const accentTeal = isDark ? "text-[#78A989]" : "text-[#115E59]";
  const accentBorder = isDark ? "border-[#78A989]/50" : "border-[#115E59]/40";
  const accentBg = isDark ? "bg-[#78A989]/15" : "bg-[#115E59]/10";
  const buttonPrimary = isDark
    ? "bg-[#315B45] hover:bg-[#3D6E54] text-[#F2E9DA] border border-[#78A989]/40"
    : "bg-[#115E59] hover:bg-[#0F514D] text-white shadow-sm";

  return (
    <div className={`${bgCanvas} min-h-screen flex font-sans select-none antialiased`}>
      {/* ========================================================================= */}
      {/* LEFT SIDEBAR (w-60) */}
      {/* ========================================================================= */}
      <aside
        className={`w-60 h-screen sticky top-0 flex flex-col justify-between border-r px-4 py-5 z-20 ${
          isDark
            ? "bg-[#1B1815]/95 border-[#40382F]/80 text-[#F2E9DA]"
            : "bg-[#FBF9F5]/95 border-[#E7E2D8] text-[#1C1917]"
        }`}
      >
        <div className="flex flex-col gap-6">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center p-1 bg-gradient-to-br from-[#D9C18C]/20 to-[#78A989]/20 border border-current/10 shadow-sm">
                <SukiLogo size={22} />
              </div>
              <div>
                <span className="font-serif text-lg font-semibold tracking-tight block leading-tight">
                  Suki
                </span>
                <span className={`text-[10px] tracking-wider uppercase font-medium ${textMuted}`}>
                  Voice Engine
                </span>
              </div>
            </div>

            <button
              onClick={toggleTheme}
              className={`p-1.5 rounded-lg border transition-all ${
                isDark
                  ? "bg-[#29241E] border-[#40382F] hover:bg-[#332C24] text-[#D9C18C]"
                  : "bg-white border-[#E2DFD9] hover:bg-[#F2EFE8] text-[#115E59]"
              }`}
              title={`Switch to ${isDark ? "Light Cream" : "Dark Obsidian"} theme`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Nav Items */}
          <nav className="flex flex-col gap-1">
            {[
              { id: "dictation", label: "Dictation", icon: FileText, badge: entries.length > 0 ? entries.length : null },
              { id: "insights", label: "Insights", icon: BarChart3 },
              { id: "dictionary", label: "Dictionary", icon: BookOpen, badge: dictionaryWords.length },
              { id: "snippets", label: "Snippets", icon: Scissors, badge: snippets.length },
              { id: "style", label: "Style", icon: Sliders },
              { id: "transforms", label: "Transforms", icon: Sparkles },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? isDark
                        ? "bg-[#29241E] text-[#F2E9DA] shadow-sm font-semibold border border-[#40382F]"
                        : "bg-white text-[#115E59] shadow-sm font-semibold border border-[#E2DFD9]"
                      : isDark
                      ? "text-[#C8BBA7] hover:bg-[#201D19] hover:text-[#F2E9DA]"
                      : "text-[#57534E] hover:bg-[#F2EFE8] hover:text-[#1C1917]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${isActive ? (isDark ? "text-[#78A989]" : "text-[#115E59]") : ""}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== null && item.badge !== undefined && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isActive
                          ? isDark
                            ? "bg-[#78A989]/20 text-[#78A989]"
                            : "bg-[#115E59]/10 text-[#115E59]"
                          : isDark
                          ? "bg-[#29241E] text-[#948978]"
                          : "bg-[#E8E4DA] text-[#78716C]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Test Dictation & Pinned Settings */}
        <div className="flex flex-col gap-2 pt-4 border-t border-current/10">
          <button
            onClick={toggleManualDictation}
            className={`w-full py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition-all ${
              isRecording
                ? "bg-red-500/15 text-red-600 border border-red-500/30 animate-pulse"
                : buttonPrimary
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{isRecording ? "Stop & Transcribe" : "Test Dictation"}</span>
          </button>

          <button
            onClick={() => setActiveTab("settings")}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
              activeTab === "settings"
                ? isDark
                  ? "bg-[#29241E] text-[#F2E9DA] shadow-sm font-semibold border border-[#40382F]"
                  : "bg-white text-[#115E59] shadow-sm font-semibold border border-[#E2DFD9]"
                : isDark
                ? "text-[#C8BBA7] hover:bg-[#201D19] hover:text-[#F2E9DA]"
                : "text-[#57534E] hover:bg-[#F2EFE8] hover:text-[#1C1917]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Settings className={`w-4 h-4 ${activeTab === "settings" ? (isDark ? "text-[#78A989]" : "text-[#115E59]") : ""}`} />
              <span>Settings</span>
            </div>
            <span
              className={`w-2 h-2 rounded-full ${
                apiKey ? "bg-emerald-500" : "bg-amber-500 animate-ping"
              }`}
            />
          </button>

          <div className="px-2 pt-1 flex items-center justify-between text-[11px]">
            <span className={textMuted}>Shortcut:</span>
            <kbd className={isDark ? "suki-keycap-dark" : "suki-keycap-light"}>
              {hotkey}
            </kbd>
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* MAIN VIEWPORT */}
      {/* ========================================================================= */}
      <main className="flex-1 h-screen overflow-y-auto px-8 py-8 flex flex-col gap-6">
        {/* Status Notification Banner */}
        {statusBanner && (
          <div
            className={`p-3 rounded-xl border text-xs flex justify-between items-center transition-all ${
              isDark
                ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                : "bg-amber-50 border-amber-200 text-amber-900 shadow-sm"
            }`}
          >
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-amber-500 flex-shrink-0" />
              <span>{statusBanner}</span>
            </div>
            <button
              onClick={() => setStatusBanner(null)}
              className="text-xs font-medium underline hover:opacity-80 ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* VIEW 1: INSIGHTS (Wispr Flow Architecture) */}
        {/* ----------------------------------------------------------------------- */}
        {activeTab === "insights" && (
          <div className="flex flex-col gap-6 max-w-6xl mx-auto w-full">
            {/* Header + Sub-tab Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
              <div>
                <h2 className="font-serif text-3xl font-semibold tracking-tight">Insights</h2>
                <p className={`text-xs mt-1 ${textMuted}`}>
                  Comprehensive speech cadence, productivity acceleration, and vocabulary analytics.
                </p>
              </div>

              {/* Wispr Flow Tab Switcher */}
              <div
                className={`inline-flex p-1 rounded-xl border ${
                  isDark ? "bg-[#201D19] border-[#40382F]" : "bg-[#EDE9DF] border-[#DFD9CD]"
                }`}
              >
                <button
                  onClick={() => setInsightsSubTab("usage")}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    insightsSubTab === "usage"
                      ? isDark
                        ? "bg-[#29241E] text-[#F2E9DA] shadow-sm font-semibold"
                        : "bg-white text-[#115E59] shadow-sm font-semibold"
                      : textMuted
                  }`}
                >
                  Your usage
                </button>
                <button
                  onClick={() => setInsightsSubTab("voice")}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    insightsSubTab === "voice"
                      ? isDark
                        ? "bg-[#29241E] text-[#F2E9DA] shadow-sm font-semibold"
                        : "bg-white text-[#115E59] shadow-sm font-semibold"
                      : textMuted
                  }`}
                >
                  Your voice
                </button>
              </div>
            </div>

            {insightsSubTab === "usage" ? (
              <>
                {/* TOP ROW: 3 CARDS */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Card 1: Words Per Minute + Gauge Arc */}
                  <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
                    <div>
                      <span className={`text-xs uppercase tracking-wider font-semibold ${textMuted}`}>
                        Speaking Cadence
                      </span>
                      <div className="flex items-baseline gap-2 mt-2">
                        <span className="font-serif text-4xl font-bold tracking-tight">
                          {analytics.avgWpm}
                        </span>
                        <span className={`text-sm font-medium ${textMuted}`}>WPM</span>
                      </div>
                    </div>

                    {/* Semi-circle Gauge SVG */}
                    <div className="py-4 flex flex-col items-center">
                      <div className="relative w-40 h-20 flex justify-center overflow-hidden">
                        <svg className="w-40 h-40 transform -rotate-90" viewBox="0 0 100 100">
                          {/* Background Arc */}
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            fill="none"
                            stroke={isDark ? "#29241E" : "#E8E4DA"}
                            strokeWidth="8"
                            strokeDasharray="125.6 251.2"
                            strokeLinecap="round"
                          />
                          {/* Active Value Arc */}
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            fill="none"
                            stroke={isDark ? "#78A989" : "#115E59"}
                            strokeWidth="8"
                            strokeDasharray={`${Math.min((analytics.avgWpm / 180) * 125.6, 125.6)} 251.2`}
                            strokeLinecap="round"
                            className="transition-all duration-700 ease-out"
                          />
                        </svg>
                        <div className="absolute bottom-1 flex flex-col items-center">
                          <span className={`text-[10px] uppercase tracking-widest font-semibold px-2 py-0.5 rounded-full ${accentBg} ${accentTeal}`}>
                            Top {analytics.avgWpm > 150 ? "5%" : analytics.avgWpm > 130 ? "10%" : "20%"}
                          </span>
                        </div>
                      </div>
                      <p className={`text-[11px] text-center mt-2 ${textMuted}`}>
                        3.5x faster than average typing pace (40 WPM)
                      </p>
                    </div>

                    <div className={`pt-3 border-t border-current/10 text-[11px] flex justify-between ${textMuted}`}>
                      <span>Peak Pace:</span>
                      <span className="font-medium">{analytics.peakWpm} WPM</span>
                    </div>
                  </div>

                  {/* Card 2: Fixes Made by Suki */}
                  <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
                    <div>
                      <span className={`text-xs uppercase tracking-wider font-semibold ${textMuted}`}>
                        Fixes Made by Suki
                      </span>
                      <div className="flex items-baseline gap-2 mt-2">
                        <span className="font-serif text-4xl font-bold tracking-tight">
                          {(analytics.totalTrimmedWords + analytics.totalFillersFound + dictionaryWords.length).toLocaleString()}
                        </span>
                        <span className={`text-sm font-medium ${accentTeal}`}>automations</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 my-4">
                      <div className={`p-3 rounded-xl border flex items-center justify-between ${cardSubtleBg}`}>
                        <span className="text-xs">Words trimmed & grammar:</span>
                        <span className="font-mono text-xs font-semibold">
                          {analytics.totalTrimmedWords} words
                        </span>
                      </div>
                      <div className={`p-3 rounded-xl border flex items-center justify-between ${cardSubtleBg}`}>
                        <span className="text-xs">Filler words eliminated:</span>
                        <span className="font-mono text-xs font-semibold">
                          {analytics.totalFillersFound} fillers
                        </span>
                      </div>
                      <div className={`p-3 rounded-xl border flex items-center justify-between ${cardSubtleBg}`}>
                        <span className="text-xs">Custom dictionary terms:</span>
                        <span className="font-mono text-xs font-semibold">
                          {dictionaryWords.length} terms
                        </span>
                      </div>
                    </div>

                    <div className={`pt-3 border-t border-current/10 text-[11px] flex justify-between ${textMuted}`}>
                      <span>Cleanup level:</span>
                      <span className="capitalize font-medium">{cleanupLevel} cleanup</span>
                    </div>
                  </div>

                  {/* Card 3: Total Words Dictated */}
                  <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
                    <div>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs uppercase tracking-wider font-semibold ${textMuted}`}>
                          Total Words Dictated
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                          +18% this month
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2 mt-2">
                        <span className="font-serif text-4xl font-bold tracking-tight">
                          {totalWords.toLocaleString()}
                        </span>
                        <span className={`text-sm font-medium ${textMuted}`}>words</span>
                      </div>
                    </div>

                    <div className="my-auto py-3">
                      <div className={`p-4 rounded-xl border text-center ${cardSubtleBg}`}>
                        <span className="block text-2xl font-serif font-bold text-amber-500">
                          ~{Math.max(Math.round(((totalWords / 40) / 60) * 10) / 10, 0.5)} hrs
                        </span>
                        <span className={`text-xs block mt-1 ${textMuted}`}>
                          typing time saved this month
                        </span>
                      </div>
                    </div>

                    <div className={`pt-3 border-t border-current/10 text-[11px] flex justify-between ${textMuted}`}>
                      <span>Today's volume:</span>
                      <span className="font-medium">{analytics.todayWords} words ({analytics.todaySessions} sessions)</span>
                    </div>
                  </div>
                </div>

                {/* BOTTOM ROW: 2 CARDS (Desktop Usage + Heatmap) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Bottom Card 1: Desktop Usage */}
                  <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-current/10">
                        <div className="flex items-center gap-2">
                          <Laptop className={`w-4 h-4 ${accentTeal}`} />
                          <h3 className="text-sm font-semibold">Desktop Usage</h3>
                        </div>
                        <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-md ${cardSubtleBg} border font-medium`}>
                          TOTAL APPS USED | {analytics.totalApps}
                        </span>
                      </div>

                      <div className="flex flex-col gap-3.5 mt-5">
                        {Object.entries(analytics.appCategories).map(([key, item]) => {
                          const pct = Math.round((item.words / analytics.totalAppWords) * 100) || 0;
                          return (
                            <div key={key} className="flex flex-col gap-1.5">
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-medium">{item.label}</span>
                                <div className="flex items-center gap-2">
                                  <span className={textMuted}>{item.words} words</span>
                                  <span className="font-mono font-semibold w-9 text-right">{pct}%</span>
                                </div>
                              </div>
                              <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? "bg-[#29241E]" : "bg-[#EDE9DF]"}`}>
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    isDark ? "bg-[#78A989]" : "bg-[#115E59]"
                                  }`}
                                  style={{ width: `${Math.max(pct, item.words > 0 ? 4 : 0)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <p className={`text-[11px] pt-4 border-t border-current/10 mt-4 ${textMuted}`}>
                      Auto-detected via Win32 active window handle telemetry.
                    </p>
                  </div>

                  {/* Bottom Card 2: Daily Streak & Activity Heatmap */}
                  <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-current/10">
                        <div className="flex items-center gap-2">
                          <Flame className="w-4 h-4 text-amber-500" />
                          <h3 className="text-sm font-semibold">Daily Streak & Activity</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 border border-amber-500/30 flex items-center gap-1">
                            <Flame className="w-3 h-3" />
                            {analytics.currentStreak} Day Streak
                          </span>
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md ${cardSubtleBg} border ${textMuted}`}>
                            Best: {analytics.longestStreak}d
                          </span>
                        </div>
                      </div>

                      {/* Contribution Grid (7 rows Sun-Sat, 14 columns) */}
                      <div className="pt-5 overflow-x-auto">
                        <div className="inline-grid grid-rows-7 grid-flow-col gap-1.5 p-1">
                          {Object.entries(analytics.heatmapMap).map(([dKey, count]) => {
                            let cellBg = isDark ? "bg-[#29241E]" : "bg-[#EAE5DA]";
                            if (count > 0 && count <= 100) {
                              cellBg = isDark ? "bg-[#78A989]/40" : "bg-[#115E59]/30";
                            } else if (count > 100 && count <= 300) {
                              cellBg = isDark ? "bg-[#78A989]/75" : "bg-[#115E59]/65";
                            } else if (count > 300) {
                              cellBg = isDark ? "bg-[#78A989]" : "bg-[#115E59]";
                            }

                            return (
                              <div
                                key={dKey}
                                className={`w-3.5 h-3.5 rounded-[3px] ${cellBg} transition-all hover:scale-125 cursor-pointer`}
                                title={`${dKey}: ${count} words`}
                              />
                            );
                          })}
                        </div>

                        {/* Legend */}
                        <div className={`flex items-center justify-end gap-1.5 text-[10px] mt-4 ${textMuted}`}>
                          <span>Less</span>
                          <div className={`w-2.5 h-2.5 rounded-[2px] ${isDark ? "bg-[#29241E]" : "bg-[#EAE5DA]"}`} />
                          <div className={`w-2.5 h-2.5 rounded-[2px] ${isDark ? "bg-[#78A989]/40" : "bg-[#115E59]/30"}`} />
                          <div className={`w-2.5 h-2.5 rounded-[2px] ${isDark ? "bg-[#78A989]/75" : "bg-[#115E59]/65"}`} />
                          <div className={`w-2.5 h-2.5 rounded-[2px] ${isDark ? "bg-[#78A989]" : "bg-[#115E59]"}`} />
                          <span>More</span>
                        </div>
                      </div>
                    </div>

                    <div className={`pt-4 border-t border-current/10 mt-2 text-[11px] flex justify-between ${textMuted}`}>
                      <span>Activity period:</span>
                      <span>Last 14 weeks</span>
                    </div>
                  </div>
                </div>

                {/* AI Daily Briefing Section */}
                <div className={`p-6 rounded-2xl border flex flex-col gap-4 ${cardBg}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-current/10">
                    <div>
                      <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
                        <Sparkles className={`w-4 h-4 ${accentTeal}`} />
                        AI Daily Briefing & Executive Summary
                      </h3>
                      <p className={`text-xs mt-0.5 ${textMuted}`}>
                        Synthesize your spoken thoughts, meetings, and ideas into structured action items.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleExportMarkdown}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${cardSubtleBg}`}
                        title="Export briefing as Markdown"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Markdown
                      </button>
                      <button
                        onClick={handleExportCsv}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${cardSubtleBg}`}
                        title="Export raw history as CSV"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                      <button
                        onClick={handleGenerateDigest}
                        disabled={isGeneratingDigest}
                        className={`px-4 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${buttonPrimary}`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {isGeneratingDigest ? "Synthesizing..." : "Generate Briefing"}
                      </button>
                    </div>
                  </div>

                  {/* Render Digest Content */}
                  {digestJson ? (
                    <div className="flex flex-col gap-5 pt-2">
                      {/* Headline */}
                      <div className={`p-4 rounded-xl border ${accentBg} ${accentBorder}`}>
                        <span className={`text-[10px] uppercase font-bold tracking-wider ${accentTeal}`}>
                          Executive Summary
                        </span>
                        <p className="font-serif text-base font-medium mt-1 leading-relaxed">
                          {digestJson.headline}
                        </p>
                      </div>

                      {/* Work by app & Action items 2 cols */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Work Highlights */}
                        <div className={`p-4 rounded-xl border ${cardSubtleBg}`}>
                          <h4 className="text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <Laptop className="w-3.5 h-3.5" />
                            Work Accomplished by App
                          </h4>
                          <div className="flex flex-col gap-3">
                            {digestJson.work_by_app?.map((w, idx) => (
                              <div key={idx} className="text-xs">
                                <span className="font-semibold text-amber-500 block">{w.app}</span>
                                <ul className="list-disc list-inside mt-1 flex flex-col gap-1 text-[11px]">
                                  {w.highlights?.map((h, hIdx) => (
                                    <li key={hIdx}>{h}</li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Action items */}
                        <div className={`p-4 rounded-xl border ${cardSubtleBg}`}>
                          <h4 className="text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Extracted Action Items
                          </h4>
                          <div className="flex flex-col gap-2">
                            {digestJson.action_items?.map((item, idx) => {
                              const key = `${item.task}-${item.context}`;
                              const isDone = completedTasks[key];
                              return (
                                <div
                                  key={idx}
                                  onClick={() => toggleTaskCompleted(key)}
                                  className={`p-2 rounded-lg border flex items-start gap-2.5 cursor-pointer transition-all ${
                                    isDone
                                      ? "opacity-50 line-through bg-black/5 border-transparent"
                                      : "bg-white/50 border-current/10"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={!!isDone}
                                    onChange={() => {}}
                                    className="mt-0.5 rounded cursor-pointer"
                                  />
                                  <div className="text-xs">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                          item.priority === "High"
                                            ? "bg-red-500/15 text-red-600"
                                            : "bg-amber-500/15 text-amber-600"
                                        }`}
                                      >
                                        {item.priority}
                                      </span>
                                      <span className="font-medium">{item.task}</span>
                                    </div>
                                    <span className={`text-[10px] block mt-0.5 ${textMuted}`}>
                                      {item.context}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Coaching Tip */}
                      {digestJson.coaching_tip && (
                        <div className={`p-4 rounded-xl border flex items-start gap-3 ${cardSubtleBg}`}>
                          <Star className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                          <div className="text-xs">
                            <span className="font-semibold block">
                              Speaking Coach ({digestJson.coaching_tip.clarity_score}/5 Clarity Stars)
                            </span>
                            <p className="mt-1">{digestJson.coaching_tip.observation}</p>
                            <p className={`mt-1 font-medium ${accentTeal}`}>
                              💡 Tip: {digestJson.coaching_tip.tip}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : digestMarkdown ? (
                    <div className={`p-4 rounded-xl border whitespace-pre-wrap text-xs ${cardSubtleBg}`}>
                      {digestMarkdown}
                    </div>
                  ) : (
                    <div className={`py-8 text-center border rounded-xl border-dashed ${textMuted}`}>
                      Click "Generate Briefing" to run an LLM analysis of your recent dictations.
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* YOUR VOICE SUB-TAB */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Filler Word Radar */}
                <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
                  <div>
                    <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
                      <Scissors className={`w-4 h-4 ${accentTeal}`} />
                      Filler Word Radar & Verbosity Trimmer
                    </h3>
                    <p className={`text-xs mt-1 ${textMuted}`}>
                      Suki automatically catches and trims conversational pauses and crutch phrases.
                    </p>

                    <div className="flex flex-col gap-3 mt-5">
                      {analytics.topFillers.length > 0 ? (
                        analytics.topFillers.map((item) => (
                          <div key={item.word} className="flex items-center justify-between text-xs">
                            <span className="font-mono bg-amber-500/10 text-amber-600 px-2 py-0.5 rounded border border-amber-500/20">
                              "{item.word}"
                            </span>
                            <span className="font-medium">{item.count} eliminated</span>
                          </div>
                        ))
                      ) : (
                        <div className={`py-6 text-center text-xs ${textMuted}`}>
                          No filler words detected yet. Keep speaking naturally!
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={`pt-4 border-t border-current/10 mt-4 text-[11px] flex justify-between ${textMuted}`}>
                    <span>Total Trimmed:</span>
                    <span className="font-medium">{analytics.totalFillersFound} fillers</span>
                  </div>
                </div>

                {/* Top Spoken Vocabulary Cloud */}
                <div className={`p-6 rounded-2xl border flex flex-col justify-between ${cardBg}`}>
                  <div>
                    <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
                      <Activity className={`w-4 h-4 ${accentTeal}`} />
                      Top Spoken Vocabulary
                    </h3>
                    <p className={`text-xs mt-1 ${textMuted}`}>
                      Most frequent meaningful keywords identified across your recent sessions.
                    </p>

                    <div className="flex flex-wrap gap-2 mt-5">
                      {analytics.topVocab.length > 0 ? (
                        analytics.topVocab.map((v) => (
                          <span
                            key={v.word}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${cardSubtleBg}`}
                          >
                            <span>{v.word}</span>
                            <span className={`text-[10px] font-mono ${accentTeal}`}>×{v.count}</span>
                          </span>
                        ))
                      ) : (
                        <div className={`py-6 text-center text-xs ${textMuted}`}>
                          Dictate a few thoughts to generate your vocabulary cloud.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={`pt-4 border-t border-current/10 mt-4 text-[11px] flex justify-between ${textMuted}`}>
                    <span>Unique vocabulary terms:</span>
                    <span className="font-medium">{analytics.topVocab.length} keywords</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* VIEW 2: DICTIONARY (Dedicated Page) */}
        {/* ----------------------------------------------------------------------- */}
        {activeTab === "dictionary" && (
          <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
            {/* Hero Banner */}
            <div
              className={`p-8 rounded-2xl border relative overflow-hidden ${
                isDark
                  ? "bg-gradient-to-r from-[#201D19] via-[#29241E] to-[#201D19] border-[#40382F]"
                  : "bg-gradient-to-r from-[#FAF8F5] via-[#F4EFE6] to-[#FAF8F5] border-[#E5E0D5]"
              }`}
            >
              <div className="relative z-10 max-w-2xl">
                <span className={`text-[11px] font-mono uppercase tracking-wider font-semibold ${accentTeal}`}>
                  Phonetic Recognition
                </span>
                <h2 className="font-serif text-3xl font-semibold tracking-tight mt-1">
                  Suki spells the way you do.
                </h2>
                <p className={`text-xs mt-2 leading-relaxed ${textMuted}`}>
                  Add technical acronyms, personal names, and company terminology to ensure Whisper
                  spells them with 100% precision every single time.
                </p>

                {/* Quick Add Suggestion Pills */}
                <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-current/10">
                  <span className={`text-[11px] font-medium mr-1 ${textMuted}`}>Quick add:</span>
                  {SUGGESTED_VOCAB.filter((w) => !dictionaryWords.includes(w))
                    .slice(0, 6)
                    .map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => addDictionaryWord(suggestion)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all hover:scale-105 active:scale-95 flex items-center gap-1 ${
                          isDark
                            ? "bg-[#29241E] border-[#40382F] hover:bg-[#332C24] text-[#F2E9DA]"
                            : "bg-white border-[#E2DFD9] hover:bg-[#F2EFE8] text-[#1C1917]"
                        }`}
                      >
                        <Plus className="w-3 h-3 text-emerald-500" />
                        {suggestion}
                      </button>
                    ))}
                </div>
              </div>
            </div>

            {/* Action Bar + Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className={`w-4 h-4 absolute left-3 top-3 ${textMuted}`} />
                <input
                  type="text"
                  placeholder="Search saved words..."
                  value={dictSearchQuery}
                  onChange={(e) => setDictSearchQuery(e.target.value)}
                  className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs border outline-none ${
                    isDark
                      ? "bg-[#201D19] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                      : "bg-white border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                  }`}
                />
              </div>

              {/* Add Word Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addDictionaryWord(newWordInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  placeholder="Enter word or name..."
                  value={newWordInput}
                  onChange={(e) => setNewWordInput(e.target.value)}
                  className={`px-3 py-2 rounded-xl text-xs border outline-none w-56 ${
                    isDark
                      ? "bg-[#201D19] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                      : "bg-white border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                  }`}
                />
                <button
                  type="submit"
                  disabled={!newWordInput.trim()}
                  className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all ${buttonPrimary}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Word
                </button>
              </form>
            </div>

            {/* Words Table */}
            <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
              <div className="px-6 py-3.5 border-b border-current/10 flex justify-between items-center text-xs font-semibold">
                <span className={textMuted}>Saved Dictionary Term</span>
                <span className={textMuted}>Actions</span>
              </div>

              <div className="divide-y divide-current/10">
                {dictionaryWords
                  .filter((w) => w.toLowerCase().includes(dictSearchQuery.toLowerCase()))
                  .map((word) => (
                    <div
                      key={word}
                      className="px-6 py-3.5 flex items-center justify-between text-xs hover:bg-black/5 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-medium text-sm">{word}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${cardSubtleBg} border ${textMuted}`}>
                          Accurate Whisper Binding
                        </span>
                      </div>

                      <button
                        onClick={() => removeDictionaryWord(word)}
                        className="p-1.5 rounded-lg text-red-500/70 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                        title="Delete word from dictionary"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                {dictionaryWords.length === 0 && (
                  <div className={`py-12 text-center text-xs ${textMuted}`}>
                    No custom terms added yet. Use the input above to add your first word!
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* VIEW 3: SNIPPETS (Dedicated Page) */}
        {/* ----------------------------------------------------------------------- */}
        {activeTab === "snippets" && (
          <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
            {/* Hero Banner */}
            <div
              className={`p-8 rounded-2xl border relative overflow-hidden ${
                isDark
                  ? "bg-gradient-to-r from-[#201D19] via-[#29241E] to-[#201D19] border-[#40382F]"
                  : "bg-gradient-to-r from-[#FAF8F5] via-[#F4EFE6] to-[#FAF8F5] border-[#E5E0D5]"
              }`}
            >
              <div className="relative z-10 max-w-2xl">
                <span className={`text-[11px] font-mono uppercase tracking-wider font-semibold ${accentTeal}`}>
                  Voice Expansion
                </span>
                <h2 className="font-serif text-3xl font-semibold tracking-tight mt-1">
                  The stuff you shouldn't have to re-type.
                </h2>
                <p className={`text-xs mt-2 leading-relaxed ${textMuted}`}>
                  Speak a short trigger phrase and Suki will instantly expand it into links, boilerplate
                  templates, or recurring instructions.
                </p>

                {/* Example Pills */}
                <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-current/10">
                  <span className={`text-[11px] font-medium mr-1 ${textMuted}`}>Examples:</span>
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${cardSubtleBg}`}>
                    "my linkedin" → URL
                  </span>
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${cardSubtleBg}`}>
                    "rewrite prompt" → Full prompt
                  </span>
                </div>
              </div>
            </div>

            {/* Action Bar + Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className={`w-4 h-4 absolute left-3 top-3 ${textMuted}`} />
                <input
                  type="text"
                  placeholder="Search snippets..."
                  value={snippetSearchQuery}
                  onChange={(e) => setSnippetSearchQuery(e.target.value)}
                  className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs border outline-none ${
                    isDark
                      ? "bg-[#201D19] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                      : "bg-white border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                  }`}
                />
              </div>

              <button
                onClick={() => setShowAddSnippetModal(true)}
                className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all ${buttonPrimary}`}
              >
                <Plus className="w-3.5 h-3.5" />
                Add New Snippet
              </button>
            </div>

            {/* Snippets List */}
            <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
              <div className="px-6 py-3.5 border-b border-current/10 flex justify-between items-center text-xs font-semibold">
                <span className={textMuted}>Trigger Phrase → Expanded Replacement</span>
                <span className={textMuted}>Actions</span>
              </div>

              <div className="divide-y divide-current/10">
                {snippets
                  .filter(
                    (s) =>
                      s.trigger.toLowerCase().includes(snippetSearchQuery.toLowerCase()) ||
                      s.replacement.toLowerCase().includes(snippetSearchQuery.toLowerCase())
                  )
                  .map((snippet) => (
                    <div
                      key={snippet.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-black/5 transition-colors"
                    >
                      <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                        <kbd className={isDark ? "suki-keycap-dark" : "suki-keycap-light"}>
                          "{snippet.trigger}"
                        </kbd>
                        <ArrowRight className={`w-3.5 h-3.5 flex-shrink-0 ${textMuted}`} />
                        <span className="text-xs truncate font-mono text-amber-500">
                          {snippet.replacement}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(snippet.replacement);
                            setStatusBanner(`Copied snippet: "${snippet.trigger}"`);
                          }}
                          className={`p-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 ${cardSubtleBg}`}
                          title="Copy expanded text"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => removeSnippet(snippet.id)}
                          className="p-1.5 rounded-lg text-red-500/70 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                          title="Delete snippet"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                {snippets.length === 0 && (
                  <div className={`py-12 text-center text-xs ${textMuted}`}>
                    No voice snippets created yet. Click "Add New Snippet" to get started!
                  </div>
                )}
              </div>
            </div>

            {/* Modal: Add Snippet */}
            {showAddSnippetModal && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
                  <div className="flex items-center justify-between pb-3 border-b border-current/10">
                    <h3 className="font-serif text-lg font-semibold">New Voice Snippet</h3>
                    <button
                      onClick={() => setShowAddSnippetModal(false)}
                      className={`p-1 rounded-lg ${textMuted} hover:text-current`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-col gap-3 text-xs">
                    <div>
                      <label className="font-semibold block mb-1">Trigger Phrase (what you say)</label>
                      <input
                        type="text"
                        placeholder='e.g. "my calendly" or "standard intro"'
                        value={newSnippetTrigger}
                        onChange={(e) => setNewSnippetTrigger(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border outline-none ${
                          isDark
                            ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                            : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                        }`}
                      />
                    </div>

                    <div>
                      <label className="font-semibold block mb-1">Expanded Text (what gets typed)</label>
                      <textarea
                        rows={4}
                        placeholder="e.g. https://calendly.com/vaibhav/30min"
                        value={newSnippetReplacement}
                        onChange={(e) => setNewSnippetReplacement(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border outline-none ${
                          isDark
                            ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                            : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                        }`}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-current/10">
                    <button
                      onClick={() => setShowAddSnippetModal(false)}
                      className={`px-4 py-2 rounded-xl text-xs font-medium border ${cardSubtleBg}`}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={addSnippet}
                      disabled={!newSnippetTrigger.trim() || !newSnippetReplacement.trim()}
                      className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}
                    >
                      Save Snippet
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* VIEW 4: STYLE (Visual Chat Bubble Preview Cards) */}
        {/* ----------------------------------------------------------------------- */}
        {activeTab === "style" && (
          <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
            <div>
              <h2 className="font-serif text-3xl font-semibold tracking-tight">Style & Tone</h2>
              <p className={`text-xs mt-1 ${textMuted}`}>
                Choose how Suki formats your words based on the target application or communication context.
              </p>
            </div>

            {/* Sub-tabs */}
            <div
              className={`inline-flex p-1 rounded-xl border self-start ${
                isDark ? "bg-[#201D19] border-[#40382F]" : "bg-[#EDE9DF] border-[#DFD9CD]"
              }`}
            >
              {[
                { id: "personal", label: "Personal messages", icon: MessageSquare },
                { id: "work", label: "Work messages", icon: Briefcase },
                { id: "email", label: "Email", icon: Mail },
                { id: "cleanup", label: "Auto cleanup", icon: Scissors },
              ].map((sub) => {
                const Icon = sub.icon;
                const isSubActive = styleSubTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    onClick={() => setStyleSubTab(sub.id as any)}
                    className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isSubActive
                        ? isDark
                          ? "bg-[#29241E] text-[#F2E9DA] shadow-sm font-semibold"
                          : "bg-white text-[#115E59] shadow-sm font-semibold"
                        : textMuted
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>

            {/* STYLE CARDS: PERSONAL MESSAGES */}
            {styleSubTab === "personal" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    id: "formal",
                    title: "Formal.",
                    subtitle: "Caps + Punctuation",
                    preview: "Hey, are you free for lunch tomorrow? Let's do 12 if that works for you.",
                    badge: "Complete sentences",
                  },
                  {
                    id: "casual",
                    title: "Casual",
                    subtitle: "Caps + Less punctuation",
                    preview: "Hey, are you free for lunch tomorrow? Let's do 12 if that works for you",
                    badge: "No trailing period",
                  },
                  {
                    id: "very_casual",
                    title: "very casual",
                    subtitle: "No Caps + Less punctuation",
                    preview: "hey are you free for lunch tomorrow? lets do 12 if that works for you",
                    badge: "All lowercase",
                  },
                ].map((card) => {
                  const isSelected = stylePresetPersonal === card.id;
                  return (
                    <div
                      key={card.id}
                      onClick={() => {
                        setStylePresetPersonal(card.id as any);
                        localStorage.setItem("suki_style_preset_personal", card.id);
                        localStorage.setItem("suki_style_preset", card.id);
                      }}
                      className={`p-6 rounded-2xl border flex flex-col justify-between cursor-pointer transition-all duration-200 ${cardBg} ${
                        isSelected ? `${accentBorder} ring-2 ring-emerald-500/30 scale-[1.01]` : "hover:border-current/30"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif text-lg font-semibold">{card.title}</h3>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? "bg-emerald-500 border-emerald-500 text-white"
                                : "border-current/30"
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </span>
                        </div>
                        <span className={`text-[11px] block mt-0.5 ${textMuted}`}>{card.subtitle}</span>

                        {/* Visual Chat Bubble Preview */}
                        <div className={`mt-6 p-4 rounded-xl border flex items-start gap-3 ${cardSubtleBg}`}>
                          <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                            J
                          </div>
                          <div className="bg-white/80 dark:bg-black/30 p-3 rounded-2xl rounded-tl-sm text-xs leading-relaxed border border-current/10">
                            {card.preview}
                          </div>
                        </div>
                      </div>

                      <div className={`pt-4 border-t border-current/10 mt-6 flex justify-between items-center text-[11px] ${textMuted}`}>
                        <span>Format style:</span>
                        <span className="font-medium">{card.badge}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* STYLE CARDS: WORK MESSAGES */}
            {styleSubTab === "work" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    id: "formal",
                    title: "Formal",
                    subtitle: "Full capitalization & punctuation",
                    preview: "Hi team, please find the quarterly synthesis attached. Let me know if you have any questions.",
                  },
                  {
                    id: "casual",
                    title: "Casual",
                    subtitle: "Natural phrasing for Slack & Teams",
                    preview: "Hey team, sharing the quarterly synthesis doc. Drop any thoughts or questions below",
                  },
                  {
                    id: "excited",
                    title: "Excited!",
                    subtitle: "Warm, energetic exclamation marks",
                    preview: "Hey everyone! Super excited to share our quarterly synthesis results! Take a look!",
                  },
                ].map((card) => {
                  const isSelected = stylePresetWork === card.id;
                  return (
                    <div
                      key={card.id}
                      onClick={() => {
                        setStylePresetWork(card.id as any);
                        localStorage.setItem("suki_style_preset_work", card.id);
                        localStorage.setItem("suki_style_preset", card.id);
                      }}
                      className={`p-6 rounded-2xl border flex flex-col justify-between cursor-pointer transition-all duration-200 ${cardBg} ${
                        isSelected ? `${accentBorder} ring-2 ring-emerald-500/30 scale-[1.01]` : "hover:border-current/30"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif text-lg font-semibold">{card.title}</h3>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? "bg-emerald-500 border-emerald-500 text-white"
                                : "border-current/30"
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </span>
                        </div>
                        <span className={`text-[11px] block mt-0.5 ${textMuted}`}>{card.subtitle}</span>

                        <div className={`mt-6 p-4 rounded-xl border flex items-start gap-3 ${cardSubtleBg}`}>
                          <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                            W
                          </div>
                          <div className="bg-white/80 dark:bg-black/30 p-3 rounded-2xl rounded-tl-sm text-xs leading-relaxed border border-current/10">
                            {card.preview}
                          </div>
                        </div>
                      </div>

                      <div className={`pt-4 border-t border-current/10 mt-6 flex justify-between items-center text-[11px] ${textMuted}`}>
                        <span>Active for Slack/Teams</span>
                        <span className="font-medium">{isSelected ? "Selected" : "Select"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* STYLE CARDS: EMAIL */}
            {styleSubTab === "email" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    id: "formal",
                    title: "Formal",
                    subtitle: "Standard business correspondence",
                    preview: "Dear Sarah, please review the proposal attached. I welcome your feedback at your earliest convenience.",
                  },
                  {
                    id: "casual",
                    title: "Casual",
                    subtitle: "Modern conversational email",
                    preview: "Hey Sarah, sending over the proposal draft. Let me know what you think when you get a chance.",
                  },
                  {
                    id: "excited",
                    title: "Excited!",
                    subtitle: "Energetic and enthusiastic",
                    preview: "Hi Sarah! Really thrilled to share this updated proposal with you! Let me know your thoughts!",
                  },
                ].map((card) => {
                  const isSelected = stylePresetEmail === card.id;
                  return (
                    <div
                      key={card.id}
                      onClick={() => {
                        setStylePresetEmail(card.id as any);
                        localStorage.setItem("suki_style_preset_email", card.id);
                        localStorage.setItem("suki_style_preset", card.id);
                      }}
                      className={`p-6 rounded-2xl border flex flex-col justify-between cursor-pointer transition-all duration-200 ${cardBg} ${
                        isSelected ? `${accentBorder} ring-2 ring-emerald-500/30 scale-[1.01]` : "hover:border-current/30"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif text-lg font-semibold">{card.title}</h3>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? "bg-emerald-500 border-emerald-500 text-white"
                                : "border-current/30"
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </span>
                        </div>
                        <span className={`text-[11px] block mt-0.5 ${textMuted}`}>{card.subtitle}</span>

                        <div className={`mt-6 p-4 rounded-xl border flex items-start gap-3 ${cardSubtleBg}`}>
                          <div className="w-7 h-7 rounded-full bg-amber-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                            E
                          </div>
                          <div className="bg-white/80 dark:bg-black/30 p-3 rounded-2xl rounded-tl-sm text-xs leading-relaxed border border-current/10">
                            {card.preview}
                          </div>
                        </div>
                      </div>

                      <div className={`pt-4 border-t border-current/10 mt-6 flex justify-between items-center text-[11px] ${textMuted}`}>
                        <span>Active for Gmail/Outlook</span>
                        <span className="font-medium">{isSelected ? "Selected" : "Select"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* STYLE CARDS: AUTO CLEANUP */}
            {styleSubTab === "cleanup" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    id: "none",
                    title: "None",
                    badge: "Verbatim",
                    description:
                      "Transcribes exactly what you said, including stutters, filler words, and repetitions. Bypasses LLM processing completely for instantaneous 0ms post-processing.",
                  },
                  {
                    id: "light",
                    title: "Light",
                    badge: "Recommended",
                    description:
                      "Cleans up filler words ('um', 'uh', 'you know') and minor grammar while preserving your exact phrasing and personal cadence.",
                  },
                  {
                    id: "medium",
                    title: "Medium",
                    badge: "Concise",
                    description:
                      "Edits for maximum clarity, structure, and conciseness. Eliminates redundancy, organizes complex spoken thoughts, and tightens pacing.",
                  },
                ].map((card) => {
                  const isSelected = cleanupLevel === card.id;
                  return (
                    <div
                      key={card.id}
                      onClick={() => {
                        setCleanupLevel(card.id as any);
                        localStorage.setItem("suki_cleanup_level", card.id);
                      }}
                      className={`p-6 rounded-2xl border flex flex-col justify-between cursor-pointer transition-all duration-200 ${cardBg} ${
                        isSelected ? `${accentBorder} ring-2 ring-emerald-500/30 scale-[1.01]` : "hover:border-current/30"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif text-lg font-semibold">{card.title}</h3>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? "bg-emerald-500 border-emerald-500 text-white"
                                : "border-current/30"
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 inline-block mt-2">
                          {card.badge}
                        </span>

                        <p className={`text-xs mt-4 leading-relaxed ${textMuted}`}>{card.description}</p>
                      </div>

                      <div className={`pt-4 border-t border-current/10 mt-6 flex justify-between items-center text-[11px] ${textMuted}`}>
                        <span>Post-processing pipeline:</span>
                        <span className="font-medium">{isSelected ? "Active" : "Select"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* VIEW 5: TRANSFORMS (Polish & Prompt Engineer) */}
        {/* ----------------------------------------------------------------------- */}
        {activeTab === "transforms" && (
          <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
            <div>
              <h2 className="font-serif text-3xl font-semibold tracking-tight">
                Transform your text to sound however you want.
              </h2>
              <p className={`text-xs mt-1 ${textMuted}`}>
                Apply intelligent transform transformations to restructure raw voice thoughts into optimal LLM prompts or polished copy.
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
                  { id: "standard", label: "Standard" },
                  { id: "polish", label: "Polish 🪄" },
                  { id: "prompt_engineer", label: "Prompt Engineer 🤖" },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setTransformMode(m.id as any);
                      localStorage.setItem("suki_transform_mode", m.id);
                    }}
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
                      className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 ${buttonPrimary}`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {isTransforming ? "Processing..." : "Run Polish 🪄"}
                    </button>
                    <button
                      onClick={() => handleRunSandboxTransform("prompt_engineer")}
                      disabled={isTransforming}
                      className={`px-4 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 ${cardSubtleBg}`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                      {isTransforming ? "Processing..." : "Run Prompt Engineer 🤖"}
                    </button>
                  </div>
                </div>

                {/* Output */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold">Transformed Result:</label>
                    {sandboxOutput && (
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(sandboxOutput);
                          setCopiedSandbox(true);
                          setTimeout(() => setCopiedSandbox(false), 1500);
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1 ${cardSubtleBg}`}
                      >
                        {copiedSandbox ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div
                    className={`w-full h-full min-h-[140px] p-3 rounded-xl border text-xs whitespace-pre-wrap font-mono leading-relaxed overflow-y-auto ${cardSubtleBg}`}
                  >
                    {sandboxOutput || (
                      <span className={`italic ${textMuted}`}>
                        Click "Run Polish" or "Run Prompt Engineer" to see transformed output here...
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* VIEW 6: SETTINGS (Wispr Flow 5-Row Clean Layout) */}
        {/* ----------------------------------------------------------------------- */}
        {activeTab === "settings" && (
          <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
            <div>
              <h2 className="font-serif text-3xl font-semibold tracking-tight">Settings</h2>
              <p className={`text-xs mt-1 ${textMuted}`}>
                Manage hardware microphone input, Whisper accuracy languages, shortcuts, and API configuration.
              </p>
            </div>

            {/* 5-Row Settings Card */}
            <div className={`rounded-2xl border divide-y divide-current/10 ${cardBg}`}>
              {/* Row 1: Shortcuts */}
              <div className="p-6 flex items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
                    <Keyboard className={`w-5 h-5 ${accentTeal}`} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">Shortcuts</h3>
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
                  onClick={() => setActiveSettingsModal("shortcuts")}
                  className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all ${cardSubtleBg}`}
                >
                  Change
                </button>
              </div>

              {/* Row 2: Microphone */}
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
                    refreshInputDevices();
                    setActiveSettingsModal("microphone");
                  }}
                  className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all ${cardSubtleBg}`}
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
                    <h3 className="text-sm font-semibold">My languages</h3>
                    <p className={`text-xs mt-0.5 ${textMuted}`}>
                      {selectedLangObj.name} ({selectedLang}) · Tier 1 High Accuracy
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveSettingsModal("languages")}
                  className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all ${cardSubtleBg}`}
                >
                  Change
                </button>
              </div>

              {/* Row 4: Groq API Key & Model */}
              <div className="p-6 flex items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
                    <KeyRound className={`w-5 h-5 ${accentTeal}`} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">Groq API Key & Model</h3>
                    <p className={`text-xs mt-0.5 ${textMuted}`}>
                      {apiKey
                        ? `${apiKey.slice(0, 7)}••••••••${apiKey.slice(-4)} · Whisper Large v3 + Llama 3.3 70B`
                        : "Not configured (Required for dictation)"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setTempApiKeyInput(apiKey);
                    setActiveSettingsModal("api_key");
                  }}
                  className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all ${cardSubtleBg}`}
                >
                  Change
                </button>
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
                  onClick={() => setActiveSettingsModal("theme")}
                  className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all ${cardSubtleBg}`}
                >
                  Change
                </button>
              </div>

              {/* Row 6: Privacy & Data Storage (PR 4) */}
              <div className="p-6 flex items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${cardSubtleBg}`}>
                    <Trash2 className={`w-5 h-5 ${accentTeal}`} />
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
                  onClick={() => setActiveSettingsModal("privacy")}
                  className={`px-4 py-1.5 rounded-xl border text-xs font-medium hover:bg-black/5 transition-all ${cardSubtleBg}`}
                >
                  Configure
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
          </div>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* VIEW 7: DICTATION (History Timeline) */}
        {/* ----------------------------------------------------------------------- */}
        {activeTab === "dictation" && (
          <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-3xl font-semibold tracking-tight">Dictation History</h2>
                <p className={`text-xs mt-1 ${textMuted}`}>
                  Review, search, and copy past transcriptions with active application tags.
                </p>
              </div>

              {/* Search & Bulk Clear */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-72">
                  <Search className={`w-4 h-4 absolute left-3 top-3 ${textMuted}`} />
                  <input
                    type="text"
                    placeholder="Search dictations..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs border outline-none ${
                      isDark
                        ? "bg-[#201D19] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                        : "bg-white border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                    }`}
                  />
                </div>
                {entries.length > 0 && (
                  <button
                    onClick={handleClearAllDictations}
                    title="Delete all dictation history"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium text-red-500 border-red-500/20 hover:bg-red-500/10 transition-all shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Clear All</span>
                  </button>
                )}
              </div>
            </div>

            {/* History Cards */}
            <div className="flex flex-col gap-4">
              {filteredEntries.map((entry) => {
                const isCopied = copiedId === entry.id;
                const showVerbatim = dictationViewVerbatim[entry.id];
                return (
                  <div key={entry.id} className={`p-6 rounded-2xl border flex flex-col gap-3 ${cardBg}`}>
                    {/* Header info */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-medium ${textMuted}`}>{entry.timestamp}</span>
                        {entry.active_app && (
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${cardSubtleBg}`}>
                            {entry.active_app}
                          </span>
                        )}
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${cardSubtleBg} ${textMuted}`}>
                          {entry.word_count} words · {entry.duration_sec}s
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() =>
                            setDictationViewVerbatim((prev) => ({
                              ...prev,
                              [entry.id]: !prev[entry.id],
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-all ${cardSubtleBg}`}
                        >
                          {showVerbatim ? "Show Polished" : "Show Verbatim"}
                        </button>
                        <button
                          onClick={() => copyText(entry.id, entry.polished_text)}
                          className={`p-1.5 rounded-lg border text-xs font-medium transition-all ${cardSubtleBg}`}
                          title="Copy polished text"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteDictation(entry.id)}
                          className={`p-1.5 rounded-lg border text-xs font-medium hover:text-red-500 hover:border-red-500/30 transition-all ${cardSubtleBg}`}
                          title="Delete this dictation entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Text Body */}
                    <div className="pt-1">
                      {showVerbatim ? (
                        <div className={`p-3 rounded-xl border text-xs font-mono whitespace-pre-wrap leading-relaxed ${cardSubtleBg}`}>
                          <span className="text-[10px] uppercase font-bold text-amber-500 block mb-1">
                            Raw Spoken Transcript:
                          </span>
                          {entry.raw_text}
                        </div>
                      ) : (
                        <p className="text-sm font-serif leading-relaxed">{entry.polished_text}</p>
                      )}
                    </div>
                  </div>
                );
              })}

              {filteredEntries.length === 0 && (
                <div className={`py-16 text-center border rounded-2xl border-dashed ${textMuted}`}>
                  No dictation entries found. Press{" "}
                  <kbd className={isDark ? "suki-keycap-dark" : "suki-keycap-light"}>
                    {hotkey}
                  </kbd>{" "}
                  to dictate your first thought!
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* POPUP MODALS FOR SETTINGS */}
      {/* ========================================================================= */}

      {/* Modal 1: Shortcuts */}
      {activeSettingsModal === "shortcuts" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <h3 className="font-serif text-lg font-semibold">Shortcut Configuration</h3>
              <button
                onClick={() => {
                  setIsRecordingShortcut(false);
                  setActiveSettingsModal("none");
                }}
                className={`p-1 rounded-lg ${textMuted} hover:text-current`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              <div>
                <label className="font-semibold block mb-1.5">Activation Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setHotkeyMode("toggle");
                      localStorage.setItem("suki_hotkey_mode", "toggle");
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      hotkeyMode === "toggle"
                        ? `${accentBorder} ${accentBg} font-semibold`
                        : `${cardSubtleBg}`
                    }`}
                  >
                    <span className="block font-medium">Hands-Free Toggle</span>
                    <span className={`text-[10px] block mt-1 ${textMuted}`}>
                      Press to start, press again to stop and paste
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setHotkeyMode("hold");
                      localStorage.setItem("suki_hotkey_mode", "hold");
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      hotkeyMode === "hold"
                        ? `${accentBorder} ${accentBg} font-semibold`
                        : `${cardSubtleBg}`
                    }`}
                  >
                    <span className="block font-medium">Push-to-Talk Hold</span>
                    <span className={`text-[10px] block mt-1 ${textMuted}`}>
                      Hold key down while speaking, release to paste
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1.5">Global Keybinding</label>
                <div className={`p-4 rounded-xl border flex items-center justify-between ${cardSubtleBg}`}>
                  <kbd className={isDark ? "suki-keycap-dark text-sm px-2 py-1" : "suki-keycap-light text-sm px-2 py-1"}>
                    {hotkey}
                  </kbd>
                  <button
                    onClick={() => setIsRecordingShortcut((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      isRecordingShortcut ? "bg-red-500/20 text-red-500 border-red-500/40 animate-pulse" : cardBg
                    }`}
                  >
                    {isRecordingShortcut ? "Press keys now..." : "Record New Shortcut"}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-current/10">
              <button
                onClick={() => {
                  setIsRecordingShortcut(false);
                  setActiveSettingsModal("none");
                }}
                className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Microphone */}
      {activeSettingsModal === "microphone" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-lg p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <h3 className="font-serif text-lg font-semibold">Select Input Microphone</h3>
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`p-1 rounded-lg ${textMuted} hover:text-current`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className={`text-xs ${textMuted}`}>
              Windows audio hardware devices detected via low-level CPAL WASAPI enumeration:
            </p>

            <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
              {/* Default Option */}
              <div
                onClick={() => {
                  setSelectedMic("");
                  localStorage.removeItem("suki_selected_mic");
                }}
                className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                  !selectedMic
                    ? `${accentBorder} ${accentBg} font-semibold`
                    : `${cardSubtleBg} hover:bg-black/5`
                }`}
              >
                <div className="flex items-center gap-3">
                  <Mic className="w-4 h-4" />
                  <span className="text-xs">Auto-detect (Default Windows Microphone)</span>
                </div>
                {!selectedMic && <Check className="w-4 h-4 text-emerald-500" />}
              </div>

              {/* Hardware devices */}
              {availableMics.map((micName) => {
                const isSelected = selectedMic === micName;
                return (
                  <div
                    key={micName}
                    onClick={() => {
                      setSelectedMic(micName);
                      localStorage.setItem("suki_selected_mic", micName);
                    }}
                    className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? `${accentBorder} ${accentBg} font-semibold`
                        : `${cardSubtleBg} hover:bg-black/5`
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Mic className="w-4 h-4 text-emerald-500" />
                      <span className="text-xs truncate">{micName}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-500" />}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-current/10">
              <button
                onClick={refreshInputDevices}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${cardSubtleBg}`}
              >
                Refresh Devices
              </button>
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: My Languages */}
      {activeSettingsModal === "languages" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-xl p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 max-h-[85vh] ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <div>
                <h3 className="font-serif text-lg font-semibold">Select Dictation Language</h3>
                <p className={`text-xs mt-0.5 ${textMuted}`}>
                  Pin language codes directly to Whisper multipart payloads for higher accuracy.
                </p>
              </div>
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`p-1 rounded-lg ${textMuted} hover:text-current`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-5 overflow-y-auto pr-1">
              {LANGUAGE_TIERS.map((tierGroup) => (
                <div key={tierGroup.tier} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-emerald-500">
                      {tierGroup.tier}
                    </span>
                    <span className={`text-[10px] ${textMuted}`}>{tierGroup.description}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {tierGroup.languages.map((lang) => {
                      const isSelected = selectedLang === lang.code;
                      return (
                        <div
                          key={lang.code}
                          onClick={() => {
                            setSelectedLang(lang.code);
                            localStorage.setItem("suki_selected_lang", lang.code);
                            localStorage.setItem("suki_language", lang.code);
                            localStorage.setItem("suki_language_label", lang.name);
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
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Groq API Key & Model */}
      {activeSettingsModal === "api_key" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <h3 className="font-serif text-lg font-semibold">Groq API Key</h3>
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`p-1 rounded-lg ${textMuted} hover:text-current`}
              >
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
                    onChange={(e) => setTempApiKeyInput(e.target.value)}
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
                  >
                    {showKeySecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <a
                href="https://console.groq.com/keys"
                target="_blank"
                rel="noreferrer"
                className={`flex items-center gap-1.5 underline ${accentTeal}`}
              >
                Get a free API key at console.groq.com
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-current/10">
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`px-4 py-2 rounded-xl text-xs font-medium border ${cardSubtleBg}`}
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const trimmed = tempApiKeyInput.trim();
                  setApiKey(trimmed);
                  localStorage.removeItem("suki_groq_api_key");
                  try {
                    await invoke("set_api_key", { key: trimmed });
                    setStatusBanner("API key secured in Windows Credential Manager.");
                    setTimeout(() => setStatusBanner(null), 3000);
                  } catch (err) {
                    console.error("Keyring error:", err);
                    setStatusBanner(`Keyring error: ${String(err)}`);
                  }
                  setActiveSettingsModal("none");
                }}
                className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}
              >
                Save Key (Windows Credential Manager)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Theme & Startup */}
      {activeSettingsModal === "theme" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl flex flex-col gap-4 ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <h3 className="font-serif text-lg font-semibold">Theme & Startup Configuration</h3>
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`p-1 rounded-lg ${textMuted} hover:text-current`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              <div>
                <label className="font-semibold block mb-1.5">Editorial Theme</label>
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => {
                      setTheme("light");
                      localStorage.setItem("suki_theme", "light");
                    }}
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
                    onClick={() => {
                      setTheme("dark");
                      localStorage.setItem("suki_theme", "dark");
                    }}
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
                  onClick={handleToggleAutoStart}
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
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 6: Privacy, Retention & Security (PR 4) */}
      {activeSettingsModal === "privacy" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-lg p-6 rounded-2xl border shadow-2xl flex flex-col gap-5 max-h-[85vh] overflow-y-auto ${cardBg}`}>
            <div className="flex items-center justify-between pb-3 border-b border-current/10">
              <div>
                <h3 className="font-serif text-lg font-semibold">Privacy & Data Governance</h3>
                <p className={`text-xs mt-0.5 ${textMuted}`}>
                  Control local SQLite retention, sensitive app filtering, and metadata transmission.
                </p>
              </div>
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`p-1 rounded-lg ${textMuted} hover:text-current`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. History Retention */}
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
                    onClick={() => handleUpdateRetention(item.val)}
                    className={`py-2 px-1 rounded-xl border text-center font-medium transition-all text-[11px] ${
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

            {/* 2. Window Title Sending Toggle */}
            <div
              onClick={handleToggleSendWindowTitle}
              className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${cardSubtleBg}`}
            >
              <div>
                <span className="font-semibold text-xs block">Send Window Title to AI Model</span>
                <span className={`text-[11px] block mt-0.5 ${textMuted}`}>
                  {sendWindowTitle
                    ? "Active app title (e.g., 'Slack' or 'VS Code') is passed to Groq for tone formatting."
                    : "Strict Privacy: App title is replaced with 'Text Editor' so active window details never leave your PC."}
                </span>
              </div>
              <input
                type="checkbox"
                checked={sendWindowTitle}
                onChange={() => {}}
                className="w-4 h-4 rounded cursor-pointer"
              />
            </div>

            {/* 3. Sensitive App Don't-Log List */}
            <div>
              <label className="font-semibold text-xs block mb-1">
                Sensitive Apps & Windows ("Don't Log" Filter)
              </label>
              <p className={`text-[11px] mb-2 ${textMuted}`}>
                Dictations in windows matching these keywords will paste normally, but will NEVER be saved to SQLite history.
              </p>

              <div className="flex flex-wrap gap-1.5 mb-2.5 max-h-32 overflow-y-auto p-1">
                {dontLogKeywords.map((kw) => (
                  <span
                    key={kw}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border font-mono ${cardSubtleBg}`}
                  >
                    <span>{kw}</span>
                    <button
                      onClick={() => removeDontLogKeyword(kw)}
                      className="hover:text-red-500 transition-colors"
                      title="Remove keyword"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add app keyword (e.g., KeePass, Banking)..."
                  value={newDontLogInput}
                  onChange={(e) => setNewDontLogInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addDontLogKeyword(newDontLogInput);
                    }
                  }}
                  className={`flex-1 px-3 py-2 rounded-xl border text-xs outline-none ${
                    isDark
                      ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                      : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                  }`}
                />
                <button
                  onClick={() => addDontLogKeyword(newDontLogInput)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border ${cardSubtleBg}`}
                >
                  Add
                </button>
              </div>
            </div>

            {/* 4. Danger Zone: Clear History */}
            <div className="pt-3 border-t border-red-500/20 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-red-500 block">Erase All Dictation History</span>
                <span className={`text-[10px] block ${textMuted}`}>
                  Permanently deletes all rows from local SQLite database.
                </span>
              </div>
              <button
                onClick={handleClearAllDictations}
                className="px-3 py-1.5 rounded-xl border text-xs font-medium text-red-500 border-red-500/30 hover:bg-red-500/10 transition-all"
              >
                Clear History
              </button>
            </div>

            <div className="flex justify-end pt-2 border-t border-current/10">
              <button
                onClick={() => setActiveSettingsModal("none")}
                className={`px-4 py-2 rounded-xl text-xs font-medium ${buttonPrimary}`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
