import { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";

interface DictionaryTabProps {
  dictionaryWords: string[];
  isDark: boolean;
  onAddWord: (word: string) => void;
  onRemoveWord: (word: string) => void;
}

const SUGGESTED_VOCAB = [
  "Suki",
  "Tauri",
  "PostgreSQL",
  "TypeScript",
  "TailwindCSS",
  "FastAPI",
  "PyTorch",
  "GraphQL",
  "Docker",
  "Kubernetes",
  "Supabase",
  "React",
  "Next.js",
  "WebAssembly",
];

export default function DictionaryTab({
  dictionaryWords,
  isDark,
  onAddWord,
  onRemoveWord,
}: DictionaryTabProps) {
  const [dictSearchQuery, setDictSearchQuery] = useState("");
  const [newWordInput, setNewWordInput] = useState("");

  const cardBg = isDark ? "bg-[#201D19] border-[#38332B]" : "bg-white border-[#E7E3DA]";
  const cardSubtleBg = isDark ? "bg-[#2A2520] border-[#3E3830]" : "bg-[#F7F5F0] border-[#E2DFD9]";
  const textMuted = isDark ? "text-[#A09483]" : "text-[#78716C]";
  const accentTeal = isDark ? "text-[#78A989]" : "text-[#115E59]";
  const buttonPrimary = isDark
    ? "bg-[#78A989] text-[#171512] hover:bg-[#8AB89A]"
    : "bg-[#115E59] text-white hover:bg-[#0D4B47]";

  const handleAdd = (word: string) => {
    const trimmed = word.trim();
    if (trimmed) {
      onAddWord(trimmed);
      setNewWordInput("");
    }
  };

  const filteredWords = dictionaryWords.filter((w) =>
    w.toLowerCase().includes(dictSearchQuery.toLowerCase())
  );

  return (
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
            Add technical acronyms, proper nouns, and company terminology to ensure Whisper spells
            them with 100% precision every single time.
          </p>

          {/* Quick Add Suggestion Pills */}
          <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-current/10">
            <span className={`text-[11px] font-medium mr-1 ${textMuted}`}>Quick add:</span>
            {SUGGESTED_VOCAB.filter((w) => !dictionaryWords.includes(w))
              .slice(0, 6)
              .map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => handleAdd(suggestion)}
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
            handleAdd(newWordInput);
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
            className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${buttonPrimary}`}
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
          {filteredWords.map((word) => (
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
                onClick={() => onRemoveWord(word)}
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
  );
}
