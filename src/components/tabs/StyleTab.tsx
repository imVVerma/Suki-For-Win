import { useState } from "react";
import { MessageSquare, Briefcase, Mail, Scissors, Check } from "lucide-react";
import { StylePreset, CleanupLevel } from "../../types";

interface StyleTabProps {
  isDark: boolean;
  stylePresetPersonal: StylePreset;
  stylePresetWork: StylePreset;
  stylePresetEmail: StylePreset;
  cleanupLevel: CleanupLevel;
  onSelectPersonal: (preset: StylePreset) => void;
  onSelectWork: (preset: StylePreset) => void;
  onSelectEmail: (preset: StylePreset) => void;
  onSelectCleanup: (level: CleanupLevel) => void;
}

export default function StyleTab({
  isDark,
  stylePresetPersonal,
  stylePresetWork,
  stylePresetEmail,
  cleanupLevel,
  onSelectPersonal,
  onSelectWork,
  onSelectEmail,
  onSelectCleanup,
}: StyleTabProps) {
  const [styleSubTab, setStyleSubTab] = useState<"personal" | "work" | "email" | "cleanup">("personal");

  const cardBg = isDark ? "bg-[#201D19] border-[#38332B]" : "bg-white border-[#E7E3DA]";
  const cardSubtleBg = isDark ? "bg-[#2A2520] border-[#3E3830]" : "bg-[#F7F5F0] border-[#E2DFD9]";
  const textMuted = isDark ? "text-[#A09483]" : "text-[#78716C]";
  const accentBorder = isDark ? "border-[#78A989]" : "border-[#115E59]";

  return (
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
              id: "formal" as StylePreset,
              title: "Formal.",
              subtitle: "Caps + Punctuation",
              preview: "Hey, are you free for lunch tomorrow? Let's do 12 if that works for you.",
              badge: "Complete sentences",
            },
            {
              id: "casual" as StylePreset,
              title: "Casual",
              subtitle: "Caps + Less punctuation",
              preview: "Hey, are you free for lunch tomorrow? Let's do 12 if that works for you",
              badge: "No trailing period",
            },
            {
              id: "very_casual" as StylePreset,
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
                onClick={() => onSelectPersonal(card.id)}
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
              id: "formal" as StylePreset,
              title: "Formal",
              subtitle: "Full capitalization & punctuation",
              preview: "Hi team, please find the quarterly synthesis attached. Let me know if you have any questions.",
            },
            {
              id: "casual" as StylePreset,
              title: "Casual",
              subtitle: "Natural phrasing for Slack & Teams",
              preview: "Hey team, sharing the quarterly synthesis doc. Drop any thoughts or questions below",
            },
            {
              id: "excited" as StylePreset,
              title: "Excited!",
              subtitle: "Warm, energetic exclamation marks",
              preview: "Hey everyone! Super excited to share our quarterly synthesis results! Take a look!",
            },
          ].map((card) => {
            const isSelected = stylePresetWork === card.id;
            return (
              <div
                key={card.id}
                onClick={() => onSelectWork(card.id)}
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
                      S
                    </div>
                    <div className="bg-white/80 dark:bg-black/30 p-3 rounded-2xl rounded-tl-sm text-xs leading-relaxed border border-current/10">
                      {card.preview}
                    </div>
                  </div>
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
              id: "formal" as StylePreset,
              title: "Formal",
              subtitle: "Full executive polish & paragraphs",
              preview: "Dear Alex,\n\nThank you for following up. I have reviewed the proposal and approved the timeline.",
            },
            {
              id: "casual" as StylePreset,
              title: "Casual",
              subtitle: "Modern, direct email cadence",
              preview: "Hi Alex,\n\nThanks for reaching out! Looks great, let's proceed with the agreed timeline.",
            },
            {
              id: "excited" as StylePreset,
              title: "Warm & Excited",
              subtitle: "Friendly and highly appreciative",
              preview: "Hi Alex!\n\nThanks so much for reaching out! Really excited to collaborate on this project!",
            },
          ].map((card) => {
            const isSelected = stylePresetEmail === card.id;
            return (
              <div
                key={card.id}
                onClick={() => onSelectEmail(card.id)}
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
                    <div className="bg-white/80 dark:bg-black/30 p-3 rounded-2xl rounded-tl-sm text-xs leading-relaxed border border-current/10 whitespace-pre-wrap">
                      {card.preview}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AUTO CLEANUP SELECTION */}
      {styleSubTab === "cleanup" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              id: "none" as CleanupLevel,
              title: "None (Verbatim)",
              subtitle: "Zero LLM rewriting",
              desc: "Transcribes exactly what you said, including false starts and stutters. Fast and raw.",
            },
            {
              id: "light" as CleanupLevel,
              title: "Light Cleanup",
              subtitle: "Filler words & grammar",
              desc: "Removes 'um', 'uh', and stutters while preserving your exact phrasing and sentence structure.",
            },
            {
              id: "medium" as CleanupLevel,
              title: "Medium Polish",
              subtitle: "Clarity & conciseness",
              desc: "Eliminates spoken disfluencies and edits smoothly for maximum clarity and punchy flow.",
            },
          ].map((card) => {
            const isSelected = cleanupLevel === card.id;
            return (
              <div
                key={card.id}
                onClick={() => onSelectCleanup(card.id)}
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
                  <p className={`text-xs mt-4 leading-relaxed ${textMuted}`}>{card.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
