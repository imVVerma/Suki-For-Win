import { useState, useMemo } from "react";
import { Search, Trash2, Copy, Check, ChevronDown, ChevronUp, Clock, Sparkles } from "lucide-react";
import { DictationEntry, getCleanAppName, getDayHeader } from "../../types";

interface HistoryTabProps {
  entries: DictationEntry[];
  isDark: boolean;
  hotkey: string;
  onDeleteEntry: (id: number) => void;
  onClearAll: () => void;
}

export default function HistoryTab({
  entries,
  isDark,
  hotkey,
  onDeleteEntry,
  onClearAll,
}: HistoryTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [expandedVerbatim, setExpandedVerbatim] = useState<Record<number, boolean>>({});

  const cardBg = isDark ? "bg-[#201D19] border-[#38332B]" : "bg-white border-[#E7E3DA]";
  const cardSubtleBg = isDark ? "bg-[#2A2520] border-[#3E3830]" : "bg-[#F7F5F0] border-[#E2DFD9]";
  const textMuted = isDark ? "text-[#A09483]" : "text-[#78716C]";

  const filteredEntries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.polished_text.toLowerCase().includes(q) ||
        e.raw_text.toLowerCase().includes(q) ||
        e.active_app.toLowerCase().includes(q)
    );
  }, [entries, searchQuery]);

  // Group entries by day ("Today", "Yesterday", date)
  const groupedEntries = useMemo(() => {
    const groups: Array<{ day: string; items: DictationEntry[] }> = [];
    const map = new Map<string, DictationEntry[]>();

    for (const entry of filteredEntries) {
      const day = getDayHeader(entry.timestamp);
      if (!map.has(day)) {
        map.set(day, []);
        groups.push({ day, items: map.get(day)! });
      }
      map.get(day)!.push(entry);
    }
    return groups;
  }, [filteredEntries]);

  const copyText = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleVerbatim = (id: number) => {
    setExpandedVerbatim((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl font-semibold tracking-tight">Dictation History</h2>
          <p className={`text-xs mt-1 ${textMuted}`}>
            Review, search, and copy past transcriptions with active application tags.
          </p>
        </div>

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
              onClick={onClearAll}
              title="Delete all dictation history"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium text-red-500 border-red-500/20 hover:bg-red-500/10 transition-all shrink-0 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* Grouped Day Sections */}
      {groupedEntries.map((group) => (
        <div key={group.day} className="flex flex-col gap-3">
          {/* Sticky Day Header */}
          <div className="flex items-center gap-2 pt-2">
            <Clock className={`w-3.5 h-3.5 ${textMuted}`} />
            <h3 className="font-serif text-sm font-semibold tracking-wide uppercase opacity-80">
              {group.day}
            </h3>
            <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${cardSubtleBg} ${textMuted}`}>
              {group.items.length} {group.items.length === 1 ? "entry" : "entries"}
            </span>
            <div className={`h-[1px] flex-1 ${isDark ? "bg-[#38332B]" : "bg-[#E7E3DA]"}`} />
          </div>

          {/* Day's Cards */}
          <div className="flex flex-col gap-3">
            {group.items.map((entry) => {
              const isCopied = copiedId === entry.id;
              const isExpanded = !!expandedVerbatim[entry.id];
              const cleanApp = getCleanAppName(entry.active_app);

              return (
                <div
                  key={entry.id}
                  className={`p-5 rounded-2xl border transition-all duration-150 flex flex-col gap-3 group hover:border-[#115E59]/50 ${cardBg}`}
                >
                  {/* Card Header info */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[11px] font-medium ${textMuted}`}>
                        {entry.timestamp.includes(" ") ? entry.timestamp.split(" ")[1] : entry.timestamp}
                      </span>
                      {entry.active_app && (
                        <span
                          title={entry.active_app}
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full border cursor-help ${cardSubtleBg}`}
                        >
                          {cleanApp}
                        </span>
                      )}
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${cardSubtleBg} ${textMuted}`}>
                        {entry.word_count} words · {entry.duration_sec}s
                      </span>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => toggleVerbatim(entry.id)}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition-all ${cardSubtleBg}`}
                        title="Toggle spoken verbatim transcript"
                      >
                        <span className="hidden sm:inline">Verbatim</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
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
                        onClick={() => onDeleteEntry(entry.id)}
                        className={`p-1.5 rounded-lg border text-xs font-medium hover:text-red-500 hover:border-red-500/30 transition-all ${cardSubtleBg}`}
                        title="Delete this dictation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Polished Text Body - Selectable */}
                  <div className="pt-0.5 select-text selectable-text">
                    <p className="text-sm font-serif leading-relaxed select-text selectable-text">
                      {entry.polished_text}
                    </p>
                  </div>

                  {/* Collapsible Verbatim Drawer */}
                  {isExpanded && (
                    <div
                      className={`p-3 rounded-xl border text-xs font-mono whitespace-pre-wrap leading-relaxed select-text selectable-text ${cardSubtleBg}`}
                    >
                      <div className="flex items-center gap-1 text-[10px] uppercase font-bold text-amber-500 mb-1">
                        <Sparkles className="w-3 h-3" />
                        <span>Raw Spoken Transcript:</span>
                      </div>
                      <p className="select-text selectable-text text-[11px] opacity-90">{entry.raw_text}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* Empty State */}
      {filteredEntries.length === 0 && (
        <div className={`py-16 text-center border rounded-2xl border-dashed ${cardBg} ${textMuted}`}>
          No dictation entries found. Press{" "}
          <kbd className={isDark ? "suki-keycap-dark" : "suki-keycap-light"}>
            {hotkey}
          </kbd>{" "}
          to dictate your first thought!
        </div>
      )}
    </div>
  );
}
