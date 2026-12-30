import React from 'react';
import { Check } from 'lucide-react';
import { MatchState, PlayerColor } from '../../types.js';
import SmoothTimerBar from '../SmoothTimerBar.js';
import UniversalMediaPlayer from '../UniversalMediaPlayer.js';
import { RoundLogoRenderer } from '../common/RoundLogoAssets.js';

interface MCChinhPhucPanelProps {
  matchState: MatchState;
  roundLabel: string;
  roundLogo?: string;
}

const CELL_OWNER_CLASS: Record<PlayerColor, string> = {
  RED: 'bg-red-600/85 border-red-400 text-white',
  YELLOW: 'bg-amber-400/90 border-amber-200 text-slate-950',
  BLUE: 'bg-blue-600/85 border-blue-400 text-white',
  GREEN: 'bg-emerald-600/85 border-emerald-400 text-white',
};

export default function MCChinhPhucPanel({
  matchState,
  roundLabel,
  roundLogo,
}: MCChinhPhucPanelProps) {
  const cp = matchState.chinh_phuc;

  if (!cp) {
    return (
      <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-center p-6 text-slate-400 text-sm">
        Chưa khởi tạo dữ liệu Chinh phục.
      </div>
    );
  }

  // Initial waiting screen
  if (!cp.isBoardShown && cp.colorMethod === null) {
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
        <p className="text-sm text-slate-400">Chờ bắt đầu vòng thi.</p>
      </div>
    );
  }

  // GMĐT sub-game when active before board is shown
  if (cp.colorMethod === 'GMDT' && cp.gmdt?.step !== 'KET_QUA' && !cp.isBoardShown) {
    const gmdt = cp.gmdt;
    const step = gmdt?.step || 'GIAO_DIEN';
    const showCode = step !== 'GIAO_DIEN';
    const showHint = step === 'GOI_Y' || step === 'DEM_GIO' || step === 'DAP_AN' || step === 'KET_QUA';
    const showAnswer = step === 'DAP_AN' || step === 'KET_QUA';

    return (
      <>
        <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col items-center justify-center gap-4 text-center relative overflow-hidden">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-300">
            Giải mã điện thoại
          </span>

          {showCode ? (
            <div className="flex justify-center gap-2 flex-wrap">
              {(gmdt?.matMa || '').split('').map((digit, idx) => (
                <div
                  key={idx}
                  className="w-12 h-14 bg-slate-950 border-2 border-amber-400/60 rounded-xl flex items-center justify-center text-2xl font-mono font-black text-amber-300"
                >
                  {digit}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">Chờ mở dãy mật mã.</p>
          )}

          {showHint && gmdt?.goiY && (
            <p className="max-w-2xl text-lg lg:text-2xl font-bold text-slate-100 leading-snug">
              {gmdt.goiY}
            </p>
          )}

          {step === 'DEM_GIO' && gmdt?.isTimerRunning && (
            <SmoothTimerBar
              seconds={gmdt.timerSecondsLeft ?? 0}
              total={gmdt.timerTotalSeconds || 60}
              isRunning={true}
              className="absolute bottom-0 left-0 right-0 z-20"
              heightClass="h-2"
            />
          )}
        </div>

        {showAnswer && gmdt?.dapAnDung && (
          <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center gap-2.5">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-medium text-slate-400 shrink-0">Đáp án</span>
            <span className="text-base lg:text-lg font-bold text-emerald-300 font-mono">
              {gmdt.dapAnDung}
            </span>
          </div>
        )}
      </>
    );
  }

  const isColorActive =
    cp.colorMethod === 'HIGH_TO_LOW' ||
    cp.colorMethod === 'LOW_TO_HIGH' ||
    cp.gmdt?.step === 'KET_QUA' ||
    cp.isBoardShown;

  const selectedCellIndex = cp.selectedCellIndex;
  const selectedCell =
    selectedCellIndex !== null && selectedCellIndex !== undefined
      ? cp.board[selectedCellIndex]
      : null;

  let diffLabel = 'Dễ';
  let defaultPoints = 10;
  if (selectedCell?.difficulty === 'MEDIUM') {
    diffLabel = 'Trung bình';
    defaultPoints = 20;
  } else if (selectedCell?.difficulty === 'HARD') {
    diffLabel = 'Khó';
    defaultPoints = 30;
  }

  const questionPoints = cp.selectedQuestion?.muc_diem || defaultPoints;
  const isQuestionRevealed = Boolean(
    selectedCellIndex !== null &&
      selectedCellIndex !== undefined &&
      cp.selectedQuestion &&
      cp.questionState !== 'IDLE'
  );

  if (!cp.isBoardShown) {
    return (
      <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center justify-center text-center p-6 gap-3">
        <h2 className="text-3xl lg:text-4xl font-black uppercase tracking-wider text-teal-200">
          {roundLabel}
        </h2>
        <p className="text-sm text-slate-400">Đang công bố thứ tự màu sắc.</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 gap-2.5 overflow-hidden">
        {/* Question card (strictly hidden until questionState !== 'IDLE') */}
        <div className="xl:col-span-7 min-h-0 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative">
          {isQuestionRevealed && cp.selectedQuestion ? (
            <>
              <div className="shrink-0 px-4 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-teal-300">
                  Ô số {(selectedCellIndex ?? 0) + 1} · {diffLabel}
                </span>
                <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                  {questionPoints} điểm
                </span>
              </div>

              {cp.selectedQuestion.media?.url ? (
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                  <div className="shrink-0 px-4 py-3 border-b border-slate-800/80">
                    <p className="text-base lg:text-lg font-bold text-center leading-snug text-slate-100 text-balance">
                      {cp.selectedQuestion.noi_dung}
                    </p>
                  </div>
                  <div className="flex-1 min-h-0 p-2 bg-slate-950/75 flex items-center justify-center overflow-hidden">
                    <UniversalMediaPlayer
                      media={cp.selectedQuestion.media}
                      mediaControl={matchState.mediaControl}
                      largeMode={true}
                      round="CHINH_PHUC"
                      isTimerRunning={cp.isTimerRunning}
                      hideControls={true}
                      hideFrame={true}
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 p-5 flex items-center justify-center overflow-y-auto">
                  <p className="text-xl lg:text-2xl font-bold text-center leading-snug text-slate-100 text-balance">
                    {cp.selectedQuestion.noi_dung}
                  </p>
                </div>
              )}

              {cp.isTimerRunning && (
                <SmoothTimerBar
                  seconds={cp.timerSecondsLeft ?? 0}
                  total={cp.timerTotalSeconds || 10}
                  isRunning={true}
                  className="absolute bottom-0 left-0 right-0 z-20"
                  heightClass="h-2"
                />
              )}
            </>
          ) : selectedCellIndex !== null && selectedCellIndex !== undefined ? (
            <div className="flex-1 min-h-0 p-6 flex flex-col items-center justify-center text-center gap-2">
              <span className="text-sm font-bold text-amber-300">
                Ô số {selectedCellIndex + 1} · {diffLabel} ({questionPoints} điểm)
              </span>
              <p className="text-xs text-slate-400">Chờ mở câu hỏi.</p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 p-6 flex items-center justify-center text-center">
              <p className="text-sm text-slate-400">Chờ thí sinh chọn ô trên bảng 6×6.</p>
            </div>
          )}
        </div>

        {/* Compact 6x6 board */}
        <div className="xl:col-span-5 min-h-0 bg-slate-900 border border-slate-800 rounded-xl p-2.5 flex flex-col justify-center overflow-hidden">
          <div className="grid grid-cols-6 gap-1.5 w-full max-w-md mx-auto">
            {cp.board.map((cell, idx) => {
              const isSelected = selectedCellIndex === idx;
              const ownerColor =
                cell.claimedByPlayer && isColorActive
                  ? cp.playerColors[cell.claimedByPlayer]
                  : undefined;
              const isRevealed =
                idx < cp.tacticalRevealedCount || cp.tacticalRevealedCount >= 36;
              let symbol = '';
              if (isRevealed && !cp.symbolsHidden) {
                if (cell.difficulty === 'MEDIUM') symbol = '!';
                else if (cell.difficulty === 'HARD') symbol = '?';
              }

              return (
                <div
                  key={idx}
                  className={`aspect-[1.15/1] rounded-md border flex flex-col items-center justify-center font-mono text-xs font-bold leading-none transition-colors relative ${
                    isSelected
                      ? 'bg-white border-white text-slate-950 font-black ring-2 ring-teal-300 z-10'
                      : ownerColor
                      ? CELL_OWNER_CLASS[ownerColor]
                      : isRevealed
                      ? 'bg-slate-950 border-slate-700 text-slate-200'
                      : 'bg-slate-950/60 border-slate-800 text-slate-600'
                  }`}
                >
                  {isRevealed && (
                    <>
                      <span>{cell.index}</span>
                      {symbol && (
                        <span className="text-[10px] font-black text-amber-300 leading-none mt-0.5">
                          {symbol}
                        </span>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Unified Answer bar (only shown when question is revealed) */}
      {isQuestionRevealed && cp.selectedQuestion && (
        <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-medium text-slate-400 shrink-0">Đáp án</span>
            <span className="text-base lg:text-lg font-bold text-emerald-300 font-mono truncate" title={cp.selectedQuestion.dap_an_dung}>
              {cp.selectedQuestion.dap_an_dung}
            </span>
          </div>
          {cp.selectedQuestion.chu_thich && cp.selectedQuestion.chu_thich.trim() && (
            <span className="text-xs lg:text-sm text-slate-300 truncate max-w-full md:max-w-[45%]" title={cp.selectedQuestion.chu_thich}>
              {cp.selectedQuestion.chu_thich}
            </span>
          )}
        </div>
      )}
    </>
  );
}
