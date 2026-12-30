import React from 'react';
import { Check, Lock } from 'lucide-react';
import { MatchState } from '../../types.js';
import UniversalMediaPlayer from '../UniversalMediaPlayer.js';
import { RoundLogoRenderer } from '../common/RoundLogoAssets.js';

interface MCJeopardyPanelProps {
  matchState: MatchState;
  roundLabel: string;
  roundLogo?: string;
}

export default function MCJeopardyPanel({ matchState, roundLabel, roundLogo }: MCJeopardyPanelProps) {
  const jp = matchState.jeopardy;

  if (!jp) {
    return (
      <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-center p-6 text-slate-400 text-sm">
        Chưa khởi tạo dữ liệu Jeopardy!.
      </div>
    );
  }

  const sel = jp.selectedClue;
  const activeCat = sel ? jp.categories?.[sel.categoryIndex] : undefined;
  const activeClue = sel ? activeCat?.clues?.[sel.clueIndex] : undefined;

  if (activeClue) {
    const isRunning = jp.is5sTimerRunning || matchState.isTimerRunning;
    const sec = jp.timer5sSeconds ?? matchState.timerSeconds ?? 0;

    return (
      <>
        <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative">
          <div className="shrink-0 px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-teal-300 truncate">
              {activeCat?.title || 'Chủ đề'}
            </span>
            <span className="text-xs font-mono font-bold text-amber-300 shrink-0 tabular-nums">
              {activeClue.points} điểm
            </span>
          </div>

          {activeClue.media?.url ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="shrink-0 px-5 py-3 border-b border-slate-800/80">
                <p className="text-lg lg:text-xl xl:text-2xl font-bold text-center leading-snug text-slate-100 text-balance">
                  {activeClue.question}
                </p>
              </div>
              <div className="flex-1 min-h-0 w-full p-2 bg-slate-950/75 flex items-center justify-center overflow-hidden">
                <UniversalMediaPlayer
                  media={activeClue.media}
                  mediaControl={matchState.mediaControl}
                  largeMode={true}
                  round="JEOPARDY"
                  isTimerRunning={isRunning}
                  hideControls={true}
                  hideFrame={true}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 p-6 flex items-center justify-center overflow-y-auto">
              <p className="max-w-4xl text-2xl lg:text-3xl xl:text-4xl font-bold text-center leading-snug text-slate-100 text-balance">
                {activeClue.question}
              </p>
            </div>
          )}

          {/* 10-bar center-out Jeopardy timer */}
          <div className="shrink-0 px-5 py-2.5 border-t border-slate-800/80 bg-slate-950/60">
            <div className="grid grid-cols-10 gap-1.5 w-full max-w-2xl mx-auto">
              {Array.from({ length: 10 }).map((_, i) => {
                const dist = Math.min(i, 9 - i);
                const isActive = isRunning && sec > (4 - dist);
                return (
                  <div
                    key={i}
                    className={`h-2 rounded-full transition-colors border ${
                      isActive
                        ? 'bg-teal-400 border-teal-300'
                        : 'bg-slate-800/80 border-slate-700/50 opacity-35'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Unified bottom Answer bar */}
        <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center gap-2.5 min-w-0">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-medium text-slate-400 shrink-0">Đáp án</span>
          <span className="text-base lg:text-lg font-bold text-emerald-300 font-mono truncate" title={activeClue.dap_an_dung}>
            {activeClue.dap_an_dung}
          </span>
        </div>
      </>
    );
  }

  if (!jp.isBoardShown) {
    return (
      <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center justify-center text-center p-6 gap-4">
        {roundLogo && roundLogo !== 'none' && (
          <div className="w-24 h-24 rounded-2xl bg-slate-950 border border-emerald-500/30 p-3 flex items-center justify-center">
            <RoundLogoRenderer logoIdOrUrl={roundLogo} className="w-full h-full object-contain" />
          </div>
        )}
        <h2 className="text-3xl lg:text-5xl font-black uppercase tracking-wider text-teal-200">
          {roundLabel}
        </h2>
        <p className="text-sm text-slate-400">Chờ mở bảng chủ đề.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col overflow-hidden">
      <div
        className={`flex-1 min-h-0 grid gap-2 ${
          jp.boardSize === '6x5' ? 'grid-cols-6' : 'grid-cols-5'
        }`}
      >
        {jp.categories.map((cat, cIdx) => {
          const isRevealed = Boolean(cat.isRevealed);
          const isHighlighted = jp.highlightedCategoryIndex === cIdx;

          return (
            <div key={cIdx} className="min-h-0 flex flex-col gap-2">
              <div
                className={`shrink-0 h-16 lg:h-20 px-2 rounded-lg border flex flex-col items-center justify-center text-center transition-colors ${
                  isHighlighted
                    ? 'bg-teal-500/20 border-teal-400 text-teal-100'
                    : isRevealed
                    ? 'bg-slate-800/90 border-slate-700 text-slate-100'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1 opacity-75">
                  CĐ {cIdx + 1}
                  {!isRevealed && <Lock className="w-2.5 h-2.5" />}
                </span>
                <span className="text-xs font-bold leading-tight line-clamp-2 mt-0.5">
                  {isRevealed ? cat.title : '••••••••'}
                </span>
              </div>

              <div className="flex-1 min-h-0 flex flex-col gap-1.5">
                {cat.clues.map((clue, kIdx) => {
                  const isAnswered = Boolean(clue.isAnswered);
                  return (
                    <div
                      key={kIdx}
                      className={`flex-1 min-h-0 rounded-lg border flex items-center justify-center font-mono font-extrabold text-base lg:text-xl tabular-nums transition-colors ${
                        isAnswered
                          ? 'bg-slate-950/40 border-slate-900 text-slate-700 opacity-35'
                          : 'bg-slate-950 border-slate-700/80 text-teal-300'
                      }`}
                    >
                      {!isAnswered ? clue.points : '—'}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
