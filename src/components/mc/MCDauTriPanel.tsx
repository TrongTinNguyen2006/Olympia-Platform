import React from 'react';
import { Check, Eye, EyeOff, Sparkles } from 'lucide-react';
import { MatchDbModel, MatchState } from '../../types.js';
import UniversalMediaPlayer from '../UniversalMediaPlayer.js';
import { RoundLogoRenderer } from '../common/RoundLogoAssets.js';
import SmoothTimerBar from '../SmoothTimerBar.js';

interface MCDauTriPanelProps {
  matchState: MatchState;
  matchQuestions: MatchDbModel | null;
  roundLabel: string;
  roundLogo?: string;
}

export default function MCDauTriPanel({
  matchState,
  matchQuestions,
  roundLabel,
  roundLogo,
}: MCDauTriPanelProps) {
  const dt = matchState.dau_tri;

  if (!dt || dt.status === 'CONFIG' || dt.status === 'READY') {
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
        <p className="text-sm text-slate-400">Chờ bắt đầu vòng thi để hiển thị câu hỏi.</p>
      </div>
    );
  }

  const stage = dt.stage || 'MAIN_QUESTION';
  const bonusPack = dt.activeBonusPack;
  const bonusCount = dt.bonusQuestionsPerPack || 3;
  const bonusIdx = dt.currentBonusQuestionIndex ?? 0;
  const bonusPlayerName = dt.activeBonusPlayerPosition
    ? matchState.players[dt.activeBonusPlayerPosition]?.name || `TS${dt.activeBonusPlayerPosition}`
    : undefined;

  // BONUS_THEME stage: show only the theme, never any question content
  if (stage === 'BONUS_THEME') {
    return (
      <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
        <div className="shrink-0 px-4 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Gói câu hỏi thưởng · {bonusCount} câu
          </span>
          {bonusPlayerName && (
            <span className="text-xs font-semibold text-slate-200 whitespace-nowrap">
              {bonusPlayerName}
            </span>
          )}
        </div>

        <div className="flex-1 min-h-0 p-6 flex flex-col items-center justify-center text-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
            Chủ đề gói thưởng
          </span>
          <h2 className="text-2xl lg:text-4xl font-black text-white text-balance">
            {bonusPack?.chu_de || 'Chờ công bố chủ đề'}
          </h2>
          <p className="text-sm text-slate-400">
            Chờ mở câu hỏi thưởng #1...
          </p>
        </div>
      </div>
    );
  }

  // BONUS_QUESTION stage: show ONLY the single active bonus question, revealed at the same time as players/viewers
  if (stage === 'BONUS_QUESTION') {
    const currentBonusQ = bonusPack?.cau_hoi?.[bonusIdx];
    const isBonusRevealed = Boolean(dt.isBonusQuestionRevealed);

    return (
      <>
        <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative">
          <div className="shrink-0 px-4 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5 whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Câu thưởng #{bonusIdx + 1}/{bonusCount} · 5 điểm
              </span>
              {bonusPack?.chu_de && (
                <span className="text-xs text-slate-400 truncate hidden sm:inline">
                  {bonusPack.chu_de}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {bonusPlayerName && (
                <span className="text-xs font-semibold text-slate-200 whitespace-nowrap">
                  {bonusPlayerName}
                </span>
              )}
              <div className="flex items-center gap-1" aria-label="Tiến độ câu hỏi thưởng">
                {Array.from({ length: bonusCount }, (_, idx) => (
                  <span
                    key={idx}
                    className={`w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center ${
                      idx === bonusIdx
                        ? 'bg-amber-400 text-slate-950'
                        : idx < bonusIdx
                        ? 'bg-slate-700 text-slate-300'
                        : 'bg-slate-950 border border-slate-800 text-slate-500'
                    }`}
                  >
                    {idx + 1}
                  </span>
                ))}
              </div>
              {dt.isBonusTimerRunning && (
                <span className="text-xs font-mono font-black text-amber-300 tabular-nums whitespace-nowrap">
                  {dt.bonusTimerSecondsLeft}s
                </span>
              )}
            </div>
          </div>

          {isBonusRevealed && currentBonusQ ? (
            currentBonusQ.media?.url ? (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="shrink-0 px-5 py-3 border-b border-slate-800/80">
                  <p className="text-lg lg:text-xl xl:text-2xl font-bold text-center leading-snug text-slate-100 text-balance">
                    {currentBonusQ.noi_dung}
                  </p>
                </div>
                <div className="flex-1 min-h-0 p-2 bg-slate-950/75 flex items-center justify-center overflow-hidden">
                  <UniversalMediaPlayer
                    media={currentBonusQ.media}
                    mediaControl={matchState.mediaControl}
                    largeMode={true}
                    round="DAU_TRI"
                    isTimerRunning={Boolean(dt.isBonusTimerRunning)}
                    hideControls={true}
                    hideFrame={true}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 p-6 flex items-center justify-center overflow-y-auto">
                <p className="max-w-4xl text-2xl lg:text-3xl xl:text-4xl font-bold text-center leading-snug text-slate-100 text-balance">
                  {currentBonusQ.noi_dung}
                </p>
              </div>
            )
          ) : (
            <div className="flex-1 min-h-0 p-6 flex flex-col items-center justify-center text-center gap-2">
              <p className="text-base font-semibold text-amber-300">
                Chờ mở câu hỏi thưởng #{bonusIdx + 1}...
              </p>
              {bonusPack?.chu_de && (
                <p className="text-xs text-slate-400">Chủ đề: {bonusPack.chu_de}</p>
              )}
            </div>
          )}

          {dt.isBonusTimerRunning && (
            <SmoothTimerBar
              seconds={dt.bonusTimerSecondsLeft ?? 0}
              total={10}
              isRunning={true}
              className="absolute bottom-0 left-0 right-0 z-20"
              heightClass="h-2"
            />
          )}
        </div>

        {/* Bonus Answer bar: only shown when current bonus question is revealed */}
        {isBonusRevealed && currentBonusQ?.dap_an_dung && (
          <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-medium text-slate-400 shrink-0">Đáp án</span>
              <span className="text-base lg:text-lg font-bold text-emerald-300 font-mono truncate" title={currentBonusQ.dap_an_dung}>
                {currentBonusQ.dap_an_dung}
              </span>
            </div>
            {currentBonusQ.chu_thich && currentBonusQ.chu_thich.trim() && (
              <span className="text-xs lg:text-sm text-slate-300 truncate max-w-full md:max-w-[45%]" title={currentBonusQ.chu_thich}>
                {currentBonusQ.chu_thich}
              </span>
            )}
          </div>
        )}
      </>
    );
  }

  // MAIN_QUESTION stage: MC ALWAYS sees the single active main question before players/viewers
  const questionsList = matchQuestions?.dau_tri?.cau_hoi || [];
  const currentMainQ = questionsList[dt.currentMainQuestionIndex];
  const isMainRevealed = Boolean(dt.isMainQuestionRevealed);

  return (
    <>
      <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative">
        <div className="shrink-0 px-4 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-bold text-teal-300 whitespace-nowrap">
              Câu hỏi chính #{dt.currentMainQuestionIndex + 1} · 10 điểm
            </span>
            <span
              className={`text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap ${
                isMainRevealed ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {isMainRevealed ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
              {isMainRevealed ? 'Đã mở màn hình' : 'Chưa mở màn hình'}
            </span>
          </div>
          <span className={`text-[11px] font-semibold whitespace-nowrap ${dt.buzzerLocked ? 'text-slate-500' : 'text-emerald-400'}`}>
            {dt.buzzerLocked ? 'Chuông khóa' : 'Chuông mở'}
          </span>
        </div>

        {currentMainQ ? (
          currentMainQ.media?.url ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="shrink-0 px-5 py-3 border-b border-slate-800/80">
                <p className="text-lg lg:text-xl xl:text-2xl font-bold text-center leading-snug text-slate-100 text-balance">
                  {currentMainQ.noi_dung}
                </p>
              </div>
              <div className="flex-1 min-h-0 p-2 bg-slate-950/75 flex items-center justify-center overflow-hidden">
                <UniversalMediaPlayer
                  media={currentMainQ.media}
                  mediaControl={matchState.mediaControl}
                  largeMode={true}
                  round="DAU_TRI"
                  isTimerRunning={false}
                  hideControls={true}
                  hideFrame={true}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 p-6 flex items-center justify-center overflow-y-auto">
              <p className="max-w-4xl text-2xl lg:text-3xl xl:text-4xl font-bold text-center leading-snug text-slate-100 text-balance">
                {currentMainQ.noi_dung}
              </p>
            </div>
          )
        ) : (
          <div className="flex-1 min-h-0 p-6 flex items-center justify-center text-center">
            <p className="text-sm text-slate-400">
              Chưa có dữ liệu câu hỏi chính #{dt.currentMainQuestionIndex + 1}.
            </p>
          </div>
        )}
      </div>

      {/* Main Answer bar: always shown to MC */}
      {currentMainQ?.dap_an_dung && (
        <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-medium text-slate-400 shrink-0">Đáp án</span>
            <span className="text-base lg:text-lg font-bold text-emerald-300 font-mono truncate" title={currentMainQ.dap_an_dung}>
              {currentMainQ.dap_an_dung}
            </span>
          </div>
          {currentMainQ.chu_thich && currentMainQ.chu_thich.trim() && (
            <span className="text-xs lg:text-sm text-slate-300 truncate max-w-full md:max-w-[45%]" title={currentMainQ.chu_thich}>
              {currentMainQ.chu_thich}
            </span>
          )}
        </div>
      )}
    </>
  );
}
