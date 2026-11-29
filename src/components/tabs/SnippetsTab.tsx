import { useState } from "react";
import { Plus, Search, Trash2, Copy, ArrowRight, X } from "lucide-react";
import { SnippetItem } from "../../types";

interface SnippetsTabProps {
  snippets: SnippetItem[];
  isDark: boolean;
  onAddSnippet: (trigger: string, replacement: string) => void;
  onRemoveSnippet: (id: string) => void;
  onShowBanner: (msg: string) => void;
}

export default function SnippetsTab({
  snippets,
  isDark,
  onAddSnippet,
  onRemoveSnippet,
  onShowBanner,
}: SnippetsTabProps) {
  const [snippetSearchQuery, setSnippetSearchQuery] = useState("");
  const [showAddSnippetModal, setShowAddSnippetModal] = useState(false);
  const [newSnippetTrigger, setNewSnippetTrigger] = useState("");
  const [newSnippetReplacement, setNewSnippetReplacement] = useState("");

  const cardBg = isDark ? "bg-[#201D19] border-[#38332B]" : "bg-white border-[#E7E3DA]";
  const cardSubtleBg = isDark ? "bg-[#2A2520] border-[#3E3830]" : "bg-[#F7F5F0] border-[#E2DFD9]";
  const textMuted = isDark ? "text-[#A09483]" : "text-[#78716C]";
  const accentTeal = isDark ? "text-[#78A989]" : "text-[#115E59]";
  const buttonPrimary = isDark
    ? "bg-[#78A989] text-[#171512] hover:bg-[#8AB89A]"
    : "bg-[#115E59] text-white hover:bg-[#0D4B47]";

  const handleCreateSnippet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSnippetTrigger.trim() || !newSnippetReplacement.trim()) return;
    onAddSnippet(newSnippetTrigger.trim(), newSnippetReplacement.trim());
    setNewSnippetTrigger("");
    setNewSnippetReplacement("");
    setShowAddSnippetModal(false);
  };

  const filteredSnippets = snippets.filter(
    (s) =>
      s.trigger.toLowerCase().includes(snippetSearchQuery.toLowerCase()) ||
      s.replacement.toLowerCase().includes(snippetSearchQuery.toLowerCase())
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
          className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${buttonPrimary}`}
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
          {filteredSnippets.map((snippet) => (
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
                    onShowBanner(`Copied snippet: "${snippet.trigger}"`);
                  }}
                  className={`p-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 ${cardSubtleBg}`}
                  title="Copy expanded text"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onRemoveSnippet(snippet.id)}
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
              <h3 className="font-serif text-lg font-semibold">Add Voice Snippet</h3>
              <button
                onClick={() => setShowAddSnippetModal(false)}
                className={`p-1 rounded-lg ${textMuted} hover:text-current`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSnippet} className="flex flex-col gap-4 text-xs">
              <div>
                <label className="font-semibold block mb-1">Trigger Phrase (spoken words)</label>
                <input
                  type="text"
                  placeholder='e.g., "my calendly" or "pr disclaimer"'
                  value={newSnippetTrigger}
                  onChange={(e) => setNewSnippetTrigger(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${
                    isDark
                      ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                      : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                  }`}
                  required
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Expanded Text (injected at cursor)</label>
                <textarea
                  rows={4}
                  placeholder="The full text, link, or paragraph to paste..."
                  value={newSnippetReplacement}
                  onChange={(e) => setNewSnippetReplacement(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border outline-none font-mono ${
                    isDark
                      ? "bg-[#29241E] border-[#40382F] text-[#F2E9DA] focus:border-[#78A989]"
                      : "bg-[#F7F5F0] border-[#E2DFD9] text-[#1C1917] focus:border-[#115E59]"
                  }`}
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-current/10">
                <button
                  type="button"
                  onClick={() => setShowAddSnippetModal(false)}
                  className={`px-4 py-2 rounded-xl font-medium border ${cardSubtleBg}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newSnippetTrigger.trim() || !newSnippetReplacement.trim()}
                  className={`px-4 py-2 rounded-xl font-medium ${buttonPrimary}`}
                >
                  Save Snippet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
