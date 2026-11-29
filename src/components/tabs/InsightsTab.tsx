import { useState } from "react";
import {
  Laptop,
  Flame,
  Sparkles,
  Download,
  CheckCircle2,
  Star,
  Scissors,
  Activity,
} from "lucide-react";
import { DailyDigestJson } from "../../types";

export interface AnalyticsData {
  avgWpm: number;
  peakWpm: number;
  totalTrimmedWords: number;
  totalFillersFound: number;
  todayWords: number;
  todaySessions: number;
  totalApps: number;
  totalAppWords: number;
  appCategories: Record<string, { label: string; words: number }>;
  currentStreak: number;
  longestStreak: number;
  heatmapMap: Record<string, number>;
  topFillers: Array<{ word: string; count: number }>;
  topVocab: Array<{ word: string; count: number }>;
}

interface InsightsTabProps {
  isDark: boolean;
  analytics: AnalyticsData;
  dictionaryWordsCount: number;
  cleanupLevel: string;
  totalWords: number;
  digestJson: DailyDigestJson | null;
  digestMarkdown: string;
  isGeneratingDigest: boolean;
  completedTasks: Record<string, boolean>;
  onToggleTask: (key: string) => void;
  onGenerateDigest: () => void;
  onExportMarkdown: () => void;
  onExportCsv: () => void;
}

export default function InsightsTab({
  isDark,
  analytics,
  dictionaryWordsCount,
  cleanupLevel,
  totalWords,
  digestJson,
  digestMarkdown,
  isGeneratingDigest,
  completedTasks,
  onToggleTask,
  onGenerateDigest,
  onExportMarkdown,
  onExportCsv,
}: InsightsTabProps) {
  const [insightsSubTab, setInsightsSubTab] = useState<"usage" | "voice">("usage");

  const cardBg = isDark ? "bg-[#201D19] border-[#38332B]" : "bg-white border-[#E7E3DA]";
  const cardSubtleBg = isDark ? "bg-[#2A2520] border-[#3E3830]" : "bg-[#F7F5F0] border-[#E2DFD9]";
  const textMuted = isDark ? "text-[#A09483]" : "text-[#78716C]";
  const accentTeal = isDark ? "text-[#78A989]" : "text-[#115E59]";
  const accentBg = isDark ? "bg-[#78A989]/15" : "bg-[#115E59]/10";
  const accentBorder = isDark ? "border-[#78A989]" : "border-[#115E59]";
  const buttonPrimary = isDark
    ? "bg-[#78A989] text-[#171512] hover:bg-[#8AB89A]"
    : "bg-[#115E59] text-white hover:bg-[#0D4B47]";

  return (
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
                    {(analytics.totalTrimmedWords + analytics.totalFillersFound + dictionaryWordsCount).toLocaleString()}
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
                    {dictionaryWordsCount} terms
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
            {/* Desktop Usage */}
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

            {/* Daily Streak & Activity Heatmap */}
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

                {/* Heatmap Grid */}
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

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={onExportMarkdown}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${cardSubtleBg}`}
                  title="Export briefing as Markdown"
                >
                  <Download className="w-3.5 h-3.5" />
                  Markdown
                </button>
                <button
                  onClick={onExportCsv}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${cardSubtleBg}`}
                  title="Export raw history as CSV"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  onClick={onGenerateDigest}
                  disabled={isGeneratingDigest}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${buttonPrimary}`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {isGeneratingDigest ? "Synthesizing..." : "Generate Briefing"}
                </button>
              </div>
            </div>

            {/* Render Digest Content */}
            {digestJson ? (
              <div className="flex flex-col gap-5 pt-2 select-text selectable-text">
                {/* Headline */}
                <div className={`p-4 rounded-xl border ${accentBg} ${accentBorder}`}>
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${accentTeal}`}>
                    Executive Summary
                  </span>
                  <p className="font-serif text-base font-medium mt-1 leading-relaxed select-text selectable-text">
                    {digestJson.headline}
                  </p>
                </div>

                {/* Work by app & Action items */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Work Highlights */}
                  <div className={`p-4 rounded-xl border ${cardSubtleBg}`}>
                    <h4 className="text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Laptop className="w-3.5 h-3.5" />
                      Work Accomplished by App
                    </h4>
                    <div className="flex flex-col gap-3 select-text selectable-text">
                      {digestJson.work_by_app?.map((w, idx) => (
                        <div key={idx} className="text-xs">
                          <span className="font-semibold text-amber-500 block">{w.app}</span>
                          <ul className="list-disc list-inside mt-1 flex flex-col gap-1 text-[11px] opacity-90">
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
                            onClick={() => onToggleTask(key)}
                            className={`p-2 rounded-lg border flex items-start gap-2.5 cursor-pointer transition-all ${
                              isDone
                                ? "opacity-50 line-through bg-black/5 border-transparent"
                                : "bg-white/50 dark:bg-black/20 border-current/10"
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
                                <span className="font-medium select-text selectable-text">{item.task}</span>
                              </div>
                              <span className={`text-[10px] block mt-0.5 select-text selectable-text ${textMuted}`}>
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
                  <div className={`p-4 rounded-xl border flex items-start gap-3 select-text selectable-text ${cardSubtleBg}`}>
                    <Star className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <span className="font-semibold block">
                        Speaking Coach ({digestJson.coaching_tip.clarity_score}/5 Clarity Stars)
                      </span>
                      <p className="mt-1 select-text selectable-text">{digestJson.coaching_tip.observation}</p>
                      <p className={`mt-1 font-medium select-text selectable-text ${accentTeal}`}>
                        💡 Tip: {digestJson.coaching_tip.tip}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : digestMarkdown ? (
              <div className={`p-4 rounded-xl border whitespace-pre-wrap text-xs select-text selectable-text ${cardSubtleBg}`}>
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
  );
}
