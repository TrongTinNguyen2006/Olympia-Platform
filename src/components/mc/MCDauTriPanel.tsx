import React from 'react';
import { Check, Eye, EyeOff, Sparkles } from 'lucide-react';
import { MatchDbModel, MatchState } from '../../types.js';
import UniversalMediaPlayer from '../UniversalMediaPlayer.js';
import { RoundLogoRenderer } from '../common/RoundLogoAssets.js';
import { isMCDauTriBonusQuestionRevealed } from '../../utils/mcDisplay.js';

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

  const questionsList = matchQuestions?.dau_tri?.cau_hoi || [];
  const currentMainQ = questionsList[dt.currentMainQuestionIndex];
  const isMainRevealed = Boolean(dt.isMainQuestionRevealed);
  const bonusPack = dt.activeBonusPack;
  const bonusCount = dt.bonusQuestionsPerPack || 3;
  const bonusPlayerName = dt.activeBonusPlayerPosition
    ? matchState.players[dt.activeBonusPlayerPosition]?.name || `TS${dt.activeBonusPlayerPosition}`
    : undefined;

  return (
    <>
      {/* Main Question card: MC always sees question & answer to read aloud */}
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
              <div className="shrink-0 px-5 py-2.5 border-b border-slate-800/80">
                <p className="text-lg lg:text-xl font-bold text-center leading-snug text-slate-100 text-balance">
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
            <div className="flex-1 min-h-0 p-5 flex items-center justify-center overflow-y-auto">
              <p className="max-w-4xl text-xl lg:text-2xl xl:text-3xl font-bold text-center leading-snug text-slate-100 text-balance">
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
        <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-medium text-slate-400 shrink-0">Đáp án</span>
            <span className="text-base font-bold text-emerald-300 font-mono truncate" title={currentMainQ.dap_an_dung}>
              {currentMainQ.dap_an_dung}
            </span>
          </div>
          {currentMainQ.chu_thich && currentMainQ.chu_thich.trim() && (
            <span className="text-xs text-slate-300 truncate max-w-full md:max-w-[45%]" title={currentMainQ.chu_thich}>
              {currentMainQ.chu_thich}
            </span>
          )}
        </div>
      )}

      {/* Compact Bonus Pack strip underneath: MC always sees bonus questions to read aloud */}
      {bonusPack && (
        <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-2 max-h-[42%] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-bold text-amber-300 truncate">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Gói thưởng: {bonusPack.chu_de}
            </span>
            {bonusPlayerName && (
              <span className="text-slate-300 font-semibold shrink-0">{bonusPlayerName}</span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {(bonusPack.cau_hoi || []).slice(0, bonusCount).map((bq, idx) => {
              const isCurrent =
                dt.stage === 'BONUS_QUESTION' && dt.currentBonusQuestionIndex === idx;
              const isRevealed = isMCDauTriBonusQuestionRevealed(dt, idx);

              return (
                <div
                  key={idx}
                  className={`p-2.5 rounded-lg border text-xs space-y-1 transition-colors ${
                    isCurrent
                      ? 'bg-amber-500/10 border-amber-400 text-amber-100'
                      : 'bg-slate-950 border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono font-bold">
                    <span className="text-amber-300 flex items-center gap-1.5">
                      Thưởng #{idx + 1}
                      {!isRevealed && (
                        <span className="text-[10px] font-sans font-semibold text-amber-400/80">
                          (Chưa mở)
                        </span>
                      )}
                    </span>
                    {isCurrent && (
                      <span className="text-amber-300 tabular-nums">
                        {dt.bonusTimerSecondsLeft}s
                      </span>
                    )}
                  </div>
                  <p className="text-slate-100 font-medium leading-snug">{bq.noi_dung}</p>
                  {bq.media?.url && (
                    <div className="text-[10px] text-amber-300/90 font-mono truncate">
                      {bq.media.type === 'video' ? 'Video: ' : bq.media.type === 'audio' ? 'Âm thanh: ' : 'Ảnh: '}
                      {bq.media.url}
                    </div>
                  )}
                  <div className="pt-1 border-t border-slate-800 text-emerald-300 font-mono font-bold">
                    {bq.dap_an_dung}
                  </div>
                  {bq.chu_thich && bq.chu_thich.trim() && (
                    <p className="text-[11px] text-slate-400 leading-snug">{bq.chu_thich}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
