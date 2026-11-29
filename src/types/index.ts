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

export type ThemeMode = "light" | "dark";
export type StylePreset = "formal" | "casual" | "very_casual" | "excited";
export type CleanupLevel = "none" | "light" | "medium";
export type TransformMode = "standard" | "polish" | "prompt_engineer";
export type HotkeyMode = "toggle" | "hold";

export const DEFAULT_TONE_PROFILES: ToneProfileRule[] = [
  {
    id: "code",
    name: "Code & Terminal Mode",
    keywords: ["Visual Studio Code", "Cursor", "PowerShell", "Ubuntu", "WSL", "GitHub", "Terminal"],
    prompt_rule:
      "Preserve technical terms, camelCase/snake_case identifiers, and CLI commands accurately. Do not auto-capitalize CLI flags or code snippets.",
  },
  {
    id: "pro",
    name: "Professional & Work",
    keywords: ["Gmail", "Outlook", "Slack", "Teams", "Notion", "Docs", "LinkedIn"],
    prompt_rule:
      "Use crisp, well-structured professional grammar, proper capitalization, and clean bullet points if multiple items are listed.",
  },
  {
    id: "casual",
    name: "Casual Chat Mode",
    keywords: ["WhatsApp", "Discord", "Telegram", "Instagram", "Messages"],
    prompt_rule:
      "Keep the tone warm, conversational, and natural. Avoid overly stiff corporate phrasing or unnecessary trailing periods on short one-liners.",
  },
];

export const DEFAULT_DICTIONARY_WORDS = [
  "Suki",
  "Tauri",
  "PostgreSQL",
  "TypeScript",
  "TailwindCSS",
  "FastAPI",
  "PyTorch",
  "Next.js",
  "GraphQL",
  "Rust",
  "Docker",
  "Kubernetes",
  "Supabase",
  "React",
];

export const DEFAULT_SNIPPETS: SnippetItem[] = [
  {
    id: "snip_1",
    trigger: "my linkedin",
    replacement: "https://linkedin.com/in/username",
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
    replacement: "alex@company.com",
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

export function getCleanAppName(rawApp?: string): string {
  if (!rawApp || rawApp === "Desktop") return "Desktop";
  const lower = rawApp.toLowerCase();
  if (lower.includes("chrome")) return "Chrome";
  if (lower.includes("code") || lower.includes("visual studio")) return "VS Code";
  if (lower.includes("slack")) return "Slack";
  if (lower.includes("discord")) return "Discord";
  if (lower.includes("teams")) return "Teams";
  if (lower.includes("word")) return "Word";
  if (lower.includes("excel")) return "Excel";
  if (lower.includes("outlook") || lower.includes("mail")) return "Email";
  if (lower.includes("notion")) return "Notion";
  if (lower.includes("terminal") || lower.includes("powershell") || lower.includes("cmd")) return "Terminal";
  if (lower.includes("cursor")) return "Cursor";
  if (lower.includes("telegram")) return "Telegram";
  if (lower.includes("whatsapp")) return "WhatsApp";
  const parts = rawApp.split(/[-—–|]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    return parts[parts.length - 1].length < 20 ? parts[parts.length - 1] : parts[0];
  }
  return rawApp.length > 24 ? rawApp.slice(0, 22) + "…" : rawApp;
}

export function getDayHeader(timestampStr: string): string {
  try {
    const date = new Date(timestampStr.replace(" ", "T"));
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const entryDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diffDays = Math.round((today.getTime() - entryDay.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  } catch {
    return "Earlier";
  }
}
