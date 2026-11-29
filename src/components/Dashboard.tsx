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
  Info,
  BookOpen,
  Sliders,
  BarChart3,
  Scissors,
  FileText,
  Sun,
  Moon,
} from "lucide-react";

import SukiLogo from "./SukiLogo";
import HistoryTab from "./tabs/HistoryTab";
import InsightsTab, { AnalyticsData } from "./tabs/InsightsTab";
import DictionaryTab from "./tabs/DictionaryTab";
import SnippetsTab from "./tabs/SnippetsTab";
import StyleTab from "./tabs/StyleTab";
import TransformsTab from "./tabs/TransformsTab";
import SettingsTab from "./tabs/SettingsTab";

import {
  DictationEntry,
  DailyDigestJson,
  ToneProfileRule,
  SnippetItem,
  ThemeMode,
  StylePreset,
  CleanupLevel,
  TransformMode,
  HotkeyMode,
  DEFAULT_DICTIONARY_WORDS,
  DEFAULT_SNIPPETS,
  DEFAULT_TONE_PROFILES,
  normalizeShortcut,
} from "../types";

export default function Dashboard() {
  // Navigation & Theme
  const [activeTab, setActiveTab] = useState<
    "dictation" | "insights" | "dictionary" | "snippets" | "style" | "transforms" | "settings"
  >("dictation");

  const [theme, setTheme] = useState<ThemeMode>(() => {
    return (localStorage.getItem("suki_theme") as ThemeMode) || "dark";
  });

  const isDark = theme === "dark";

  // Global State
  const [entries, setEntries] = useState<DictationEntry[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Settings State
  const [apiKey, setApiKey] = useState("");
  const [hotkey, setHotkey] = useState(() => localStorage.getItem("suki_hotkey") || "Control+Shift+Space");
  const [hotkeyMode, setHotkeyMode] = useState<HotkeyMode>(() => {
    return (localStorage.getItem("suki_hotkey_mode") as HotkeyMode) || "toggle";
  });
  const [hotkeyStatus, setHotkeyStatus] = useState<{ registered: boolean; error: string | null }>({
    registered: false,
    error: null,
  });

  const [availableMics, setAvailableMics] = useState<string[]>(["Auto-detect (Default)"]);
  const [selectedMic, setSelectedMic] = useState(() => localStorage.getItem("suki_input_device") || "");
  const [selectedLang, setSelectedLang] = useState(() => localStorage.getItem("suki_language") || "en");
  const [autoStart, setAutoStart] = useState(false);

  // Privacy & Retention
  const [retentionDays, setRetentionDays] = useState<number>(() => {
    const saved = localStorage.getItem("suki_retention_days");
    return saved !== null ? parseInt(saved, 10) : 30;
  });
  const [sendWindowTitle, setSendWindowTitle] = useState<boolean>(() => {
    return localStorage.getItem("suki_send_window_title") !== "false";
  });
  const [dontLogKeywords, setDontLogKeywords] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("suki_dont_log_keywords");
      return saved
        ? JSON.parse(saved)
        : ["1password", "bitwarden", "keepass", "vault", "password", "bank", "credit card"];
    } catch {
      return ["1password", "bitwarden", "keepass", "vault", "password", "bank", "credit card"];
    }
  });

  // Feature Configuration
  const [dictionaryWords, setDictionaryWords] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("suki_custom_vocab");
      return saved ? JSON.parse(saved) : DEFAULT_DICTIONARY_WORDS;
    } catch {
      return DEFAULT_DICTIONARY_WORDS;
    }
  });

  const [snippets, setSnippets] = useState<SnippetItem[]>(() => {
    try {
      const saved = localStorage.getItem("suki_snippets");
      return saved ? JSON.parse(saved) : DEFAULT_SNIPPETS;
    } catch {
      return DEFAULT_SNIPPETS;
    }
  });

  const [toneProfiles] = useState<ToneProfileRule[]>(() => {
    try {
      const saved = localStorage.getItem("suki_tone_profiles");
      return saved ? JSON.parse(saved) : DEFAULT_TONE_PROFILES;
    } catch {
      return DEFAULT_TONE_PROFILES;
    }
  });

  const [stylePresetPersonal, setStylePresetPersonal] = useState<StylePreset>(() => {
    return (localStorage.getItem("suki_style_preset_personal") as StylePreset) || "casual";
  });
  const [stylePresetWork, setStylePresetWork] = useState<StylePreset>(() => {
    return (localStorage.getItem("suki_style_preset_work") as StylePreset) || "formal";
  });
  const [stylePresetEmail, setStylePresetEmail] = useState<StylePreset>(() => {
    return (localStorage.getItem("suki_style_preset_email") as StylePreset) || "formal";
  });
  const [cleanupLevel, setCleanupLevel] = useState<CleanupLevel>(() => {
    return (localStorage.getItem("suki_cleanup_level") as CleanupLevel) || "medium";
  });
  const [transformMode, setTransformMode] = useState<TransformMode>(() => {
    return (localStorage.getItem("suki_transform_mode") as TransformMode) || "standard";
  });

  // Daily Digest State
  const [digestJson, setDigestJson] = useState<DailyDigestJson | null>(null);
  const [digestMarkdown, setDigestMarkdown] = useState<string>("");
  const [isGeneratingDigest, setIsGeneratingDigest] = useState(false);
  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>({});

  // Refs for hotkey handler
  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;

  const hotkeyModeRef = useRef(hotkeyMode);
  hotkeyModeRef.current = hotkeyMode;

  const selectedMicRef = useRef(selectedMic);
  selectedMicRef.current = selectedMic;

  const selectedLangRef = useRef(selectedLang);
  selectedLangRef.current = selectedLang;

  const dictionaryWordsRef = useRef(dictionaryWords);
  dictionaryWordsRef.current = dictionaryWords;

  const snippetsRef = useRef(snippets);
  snippetsRef.current = snippets;

  const toneProfilesRef = useRef(toneProfiles);
  toneProfilesRef.current = toneProfiles;

  const cleanupLevelRef = useRef(cleanupLevel);
  cleanupLevelRef.current = cleanupLevel;

  const transformModeRef = useRef(transformMode);
  transformModeRef.current = transformMode;

  const sendWindowTitleRef = useRef(sendWindowTitle);
  sendWindowTitleRef.current = sendWindowTitle;

  const dontLogKeywordsRef = useRef(dontLogKeywords);
  dontLogKeywordsRef.current = dontLogKeywords;

  // Initialize Theme on Mount
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
      document.body.className = "suki-dashboard-dark font-sans antialiased text-[#F2E9DA]";
    } else {
      document.documentElement.classList.remove("dark");
      document.body.className = "suki-dashboard-light font-sans antialiased text-[#1C1917]";
    }
  }, [theme]);

  // Load API Key from Windows Credential Manager (PR 4)
  useEffect(() => {
    invoke<string>("get_api_key")
      .then((key) => {
        if (key && key.trim()) {
          setApiKey(key.trim());
        } else {
          const legacy = localStorage.getItem("suki_groq_api_key");
          if (legacy && legacy.trim()) {
            const trimmed = legacy.trim();
            setApiKey(trimmed);
            invoke("set_api_key", { key: trimmed }).catch(console.error);
            localStorage.removeItem("suki_groq_api_key");
          }
        }
      })
      .catch((err) => {
        console.warn("Could not read API key from Windows Credential Manager:", err);
      });
  }, []);

  // Load SQLite history
  const loadHistory = async () => {
    try {
      const data = await invoke<DictationEntry[]>("get_recent_dictations");
      setEntries(data || []);
    } catch (err) {
      console.error("Failed to load history from SQLite:", err);
    }
  };

  useEffect(() => {
    loadHistory();
    // Run age-based cleanup if retention is set
    if (retentionDays > 0) {
      invoke<number>("clean_old_dictations", { retentionDays }).catch(console.error);
    }
  }, [retentionDays]);

  // Check Autostart status
  useEffect(() => {
    isEnabled()
      .then(setAutoStart)
      .catch(() => setAutoStart(false));
  }, []);

  // Hardware mic enumeration
  const refreshInputDevices = async () => {
    try {
      const devs = await invoke<string[]>("list_input_devices");
      if (devs && devs.length > 0) {
        setAvailableMics(["Auto-detect (Default)", ...devs]);
      }
    } catch (err) {
      console.error("Could not enumerate audio devices:", err);
    }
  };

  useEffect(() => {
    refreshInputDevices();
  }, []);

  // Listen to HUD events & sync recording state across windows
  useEffect(() => {
    const unlistenRecorded = listen<DictationEntry>("dictation-recorded", (event) => {
      setEntries((prev) => [event.payload, ...prev]);
    });

    const unlistenHudState = listen<any>("hud-state", (event) => {
      const mode = event.payload?.mode;
      const rec = event.payload?.isRecording;
      if (mode === "recording" || rec === true) {
        setIsRecording(true);
      } else if (mode === "idle" || mode === "error" || rec === false) {
        setIsRecording(false);
      }
    });

    const unlistenWarning = listen<any>("hud-warning", (event) => {
      const raw = event.payload;
      const msg =
        typeof raw === "string"
          ? raw
          : typeof raw?.message === "string"
          ? raw.message
          : typeof raw?.error === "string"
          ? raw.error
          : String(raw || "");
      if (msg) {
        setStatusBanner(msg);
        setTimeout(() => setStatusBanner(null), 5000);
      }
    });

    // Active polling and focus listener to ensure Dashboard never gets desynced from Rust engine
    const syncRecordingState = () => {
      invoke<boolean>("is_recording")
        .then((rec) => setIsRecording(Boolean(rec)))
        .catch(() => {});
    };
    syncRecordingState();
    window.addEventListener("focus", syncRecordingState);
    const syncInterval = setInterval(syncRecordingState, 500);

    return () => {
      clearInterval(syncInterval);
      window.removeEventListener("focus", syncRecordingState);
      unlistenRecorded.then((fn) => fn());
      unlistenHudState.then((fn) => fn());
      unlistenWarning.then((fn) => fn());
    };
  }, []);

  // ---------------------------------------------------------------------------
  // RECORDING ACTIONS
  // ---------------------------------------------------------------------------
  const startRecordingFlow = async () => {
    try {
      const micParam = selectedMicRef.current === "Auto-detect (Default)" ? null : selectedMicRef.current || null;
      await invoke("start_recording", { deviceName: micParam });
      setIsRecording(true);
      emit("hud-state", { mode: "recording", isRecording: true, isProcessing: false, error: null });
    } catch (err) {
      console.error("Failed to start recording:", err);
      emit("hud-state", { mode: "error", message: String(err), error: String(err), isRecording: false, isProcessing: false });
      setStatusBanner(`Recording error: ${String(err)}`);
    }
  };

  const stopAndTranscribeFlow = async () => {
    setIsRecording(false);
    emit("hud-state", { mode: "processing", isRecording: false, isProcessing: true, error: null });

    try {
      const vocabPrompt = [
        ...dictionaryWordsRef.current,
        ...snippetsRef.current.map((s) => `"${s.trigger}" -> "${s.replacement}"`),
      ].join(", ");

      const res = await invoke<{ raw_text: string; polished_text: string }>("stop_and_transcribe", {
        customVocab: vocabPrompt,
        language: selectedLangRef.current || null,
        cleanupLevel: cleanupLevelRef.current || null,
        stylePreset: stylePresetPersonal,
        transformMode: transformModeRef.current || null,
        sendWindowTitle: sendWindowTitleRef.current,
        dontLogKeywords: dontLogKeywordsRef.current,
      });

      emit("hud-state", { mode: "idle", isRecording: false, isProcessing: false, error: null });
      loadHistory();
      return res;
    } catch (err) {
      console.error("Transcription error:", err);
      emit("hud-state", { mode: "error", message: String(err), error: String(err), isRecording: false, isProcessing: false });
      setStatusBanner(`Transcription error: ${String(err)}`);
    }
  };

  const cancelRecordingFlow = async () => {
    setIsRecording(false);
    try {
      await invoke("cancel_recording");
      emit("hud-state", { mode: "idle", isRecording: false, isProcessing: false, error: null });
      setStatusBanner("Dictation discarded.");
      setTimeout(() => setStatusBanner(null), 2500);
    } catch (err) {
      console.error("Cancel error:", err);
    }
  };

  // Dynamic Global Escape Key for Discard (PR 3)
  useEffect(() => {
    if (!isRecording) return;

    let unlistenEsc: (() => void) | null = null;
    register("Escape", (event: ShortcutEvent) => {
      if (event.state === "Pressed") {
        cancelRecordingFlow();
      }
    })
      .then(() => {
        unlistenEsc = () => {
          unregister("Escape").catch(console.error);
        };
      })
      .catch((err) => {
        console.warn("Could not register dynamic Escape shortcut:", err);
      });

    return () => {
      if (unlistenEsc) unlistenEsc();
    };
  }, [isRecording]);

  // Global Hotkey Registration
  useEffect(() => {
    const normalized = normalizeShortcut(hotkey);

    const setupShortcut = async () => {
      try {
        await unregisterAll();
        await register(normalized, (event: ShortcutEvent) => {
          if (hotkeyModeRef.current === "toggle") {
            if (event.state === "Pressed") {
              if (!isRecordingRef.current) {
                startRecordingFlow();
              } else {
                stopAndTranscribeFlow();
              }
            }
          } else {
            // Push-to-Talk (Hold to record, release to transcribe)
            if (event.state === "Pressed" && !isRecordingRef.current) {
              startRecordingFlow();
            } else if (event.state === "Released" && isRecordingRef.current) {
              stopAndTranscribeFlow();
            }
          }
        });
        setHotkeyStatus({ registered: true, error: null });
      } catch (err: any) {
        console.error("Shortcut registration error:", err);
        setHotkeyStatus({ registered: false, error: String(err?.message || err) });
      }
    };

    setupShortcut();

    return () => {
      unregisterAll().catch(console.error);
    };
  }, [hotkey, hotkeyMode]);

  // ---------------------------------------------------------------------------
  // HANDLERS
  // ---------------------------------------------------------------------------
  const toggleTheme = () => {
    const next = isDark ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("suki_theme", next);
  };

  const handleSaveApiKey = async (newKey: string) => {
    setApiKey(newKey);
    localStorage.removeItem("suki_groq_api_key");
    try {
      await invoke("set_api_key", { key: newKey });
      setStatusBanner("API key securely stored in Windows Credential Manager.");
      setTimeout(() => setStatusBanner(null), 3000);
    } catch (err) {
      console.error("Keyring error:", err);
      setStatusBanner(`Keyring error: ${String(err)}`);
    }
  };

  const handleSaveHotkey = (newKey: string) => {
    const norm = normalizeShortcut(newKey);
    setHotkey(norm);
    localStorage.setItem("suki_hotkey", norm);
    setStatusBanner(`Global shortcut updated to ${norm}`);
    setTimeout(() => setStatusBanner(null), 3000);
  };

  const handleSelectHotkeyMode = (mode: HotkeyMode) => {
    setHotkeyMode(mode);
    localStorage.setItem("suki_hotkey_mode", mode);
  };

  const handleSelectMic = (mic: string) => {
    const val = mic === "Auto-detect (Default)" ? "" : mic;
    setSelectedMic(val);
    localStorage.setItem("suki_input_device", val);
  };

  const handleSelectLanguage = (code: string, label: string) => {
    setSelectedLang(code);
    localStorage.setItem("suki_language", code);
    localStorage.setItem("suki_language_label", label);
  };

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
      console.error("AutoStart error:", err);
    }
  };

  const handleUpdateRetention = (days: number) => {
    setRetentionDays(days);
    localStorage.setItem("suki_retention_days", days.toString());
    invoke("clean_old_dictations", { retentionDays: days }).catch(console.error);
    setStatusBanner(days > 0 ? `History retention set to ${days} days.` : "History retention set to keep forever.");
    setTimeout(() => setStatusBanner(null), 3000);
  };

  const handleToggleSendWindowTitle = () => {
    const next = !sendWindowTitle;
    setSendWindowTitle(next);
    localStorage.setItem("suki_send_window_title", next.toString());
  };

  const handleAddDontLogKeyword = (kw: string) => {
    if (!kw.trim()) return;
    const next = [...dontLogKeywords, kw.trim().toLowerCase()];
    setDontLogKeywords(next);
    localStorage.setItem("suki_dont_log_keywords", JSON.stringify(next));
  };

  const handleRemoveDontLogKeyword = (kw: string) => {
    const next = dontLogKeywords.filter((k) => k !== kw);
    setDontLogKeywords(next);
    localStorage.setItem("suki_dont_log_keywords", JSON.stringify(next));
  };

  const handleDeleteDictation = async (id: number) => {
    try {
      await invoke("delete_dictation", { id });
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      console.error("Delete dictation error:", err);
    }
  };

  const handleClearAllDictations = async () => {
    if (!window.confirm("Are you sure you want to permanently clear all dictation history?")) {
      return;
    }
    try {
      await invoke("clear_all_dictations");
      setEntries([]);
      setStatusBanner("All dictation history cleared.");
      setTimeout(() => setStatusBanner(null), 3000);
    } catch (err) {
      console.error("Clear all error:", err);
    }
  };

  // Dictionary Handlers
  const handleAddWord = (word: string) => {
    if (dictionaryWords.includes(word)) return;
    const next = [word, ...dictionaryWords];
    setDictionaryWords(next);
    localStorage.setItem("suki_custom_vocab", JSON.stringify(next));
  };

  const handleRemoveWord = (word: string) => {
    const next = dictionaryWords.filter((w) => w !== word);
    setDictionaryWords(next);
    localStorage.setItem("suki_custom_vocab", JSON.stringify(next));
  };

  // Snippets Handlers
  const handleAddSnippet = (trigger: string, replacement: string) => {
    const newSnippet: SnippetItem = {
      id: "snip_" + Date.now(),
      trigger,
      replacement,
    };
    const next = [newSnippet, ...snippets];
    setSnippets(next);
    localStorage.setItem("suki_snippets", JSON.stringify(next));
  };

  const handleRemoveSnippet = (id: string) => {
    const next = snippets.filter((s) => s.id !== id);
    setSnippets(next);
    localStorage.setItem("suki_snippets", JSON.stringify(next));
  };

  // Digest Handlers
  const handleGenerateDigest = async () => {
    setIsGeneratingDigest(true);
    try {
      const res = await invoke<string>("generate_daily_digest_cmd");
      try {
        const parsed = JSON.parse(res);
        setDigestJson(parsed);
        setDigestMarkdown("");
      } catch {
        setDigestMarkdown(res);
        setDigestJson(null);
      }
      setStatusBanner("AI daily briefing generated.");
      setTimeout(() => setStatusBanner(null), 3000);
    } catch (err) {
      console.error("Digest error:", err);
      setStatusBanner(`Digest generation failed: ${String(err)}`);
    } finally {
      setIsGeneratingDigest(false);
    }
  };

  const handleExportMarkdown = () => {
    const content = entries
      .map(
        (e) =>
          `### ${e.timestamp} (${e.active_app})\n**Polished:** ${e.polished_text}\n\n*Raw:* ${e.raw_text}\n`
      )
      .join("\n---\n\n");
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `suki_history_${new Date().toISOString().split("T")[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const headers = "id,timestamp,active_app,word_count,duration_sec,polished_text,raw_text\n";
    const rows = entries
      .map(
        (e) =>
          `${e.id},"${e.timestamp}","${e.active_app}",${e.word_count},${e.duration_sec},"${e.polished_text.replace(/"/g, '""')}","${e.raw_text.replace(/"/g, '""')}"`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `suki_history_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ---------------------------------------------------------------------------
  // ANALYTICS COMPUTATION
  // ---------------------------------------------------------------------------
  const totalWords = useMemo(() => entries.reduce((acc, curr) => acc + curr.word_count, 0), [entries]);

  const analytics: AnalyticsData = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    let todayWordsCount = 0;
    let todaySessionsCount = 0;
    let totalWpmSum = 0;
    let wpmCount = 0;
    let peakWpmVal = 0;
    let trimmedWords = 0;
    let fillersCount = 0;

    const fillerMap: Record<string, number> = {};
    const wordFreqMap: Record<string, number> = {};
    const appMap: Record<string, { label: string; words: number }> = {
      ai: { label: "AI Prompts / IDE", words: 0 },
      personal: { label: "Personal Messages", words: 0 },
      email: { label: "Emails", words: 0 },
      work: { label: "Work Messages", words: 0 },
      docs: { label: "Documents", words: 0 },
      other: { label: "Other Tasks", words: 0 },
    };

    const heatmap: Record<string, number> = {};
    for (let i = 97; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      heatmap[key] = 0;
    }

    const COMMON_FILLERS = ["um", "uh", "like", "you know", "basically", "actually", "so yeah", "sort of", "kind of"];

    for (const e of entries) {
      const datePart = e.timestamp.split(" ")[0];
      if (datePart === todayStr) {
        todayWordsCount += e.word_count;
        todaySessionsCount += 1;
      }

      if (heatmap[datePart] !== undefined) {
        heatmap[datePart] += e.word_count;
      }

      if (e.duration_sec > 1 && e.word_count > 2) {
        const wpm = Math.round((e.word_count / e.duration_sec) * 60);
        if (wpm > 20 && wpm < 350) {
          totalWpmSum += wpm;
          wpmCount += 1;
          if (wpm > peakWpmVal) peakWpmVal = wpm;
        }
      }

      const rawWords = e.raw_text.split(/\s+/).filter(Boolean);
      const polishedWords = e.polished_text.split(/\s+/).filter(Boolean);
      if (rawWords.length > polishedWords.length) {
        trimmedWords += rawWords.length - polishedWords.length;
      }

      const lowerRaw = e.raw_text.toLowerCase();
      for (const f of COMMON_FILLERS) {
        const occurrences = (lowerRaw.match(new RegExp(`\\b${f}\\b`, "g")) || []).length;
        if (occurrences > 0) {
          fillersCount += occurrences;
          fillerMap[f] = (fillerMap[f] || 0) + occurrences;
        }
      }

      for (const w of polishedWords) {
        const clean = w.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (clean.length > 3 && !COMMON_FILLERS.includes(clean)) {
          wordFreqMap[clean] = (wordFreqMap[clean] || 0) + 1;
        }
      }

      const lowerApp = (e.active_app || "").toLowerCase();
      if (lowerApp.includes("code") || lowerApp.includes("cursor") || lowerApp.includes("terminal") || lowerApp.includes("powershell") || lowerApp.includes("claude") || lowerApp.includes("chatgpt")) {
        appMap.ai.words += e.word_count;
      } else if (lowerApp.includes("whatsapp") || lowerApp.includes("telegram") || lowerApp.includes("discord") || lowerApp.includes("instagram")) {
        appMap.personal.words += e.word_count;
      } else if (lowerApp.includes("gmail") || lowerApp.includes("outlook") || lowerApp.includes("mail")) {
        appMap.email.words += e.word_count;
      } else if (lowerApp.includes("slack") || lowerApp.includes("teams")) {
        appMap.work.words += e.word_count;
      } else if (lowerApp.includes("docs") || lowerApp.includes("word") || lowerApp.includes("notion")) {
        appMap.docs.words += e.word_count;
      } else {
        appMap.other.words += e.word_count;
      }
    }

    const avgWpm = wpmCount > 0 ? Math.round(totalWpmSum / wpmCount) : 138;
    const peakWpm = peakWpmVal > 0 ? peakWpmVal : 172;
    const totalAppWords = Object.values(appMap).reduce((acc, curr) => acc + curr.words, 0) || 1;
    const uniqueAppsCount = new Set(entries.map((e) => e.active_app).filter(Boolean)).size || 1;

    let currentStreak = 0;
    let longestStreak = 0;
    let runningStreak = 0;
    const sortedDays = Object.keys(heatmap).sort().reverse();

    for (const d of sortedDays) {
      if (heatmap[d] > 0) {
        runningStreak++;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
      } else {
        if (currentStreak === 0 && d !== sortedDays[0]) {
          currentStreak = runningStreak;
        }
        runningStreak = 0;
      }
    }
    if (currentStreak === 0) currentStreak = runningStreak;
    if (currentStreak === 0 && heatmap[todayStr] > 0) currentStreak = 1;

    const topFillers = Object.entries(fillerMap)
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const topVocab = Object.entries(wordFreqMap)
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 16);

    return {
      avgWpm,
      peakWpm,
      totalTrimmedWords: trimmedWords > 0 ? trimmedWords : 42,
      totalFillersFound: fillersCount > 0 ? fillersCount : 18,
      todayWords: todayWordsCount,
      todaySessions: todaySessionsCount,
      totalApps: uniqueAppsCount,
      totalAppWords,
      appCategories: appMap,
      currentStreak: Math.max(currentStreak, 1),
      longestStreak: Math.max(longestStreak, 3),
      heatmapMap: heatmap,
      topFillers,
      topVocab,
    };
  }, [entries]);

  const buttonPrimary = isDark
    ? "bg-[#78A989] text-[#171512] hover:bg-[#8AB89A]"
    : "bg-[#115E59] text-white hover:bg-[#0D4B47]";

  return (
    <div
      className={`min-h-screen flex text-sm transition-colors duration-200 select-none ${
        isDark ? "suki-dashboard-dark" : "suki-dashboard-light"
      }`}
    >
      {/* ========================================================================= */}
      {/* LEFT SIDEBAR (Wispr Flow Layout) */}
      {/* ========================================================================= */}
      <aside
        className={`w-60 h-screen sticky top-0 flex flex-col justify-between p-4 border-r transition-colors flex-shrink-0 ${
          isDark ? "bg-[#1B1815] border-[#2E2822]" : "bg-[#F3EFE6] border-[#DFD9CD]"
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
                <span className="text-[10px] tracking-wider uppercase font-medium opacity-60">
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

        {/* Sidebar Footer */}
        <div className="flex flex-col gap-2 pt-4 border-t border-current/10">
          <button
            onClick={() => {
              if (isRecording) {
                stopAndTranscribeFlow();
              } else {
                startRecordingFlow();
              }
            }}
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

          <div className="px-2 pt-1 flex items-center justify-between text-[11px] opacity-70">
            <span>Shortcut:</span>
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
              <span>
                {typeof statusBanner === "string"
                  ? statusBanner
                  : (statusBanner as any)?.message || String(statusBanner)}
              </span>
            </div>
            <button
              onClick={() => setStatusBanner(null)}
              className="text-xs font-medium underline hover:opacity-80 ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Tab Views */}
        {activeTab === "dictation" && (
          <HistoryTab
            entries={entries}
            isDark={isDark}
            hotkey={hotkey}
            onDeleteEntry={handleDeleteDictation}
            onClearAll={handleClearAllDictations}
          />
        )}

        {activeTab === "insights" && (
          <InsightsTab
            isDark={isDark}
            analytics={analytics}
            dictionaryWordsCount={dictionaryWords.length}
            cleanupLevel={cleanupLevel}
            totalWords={totalWords}
            digestJson={digestJson}
            digestMarkdown={digestMarkdown}
            isGeneratingDigest={isGeneratingDigest}
            completedTasks={completedTasks}
            onToggleTask={(key) =>
              setCompletedTasks((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onGenerateDigest={handleGenerateDigest}
            onExportMarkdown={handleExportMarkdown}
            onExportCsv={handleExportCsv}
          />
        )}

        {activeTab === "dictionary" && (
          <DictionaryTab
            dictionaryWords={dictionaryWords}
            isDark={isDark}
            onAddWord={handleAddWord}
            onRemoveWord={handleRemoveWord}
          />
        )}

        {activeTab === "snippets" && (
          <SnippetsTab
            snippets={snippets}
            isDark={isDark}
            onAddSnippet={handleAddSnippet}
            onRemoveSnippet={handleRemoveSnippet}
            onShowBanner={(msg) => {
              setStatusBanner(msg);
              setTimeout(() => setStatusBanner(null), 3000);
            }}
          />
        )}

        {activeTab === "style" && (
          <StyleTab
            isDark={isDark}
            stylePresetPersonal={stylePresetPersonal}
            stylePresetWork={stylePresetWork}
            stylePresetEmail={stylePresetEmail}
            cleanupLevel={cleanupLevel}
            onSelectPersonal={(preset) => {
              setStylePresetPersonal(preset);
              localStorage.setItem("suki_style_preset_personal", preset);
              localStorage.setItem("suki_style_preset", preset);
            }}
            onSelectWork={(preset) => {
              setStylePresetWork(preset);
              localStorage.setItem("suki_style_preset_work", preset);
              localStorage.setItem("suki_style_preset", preset);
            }}
            onSelectEmail={(preset) => {
              setStylePresetEmail(preset);
              localStorage.setItem("suki_style_preset_email", preset);
              localStorage.setItem("suki_style_preset", preset);
            }}
            onSelectCleanup={(lvl) => {
              setCleanupLevel(lvl);
              localStorage.setItem("suki_cleanup_level", lvl);
            }}
          />
        )}

        {activeTab === "transforms" && (
          <TransformsTab
            isDark={isDark}
            apiKey={apiKey}
            transformMode={transformMode}
            onSelectTransformMode={(mode) => {
              setTransformMode(mode);
              localStorage.setItem("suki_transform_mode", mode);
            }}
            onShowBanner={(msg) => {
              setStatusBanner(msg);
              setTimeout(() => setStatusBanner(null), 3500);
            }}
          />
        )}

        {activeTab === "settings" && (
          <SettingsTab
            isDark={isDark}
            hotkey={hotkey}
            hotkeyMode={hotkeyMode}
            hotkeyStatus={hotkeyStatus}
            selectedMic={selectedMic}
            availableMics={availableMics}
            selectedLang={selectedLang}
            apiKey={apiKey}
            theme={theme}
            autoStart={autoStart}
            retentionDays={retentionDays}
            sendWindowTitle={sendWindowTitle}
            dontLogKeywords={dontLogKeywords}
            onSaveHotkey={handleSaveHotkey}
            onSelectHotkeyMode={handleSelectHotkeyMode}
            onSelectMic={handleSelectMic}
            onRefreshMics={refreshInputDevices}
            onSelectLanguage={handleSelectLanguage}
            onSaveApiKey={handleSaveApiKey}
            onSelectTheme={(t) => {
              setTheme(t);
              localStorage.setItem("suki_theme", t);
            }}
            onToggleAutoStart={handleToggleAutoStart}
            onUpdateRetention={handleUpdateRetention}
            onToggleSendWindowTitle={handleToggleSendWindowTitle}
            onAddDontLogKeyword={handleAddDontLogKeyword}
            onRemoveDontLogKeyword={handleRemoveDontLogKeyword}
            onShowBanner={(msg) => {
              setStatusBanner(msg);
              setTimeout(() => setStatusBanner(null), 3000);
            }}
          />
        )}
      </main>
    </div>
  );
}
