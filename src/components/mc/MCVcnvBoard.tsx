import React from 'react';
import { Flame, Gavel, Lock } from 'lucide-react';
import { MatchDbModel, MatchState, VcnvOmhPrivateData } from '../../types.js';
import {
  getMCActiveVcnvData,
  getMCObstacleClassification,
  getMCVcnvRowIds,
} from '../../utils/mcDisplay.js';
import { getOmhPhaseLabel } from '../../utils/vcnvOmh.js';

interface MCVcnvBoardProps {
  matchState: MatchState;
  matchQuestions: MatchDbModel | null;
  omhPrivateData?: VcnvOmhPrivateData | null;
}

export default function MCVcnvBoard({ matchState, matchQuestions, omhPrivateData }: MCVcnvBoardProps) {
  const vcnv = matchState.vcnv;
  const omh = vcnv.omh;
  if (!vcnv.showRows) {
    return (
      <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center justify-center text-center p-6 gap-2">
        <h2 className="text-3xl lg:text-5xl font-black uppercase tracking-wider text-amber-300">
          VCNV
        </h2>
        <p className="text-sm text-slate-400">Chờ mở bảng hàng ngang.</p>
      </div>
    );
  }

  const vcnvData = getMCActiveVcnvData(matchState, matchQuestions);
  const rowIds = getMCVcnvRowIds(matchState, matchQuestions);
  const is8Rows = rowIds.length > 4;
  const mainKeyword = vcnvData?.tu_khoa_chinh || '';
  const classification = getMCObstacleClassification(mainKeyword);
  const imageUrl = vcnvData?.anh_goc_url || '';

  const omhSecret = (omhPrivateData?.secretContent || vcnvData?.o_mao_hiem || '').trim();
  const showOmhStrip = Boolean(
    omh &&
      (omh.isOverlayVisible ||
        (omh.phase !== 'IDLE' && !omh.isDismissed) ||
        ['TRAD_ANSWERING', 'TRAD_GRADING', 'TRAD_CNV_THINK', 'AUCTION_BIDDING', 'AUCTION_WON'].includes(omh.phase))
  );
  const omhSelectedName = omh?.selectedPlayer
    ? (matchState.players?.[omh.selectedPlayer]?.name || `Bàn ${omh.selectedPlayer}`)
    : '';
  const omhHighestName = omh?.highestBidder
    ? (matchState.players?.[omh.highestBidder]?.name || `Bàn ${omh.highestBidder}`)
    : '';
  const omhWinnerName = omh?.auctionWinner
    ? (matchState.players?.[omh.auctionWinner]?.name || `Bàn ${omh.auctionWinner}`)
    : '';

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      {showOmhStrip && omh && (
        <div
          className={`shrink-0 px-3 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
            omh.ruleMode === 'AUCTION'
              ? 'bg-amber-950/35 border-amber-500/50 text-amber-100'
              : 'bg-rose-950/35 border-rose-500/50 text-rose-100'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
            {omh.ruleMode === 'AUCTION' ? (
              <Gavel className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Flame className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span className="font-black uppercase tracking-wide shrink-0">
              OMH · {getOmhPhaseLabel(omh.phase)}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${
                omh.contentVisible
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-slate-950/80 border-slate-700 text-slate-400'
              }`}
            >
              {omh.contentVisible ? 'TS đang thấy nội dung' : 'Nội dung đang ẩn với TS'}
            </span>
            {omh.ruleMode === 'TRADITIONAL' && omhSelectedName && (
              <span className="px-1.5 py-0.5 rounded bg-slate-950/80 border border-slate-700 font-bold text-white shrink-0">
                {omhSelectedName}
              </span>
            )}
            {omh.ruleMode === 'AUCTION' && omh.phase === 'AUCTION_BIDDING' && (
              <span className="font-mono font-bold text-amber-300 shrink-0">
                Cao nhất: {omh.currentHighestBid || 0}đ{omhHighestName ? ` (${omhHighestName})` : ''}
              </span>
            )}
            {omh.ruleMode === 'AUCTION' && omh.phase === 'AUCTION_WON' && (
              <span className="font-mono font-bold text-emerald-300 shrink-0">
                {omhWinnerName} thắng (-{omh.winningBidAmount}đ)
              </span>
            )}
            {omhSecret && (
              <span className="flex items-center gap-1 min-w-0 truncate text-slate-200 border-l border-slate-700 pl-2">
                <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate" title={omhSecret}>{omhSecret}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {omh.ruleMode === 'TRADITIONAL' && omhPrivateData?.answer && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 font-mono font-bold text-amber-200">
                ĐA TS: {omhPrivateData.answer}
              </span>
            )}
            {(omh.isTimerRunning || omh.timerSeconds > 0) && (
              <span className="font-mono font-black text-base text-white tabular-nums">
                {omh.timerSeconds}s
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 overflow-hidden">
      {/* LEFT: Crossword rows matching contestant view, with green=correct, red=wrong, MC sees answers & letter counts */}
      <div className="col-span-12 lg:col-span-7 min-h-0 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2.5 overflow-hidden">
        {/* Keyword summary bar */}
        <div className="shrink-0 px-3 py-2 bg-slate-950 border border-amber-500/40 rounded-lg flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-amber-400 shrink-0">CNV</span>
            <span className="text-sm lg:text-base font-black font-mono text-white uppercase truncate">
              {mainKeyword || '—'}
            </span>
            {classification.count > 0 && (
              <span className="text-xs font-mono font-bold text-amber-300 shrink-0 tabular-nums">
                ({classification.count} {classification.label.toLowerCase()})
              </span>
            )}
          </div>
          <span
            className={`text-xs font-semibold shrink-0 ${
              vcnv.cnvSolved ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            {vcnv.cnvSolved ? 'Đã giải' : 'Chưa giải'}
          </span>
        </div>

        {/* Horizontal crossword rows */}
        <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5 overflow-y-auto pr-0.5">
          {rowIds.map((id) => {
            const rowState = vcnv.rows?.[id];
            const rowData = vcnvData?.hang_ngang?.find((h) => h.id === id);
            const cleanAnswer = (rowData?.dap_an || '').replace(/\s+/g, '');
            const charCount = rowData?.so_ky_tu || cleanAnswer.length || 0;
            const letters = charCount > 0 ? Array.from({ length: charCount }) : [];
            const isSelected = vcnv.selectedRow === id;
            const isAnswered = Boolean(rowState?.isAnswered);
            const isCorrect = isAnswered && rowState?.isCorrect !== false;
            const isWrong = isAnswered && rowState?.isCorrect === false;
            const redCells = vcnv.redCells?.[id] || [];

            const rowBgClass = isCorrect
              ? 'bg-emerald-500/12 border-emerald-500/50'
              : isWrong
              ? 'bg-red-500/12 border-red-500/50'
              : isSelected
              ? 'bg-amber-500/15 border-amber-400/70'
              : 'bg-slate-950/70 border-slate-800';

            const badgeClass = isCorrect
              ? 'bg-emerald-500 text-slate-950'
              : isWrong
              ? 'bg-red-500 text-white'
              : isSelected
              ? 'bg-amber-400 text-slate-950'
              : 'bg-slate-800 text-slate-200';

            const tileSizeClass = is8Rows
              ? 'w-6 h-6 xl:w-7 xl:h-7 text-[11px] xl:text-xs'
              : 'w-8 h-8 xl:w-9 xl:h-9 text-xs xl:text-sm';

            return (
              <div
                key={id}
                className={`px-2 py-1.5 rounded-lg border flex items-center gap-2 min-w-0 transition-colors ${rowBgClass}`}
              >
                {/* Row number */}
                <span
                  className={`w-6 h-6 rounded-md text-xs font-black flex items-center justify-center shrink-0 tabular-nums ${badgeClass}`}
                >
                  {id}
                </span>

                {/* Letter tiles showing exact character count + answer characters for MC */}
                <div className="flex-1 min-w-0 flex items-center justify-center gap-0.5 flex-wrap">
                  {letters.length > 0 ? (
                    letters.map((_, idx) => {
                      const ch = cleanAnswer[idx] || '';
                      const isRedHighlight = redCells.includes(idx);

                      let tileClass = 'bg-slate-900 border-slate-700 text-slate-200';
                      if (isCorrect) {
                        tileClass = isRedHighlight
                          ? 'bg-emerald-600/80 border-red-400 text-white ring-1 ring-red-400'
                          : 'bg-emerald-500/30 border-emerald-400 text-emerald-100';
                      } else if (isWrong) {
                        tileClass = 'bg-red-500/25 border-red-400/80 text-red-100';
                      } else if (isSelected) {
                        tileClass = isRedHighlight
                          ? 'bg-amber-500/25 border-red-400 text-amber-100 ring-1 ring-red-400'
                          : 'bg-amber-500/20 border-amber-400 text-amber-100';
                      } else if (isRedHighlight) {
                        tileClass = 'bg-slate-900 border-red-400/70 text-red-200';
                      }

                      return (
                        <div
                          key={idx}
                          className={`${tileSizeClass} rounded border font-mono font-bold uppercase flex items-center justify-center select-none ${tileClass}`}
                        >
                          {ch}
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-xs text-slate-500">Chưa có đáp án</span>
                  )}
                </div>

                {/* Exact character count & compact status */}
                <div className="shrink-0 text-right min-w-[46px] tabular-nums leading-tight">
                  <span className="text-[11px] font-mono font-bold text-slate-300 block">
                    {charCount} kt
                  </span>
                  {isCorrect && (
                    <span className="text-[10px] font-bold text-emerald-400">Đúng</span>
                  )}
                  {isWrong && (
                    <span className="text-[10px] font-bold text-red-400">Sai</span>
                  )}
                  {!isAnswered && isSelected && (
                    <span className="text-[10px] font-bold text-amber-300">Đang mở</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT: Obstacle image with matching puzzle segments */}
      <div className="col-span-12 lg:col-span-5 min-h-0 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 overflow-hidden">
        <div className="shrink-0 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-300">Hình ảnh chướng ngại vật</span>
          <span className="font-mono text-slate-400 tabular-nums">
            Mở {vcnv.cnvSolved ? (is8Rows ? 8 : 5) : vcnv.revealedSegments.length}/{is8Rows ? 8 : 5}
          </span>
        </div>

        <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
          <div
            className={`${
              is8Rows ? 'aspect-[4/3]' : 'aspect-video'
            } max-h-full max-w-full w-full bg-slate-950 border border-slate-800 rounded-lg overflow-hidden relative`}
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Hình ảnh chướng ngại vật"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
                Chưa có ảnh
              </div>
            )}

            {!vcnv.cnvSolved && (
              <div className="absolute inset-0 z-10 pointer-events-none">
                {is8Rows ? (
                  [1, 2, 3, 4, 5, 6, 7, 8].map((seg) => {
                    if (vcnv.revealedSegments.includes(seg)) return null;
                    const col = (seg - 1) % 4;
                    const row = Math.floor((seg - 1) / 4);
                    return (
                      <div
                        key={seg}
                        style={{
                          left: `${col * 25}%`,
                          top: `${row * 50}%`,
                          width: '25%',
                          height: '50%',
                        }}
                        className="absolute bg-slate-950/90 border border-slate-700 flex items-center justify-center"
                      >
                        <span className="text-amber-400 font-black text-lg font-mono">{seg}</span>
                      </div>
                    );
                  })
                ) : (
                  <>
                    {!vcnv.revealedSegments.includes(1) && (
                      <div
                        style={{ clipPath: 'polygon(0% 0%, 50% 0%, 50% 25%, 25% 25%, 25% 50%, 0% 50%)' }}
                        className="absolute inset-0 bg-slate-950/90 flex items-start justify-start p-2.5 border-r border-b border-slate-700"
                      >
                        <span className="text-amber-400 font-black text-xl font-mono leading-none">1</span>
                      </div>
                    )}
                    {!vcnv.revealedSegments.includes(2) && (
                      <div
                        style={{ clipPath: 'polygon(50% 0%, 100% 0%, 100% 50%, 75% 50%, 75% 25%, 50% 25%)' }}
                        className="absolute inset-0 bg-slate-950/90 flex items-start justify-end p-2.5 border-l border-b border-slate-700"
                      >
                        <span className="text-amber-400 font-black text-xl font-mono leading-none">2</span>
                      </div>
                    )}
                    {!vcnv.revealedSegments.includes(3) && (
                      <div
                        style={{ clipPath: 'polygon(0% 50%, 25% 50%, 25% 75%, 50% 75%, 50% 100%, 0% 100%)' }}
                        className="absolute inset-0 bg-slate-950/90 flex items-end justify-start p-2.5 border-r border-t border-slate-700"
                      >
                        <span className="text-amber-400 font-black text-xl font-mono leading-none">3</span>
                      </div>
                    )}
                    {!vcnv.revealedSegments.includes(4) && (
                      <div
                        style={{ clipPath: 'polygon(75% 50%, 100% 50%, 100% 100%, 50% 100%, 50% 75%, 75% 75%)' }}
                        className="absolute inset-0 bg-slate-950/90 flex items-end justify-end p-2.5 border-l border-t border-slate-700"
                      >
                        <span className="text-amber-400 font-black text-xl font-mono leading-none">4</span>
                      </div>
                    )}
                    {!vcnv.revealedSegments.includes(5) && (
                      <div
                        style={{ clipPath: 'polygon(25% 25%, 75% 25%, 75% 75%, 25% 75%)' }}
                        className="absolute inset-0 bg-slate-950/90 flex items-center justify-center border border-slate-700"
                      >
                        <span className="text-teal-400 font-black text-2xl font-mono leading-none">5</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
