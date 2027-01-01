import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { MatchState } from '../../types.js';

interface VcnvOmhOverlayProps {
  matchState: MatchState;
  opaque?: boolean;
  /** Optional interactive slot (used by PlayerView for separate OMH buzz/bid button & private content) */
  children?: React.ReactNode;
}

interface SmoothOmhCircleTimerProps {
  seconds: number;
  total: number;
  isRunning: boolean;
  accent: 'rose' | 'amber';
  size?: 'md' | 'lg';
}

/**
 * 60fps smooth circular SVG countdown timer driven by requestAnimationFrame + performance.now().
 * Immune to client/server clock skew and eliminates 1-second snapping jumps.
 */
function SmoothOmhCircleTimer({
  seconds,
  total,
  isRunning,
  accent,
  size = 'lg',
}: SmoothOmhCircleTimerProps) {
  const safeTotal = total > 0 ? total : Math.max(1, seconds || 1);
  const [smoothSeconds, setSmoothSeconds] = useState<number>(seconds);

  const anchorRef = useRef<{ value: number; perfMs: number }>({
    value: seconds,
    perfMs: typeof performance !== 'undefined' ? performance.now() : 0,
  });
  const wasRunningRef = useRef<boolean>(isRunning);
  const lastPropSecRef = useRef<number>(seconds);
  const lastTotalRef = useRef<number>(safeTotal);

  useEffect(() => {
    const nowPerf = performance.now();
    const prevRunning = wasRunningRef.current;
    const prevSec = lastPropSecRef.current;
    const prevTotal = lastTotalRef.current;

    wasRunningRef.current = isRunning;
    lastPropSecRef.current = seconds;
    lastTotalRef.current = safeTotal;

    if (!isRunning) {
      anchorRef.current = { value: seconds, perfMs: nowPerf };
      setSmoothSeconds(seconds);
      return;
    }

    // Started running, reset/restarted timer, or drifted noticeably from server integer tick
    const projected = Math.max(0, anchorRef.current.value - (nowPerf - anchorRef.current.perfMs) / 1000);
    const shouldResync =
      !prevRunning ||
      safeTotal !== prevTotal ||
      seconds > prevSec ||
      Math.abs(projected - seconds) > 0.9;

    if (shouldResync) {
      anchorRef.current = { value: seconds, perfMs: nowPerf };
      setSmoothSeconds(seconds);
    }
  }, [seconds, safeTotal, isRunning]);

  useEffect(() => {
    if (!isRunning) return;
    let rafId = 0;

    const tick = (nowPerf: number) => {
      const elapsed = (nowPerf - anchorRef.current.perfMs) / 1000;
      const next = Math.max(0, anchorRef.current.value - elapsed);
      setSmoothSeconds(next);
      if (next > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, safeTotal]);

  const dim =
    size === 'md'
      ? { box: 'w-36 h-36 md:w-40 md:h-40', viewBox: 160, cx: 80, cy: 80, r: 66, stroke: 10, text: 'text-4xl md:text-5xl' }
      : { box: 'w-44 h-44 md:w-52 md:h-52', viewBox: 200, cx: 100, cy: 100, r: 84, stroke: 12, text: 'text-5xl md:text-6xl' };

  const circumference = 2 * Math.PI * dim.r;
  const progress = Math.max(0, Math.min(1, safeTotal > 0 ? smoothSeconds / safeTotal : 0));
  const strokeDashoffset = circumference * (1 - progress);
  const displayInt = Math.max(0, Math.ceil(isRunning ? smoothSeconds : seconds));
  const isUrgent = isRunning && smoothSeconds <= 3 && smoothSeconds > 0;
  const gradId = `omh-ring-grad-${accent}`;

  return (
    <div className={`relative ${dim.box} flex items-center justify-center shrink-0`}>
      <svg
        viewBox={`0 0 ${dim.viewBox} ${dim.viewBox}`}
        className="w-full h-full -rotate-90 drop-shadow-[0_0_18px_rgba(0,0,0,0.55)]"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {accent === 'amber' ? (
              <>
                <stop offset="0%" stopColor={isUrgent ? '#fb7185' : '#fde047'} />
                <stop offset="100%" stopColor={isUrgent ? '#ef4444' : '#f59e0b'} />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor={isUrgent ? '#fda4af' : '#fb7185'} />
                <stop offset="100%" stopColor={isUrgent ? '#e11d48' : '#f59e0b'} />
              </>
            )}
          </linearGradient>
        </defs>
        <circle
          cx={dim.cx}
          cy={dim.cy}
          r={dim.r}
          fill="rgba(2, 6, 23, 0.72)"
          stroke="rgba(51, 65, 85, 0.65)"
          strokeWidth={dim.stroke}
        />
        <circle
          cx={dim.cx}
          cy={dim.cy}
          r={dim.r}
          fill="transparent"
          stroke={`url(#${gradId})`}
          strokeWidth={dim.stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      <span
        className={`absolute ${dim.text} font-mono font-black tabular-nums leading-none select-none ${
          isUrgent ? 'text-rose-400' : accent === 'amber' ? 'text-amber-300' : 'text-white'
        }`}
      >
        {displayInt}
      </span>
    </div>
  );
}

export default function VcnvOmhOverlay({ matchState, opaque = false, children }: VcnvOmhOverlayProps) {
  const omh = matchState.vcnv?.omh;
  if (!omh || !omh.isOverlayVisible) return null;

  const isAuction = omh.ruleMode === 'AUCTION';
  const selectedName = omh.selectedPlayer
    ? (matchState.players?.[omh.selectedPlayer]?.name || `Bàn ${omh.selectedPlayer}`)
    : '';
  const highestName = omh.highestBidder
    ? (matchState.players?.[omh.highestBidder]?.name || `Bàn ${omh.highestBidder}`)
    : '';
  const winnerName = omh.auctionWinner
    ? (matchState.players?.[omh.auctionWinner]?.name || `Bàn ${omh.auctionWinner}`)
    : '';

  const totalSecs = omh.timerTotal > 0 ? omh.timerTotal : (isAuction ? 15 : 5);
  const displaySecs = Math.max(0, omh.timerSeconds ?? 0);

  const isAuctionWon = isAuction && omh.phase === 'AUCTION_WON';
  const isAuctionNoBid = isAuction && omh.phase === 'AUCTION_NO_BID';
  const isTradSelected = !isAuction && Boolean(omh.selectedPlayer) && omh.phase !== 'TRAD_DISAPPEARED';
  const isTradDisappeared = !isAuction && omh.phase === 'TRAD_DISAPPEARED';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className={`absolute inset-0 z-40 flex items-center justify-center p-4 md:p-6 rounded-2xl ${
        opaque ? 'bg-[#040a18]/92' : 'bg-slate-950/85 backdrop-blur-md'
      }`}
    >
      <div
        className={`w-full max-w-3xl rounded-3xl border-2 p-6 md:p-8 shadow-2xl flex flex-col items-center text-center gap-6 ${
          isAuction
            ? 'bg-gradient-to-br from-[#231907] via-[#1c1508] to-[#0e0b05] border-amber-400/85 shadow-amber-500/20'
            : 'bg-gradient-to-br from-[#2a0c18] via-[#1f0a14] to-[#0e060b] border-rose-400/85 shadow-rose-500/20'
        }`}
      >
        {/* Title ONLY — no rule badges */}
        <h2 className="text-3xl md:text-5xl font-black uppercase tracking-wider text-white drop-shadow">
          Ô MẠO HIỂM
        </h2>

        {/* TRADITIONAL MODE */}
        {!isAuction && (
          <div className="w-full flex flex-col items-center justify-center gap-5 min-h-[180px]">
            {isTradDisappeared ? (
              <p className="text-xl md:text-2xl font-bold text-slate-300">
                Không có thí sinh bấm chuông
              </p>
            ) : isTradSelected ? (
              <>
                <motion.div
                  initial={{ scale: 0.88, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                  className="px-10 py-5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 font-black border-2 border-yellow-200 shadow-[0_0_32px_rgba(250,204,21,0.85)] animate-pulse max-w-full"
                >
                  <span className="text-2xl md:text-4xl font-black uppercase tracking-wide break-words">
                    {selectedName}
                  </span>
                </motion.div>
                {(omh.isTimerRunning || (omh.phase === 'TRAD_CNV_THINK' && displaySecs > 0)) && (
                  <SmoothOmhCircleTimer
                    seconds={displaySecs}
                    total={totalSecs}
                    isRunning={Boolean(omh.isTimerRunning)}
                    accent="rose"
                    size="md"
                  />
                )}
              </>
            ) : (
              <SmoothOmhCircleTimer
                seconds={displaySecs}
                total={totalSecs}
                isRunning={Boolean(omh.isTimerRunning)}
                accent="rose"
                size="lg"
              />
            )}
          </div>
        )}

        {/* AUCTION MODE */}
        {isAuction && (
          <LayoutGroup id="omh-auction-stage">
            <div className="w-full flex flex-col items-center justify-center min-h-[190px]">
              {isAuctionNoBid ? (
                <p className="text-xl md:text-2xl font-bold text-slate-300">
                  Không có lượt cược
                </p>
              ) : (
                <div
                  className={`w-full flex flex-col sm:flex-row items-center gap-6 ${
                    isAuctionWon ? 'justify-center' : 'justify-center max-w-2xl'
                  }`}
                >
                  {/* Highest Bid / Winner card — smoothly morphs to center when clock hides */}
                  <motion.div
                    layout
                    layoutId="omh-auction-bid-card"
                    transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                    className={`rounded-3xl border-2 flex flex-col items-center justify-center gap-2 text-center ${
                      isAuctionWon
                        ? 'w-full max-w-md px-10 py-8 bg-gradient-to-br from-amber-400 via-yellow-400 to-amber-500 border-yellow-100 text-slate-950 shadow-[0_0_42px_rgba(251,191,36,0.75)]'
                        : 'flex-1 w-full px-7 py-6 bg-slate-950/80 border-amber-400/75 text-white shadow-[0_0_24px_rgba(251,191,36,0.2)]'
                    }`}
                  >
                    <span
                      className={`text-xs md:text-sm font-black uppercase tracking-widest truncate max-w-full ${
                        isAuctionWon ? 'text-slate-900' : 'text-amber-300'
                      }`}
                    >
                      {isAuctionWon ? 'Người chiến thắng' : 'Cược cao nhất'}
                    </span>

                    <strong
                      className={`font-black uppercase tracking-wide break-words leading-tight ${
                        isAuctionWon
                          ? 'text-3xl md:text-5xl text-slate-950'
                          : 'text-2xl md:text-3xl text-white'
                      }`}
                    >
                      {isAuctionWon
                        ? winnerName
                        : omh.currentHighestBid > 0
                        ? highestName
                        : 'Chưa có cược'}
                    </strong>

                    <span
                      className={`font-mono font-black tabular-nums leading-none mt-1 ${
                        isAuctionWon
                          ? 'text-4xl md:text-5xl text-slate-950'
                          : 'text-4xl md:text-5xl text-amber-300'
                      }`}
                    >
                      {isAuctionWon
                        ? `${omh.winningBidAmount ?? 0}đ`
                        : `${omh.currentHighestBid ?? 0}đ`}
                    </span>
                  </motion.div>

                  {/* Circular countdown clock — exits smoothly when winner is decided */}
                  <AnimatePresence initial={false}>
                    {!isAuctionWon && (
                      <motion.div
                        key="omh-auction-clock"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.5, width: 0 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                        className="flex items-center justify-center shrink-0"
                      >
                        <SmoothOmhCircleTimer
                          seconds={displaySecs}
                          total={totalSecs}
                          isRunning={Boolean(omh.isTimerRunning)}
                          accent="amber"
                          size="lg"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </LayoutGroup>
        )}

        {/* Optional PlayerView interactive controls & gated private content */}
        {children}
      </div>
    </motion.div>
  );
}
