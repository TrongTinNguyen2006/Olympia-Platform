import React, { useEffect, useState } from 'react';
import { MatchState } from '../../types.js';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Flame, Gavel, HelpCircle, Lock } from 'lucide-react';
import UniversalMediaPlayer from '../UniversalMediaPlayer.js';
import { RoundLogoRenderer } from '../common/RoundLogoAssets.js';
import RoundTitleScreen from '../common/RoundTitleScreen.js';
import VcnvOmhOverlay from '../common/VcnvOmhOverlay.js';

interface VCNVViewerProps {
  matchState: MatchState;
  matchQuestions?: any;
  hideQuestionBox?: boolean;
  hideAnswersPopup?: boolean;
  opaqueOverlay?: boolean;
}

function getObstacleClassification(text: string) {
  const cleanText = text.replace(/\s/g, '');
  const count = cleanText.length;

  if (count === 0) return { count: 0, label: 'KÝ TỰ' };

  const onlyDigits = /^[0-9]+$/.test(cleanText);
  if (onlyDigits) {
    return { count, label: 'CHỮ SỐ' };
  }

  let hasLetter = false;
  let hasSpecial = false;
  let hasDigits = false;

  for (const char of cleanText) {
    if (/[0-9]/.test(char)) {
      hasDigits = true;
    } else if (/\p{L}/u.test(char)) {
      hasLetter = true;
    } else {
      hasSpecial = true;
    }
  }

  if (hasSpecial || (hasLetter && hasDigits)) {
    return { count, label: 'KÝ TỰ' };
  } else if (hasLetter) {
    return { count, label: 'CHỮ CÁI' };
  } else if (hasDigits) {
    return { count, label: 'CHỮ SỐ' };
  }

  return { count, label: 'KÝ TỰ' };
}

export default function VCNVViewer({
  matchState,
  matchQuestions,
  hideQuestionBox = false,
  hideAnswersPopup = false,
  opaqueOverlay = false,
}: VCNVViewerProps) {
  const vcnv = matchState.vcnv;
  const isTimerRunning = matchState.isTimerRunning;
  const timerSeconds = matchState.timerSeconds;
  
  const soHangNgang = vcnv.soHangNgang || 8;
  const is8Rows = soHangNgang === 8;

  // Convert row lengths to letters representation
  const renderRowCrossword = (rowId: number, length: number, rowIndex: number) => {
    const rowObj = vcnv.rows[rowId];
    const isSelected = vcnv.selectedRow === rowId;
    
    const questionItem = matchQuestions?.vuot_chuong_ngai_vat?.hang_ngang?.find(
      (h: any) => h.id === rowId
    );
    const correctAnsWord = questionItem?.dap_an?.replace(/\s+/g, '') || '';
    const wordLength = correctAnsWord.length || length;
    const letters = Array.from({ length: wordLength });

    const isIncorrectRow = rowObj?.isAnswered && rowObj?.isCorrect === false;
    const showValue = (rowObj?.isAnswered && rowObj?.isCorrect !== false) || vcnv.cnvSolved;
    const redCells = vcnv.redCells?.[rowId] || [];

    return (
      <div className="flex gap-1 items-center justify-center flex-wrap" style={{ perspective: '600px' }}>
        {letters.map((_, idx) => {
          let letterToShow = '';
          if (showValue) {
            letterToShow = correctAnsWord[idx] || '?';
          }
          const isRed = showValue && redCells.includes(idx);
          const entranceDelay = rowIndex * 0.06 + idx * 0.025;

          return (
            <motion.div
              key={idx}
              initial={{ opacity: 0, scale: 0.55, y: 8, rotateY: -75 }}
              animate={{
                opacity: 1,
                scale: 1,
                y: 0,
                rotateY: 0,
                rotateX: showValue ? 360 : 0,
              }}
              transition={{
                opacity: { duration: 0.26, delay: entranceDelay, ease: 'easeOut' },
                scale: { duration: 0.34, delay: entranceDelay, ease: [0.16, 1, 0.3, 1] },
                y: { duration: 0.32, delay: entranceDelay, ease: [0.16, 1, 0.3, 1] },
                rotateY: { duration: 0.38, delay: entranceDelay, ease: [0.16, 1, 0.3, 1] },
                rotateX: { duration: 0.55, delay: showValue ? idx * 0.075 : 0, ease: [0.16, 1, 0.3, 1] },
              }}
              className={`${opaqueOverlay ? 'w-9 h-9 md:w-10 md:h-10 xl:w-11 xl:h-11 text-base md:text-lg' : 'w-7 h-7 md:w-8 md:h-8 text-xs md:text-sm'} border font-black flex items-center justify-center rounded-md select-none transition-colors ${
                isRed
                  ? 'bg-gradient-to-br from-red-600 to-rose-700 border-red-400 text-white font-sans shadow-[0_0_12px_rgba(239,68,68,0.8)]'
                  : showValue
                  ? 'bg-gradient-to-br from-amber-500 to-orange-600 border-amber-400 text-slate-950 font-sans'
                  : isIncorrectRow
                  ? opaqueOverlay
                    ? 'bg-[#0b162a] border-[#182948] text-slate-600'
                    : 'bg-slate-900/40 border-slate-850/60 text-slate-700/30 opacity-40'
                  : isSelected
                  ? opaqueOverlay
                    ? 'bg-[#2a2210] border-amber-400 text-amber-300'
                    : 'bg-amber-500/10 border-amber-500 text-amber-300 animate-pulse'
                  : opaqueOverlay
                  ? 'bg-[#061024] border-[#254074] text-slate-500'
                  : 'bg-slate-950 border-slate-800 text-slate-600'
              }`}
            >
              {showValue ? letterToShow : isSelected ? '•' : ''}
            </motion.div>
          );
        })}
      </div>
    );
  };

  // Filter visible rows
  const visibleRowIds = is8Rows
    ? ([1, 2, 3, 4, 5, 6, 7, 8] as const)
    : ([1, 2, 3, 4, 5] as const).filter(
        (id) => id !== 5 || vcnv.selectedRow === 5 || vcnv.rows[5]?.isAnswered
      );

  const mainText = matchQuestions?.vuot_chuong_ngai_vat?.tu_khoa_chinh || '';
  const classification = getObstacleClassification(mainText);

  // If Admin has not pressed "Hiện hàng ngang", show round intro background with title only
  if (!vcnv.showRows) {
    const customSetting = matchState?.roundCustomSettings?.['VCNV'];
    const customRoundLogo = customSetting?.customLogoUrl || customSetting?.logoUrl;
    const roundName = customSetting?.customName?.trim() || 'VƯỢT CHƯỚNG NGẠI VẬT';

    return (
      <div className="relative w-full h-full">
        <RoundTitleScreen title={roundName} logoUrl={customRoundLogo} roundKey="VCNV" id="vcnv-viewer-intro" />
        <AnimatePresence>
          {vcnv.omh?.isOverlayVisible && (
            <VcnvOmhOverlay matchState={matchState} opaque={opaqueOverlay} />
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className={`relative w-full ${opaqueOverlay ? 'h-auto' : 'h-full'} flex flex-col gap-6 ${opaqueOverlay ? 'p-0' : 'p-2'}`}>
      {/* TOP SECTION: CROSSWORD BOARD WITH CNV FRAME (LEFT) & 16:9 IMAGE REVEAL (RIGHT) */}
      <div className="grid grid-cols-12 gap-6 items-stretch">
        {/* LEFT COLUMN: CROSSWORD BOARD */}
        <motion.div
          initial={{ opacity: 0, x: -24, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className={`col-span-12 lg:col-span-7 ${
          opaqueOverlay
            ? 'bg-gradient-to-br from-[#08152e] via-[#0c1d3d] to-[#050d1e] border-2 border-[#26457d]'
            : 'bg-slate-900/60 border border-slate-800/80'
        } rounded-2xl p-5 flex flex-col justify-between`}>
          <div className="space-y-4">
            {/* BIG CLEAR CNV FRAME BOX AT THE VERY TOP */}
            <motion.div
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className={`p-3.5 ${
              opaqueOverlay
                ? 'bg-gradient-to-r from-[#1a2238] via-[#2b2a19] to-[#1a2238] border-2 border-amber-400/70'
                : 'bg-gradient-to-r from-amber-500/10 via-orange-500/15 to-amber-500/10 border-2 border-amber-500/40'
            } rounded-xl text-center shadow-lg shadow-amber-500/5`}>
              <strong className={`${opaqueOverlay ? 'text-xl md:text-2xl lg:text-[26px]' : 'text-base md:text-lg lg:text-xl'} font-black text-amber-300 tracking-wide uppercase block drop-shadow-sm font-sans`}>
                CNV GỒM {classification.count} {classification.label}
              </strong>
            </motion.div>

            {/* CROSSWORD ROWS */}
            <div className="space-y-3 pt-1">
              {visibleRowIds.map((id, rowIndex) => {
                const row = vcnv.rows[id];
                const questionItem = matchQuestions?.vuot_chuong_ngai_vat?.hang_ngang?.find(
                  (h: any) => h.id === id
                );
                const length = questionItem?.so_ky_tu || questionItem?.dap_an?.replace(/\s+/g, '')?.length || 10;
                const isIncorrect = row?.isAnswered && row?.isCorrect === false;

                return (
                  <motion.div
                    key={id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.36, delay: rowIndex * 0.06, ease: [0.16, 1, 0.3, 1] }}
                    className="flex items-center gap-3"
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.32, delay: rowIndex * 0.06, ease: [0.16, 1, 0.3, 1] }}
                      className={`${opaqueOverlay ? 'w-9 h-9 md:w-10 md:h-10 text-sm md:text-base' : 'w-8 h-8 text-xs'} rounded-lg font-black flex items-center justify-center shrink-0 border transition-colors ${
                      vcnv.selectedRow === id
                        ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-md shadow-amber-500/20'
                        : isIncorrect
                        ? opaqueOverlay
                          ? 'bg-[#0b162a] border-[#182948] text-slate-500 line-through'
                          : 'bg-slate-900/60 border-slate-800 text-slate-600 opacity-40 line-through'
                        : row?.isAnswered
                        ? opaqueOverlay
                          ? 'bg-[#2a2210] border-amber-600 text-amber-300'
                          : 'bg-amber-600/20 border-amber-700 text-amber-400'
                        : opaqueOverlay
                        ? 'bg-[#071226] border-[#254074] text-slate-200'
                        : 'bg-slate-950 border-slate-900 text-slate-400'
                    }`}>
                      {id}
                    </motion.div>
                    <div className="flex-1 overflow-x-auto">
                      {renderRowCrossword(id, length, rowIndex)}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </motion.div>

        {/* RIGHT COLUMN: REVEAL MAP IMAGES */}
        <motion.div
          initial={{ opacity: 0, x: 24, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 0.46, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className={`col-span-12 lg:col-span-5 ${
          opaqueOverlay
            ? 'bg-gradient-to-br from-[#08152e] via-[#0c1d3d] to-[#050d1e] border-2 border-[#26457d]'
            : 'bg-slate-900/60 border border-slate-800/80'
        } rounded-2xl p-5 flex flex-col justify-center`}>
          {/* Image Box */}
          <div className={`${is8Rows ? 'aspect-[4/3]' : 'aspect-video'} w-full bg-[#040a18] border-2 border-[#233e70] rounded-xl overflow-hidden relative shadow-2xl`}>
            {matchQuestions?.vuot_chuong_ngai_vat?.anh_goc_url ? (
              <img
                src={matchQuestions.vuot_chuong_ngai_vat.anh_goc_url}
                alt="Chướng Ngại Vật"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover z-0"
              />
            ) : (
              <div className="absolute inset-0 bg-slate-950 flex items-center justify-center text-xs text-slate-600 z-0">
                Chưa có ảnh chướng ngại vật
              </div>
            )}

            {/* Puzzle Overlay with 100% Opaque Backgrounds */}
            {!vcnv.cnvSolved && (
              <div className="absolute inset-0 z-10 pointer-events-none">
                {is8Rows ? (
                  /* 8-Piece Grid: 2 Rows x 4 Columns */
                  [1, 2, 3, 4, 5, 6, 7, 8].map((seg) => {
                    const col = (seg - 1) % 4;
                    const row = Math.floor((seg - 1) / 4);
                    return (
                      <AnimatePresence key={seg}>
                        {!vcnv.revealedSegments.includes(seg) && (
                          <motion.div
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.8 }}
                            style={{
                              left: `${col * 25}%`,
                              top: `${row * 50}%`,
                              width: '25%',
                              height: '50%',
                            }}
                            className="absolute bg-slate-950 border border-slate-800 flex items-center justify-center p-2 pointer-events-auto"
                          >
                            <span className="text-amber-400 font-black text-xl md:text-2xl font-mono">{seg}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    );
                  })
                ) : (
                  /* 5-Piece Classic Layout */
                  <>
                    {/* Segment 1: Top-Left Corner */}
                    <AnimatePresence>
                      {!vcnv.revealedSegments.includes(1) && (
                        <motion.div
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.8 }}
                          style={{ clipPath: 'polygon(0% 0%, 50% 0%, 50% 25%, 25% 25%, 25% 50%, 0% 50%)' }}
                          className="absolute inset-0 bg-slate-950 flex items-start justify-start p-3 pointer-events-auto border-r border-b border-slate-800"
                        >
                          <span className="text-amber-400 font-black text-2xl font-mono leading-none">1</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Segment 2: Top-Right Corner */}
                    <AnimatePresence>
                      {!vcnv.revealedSegments.includes(2) && (
                        <motion.div
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.8 }}
                          style={{ clipPath: 'polygon(50% 0%, 100% 0%, 100% 50%, 75% 50%, 75% 25%, 50% 25%)' }}
                          className="absolute inset-0 bg-slate-950 flex items-start justify-end p-3 pointer-events-auto border-l border-b border-slate-800"
                        >
                          <span className="text-amber-400 font-black text-2xl font-mono leading-none">2</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Segment 3: Bottom-Left Corner */}
                    <AnimatePresence>
                      {!vcnv.revealedSegments.includes(3) && (
                        <motion.div
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.8 }}
                          style={{ clipPath: 'polygon(0% 50%, 25% 50%, 25% 75%, 50% 75%, 50% 100%, 0% 100%)' }}
                          className="absolute inset-0 bg-slate-950 flex items-end justify-start p-3 pointer-events-auto border-r border-t border-slate-800"
                        >
                          <span className="text-amber-400 font-black text-2xl font-mono leading-none">3</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Segment 4: Bottom-Right Corner */}
                    <AnimatePresence>
                      {!vcnv.revealedSegments.includes(4) && (
                        <motion.div
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.8 }}
                          style={{ clipPath: 'polygon(75% 50%, 100% 50%, 100% 100%, 50% 100%, 50% 75%, 75% 75%)' }}
                          className="absolute inset-0 bg-slate-950 flex items-end justify-end p-3 pointer-events-auto border-l border-t border-slate-800"
                        >
                          <span className="text-amber-400 font-black text-2xl font-mono leading-none">4</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Segment 5: Center Piece */}
                    <AnimatePresence>
                      {!vcnv.revealedSegments.includes(5) && (
                        <motion.div
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.8 }}
                          style={{ clipPath: 'polygon(25% 25%, 75% 25%, 75% 75%, 25% 75%)' }}
                          className="absolute inset-0 bg-slate-950 flex items-center justify-center p-3 pointer-events-auto border border-slate-800"
                        >
                          <span className="text-teal-400 font-black text-3xl font-mono leading-none">5</span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* OMH OVERLAY LAYERED ON TOP OF HORIZONTAL ROWS & IMAGE (never displays secretContent or answer) */}
      <AnimatePresence>
        {vcnv.omh?.isOverlayVisible && (
          <VcnvOmhOverlay matchState={matchState} opaque={opaqueOverlay} />
        )}
      </AnimatePresence>

      {/* BOTTOM SECTION: CURRENT ACTIVE QUESTION SEPARATELY BELOW IMAGE AND CROSSWORD */}
      {!hideQuestionBox && vcnv.selectedRow && !vcnv.cnvSolved && !vcnv.rows[vcnv.selectedRow]?.isAnswered && (() => {
        const questionItem = matchQuestions?.vuot_chuong_ngai_vat?.hang_ngang?.find(
          (h: any) => h.id === vcnv.selectedRow
        );
        const maxTimer = matchState.timerTotal || 15;
        const displaySecs = isTimerRunning ? timerSeconds : (timerSeconds > 0 ? timerSeconds : maxTimer);
        const countUpPercent = maxTimer > 0 ? Math.min(100, Math.max(0, ((maxTimer - displaySecs) / maxTimer) * 100)) : 0;

        return (
          <div className="w-full p-5 bg-slate-900 border-2 border-amber-500/40 rounded-2xl shadow-2xl space-y-3 text-left relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-extrabold text-amber-400 uppercase tracking-widest block">
                HÀNG NGANG SỐ {vcnv.selectedRow} ({questionItem?.so_ky_tu || '0'} KÝ TỰ):
              </span>
            </div>
            
            {questionItem?.media?.url ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <UniversalMediaPlayer 
                  media={questionItem.media} 
                  mediaControl={matchState.mediaControl} 
                  largeMode={false}
                  round="VCNV"
                  isTimerRunning={isTimerRunning}
                  hideControls={true}
                  className="w-full h-36 md:h-44 object-contain rounded-xl"
                />
                <p className="text-lg md:text-xl font-bold text-white leading-relaxed">
                  {questionItem?.cau_hoi || 'Nội dung câu hỏi đang được tải...'}
                </p>
              </div>
            ) : (
              <p className="text-lg md:text-xl font-bold text-white leading-relaxed py-2">
                {questionItem?.cau_hoi || 'Nội dung câu hỏi đang được tải...'}
              </p>
            )}

            {/* Timer Bar ALWAYS visible as soon as question appears */}
            <div className="pt-2">
              <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-visible border border-slate-800 relative">
                <motion.div
                  className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full relative"
                  style={{ width: `${countUpPercent}%` }}
                  animate={{ width: `${countUpPercent}%` }}
                  transition={{ duration: 0.1, ease: "linear" }}
                >
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-[0_0_8px_#fff,0_0_16px_#f59e0b] z-20" />
                </motion.div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Contestant Answers Reveal Popup Modal */}
      <AnimatePresence>
        {!hideAnswersPopup && vcnv.selectedRow && (() => {
          const rowObj = vcnv.rows[vcnv.selectedRow];
          if (!rowObj || !rowObj.showAnswers) return null;
          
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-6"
            >
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                transition={{ type: "spring", damping: 25, stiffness: 350 }}
                className="bg-slate-900/95 border-2 border-amber-500/80 rounded-2xl p-6 w-full max-w-2xl shadow-[0_0_50px_rgba(245,158,11,0.15)] space-y-6"
              >
                <div className="text-center space-y-1">
                  <h3 className="text-xl font-black text-white uppercase tracking-tight">
                    HÀNG NGANG SỐ {vcnv.selectedRow}
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {([1, 2, 3, 4] as const).map((pos) => {
                    const player = matchState.players[pos];
                    const answer = rowObj.playerAnswers[pos] || '';
                    return (
                      <div
                        key={pos}
                        className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl flex flex-col justify-center min-h-[90px] shadow-inner text-center"
                      >
                        <span className="text-xs font-bold text-slate-300 block truncate animate-pulse">
                          {player?.name || `Bàn số ${pos}`}
                        </span>
                        
                        <div className="mt-3 pt-2.5 border-t border-slate-900 flex justify-center items-center">
                          {answer ? (
                            <strong className="text-lg font-black text-amber-300 font-mono tracking-wider">
                              {answer.toUpperCase()}
                            </strong>
                          ) : (
                            <span className="text-base font-bold text-slate-600">
                              —
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
