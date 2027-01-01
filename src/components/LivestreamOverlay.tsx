import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useGameSocket } from '../hooks/useGameSocket.js';
import { useSoundEngine } from '../hooks/useSoundEngine.js';
import { SocketEvent, MatchState, getTangTocImprovedPoints } from '../types.js';
import { motion, AnimatePresence } from 'motion/react';
import { Award, Bell, Clock, Flame, Gavel, Star, Zap, Volume2, CheckCircle } from 'lucide-react';
import CountUpScore from './viewer/CountUpScore.js';
import UniversalMediaPlayer from './UniversalMediaPlayer.js';
import SmoothTimerBar from './SmoothTimerBar.js';
import VCNVViewer from './viewer/VCNVViewer.js';
import VcnvOmhOverlay from './common/VcnvOmhOverlay.js';
import BorderTimer from './BorderTimer.js';
import ShootoutScoreDots, { ImprovedScoreDots } from './ShootoutScoreDots.js';
import { JeopardyView } from './views/JeopardyView.js';
import ChinhPhucView from './views/ChinhPhucView.js';
import { safeFetchJson } from '../utils/api.js';
import { resolveDisplayedRound, shouldShowOverlayFullscreenBackdrop } from '../utils/roundDisplay.js';
import { shouldShowJeopardyMiniBoardOverlay, shouldShowJeopardyClueOverlay } from '../utils/overlayMiniBoards.js';

// 100% opaque deep blue-black broadcast gradients (no frosted glass/transparency)
const OVERLAY_FULLSCREEN_BG =
  'bg-[radial-gradient(ellipse_at_top,#122b5c_0%,#08152e_48%,#030812_100%)]';
const OVERLAY_SURFACE_BG =
  'bg-gradient-to-br from-[#08152e] via-[#0c1e40] to-[#050d1e]';
const OVERLAY_SURFACE_ALT_BG =
  'bg-gradient-to-r from-[#061126] via-[#10254a] to-[#061126]';
const OVERLAY_TILE_BG =
  'bg-gradient-to-b from-[#0b1c3b] to-[#060f22]';

function getQuestionFontSize(text: string) {
  const len = text ? text.length : 0;
  if (len > 240) return 'text-base md:text-lg lg:text-[22px] leading-snug font-semibold';
  if (len > 160) return 'text-lg md:text-xl lg:text-[25px] leading-snug font-semibold';
  if (len > 100) return 'text-xl md:text-2xl lg:text-[28px] leading-snug font-semibold';
  return 'text-2xl md:text-3xl lg:text-[32px] leading-relaxed font-semibold';
}

function getVCNVQuestionFontSize(text: string) {
  return getQuestionFontSize(text);
}

function getVDQuestionFontSize(text: string) {
  return getQuestionFontSize(text);
}

export default function LivestreamOverlay() {
  const { matchState, socket } = useGameSocket();
  const { isAudioUnlocked, unlockAudio } = useSoundEngine(matchState, socket);
  const [matchQuestions, setMatchQuestions] = useState<any>(null);

  useEffect(() => {
    if (matchState?.matchCode && matchState.matchCode.trim()) {
      safeFetchJson<any>(`/api/match/${encodeURIComponent(matchState.matchCode.trim())}?t=${matchState.loadedAt || Date.now()}&view=public`)
        .then((data) => {
          if (data && data.success) {
            setMatchQuestions(data.match);
          }
        })
        .catch((err) => console.error('Error fetching questions for Overlay:', err));
    }
  }, [matchState?.matchCode, matchState?.loadedAt]);

  useEffect(() => {
    if (!socket) return;
    const handleQuestionsUpdated = (data: { matchCode: string; matchQuestions: any }) => {
      if (data && data.matchQuestions) {
        setMatchQuestions(data.matchQuestions);
      }
    };
    socket.on(SocketEvent.MATCH_QUESTIONS_UPDATED, handleQuestionsUpdated);
    return () => {
      socket.off(SocketEvent.MATCH_QUESTIONS_UPDATED, handleQuestionsUpdated);
    };
  }, [socket]);

  // Audio Unlock Overlay Banner component (Click anywhere on screen to unlock audio for OBS)
  const audioUnlockBanner = !isAudioUnlocked ? (
    <div
      onClick={unlockAudio}
      className="fixed inset-0 z-[9999] cursor-pointer bg-black/20 backdrop-blur-[1px] flex items-start justify-end p-4 pointer-events-auto"
    >
      <button
        type="button"
        onClick={unlockAudio}
        className="flex items-center gap-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold px-5 py-3 rounded-2xl shadow-2xl border-2 border-rose-300 animate-pulse text-xs cursor-pointer transition-all hover:scale-105 h-fit"
      >
        <Volume2 className="w-5 h-5 animate-bounce shrink-0" />
        <div className="text-left">
          <p className="font-black text-sm">BẬT ÂM THANH OVERLAY</p>
          <p className="text-[10px] text-rose-100 font-normal">Nhấp bất kỳ đâu để phát âm thanh ra OBS / Livestream</p>
        </div>
      </button>
    </div>
  ) : null;

  const round = resolveDisplayedRound(matchState);

  // If match state is missing, no round is displayed, or overlay is set to hidden, return transparent element for OBS
  if (!matchState || matchState.overlayVisible === false || round === 'WAITING') {
    return (
      <div className="w-screen h-screen bg-transparent relative">
        {audioUnlockBanner}
      </div>
    );
  }

  const extMedia = matchState?.activeExternalMedia;
  const isExtActive = extMedia && extMedia.isPlaying !== false;
  const rawExtType = (extMedia?.type || '').toLowerCase().trim();
  const extUrl = extMedia?.url || '';
  const isAudioExt = rawExtType === 'audio' || (extUrl && extUrl.match(/\.(mp3|wav|ogg|m4a|aac|flac)($|\?)/i) !== null);
  const isVisualExt = isExtActive && !isAudioExt;

  const showFullscreenBackdrop = shouldShowOverlayFullscreenBackdrop(matchState, round);

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {/* FULLSCREEN EDGE-TO-EDGE OPAQUE BLUE-BLACK BACKGROUND (VCNV when rows/answers shown & non-timer; Tăng Tốc when question selected) */}
      <AnimatePresence>
        {showFullscreenBackdrop && (
          <motion.div
            key={`overlay_backdrop_${round}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className={`fixed inset-0 z-0 pointer-events-none ${OVERLAY_FULLSCREEN_BG}`}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* EXTERNAL MEDIA FULL SCREEN OVERLAY FOR LIVESTREAM */}
      {isExtActive && (
        <AnimatePresence>
          {isVisualExt && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="fixed inset-0 z-[10000] bg-black flex items-center justify-center p-0 pointer-events-auto"
            >
              <UniversalMediaPlayer
                media={{ url: extMedia.url, type: (extMedia.type || 'video').toLowerCase() as any }}
                mediaControl={{ isPlaying: extMedia.isPlaying, key: extMedia.key }}
                className="w-full h-full object-contain"
                largeMode={true}
                hideFrame={true}
                hideControls={false}
              />
            </motion.div>
          )}

          {isAudioExt && (
            <UniversalMediaPlayer
              media={{ url: extMedia.url, type: 'audio' }}
              mediaControl={{ isPlaying: extMedia.isPlaying, key: extMedia.key }}
              className="hidden"
            />
          )}
        </AnimatePresence>
      )}

      {/* MAIN OVERLAY CONTAINER - Animated ONCE per round */}
      <div
        className="w-full h-full bg-transparent overflow-hidden relative z-10 font-sans text-white select-none pointer-events-none py-6 px-0"
        style={{ perspective: '1000px' }}
      >
        {audioUnlockBanner}

        <motion.div
          key={round}
          initial={{ opacity: 0, y: 120, rotateX: -20 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          exit={{ opacity: 0, y: 120, rotateX: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 180 }}
          className="w-[84vw] max-w-[1640px] mx-auto h-full flex flex-col justify-between pointer-events-auto relative"
        >
          {round === 'KHOI_DONG' && <KhoiDongOverlay matchState={matchState} matchQuestions={matchQuestions} />}
          {round === 'VCNV' && <VCNVOverlay matchState={matchState} matchQuestions={matchQuestions} />}
          {round === 'TANG_TOC' && <TangTocOverlay matchState={matchState} matchQuestions={matchQuestions} />}
          {round === 'VE_DICH' && <VeDichOverlay matchState={matchState} matchQuestions={matchQuestions} />}
          {round === 'CH_PHU' && <CHPhuOverlay matchState={matchState} matchQuestions={matchQuestions} />}
          {round === 'JEOPARDY' && <JeopardyOverlay matchState={matchState} />}
          {round === 'MA_TRAN_KEP' && <MaTranKepOverlay matchState={matchState} />}
          {round === 'CHINH_PHUC' && <ChinhPhucView matchState={matchState} isOverlay={true} />}
          {round === 'DAU_TRI' && <DauTriOverlay matchState={matchState} matchQuestions={matchQuestions} />}
          {round === 'SUMMARY' && <SummaryOverlay matchState={matchState} />}
        </motion.div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// COMMON 4 CANDIDATE SCORES BAR
// ----------------------------------------------------
function CandidateScoresBar({
  matchState,
  activePosition,
  buzzedPosition,
  cnvBuzzedPlayers,
  filterPositions,
}: {
  matchState: MatchState;
  activePosition?: number | null;
  buzzedPosition?: number | null;
  cnvBuzzedPlayers?: { position: 1 | 2 | 3 | 4; timestamp: number }[];
  filterPositions?: number[];
}) {
  const [scoreChanges, setScoreChanges] = useState<{ [pos: string]: { id: number; diff: number }[] }>({
    '1': [],
    '2': [],
    '3': [],
    '4': [],
  });
  const prevScoresRef = useRef<{ [pos: string]: number }>({});

  useEffect(() => {
    if (!matchState?.players) return;

    let changed = false;
    const newChanges = { ...scoreChanges };
    const displayedRound = resolveDisplayedRound(matchState);
    const isJeopardySeparate = displayedRound === 'JEOPARDY' && matchState?.jeopardy?.scoringMode === 'SEPARATE';

    (['1', '2', '3', '4'] as const).forEach((pos) => {
      const currentScore = isJeopardySeparate
        ? (matchState.jeopardy?.separateScores?.[pos as unknown as number] ?? 0)
        : (matchState.players[pos]?.score ?? 0);
      const prevScore = prevScoresRef.current[pos];

      if (prevScore !== undefined && currentScore !== prevScore) {
        const diff = currentScore - prevScore;
        const id = Date.now() + Math.random();

        newChanges[pos] = [...(newChanges[pos] || []), { id, diff }];
        changed = true;

        setTimeout(() => {
          setScoreChanges((prev) => ({
            ...prev,
            [pos]: (prev[pos] || []).filter((c) => c.id !== id),
          }));
        }, 2500);
      }
      prevScoresRef.current[pos] = currentScore;
    });

    if (changed) {
      setScoreChanges(newChanges);
    }
  }, [matchState?.players]);

  const positionsToRender = filterPositions && filterPositions.length > 0
    ? (filterPositions.filter((p) => [1, 2, 3, 4].includes(p)) as (1 | 2 | 3 | 4)[])
    : ([1, 2, 3, 4] as const);

  let gridCols = 'grid-cols-4';
  if (positionsToRender.length === 1) gridCols = 'grid-cols-1';
  else if (positionsToRender.length === 2) gridCols = 'grid-cols-2';
  else if (positionsToRender.length === 3) gridCols = 'grid-cols-3';

  const displayedRound = resolveDisplayedRound(matchState);

  return (
    <div className={`grid ${gridCols} gap-3.5 ${OVERLAY_SURFACE_BG} border-2 border-[#26457d] p-3 rounded-2xl shadow-2xl font-player relative z-20`}>
      {positionsToRender.map((pos) => {
        const player = matchState.players[pos];
        const isBuzzed = (buzzedPosition ?? matchState.buzzedPlayer) === pos;
        const cnvIndex = cnvBuzzedPlayers?.findIndex((p) => p.position === pos) ?? -1;
        const omh = matchState.vcnv?.omh;
        const isOmhTradBuzzed =
          displayedRound === 'VCNV' &&
          omh?.ruleMode === 'TRADITIONAL' &&
          Boolean(omh?.isOverlayVisible) &&
          omh?.selectedPlayer === pos &&
          omh?.phase !== 'TRAD_DISAPPEARED';
        const isCnvBuzzed = cnvIndex !== -1 || isOmhTradBuzzed;
        const isActive = activePosition === pos;

        const isCnvBlocked = displayedRound === 'VCNV' && matchState.vcnv?.cnvBlockedPlayers?.includes(pos);
        const isKdDisqualified = displayedRound === 'KHOI_DONG' && matchState.khoi_dong?.disqualifiedPlayers?.includes(pos);

        const isKhoiDong = displayedRound === 'KHOI_DONG';
        const kd = matchState.khoi_dong;
        const scoringMode = kd?.subRound === 'INDIVIDUAL' 
          ? (kd?.individualScoringMode || 'TRADITIONAL') 
          : (kd?.collectiveScoringMode || 'TRADITIONAL');

        const rawName = player?.name || `Thí sinh ${pos}`;
        let displayName = rawName;
        if (isKhoiDong && scoringMode !== 'TRADITIONAL') {
          const wrongCount = kd?.wrongCounts?.[pos] ?? 0;
          displayName = `${rawName} | ${wrongCount}`;
        }

        return (
          <div key={pos} className="relative">
            {/* SCORE CHANGE POPUP ANIMATION (+10, -10) */}
            <AnimatePresence>
              {(scoreChanges[pos] || []).map((change) => (
                <motion.div
                  key={change.id}
                  initial={{ opacity: 0, y: 10, scale: 0.6 }}
                  animate={{ opacity: 1, y: -38, scale: 1.25 }}
                  exit={{ opacity: 0, y: -65, scale: 0.8 }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  className={`absolute -top-10 left-1/2 -translate-x-1/2 text-4xl md:text-5xl font-black font-mono tracking-tight drop-shadow-[0_4px_20px_rgba(0,0,0,0.95)] select-none whitespace-nowrap z-50 pointer-events-none ${
                    change.diff > 0 ? 'text-emerald-400' : 'text-red-500'
                  }`}
                >
                  {change.diff > 0 ? `+${change.diff}` : change.diff}
                </motion.div>
              ))}
            </AnimatePresence>

            <div
              className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-300 border-2 ${
                isKdDisqualified
                  ? 'bg-[#1c283d] border-[#3b4d6d] text-slate-200'
                  : isCnvBlocked
                  ? 'bg-[#0b1322] border-[#1c2a44] text-slate-500'
                  : isCnvBuzzed
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 font-black border-yellow-200 shadow-[0_0_25px_rgba(250,204,21,0.9)] animate-pulse scale-[1.02]'
                  : isBuzzed
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 font-black border-yellow-200 shadow-[0_0_25px_rgba(250,204,21,0.9)] animate-pulse scale-[1.02]'
                  : isActive
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-black border-emerald-200 shadow-[0_0_25px_rgba(16,185,129,0.8)] scale-[1.02]'
                  : `${OVERLAY_TILE_BG} border-[#213b6e] text-slate-100`
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-8 h-8 rounded-lg font-black text-sm flex items-center justify-center shrink-0 ${
                    isKdDisqualified
                      ? 'bg-[#0d1626] text-slate-300'
                      : isCnvBlocked
                      ? 'bg-[#060c18] text-slate-500'
                      : isCnvBuzzed || isBuzzed
                      ? 'bg-slate-950 text-amber-300'
                      : isActive
                      ? 'bg-slate-950 text-emerald-300'
                      : 'bg-[#17305e] text-sky-200'
                  }`}
                >
                  P{pos}
                </span>
                <span
                  className={`text-lg md:text-xl font-bold truncate ${
                    isKdDisqualified
                      ? 'text-slate-200 font-bold'
                      : isCnvBlocked
                      ? 'text-slate-500 line-through font-medium'
                      : isCnvBuzzed || isBuzzed || isActive
                      ? 'text-slate-950 font-black'
                      : 'text-white'
                  }`}
                >
                  {displayName}
                </span>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {isCnvBuzzed && !isCnvBlocked && (
                  <span className="bg-slate-950 text-amber-300 text-xs font-black px-2 py-0.5 rounded flex items-center gap-1 font-mono">
                    <Bell className="w-3.5 h-3.5 fill-current animate-pulse" />
                    #{cnvIndex + 1}
                  </span>
                )}
                {isCnvBlocked && (
                  <span className="bg-[#1b1015] text-red-400 text-xs font-black px-2 py-0.5 rounded font-mono uppercase border border-red-900">
                    LOẠI
                  </span>
                )}
                {(() => {
                  const isJeopardySeparate = displayedRound === 'JEOPARDY' && matchState?.jeopardy?.scoringMode === 'SEPARATE';
                  const displayScore = isJeopardySeparate
                    ? (matchState.jeopardy?.separateScores?.[pos as unknown as number] ?? 0)
                    : (player?.score ?? 0);

                  return (
                    <span className={`font-mono text-2xl md:text-[26px] font-black ${isCnvBlocked ? 'text-slate-500' : isCnvBuzzed || isBuzzed || isActive ? 'text-slate-950' : 'text-white'}`}>
                      <CountUpScore score={displayScore} />
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ----------------------------------------------------
// 1. KHỞI ĐỘNG OVERLAY
// ----------------------------------------------------
function KhoiDongOverlay({ matchState, matchQuestions }: { matchState: MatchState; matchQuestions: any }) {
  const kd = matchState.khoi_dong;
  const showOverlay = Boolean(kd.isStarted || kd.isPrepRunning);

  // ONLY show overlay interface once 3s prep countdown button is pressed
  if (!showOverlay) {
    return null;
  }

  const isIndividual = kd.subRound === 'INDIVIDUAL';
  const activePosition =
    isIndividual && kd.currentPlayerIndex !== null && kd.currentPlayerIndex !== undefined
      ? ((kd.currentPlayerIndex + 1) as 1 | 2 | 3 | 4)
      : null;

  const activeQIdx = kd.currentQuestionIndex ?? 0;
  const questionList = matchQuestions?.khoi_dong?.cau_hoi;
  const currentQuestion = questionList?.[activeQIdx];

  const totalQuestionsInTurn = isIndividual 
    ? kd.individualMaxQuestions 
    : kd.collectiveMaxQuestions;
  const currentCountDisplay = (kd.countAnswered ?? 0) + (kd.isStarted ? 1 : 0);
  const currentCountClamped = (totalQuestionsInTurn !== null && totalQuestionsInTurn !== undefined && totalQuestionsInTurn > 0)
    ? Math.min(currentCountDisplay, totalQuestionsInTurn)
    : currentCountDisplay;

  const isTimerRunning = matchState.isTimerRunning;
  const timerSeconds = matchState.timerSeconds;
  const defaultDuration = isIndividual 
    ? (kd.individualTimerDuration || 60) 
    : (kd.collectiveTimerDuration || 60);
  const maxTimer = matchState.timerTotal || defaultDuration;
  const countUpPercent = maxTimer > 0 ? Math.min(100, Math.max(0, ((maxTimer - timerSeconds) / maxTimer) * 100)) : 0;

  const turnKey = isIndividual ? `kd_turn_${kd.currentPlayerIndex ?? 0}` : `kd_turn_all_${kd.subRound || 'all'}`;

  return (
    <div className="h-full flex flex-col justify-end space-y-3 font-sans">
      <CandidateScoresBar matchState={matchState} activePosition={activePosition} />

      {/* QUESTION BOX - RENDERED WHEN PREP COUNTDOWN RUNS OR TURN IS STARTED */}
      <motion.div
        key={turnKey}
        initial={{ opacity: 0, y: 60, rotateX: 30, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
        transition={{ duration: 0.8, type: 'spring', damping: 20, stiffness: 90 }}
        style={{ transformStyle: 'preserve-3d' }}
        className={`relative ${OVERLAY_SURFACE_BG} border-2 border-emerald-500/60 rounded-2xl px-7 py-5 shadow-[0_0_40px_rgba(0,0,0,0.6)] flex flex-col justify-between overflow-visible min-h-[210px]`}
      >
        {/* ACTIVE QUESTION DISPLAY (Hidden during 3s prep time, displayed after 3s countdown finishes) */}
        {kd.isPrepRunning ? (
          <div className="w-full flex-1" />
        ) : (
          <div className="w-full flex-1 flex items-center gap-6">
            {currentQuestion?.media?.url && (
              <div className="shrink-0 aspect-video max-h-36 max-w-[260px] rounded-xl border-2 border-emerald-500/50 bg-[#040a18] p-0.5 overflow-hidden shadow-lg flex items-center justify-center">
                <UniversalMediaPlayer
                  media={{
                    url: currentQuestion.media.url,
                    type: currentQuestion.media.type || 'image',
                  }}
                  mediaControl={matchState?.mediaControl}
                  round="KHOI_DONG"
                  className="w-full h-full object-contain"
                  hideControls={true}
                  hideFrame={true}
                />
              </div>
            )}
            {currentQuestion?.noi_dung && (
              <p className={`text-white font-question flex-1 pr-24 ${getQuestionFontSize(currentQuestion.noi_dung)}`}>
                {currentQuestion.noi_dung}
              </p>
            )}
          </div>
        )}

        {/* 3s Large Number Countdown Badge at Bottom-Right */}
        {(kd.threeSecCountdown ?? 0) > 0 && (
          <div className="absolute bottom-4 right-5 bg-[#2d2410] border-2 border-amber-400 text-amber-300 font-mono font-black text-3xl md:text-4xl px-5 py-1.5 rounded-2xl shadow-[0_0_20px_rgba(245,158,11,0.5)] flex items-center justify-center animate-pulse z-30 pointer-events-none min-w-[58px]">
            {kd.threeSecCountdown}
          </div>
        )}

        {/* SMOOTH TIMER BAR */}
        {isTimerRunning && (
          <SmoothTimerBar
            seconds={timerSeconds}
            total={maxTimer}
            isRunning={isTimerRunning}
            className="absolute bottom-0 left-0 right-0 border-t border-[#1e3561] z-30"
            heightClass="h-2.5"
          />
        )}

        {/* PROTRUDING COUNTER BADGE */}
        {(kd.isStarted || kd.isPrepRunning) && (
          <div className="absolute top-3.5 right-4 z-20 pointer-events-none">
            <div className="bg-[#0d2247] border-2 border-emerald-400/70 px-4 py-1 rounded-full shadow-lg text-sm font-mono font-black text-emerald-300 tracking-wider flex items-center gap-1.5">
              <span>
                Câu {currentCountClamped}
                {totalQuestionsInTurn !== null && totalQuestionsInTurn !== undefined && totalQuestionsInTurn > 0
                  ? `/${totalQuestionsInTurn}`
                  : ''}
              </span>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

// ----------------------------------------------------
// 2. VƯỢT CHƯỚNG NGẠI VẬT OVERLAY
// ----------------------------------------------------
function VCNVOverlay({ matchState, matchQuestions }: { matchState: MatchState; matchQuestions: any }) {
  const vcnv = matchState.vcnv;
  const isTimerRunning = matchState.isTimerRunning;
  const timerSeconds = matchState.timerSeconds;
  const maxTimer = matchState.timerTotal || 15;
  const countUpPercent = maxTimer > 0 ? Math.min(100, Math.max(0, ((maxTimer - timerSeconds) / maxTimer) * 100)) : 0;

  const selectedRow = vcnv?.selectedRow;
  const rowObj = selectedRow ? vcnv?.rows[selectedRow] : null;
  const questionItem = selectedRow ? matchQuestions?.vuot_chuong_ngai_vat?.hang_ngang?.[selectedRow - 1] : null;
  const buzzedPlayer = matchState.buzzedPlayer;
  const cnvBuzzedPlayers = vcnv?.cnvBuzzedPlayers || (vcnv?.cnvBuzzedPlayer ? [{ position: vcnv.cnvBuzzedPlayer as 1 | 2 | 3 | 4, timestamp: vcnv.cnvBuzzedTimestamp || Date.now() }] : []);

  const showAnswers = Boolean(rowObj?.showAnswers);

  // Track if timer has been started for the currently selected row
  const [hasTimerRun, setHasTimerRun] = useState(false);
  const prevRowRef = useRef<number | null>(selectedRow);

  useEffect(() => {
    if (prevRowRef.current !== selectedRow) {
      prevRowRef.current = selectedRow;
      setHasTimerRun(false);
    }
  }, [selectedRow]);

  useEffect(() => {
    if (isTimerRunning && selectedRow) {
      setHasTimerRun(true);
    }
  }, [isTimerRunning, selectedRow]);

  useEffect(() => {
    if (showAnswers) {
      setHasTimerRun(false);
    }
  }, [showAnswers]);

  let showBoard = Boolean(vcnv?.showRows);
  if (selectedRow) {
    if (showAnswers) {
      showBoard = false;
    } else if (isTimerRunning || hasTimerRun) {
      showBoard = false;
    } else {
      showBoard = Boolean(vcnv?.showRows);
    }
  }

  // Build stacked vertical answer rows (matching Tang Toc layout)
  const answerRows = ([1, 2, 3, 4] as const).map((pos) => {
    const player = matchState.players[pos];
    const answer = rowObj?.playerAnswers?.[pos] || '';
    const answerTime = (rowObj as any)?.answerTimes?.[pos];
    return {
      pos,
      name: player?.name || `Thí sinh ${pos}`,
      answer,
      answerTime,
    };
  });

  return (
    <div className="h-full flex flex-col justify-between font-sans relative">
      {/* TOP / CENTER CONTENT */}
      <div className={`flex-1 min-h-0 flex flex-col relative z-10 ${showAnswers && selectedRow ? 'justify-center py-2' : 'justify-start pt-1 pb-2'}`}>
        <AnimatePresence mode="wait">
          {showAnswers && selectedRow ? (
            <motion.div
              key={`vcnv_answers_${selectedRow}`}
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -15, scale: 0.98 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className={`w-full ${OVERLAY_SURFACE_BG} border-2 border-amber-400/80 rounded-3xl p-8 md:p-10 shadow-[0_20px_60px_rgba(0,0,0,0.75)] space-y-6`}
            >
              <div className="flex justify-center">
                <span className="px-6 py-2 bg-[#2a2210] border-2 border-amber-400/70 text-amber-300 text-base md:text-lg font-black rounded-full uppercase tracking-widest font-player">
                  HÀNG NGANG SỐ {selectedRow}
                </span>
              </div>

              {/* STACKED VERTICAL ANSWER ROWS (like Tang Toc) */}
              <div className="flex flex-col gap-3.5 w-full">
                {answerRows.map((row) => {
                  const hasAnswer = Boolean(row.answer);
                  return (
                    <div
                      key={row.pos}
                      className={`px-6 py-4 md:py-5 rounded-2xl flex items-center justify-between gap-6 border-2 transition-all ${
                        hasAnswer
                          ? `${OVERLAY_SURFACE_ALT_BG} border-amber-400/60 shadow-lg`
                          : 'bg-[#071124] border-[#1b3057]'
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0 shrink-0 max-w-[38%]">
                        <span
                          className={`w-11 h-11 rounded-xl font-black text-base flex items-center justify-center shrink-0 ${
                            hasAnswer
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-[#14274b] text-slate-400'
                          }`}
                        >
                          P{row.pos}
                        </span>
                        <span className={`text-xl md:text-2xl font-bold font-player truncate ${hasAnswer ? 'text-white' : 'text-slate-400'}`}>
                          {row.name}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-8 flex-1 min-w-0">
                        {hasAnswer ? (
                          <span className="text-2xl md:text-4xl font-black text-amber-300 font-mono tracking-wider break-words text-right">
                            {row.answer.toUpperCase()}
                          </span>
                        ) : (
                          <span className="text-2xl font-bold text-slate-600">
                            —
                          </span>
                        )}

                        <span className="text-lg md:text-xl font-mono font-bold text-sky-300 min-w-[70px] text-right shrink-0">
                          {row.answerTime ? `${Math.round(row.answerTime)}s` : '-'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            showBoard && (
              <motion.div
                key="vcnv_board"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="w-full"
              >
                <VCNVViewer
                  matchState={matchState}
                  matchQuestions={matchQuestions}
                  hideQuestionBox={true}
                  hideAnswersPopup={true}
                  opaqueOverlay={true}
                />
              </motion.div>
            )
          )}
        </AnimatePresence>
        {/* OMH Overlay displayed independently on top of rows/image even if showBoard is toggled */}
        <AnimatePresence>
          {vcnv?.omh?.isOverlayVisible && !showBoard && (
            <VcnvOmhOverlay matchState={matchState} opaque={true} />
          )}
        </AnimatePresence>
      </div>

      {/* BOTTOM SECTION: QUESTION BOX ABOVE SCORES BAR */}
      <div className="space-y-3 relative z-20">
        {selectedRow && !showAnswers && (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3 }}
            className={`relative ${OVERLAY_SURFACE_BG} border-2 border-[#2a4a85] rounded-2xl px-7 py-4 shadow-2xl flex flex-col justify-between overflow-hidden min-h-[185px]`}
          >
            <div className="flex items-center justify-between border-b border-[#1f3b6e] pb-2 mb-1.5">
              <div className="flex items-center gap-2">
                <span className="px-3.5 py-1 bg-[#2a2210] border border-amber-400/70 text-amber-300 text-sm font-black rounded-lg uppercase tracking-wider font-player">
                  Vượt Chướng Ngại Vật • Hàng Ngang {selectedRow}
                </span>
              </div>
            </div>

            <div className="flex-1 flex items-center gap-6 py-1">
              {questionItem?.media?.url && (
                <div className="shrink-0 aspect-video max-h-32 max-w-[260px] rounded-xl border-2 border-amber-400/60 bg-[#040a18] p-0.5 overflow-hidden shadow-lg flex items-center justify-center">
                  <UniversalMediaPlayer
                    media={{
                      url: questionItem.media.url,
                      type: questionItem.media.type || 'image',
                    }}
                    mediaControl={matchState?.mediaControl}
                    round="VCNV"
                    className="w-full h-full object-contain"
                    hideControls={true}
                    hideFrame={true}
                  />
                </div>
              )}
              {questionItem?.cau_hoi && (
                <p className={`text-white font-question flex-1 ${getVCNVQuestionFontSize(questionItem.cau_hoi)}`}>
                  {questionItem.cau_hoi}
                </p>
              )}
            </div>

            {/* RUNNING TIMER BAR */}
            {isTimerRunning && (
              <div className="absolute bottom-0 left-0 right-0 h-2.5 bg-[#040a18] rounded-b-2xl overflow-visible z-30">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 rounded-b-2xl relative transition-all duration-100 ease-linear shadow-[0_0_12px_rgba(251,191,36,0.8)]"
                  style={{ width: `${countUpPercent}%` }}
                >
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-[0_0_8px_#fff,0_0_16px_#fbbf24] z-20" />
                </div>
              </div>
            )}
          </motion.div>
        )}

        <CandidateScoresBar matchState={matchState} buzzedPosition={buzzedPlayer} cnvBuzzedPlayers={cnvBuzzedPlayers} />
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 3. TĂNG TỐC OVERLAY
// ----------------------------------------------------
function TangTocOverlay({ matchState, matchQuestions }: { matchState: MatchState; matchQuestions: any }) {
  const tangToc = matchState.tang_toc;
  const currentQIndex = tangToc?.currentQuestionIndex ?? -1;
  const mode = tangToc?.mode || 'TRADITIONAL';

  const questionItem = currentQIndex >= 0 ? matchQuestions?.tang_toc?.cau_hoi?.[currentQIndex] : null;
  const caiTienQuestionItem = currentQIndex >= 0 ? matchQuestions?.tang_toc?.cai_tien_cau_hoi?.[currentQIndex] : null;

  const currentActiveQuestion = mode === 'IMPROVED' ? caiTienQuestionItem : questionItem;

  const isTimerRunning = matchState.isTimerRunning;
  const timerSeconds = matchState.timerSeconds;
  const maxTimer = matchState.timerTotal || (mode === 'IMPROVED' ? (caiTienQuestionItem?.loai_cau_hoi === 4 ? 40 : 30) : (currentQIndex < 2 ? 20 : 30));
  const countUpPercent = maxTimer > 0 ? Math.min(100, Math.max(0, ((maxTimer - timerSeconds) / maxTimer) * 100)) : 0;

  const showAnswers = Boolean(tangToc?.showAnswers);
  const showMediaConfig = tangToc?.showMedia !== false;
  const shouldShowMedia = Boolean(
    currentActiveQuestion?.media?.url && (showMediaConfig || isTimerRunning || showAnswers || currentActiveQuestion?.media?.showImmediate)
  );

  // Map and sort contestant answers by submission timestamp ascending
  const sortedAnswersWithPlayers = ([1, 2, 3, 4] as const).map((pos) => {
    const player = matchState.players[pos];
    const ansObj = tangToc?.answers?.find((a) => a.playerPosition === pos);
    return {
      playerPosition: pos,
      name: player?.name || `Thí sinh ${pos}`,
      answer: ansObj?.answer || '',
      timestamp: ansObj?.timestamp ?? null,
    };
  });

  const sortedAnswers = [...sortedAnswersWithPlayers].sort((a, b) => {
    if (a.timestamp !== null && b.timestamp !== null) return a.timestamp - b.timestamp;
    if (a.timestamp !== null && b.timestamp === null) return -1;
    if (a.timestamp === null && b.timestamp !== null) return 1;
    return a.playerPosition - b.playerPosition;
  });

  return (
    <div className="h-full flex flex-col justify-between font-sans relative gap-3">
      {/* MAIN FULLSCREEN CONTENT AREA */}
      <div className="flex-1 min-h-0 flex flex-col justify-center relative z-10 w-full">
        <AnimatePresence mode="wait">
          {showAnswers && currentQIndex >= 0 && mode === 'TRADITIONAL' ? (
            <motion.div
              key={`tt_answers_${currentQIndex}`}
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -15, scale: 0.98 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className={`w-full ${OVERLAY_SURFACE_BG} border-2 border-indigo-400/70 rounded-3xl p-8 md:p-10 shadow-[0_20px_60px_rgba(0,0,0,0.75)] space-y-6`}
            >
              <div className="flex justify-center">
                <span className="px-6 py-2 bg-[#142954] border-2 border-indigo-400/70 text-indigo-200 text-base md:text-lg font-black rounded-full uppercase tracking-widest font-player">
                  TĂNG TỐC • CÂU SỐ {currentQIndex + 1}
                </span>
              </div>

              <div className="flex flex-col gap-3.5 w-full">
                {sortedAnswers.map((ans, idx) => {
                  const hasAnswer = Boolean(ans.answer);
                  const isFastest = idx === 0 && hasAnswer;

                  return (
                    <div
                      key={ans.playerPosition}
                      className={`px-6 py-4 md:py-5 rounded-2xl flex items-center justify-between gap-6 border-2 transition-all ${
                        isFastest
                          ? 'bg-gradient-to-r from-[#1a2c58] via-[#2b2919] to-[#1a2c58] border-amber-400 shadow-[0_0_25px_rgba(251,191,36,0.3)]'
                          : hasAnswer
                          ? `${OVERLAY_SURFACE_ALT_BG} border-[#2a4a85]`
                          : 'bg-[#071124] border-[#1b3057]'
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0 shrink-0 max-w-[38%]">
                        <span
                          className={`w-11 h-11 rounded-xl font-black text-base flex items-center justify-center shrink-0 ${
                            isFastest
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-[#17305e] text-indigo-200'
                          }`}
                        >
                          P{ans.playerPosition}
                        </span>
                        <span className={`text-xl md:text-2xl font-bold font-player truncate ${hasAnswer ? 'text-white' : 'text-slate-400'}`}>
                          {ans.name}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-8 flex-1 min-w-0">
                        {hasAnswer ? (
                          <span className="text-2xl md:text-4xl font-black text-sky-200 font-mono tracking-wider break-words text-right">
                            {ans.answer.toUpperCase()}
                          </span>
                        ) : (
                          <span className="text-2xl font-bold text-slate-600">
                            —
                          </span>
                        )}

                        <span className="text-lg md:text-xl font-mono font-bold text-amber-400 min-w-[75px] text-right shrink-0">
                          {ans.timestamp !== null ? `${Math.round(ans.timestamp)}s` : '-'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            currentQIndex >= 0 && currentActiveQuestion && (
              <motion.div
                key={`tt_question_${currentQIndex}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
                className="w-full h-full flex flex-col justify-start gap-4"
              >
                {/* QUESTION HEADER (Full width, opaque blue-black gradient) */}
                <motion.div
                  initial={{ opacity: 0, y: -28, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  className={`${OVERLAY_SURFACE_BG} border-2 border-[#2a4a85] rounded-2xl px-7 py-4 shadow-2xl shrink-0`}
                >
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.08, ease: 'easeOut' }}
                    className="flex items-center justify-between gap-4 mb-2"
                  >
                    <span className="px-4 py-1 bg-[#142954] border border-indigo-400/60 text-indigo-200 text-sm font-black rounded-xl uppercase tracking-widest font-player">
                      {mode === 'IMPROVED' ? 'Tăng Tốc Cải Tiến' : 'Tăng Tốc'} • Câu {currentQIndex + 1}/{Math.max((mode === 'IMPROVED' ? matchQuestions?.tang_toc?.cai_tien_cau_hoi?.length : matchQuestions?.tang_toc?.cau_hoi?.length) || 0, currentQIndex + 1)}
                    </span>
                    {mode === 'IMPROVED' && caiTienQuestionItem && tangToc?.buzzedPlayer && (
                      <span className="text-sm font-mono font-black text-purple-200 bg-[#2a1d4f] px-3.5 py-1 rounded-lg border border-purple-400/60 shadow-lg">
                        Gợi ý #{(tangToc.buzzedHintIndex ?? 0) + 1} (+{getTangTocImprovedPoints(tangToc.buzzedHintIndex ?? 0, caiTienQuestionItem.loai_cau_hoi)}đ)
                      </span>
                    )}
                  </motion.div>

                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.38, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                    className={`text-white font-question text-center drop-shadow-md ${getQuestionFontSize(currentActiveQuestion.noi_dung || '')}`}
                  >
                    {currentActiveQuestion.noi_dung || '(Câu hỏi Tăng Tốc)'}
                  </motion.p>

                  {/* Correct Answer reveal if showExplanation */}
                  {tangToc?.showExplanation && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.96, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                      className="mt-3 p-3.5 bg-[#0b2a22] border-2 border-emerald-400/70 rounded-xl text-center space-y-1"
                    >
                      <span className="text-xs font-black uppercase text-emerald-300 tracking-wider block">ĐÁP ÁN ĐÚNG</span>
                      <p className="text-2xl md:text-3xl font-black text-emerald-200 font-mono">{currentActiveQuestion.dap_an_dung}</p>
                      {currentActiveQuestion.chu_thich && (
                        <p className="text-sm text-slate-200 italic">{currentActiveQuestion.chu_thich}</p>
                      )}
                    </motion.div>
                  )}
                </motion.div>

                {/* IMPROVED MODE: HINTS GRID */}
                {mode === 'IMPROVED' && caiTienQuestionItem && (
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.38, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0"
                  >
                    {[1, 2, 3, 4].map((stt) => {
                      const hIdx = stt - 1;
                      const maxHints = caiTienQuestionItem.loai_cau_hoi === 4 ? 4 : 3;
                      if (stt > maxHints) return null;

                      const hintData = caiTienQuestionItem.goi_y?.[hIdx];
                      const currentHintIdx = tangToc.currentHintIndex ?? 0;
                      const isRevealed = (hIdx <= currentHintIdx && (isTimerRunning || currentHintIdx > 0)) || !!tangToc.showExplanation;
                      const isCurrent = hIdx === currentHintIdx && isTimerRunning;

                      return (
                        <div
                          key={stt}
                          className={`p-4 rounded-xl border-2 transition-all ${
                            isCurrent
                              ? 'bg-[#1a1f4a] border-indigo-400 shadow-[0_0_20px_rgba(129,140,248,0.3)]'
                              : isRevealed
                              ? `${OVERLAY_SURFACE_BG} border-purple-400/50`
                              : 'bg-[#071124] border-[#182948]'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className={`px-2.5 py-0.5 rounded text-xs font-black uppercase ${
                              isCurrent ? 'bg-indigo-500 text-white' : isRevealed ? 'bg-[#2a1d4f] text-purple-200' : 'bg-[#0f1f3d] text-slate-400'
                            }`}>
                              Gợi ý #{stt}
                            </span>
                            {isCurrent && (
                              <span className="text-xs font-black uppercase text-indigo-300 animate-pulse">
                                Đang mở...
                              </span>
                            )}
                          </div>
                          <p className={`text-base md:text-lg font-extrabold ${isRevealed ? 'text-white' : 'text-slate-600 blur-sm select-none'}`}>
                            {isRevealed ? hintData?.noi_dung || `(Gợi ý số ${stt})` : '••••••••••••••••'}
                          </p>
                        </div>
                      );
                    })}
                  </motion.div>
                )}

                {/* FULL-WIDTH MEDIA CONTAINER WITH TIMER BAR CLEARLY BELOW ON TOP LAYER */}
                {shouldShowMedia && currentActiveQuestion.media?.url && (
                  <motion.div
                    key={`tt_media_${currentQIndex}_${currentActiveQuestion.media.url}`}
                    initial={{ opacity: 0, y: 32, scale: 0.93 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="flex-1 min-h-0 flex flex-col w-full"
                  >
                    <div className="relative flex-1 min-h-0 w-full rounded-t-2xl border-x-2 border-t-2 border-[#2a4a85] bg-[#030712] shadow-2xl overflow-hidden flex items-center justify-center">
                      <UniversalMediaPlayer
                        media={{
                          url: currentActiveQuestion.media.url,
                          type: currentActiveQuestion.media.type || 'image',
                        }}
                        mediaControl={matchState?.mediaControl}
                        className="w-full h-full object-contain"
                        hideControls={true}
                        hideFrame={true}
                        isTimerRunning={isTimerRunning}
                        round="TANG_TOC"
                      />
                    </div>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.3, delay: 0.32 }}
                      className="relative z-30 w-full h-3.5 bg-[#040a18] border-x-2 border-b-2 border-[#2a4a85] rounded-b-2xl overflow-visible shrink-0"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 via-sky-400 to-cyan-300 rounded-bl-xl relative transition-all duration-100 ease-linear shadow-[0_0_16px_rgba(56,189,248,0.85)]"
                        style={{ width: `${isTimerRunning ? countUpPercent : 0}%` }}
                      >
                        {isTimerRunning && (
                          <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-4 h-4 bg-white rounded-full shadow-[0_0_8px_#fff,0_0_16px_#38bdf8] z-40" />
                        )}
                      </div>
                    </motion.div>
                  </motion.div>
                )}

                {/* TIMER BAR FALLBACK WHEN NO MEDIA */}
                {isTimerRunning && (!shouldShowMedia || !currentActiveQuestion.media?.url) && (
                  <motion.div
                    initial={{ opacity: 0, scaleX: 0.92 }}
                    animate={{ opacity: 1, scaleX: 1 }}
                    transition={{ duration: 0.3, delay: 0.2 }}
                    className="relative z-30 w-full h-3.5 bg-[#040a18] border border-[#2a4a85] rounded-full overflow-visible shrink-0"
                  >
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 via-sky-400 to-cyan-300 rounded-full relative transition-all duration-100 ease-linear shadow-[0_0_16px_rgba(56,189,248,0.85)]"
                      style={{ width: `${countUpPercent}%` }}
                    >
                      <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-4 h-4 bg-white rounded-full shadow-[0_0_8px_#fff,0_0_16px_#38bdf8] z-40" />
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )
          )}
        </AnimatePresence>
      </div>

      {/* BOTTOM SECTION: CANDIDATE SCORES BAR AT VERY BOTTOM OF SCREEN */}
      <div className="relative z-20 shrink-0">
        <CandidateScoresBar matchState={matchState} buzzedPosition={mode === 'IMPROVED' ? tangToc?.buzzedPlayer : undefined} />
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 4. VỀ ĐÍCH OVERLAY
// ----------------------------------------------------
function VeDichOverlay({ matchState, matchQuestions }: { matchState: MatchState; matchQuestions: any }) {
  const vd = matchState.ve_dich;
  const activePosition = vd.currentPlayerIndex !== null ? ((vd.currentPlayerIndex + 1) as 1 | 2 | 3 | 4) : null;
  const activePlayer = activePosition ? matchState.players[activePosition] : null;
  const activeTurn = activePosition ? vd.turns[activePosition] : null;

  const currentQIndex = activeTurn?.currentQuestionIndex ?? 0;
  const activeQuestionChoice = activeTurn?.chosenPackage?.[currentQIndex];

  const questionItem = useMemo(() => {
    if (!activeTurn?.currentQuestionConfirmed || !activeQuestionChoice?.questionId || !matchQuestions?.ve_dich?.cau_hoi) {
      return null;
    }
    return matchQuestions.ve_dich.cau_hoi.find((q: any) => q.id === activeQuestionChoice.questionId);
  }, [activeTurn?.currentQuestionConfirmed, activeQuestionChoice?.questionId, matchQuestions]);

  const draft = activeTurn?.draftPackage || [20, 20, 20];
  const ruleMode = vd.ruleMode || 'O20_PLUS';
  const o19Packages = vd.o19PresetPackages || [];
  const isTimerRunning = matchState.isTimerRunning;
  const timerSeconds = matchState.timerSeconds;
  const qPts = activeQuestionChoice?.points || questionItem?.muc_diem || 20;
  const defaultSeconds = qPts === 10 ? 10 : qPts === 20 ? 15 : qPts === 30 ? 20 : 30;
  const maxTimer = matchState.timerTotal || defaultSeconds;
  const countUpPercent = maxTimer > 0 ? Math.min(100, Math.max(0, ((maxTimer - timerSeconds) / maxTimer) * 100)) : 0;

  const isPackageConfirmed = Boolean(activeTurn?.packageConfirmed);
  const chosenPkg = activeTurn?.chosenPackage || [];

  return (
    <div className="h-full flex flex-col justify-end space-y-3 font-sans">
      {/* Hide Candidate Scores until package confirmed */}
      {isPackageConfirmed && (
        <CandidateScoresBar
          matchState={matchState}
          activePosition={activePosition}
          buzzedPosition={activeTurn?.claimBuzzerPlayer}
        />
      )}

      {/* PACKAGE SELECTION GRID WHEN NOT YET CONFIRMED */}
      {activeTurn && !isPackageConfirmed && (
        !activeTurn.showPackageBoard ? (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className={`${OVERLAY_SURFACE_BG} border-2 border-teal-400/70 p-6 rounded-2xl shadow-2xl space-y-2 w-full max-w-3xl mx-auto text-center`}
          >
            <span className="px-4 py-1 bg-[#0d2a33] border border-teal-400/60 text-teal-300 text-sm font-black rounded-full font-player uppercase tracking-wider">
              LƯỢT THI VỀ ĐÍCH
            </span>
            <h3 className="text-3xl font-black text-white uppercase font-player">{activePlayer?.name || `THÍ SINH BÀN ${activePosition}`}</h3>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="bg-gradient-to-r from-[#08152e] via-[#2b1024] to-[#08152e] border-2 border-red-500/70 p-7 rounded-2xl shadow-[0_0_50px_rgba(0,0,0,0.65)] space-y-5 w-full max-w-5xl mx-auto"
          >

            {ruleMode === 'O19' ? (
              <div
                className="grid gap-4 max-w-2xl mx-auto w-full"
                style={{ gridTemplateColumns: `repeat(${o19Packages.length || 4}, minmax(0, 1fr))` }}
              >
                {o19Packages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className={`p-5 ${OVERLAY_TILE_BG} border-2 border-red-500/60 rounded-xl text-center flex flex-col items-center justify-center shadow-lg`}
                  >
                    <div className="text-3xl font-black text-amber-400 font-mono">{pkg.totalPoints}</div>
                  </div>
                ))}
              </div>
            ) : (
              /* O20+ DYNAMIC 1-ROW GRID */
              <div
                className="grid gap-4 w-full"
                style={{ gridTemplateColumns: `repeat(${draft.length}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: draft.length }).map((_, colIdx) => {
                  const pts = draft[colIdx];
                  return (
                    <div key={colIdx} className="space-y-2 text-center">
                      <div className="text-sm font-black text-red-400/90 font-player uppercase tracking-widest">
                        CÂU {colIdx + 1}
                      </div>
                      <div
                        className={`py-6 rounded-2xl border-2 text-3xl md:text-4xl font-black font-mono text-center transition-all ${
                          pts === null || pts === undefined
                            ? `${OVERLAY_TILE_BG} border-[#26457d] text-slate-400 shadow-inner`
                            : 'bg-red-600 border-red-200 text-white shadow-[0_0_25px_rgba(239,68,68,0.9)] scale-105'
                        }`}
                      >
                        {pts === null || pts === undefined ? '?' : `${pts}Đ`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )
      )}

      {/* CONFIRMED PACKAGE & QUESTION BOX */}
      {isPackageConfirmed && (
        <motion.div
          key={`vd_turn_${activePosition ?? 0}`}
          initial={{ opacity: 0, y: 60, rotateX: 30, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
          transition={{ duration: 0.8, type: 'spring', damping: 20, stiffness: 90 }}
          style={{ transformStyle: 'preserve-3d' }}
          className="grid grid-cols-12 gap-3 items-stretch"
        >
          {/* LEFT: QUESTION BOX */}
          <div className="col-span-9 relative bg-gradient-to-r from-[#071329] via-[#1c1630] to-[#071329] border-2 border-red-500/70 rounded-2xl px-7 py-5 shadow-[0_0_40px_rgba(0,0,0,0.65)] flex flex-col justify-between overflow-visible min-h-[210px]">
            <BorderTimer seconds={timerSeconds} total={maxTimer} isRunning={isTimerRunning} />

            {/* Question Content - Pushed directly to top of box */}
            <div className="flex-1 flex items-start justify-start pt-0 gap-6 overflow-hidden z-10">
              {questionItem ? (
                <>
                  {questionItem.media?.url && (
                    <div className="shrink-0 aspect-video max-h-36 max-w-[240px] rounded-xl border-2 border-red-500/50 bg-[#040a18] p-0.5 overflow-hidden shadow-lg flex items-center justify-center">
                      <UniversalMediaPlayer
                        media={{
                          url: questionItem.media.url,
                          type: questionItem.media.type || 'image',
                        }}
                        mediaControl={matchState?.mediaControl}
                        round="VE_DICH"
                        className="w-full h-full object-contain"
                        hideControls={true}
                        hideFrame={true}
                        isTimerRunning={isTimerRunning}
                      />
                    </div>
                  )}
                  {questionItem.noi_dung && (
                    <p className={`text-white font-question flex-1 ${getVDQuestionFontSize(questionItem.noi_dung)}`}>
                      {questionItem.noi_dung}
                    </p>
                  )}
                </>
              ) : null}
            </div>
          </div>

          {/* RIGHT: CANDIDATE TOTAL SCORE + 3 CHOICE CELLS */}
          <div className={`col-span-3 relative bg-gradient-to-br from-[#08152e] via-[#221226] to-[#050d1e] border-2 rounded-2xl flex flex-col justify-between overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.65)] min-h-[210px] transition-colors ${
            activeTurn.starUsed ? 'border-yellow-400/80 shadow-[0_0_36px_rgba(250,204,21,0.35)]' : 'border-red-500/70'
          }`}>
            {/* GLOWING HOPE STAR ICON AT TOP-RIGHT CORNER OF SCORE BOX */}
            <AnimatePresence>
              {activeTurn.starUsed && (
                <motion.div
                  key="vd_hope_star_glow"
                  initial={{ opacity: 0, scale: 0.4, rotate: -45 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.4, rotate: 45 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute top-3 right-3 z-20 pointer-events-none flex items-center justify-center"
                  aria-label="Ngôi sao hy vọng"
                >
                  <motion.span
                    animate={{ scale: [1, 1.35, 1], opacity: [0.55, 0.9, 0.55] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute w-12 h-12 rounded-full bg-yellow-400/45 blur-md"
                  />
                  <motion.div
                    animate={{ scale: [1, 1.12, 1], rotate: [0, 8, -8, 0] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <Star className="relative w-9 h-9 md:w-10 md:h-10 text-yellow-200 fill-yellow-400 drop-shadow-[0_0_14px_rgba(250,204,21,0.95)]" />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex-1 flex items-center justify-center p-3">
              <span className="text-6xl md:text-7xl font-black font-mono text-white tracking-tight drop-shadow-[0_0_20px_rgba(239,68,68,0.5)]">
                <CountUpScore score={activePlayer?.score ?? 0} />
              </span>
            </div>

            <div
              className="grid border-t-2 border-red-500/50 h-14"
              style={{ gridTemplateColumns: `repeat(${chosenPkg.length || 3}, minmax(0, 1fr))` }}
            >
              {(chosenPkg.length > 0 ? chosenPkg : [0, 1, 2]).map((item, idx) => {
                const isCurrent = idx === currentQIndex;
                const points = typeof item === 'object' && item !== null ? item.points : (draft[idx] || 20);

                return (
                  <div
                    key={idx}
                    className={`flex items-center justify-center text-base md:text-lg font-black font-mono transition-all border-r last:border-r-0 border-red-500/40 ${
                      isCurrent
                        ? 'bg-red-600 text-white font-black shadow-lg shadow-red-600/50'
                        : 'bg-[#0b1933] text-slate-200 font-bold'
                    }`}
                  >
                    {points}
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

// ----------------------------------------------------
// 5. CÂU HỎI PHỤ OVERLAY
// ----------------------------------------------------
function CHPhuOverlay({ matchState, matchQuestions }: { matchState: MatchState; matchQuestions: any }) {
  const chPhu = matchState.cau_hoi_phu;
  const currentQIdx = chPhu?.currentQuestionIndex ?? 0;
  const questionItem = matchQuestions?.cau_hoi_phu?.cau_hoi?.[currentQIdx] || matchQuestions?.cau_hoi_phu?.[currentQIdx];
  const questionRevealed = chPhu?.questionRevealed ?? false;

  const isTimerRunning = matchState.isTimerRunning;
  const timerSeconds = matchState.timerSeconds;
  const maxTimer = matchState.timerTotal || (chPhu?.ruleMode === 'SHOOTOUT' ? 10 : 15);

  const confirmedPlayers = chPhu?.confirmedPlayers || [];

  return (
    <div className="h-full flex flex-col justify-end space-y-3 font-sans">
      {(chPhu?.ruleMode === 'SHOOTOUT' || chPhu?.ruleMode === 'IMPROVED') && confirmedPlayers.length > 0 ? (
        <div className={`grid gap-3.5 ${OVERLAY_SURFACE_BG} border-2 border-[#26457d] p-3 rounded-2xl shadow-2xl font-player relative ${
          confirmedPlayers.length === 2 ? 'grid-cols-2' : confirmedPlayers.length === 3 ? 'grid-cols-3' : 'grid-cols-4'
        }`}>
          {confirmedPlayers.map((pos) => {
            const player = matchState.players[pos as 1 | 2 | 3 | 4];
            const isTurn = chPhu?.ruleMode === 'SHOOTOUT' && chPhu?.currentTurnPlayer === pos;
            const isBuzzed = (chPhu?.buzzedPlayer ?? matchState.buzzedPlayer) === pos;
            const name = player?.name || `Thí sinh ${pos}`;

            return (
              <div
                key={pos}
                className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-300 border-2 ${
                  isTurn
                    ? 'bg-[#2e240e] border-amber-400 text-white shadow-[0_0_20px_rgba(245,158,11,0.5)] animate-pulse'
                    : isBuzzed
                    ? 'bg-[#0b2e26] border-emerald-400 text-white shadow-[0_0_20px_rgba(16,185,129,0.5)] animate-pulse'
                    : `${OVERLAY_TILE_BG} border-[#213b6e] text-slate-100`
                }`}
              >
                <span className="text-base md:text-lg font-black truncate max-w-[180px]">{name}</span>
                <div className="ml-auto pl-2 flex-shrink-0">
                  {chPhu?.ruleMode === 'SHOOTOUT' ? (
                    <ShootoutScoreDots
                      history={chPhu?.history?.[pos]}
                      isCurrentTurn={isTurn}
                      size="md"
                    />
                  ) : (
                    <ImprovedScoreDots
                      score={chPhu?.scores?.[pos]}
                      totalTime={chPhu?.totalTime?.[pos]}
                      size="sm"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <CandidateScoresBar
          matchState={matchState}
          filterPositions={chPhu?.confirmedPlayers || []}
          buzzedPosition={chPhu?.buzzedPlayer ?? matchState.buzzedPlayer}
        />
      )}

      <div className={`relative ${OVERLAY_SURFACE_BG} border-2 border-teal-400/60 rounded-2xl px-7 py-5 shadow-2xl flex flex-col justify-between overflow-visible min-h-[210px]`}>
        <BorderTimer seconds={timerSeconds} total={maxTimer} isRunning={isTimerRunning} />
        <div className="w-full flex-1 flex items-center gap-6">
          {questionRevealed && questionItem ? (
            <>
              {questionItem.media?.url && (
                <div className="shrink-0 aspect-video max-h-36 max-w-[240px] rounded-xl border-2 border-teal-400/50 bg-[#040a18] p-0.5 overflow-hidden shadow-lg flex items-center justify-center">
                  <UniversalMediaPlayer
                    media={{
                      url: questionItem.media.url,
                      type: questionItem.media.type || 'image',
                    }}
                    mediaControl={matchState?.mediaControl}
                    round="CH_PHU"
                    className="w-full h-full object-contain"
                    hideControls={true}
                    hideFrame={true}
                    isTimerRunning={isTimerRunning}
                  />
                </div>
              )}
              {questionItem.noi_dung && (
                <p className={`text-white font-question flex-1 ${getQuestionFontSize(questionItem.noi_dung)}`}>
                  {questionItem.noi_dung}
                </p>
              )}
            </>
          ) : (
            <div className="w-full text-center py-4">
              <span className="text-teal-300 font-black uppercase tracking-widest text-2xl">
                CÂU HỎI PHỤ SỐ {currentQIdx + 1}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// ĐẤU TRÍ OVERLAY (THIẾT KẾ GIỐNG GIAO DIỆN KHOI DONG)
// ----------------------------------------------------
function DauTriOverlay({ matchState, matchQuestions }: { matchState: MatchState; matchQuestions: any }) {
  const dauTri = matchState.dau_tri;
  if (!dauTri) return null;

  const questionsList = matchQuestions?.dau_tri?.cau_hoi || [];
  const currentMainQ: any = questionsList[dauTri.currentMainQuestionIndex] || { noi_dung: '' };
  const currentBonusQ: any = dauTri.activeBonusPack?.cau_hoi?.[dauTri.currentBonusQuestionIndex] || { noi_dung: '' };

  const isMainStage = dauTri.stage === 'MAIN_QUESTION';
  const activeBonusPos = !isMainStage ? dauTri.activeBonusPlayerPosition : null;

  // Hiệu ứng chỉ xuất hiện khi bắt đầu câu hỏi chính mới hoặc khi hiện chủ đề gói thưởng
  const overlayAnimationKey = isMainStage
    ? `dt_main_${dauTri.currentMainQuestionIndex}`
    : `dt_bonus_${dauTri.bonusPacksQueueIndex}_${dauTri.activeBonusPack?.chu_de || ''}`;

  return (
    <div className="h-full flex flex-col justify-end space-y-3 font-sans">
      {/* 4 CANDIDATE SCORES BAR (Olympia style, same as Khoi Dong) */}
      <CandidateScoresBar
        matchState={matchState}
        activePosition={activeBonusPos}
        buzzedPosition={dauTri.buzzedPlayer}
      />

      {/* QUESTION BOX - MATCHING KHOI DONG OVERLAY DESIGN */}
      <motion.div
        key={overlayAnimationKey}
        initial={{ opacity: 0, y: 60, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, type: 'spring', damping: 20, stiffness: 90 }}
        className={`relative ${OVERLAY_SURFACE_BG} border-2 border-indigo-400/60 rounded-2xl px-7 py-5 shadow-[0_0_40px_rgba(0,0,0,0.65)] flex flex-col justify-between overflow-visible min-h-[210px]`}
      >
        {/* Top Badges / Indicators */}
        <div className="absolute -top-4 left-6 flex items-center gap-2 z-20 pointer-events-none">
          <div className="bg-indigo-600 text-white font-extrabold text-sm px-4 py-1 rounded-full uppercase tracking-wider shadow-lg border border-indigo-300/70 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-yellow-300" />
            <span>
              {isMainStage
                ? `CÂU HỎI CHÍNH #${dauTri.currentMainQuestionIndex + 1} - 10 ĐIỂM`
                : `GÓI THƯỞNG: "${dauTri.activeBonusPack?.chu_de || ''}"`}
            </span>
          </div>

          {/* Time Limit Indicator - Only visible when <= 3 minutes (180s) */}
          {dauTri.endRule === 'TIME_LIMIT' && dauTri.overallSecondsLeft <= 180 && (
            <div className="bg-rose-600 text-white font-mono font-black text-xs px-3 py-1 rounded-full uppercase tracking-wider shadow-lg border border-rose-300 animate-pulse flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {Math.floor(dauTri.overallSecondsLeft / 60)}:{(dauTri.overallSecondsLeft % 60).toString().padStart(2, '0')}
              </span>
            </div>
          )}

          {/* Score Limit Indicator */}
          {dauTri.endRule === 'SCORE_LIMIT' && (
            <div className="bg-indigo-700 text-white font-mono font-black text-xs px-3 py-1 rounded-full uppercase tracking-wider shadow-lg border border-indigo-400 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-300" />
              <span>Đích: {dauTri.targetScore || 100}đ</span>
            </div>
          )}
        </div>

        {/* ACTIVE QUESTION CONTENT */}
        {isMainStage ? (
          !dauTri.isMainQuestionRevealed ? (
            /* Khi chưa hiện câu hỏi: Chỉ hiện "CÂU HỎI CHÍNH #X - 10 điểm" */
            <div className="w-full flex-1 flex items-center justify-center text-center">
              <h2 className="text-2xl md:text-3xl font-black text-indigo-300 uppercase tracking-wider">
                CÂU HỎI CHÍNH #{dauTri.currentMainQuestionIndex + 1} - 10 ĐIỂM
              </h2>
            </div>
          ) : (
            /* Khi đã hiện câu hỏi: Hiển thị nội dung với cỡ chữ mặc định tự động thu nhỏ giống các vòng khác */
            <div className="w-full flex-1 flex items-center gap-5">
              {currentMainQ.media?.url && (
                <div className="shrink-0 aspect-video max-h-[140px] max-w-[260px] md:max-w-[280px] rounded-xl border-2 border-indigo-500/40 bg-slate-950 p-0.5 overflow-hidden shadow-lg flex items-center justify-center">
                  <UniversalMediaPlayer
                    media={{
                      url: currentMainQ.media.url,
                      type: currentMainQ.media.type || 'image',
                    }}
                    mediaControl={matchState?.mediaControl}
                    round="DAU_TRI"
                    className="w-full h-full object-contain"
                    hideControls={true}
                    hideFrame={true}
                  />
                </div>
              )}
              {currentMainQ.noi_dung && (
                <p className={`text-white font-question flex-1 ${getQuestionFontSize(currentMainQ.noi_dung)}`}>
                  {currentMainQ.noi_dung}
                </p>
              )}
            </div>
          )
        ) : (
          /* BONUS STAGE */
          dauTri.stage === 'BONUS_QUESTION' && currentBonusQ?.noi_dung ? (
            <div className="w-full flex-1 flex items-center gap-5">
              {currentBonusQ.media?.url && (
                <div className="shrink-0 aspect-video max-h-[140px] max-w-[260px] md:max-w-[280px] rounded-xl border-2 border-amber-500/40 bg-slate-950 p-0.5 overflow-hidden shadow-lg flex items-center justify-center">
                  <UniversalMediaPlayer
                    media={{
                      url: currentBonusQ.media.url,
                      type: currentBonusQ.media.type || 'image',
                    }}
                    mediaControl={matchState?.mediaControl}
                    round="DAU_TRI"
                    className="w-full h-full object-contain"
                    hideControls={true}
                    hideFrame={true}
                  />
                </div>
              )}
              <div className="flex-1 space-y-1">
                <span className="text-xs font-bold text-amber-400">
                  CÂU THƯỞNG #{dauTri.currentBonusQuestionIndex + 1} (5 ĐIỂM)
                </span>
                <p className={`text-white font-question ${getQuestionFontSize(currentBonusQ.noi_dung)}`}>
                  {currentBonusQ.noi_dung}
                </p>
              </div>
            </div>
          ) : (
            <div className="w-full flex-1 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-black uppercase tracking-widest text-amber-400 mb-1">
                GÓI CÂU HỎI THƯỞNG (3 CÂU - 15 ĐIỂM)
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-white">
                "{dauTri.activeBonusPack?.chu_de}"
              </h2>
            </div>
          )
        )}

        {/* Bonus Timer Badge */}
        {!isMainStage && dauTri.stage === 'BONUS_QUESTION' && (
          <div className="absolute bottom-3 right-5 z-20 pointer-events-none">
            <div className={`px-3.5 py-1 rounded-xl shadow-xl text-2xl md:text-3xl font-mono font-black tracking-wider flex items-center justify-center border ${
              dauTri.bonusTimerSecondsLeft <= 3
                ? 'bg-rose-950/95 border-rose-500 text-rose-300 animate-pulse'
                : 'bg-[#0b1b38] border-amber-400/70 text-amber-300'
            }`}>
              {dauTri.bonusTimerSecondsLeft}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

// ----------------------------------------------------
// 6. SUMMARY OVERLAY
// ----------------------------------------------------
function SummaryOverlay({ matchState }: { matchState: MatchState }) {
  const isRoundsMode = matchState.summary?.mode === 'ROUNDS';

  // Sort players lowest score to highest score for reveal order (Rank 4 [lowest] to Rank 1 [highest])
  const playersInOrder = ([1, 2, 3, 4] as const)
    .map((pos) => ({
      pos,
      score: matchState.players[pos]?.score ?? 0,
      name: matchState.players[pos]?.name || `Thí sinh ${pos}`,
    }))
    .sort((a, b) => a.score - b.score || a.pos - b.pos);

  const [revealedCount, setRevealedCount] = useState(1);

  // Requirement 5: Reveal step 1 to 4 every 3.5s and stop permanently at 4 (highest scorer), do not replay
  useEffect(() => {
    if (!isRoundsMode) return;
    const timer = setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= 4) {
          clearInterval(timer);
          return 4;
        }
        return prev + 1;
      });
    }, 3500);
    return () => clearInterval(timer);
  }, [isRoundsMode]);

  // Requirement 6: Only display when "Tổng kết điểm theo vòng" is activated (mode === 'ROUNDS')
  if (!isRoundsMode) {
    return null;
  }

  const activeIndex = Math.min(revealedCount - 1, 3);
  const activeCandidate = playersInOrder[activeIndex];

  // Right leaderboard stack ordered from Rank 1 (top of stack) to Rank 4 (bottom of stack)
  const stackedRanks = playersInOrder.slice().reverse();

  return (
    <div className="h-full flex flex-col justify-end font-sans relative">
      <div className="flex items-end justify-between gap-16 md:gap-20 pb-4">
        {/* LEFT/MAIN FOCUS: ACTIVE CANDIDATE BANNER WITH PROMINENT SCORE BOX */}
        <div className="flex-1 max-w-2xl flex items-center relative py-2">
          {/* Requirement 2: Horizontal accent line stretching all the way to the far left edge of the screen */}
          <div className="absolute right-full mr-0 w-screen h-2.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.9)]" />

          <AnimatePresence mode="wait">
            <motion.div
              key={activeCandidate.pos}
              initial={{ opacity: 0, x: -30, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.98 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-center gap-0 w-full"
            >
              {/* PROMINENT SCORE BOX */}
              <div className="z-20 bg-emerald-500 text-slate-950 px-6 py-4 rounded-2xl shadow-[0_0_35px_rgba(16,185,129,0.8)] border-2 border-emerald-200 flex items-center justify-center min-w-[130px] shrink-0 font-mono text-4xl md:text-5xl font-black">
                <CountUpScore score={activeCandidate.score} />
              </div>

              {/* Clean candidate name banner */}
              <div className={`z-10 -ml-4 pl-8 pr-8 py-5 ${OVERLAY_SURFACE_ALT_BG} border-y-2 border-r-2 border-emerald-400/80 rounded-r-2xl shadow-2xl flex-1 flex items-center justify-between min-w-0`}>
                <h2 className="text-3xl md:text-4xl font-black text-white font-player uppercase tracking-wider truncate">
                  {activeCandidate.name}
                </h2>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* RIGHT SIDE: Compact leaderboard stack flying in from right */}
        <div className="w-80 md:w-96 shrink-0 space-y-2.5">
          {stackedRanks.map((player, reverseIdx) => {
            const rankOrder = 4 - reverseIdx; // Rank 4 = 1 (bottom), Rank 1 = 4 (top)
            const isRevealed = rankOrder <= revealedCount;
            const isActive = rankOrder === activeIndex + 1;

            return (
              <div key={player.pos} className="min-h-[48px]">
                <AnimatePresence>
                  {isRevealed && (
                    <motion.div
                      initial={{ opacity: 0, x: 250 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ type: 'spring', damping: 22, stiffness: 140 }}
                      className={`px-5 py-3 rounded-xl border-2 transition-all duration-300 flex items-center justify-between shadow-lg ${
                        isActive
                          ? 'bg-[#0b2e26] border-emerald-400 text-white shadow-[0_0_20px_rgba(16,185,129,0.4)] scale-[1.02]'
                          : `${OVERLAY_SURFACE_BG} border-[#26457d] text-slate-100`
                      }`}
                    >
                      <span className="text-base md:text-lg font-extrabold font-player truncate pr-2">
                        {player.name}
                      </span>
                      <span
                        className={`font-mono text-xl md:text-2xl font-black ${
                          isActive ? 'text-emerald-300' : 'text-emerald-400'
                        }`}
                      >
                        {player.score}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// JEOPARDY OVERLAY (Bottom Question Frame + Candidate Scores Bar)
// ----------------------------------------------------
function JeopardyOverlay({
  matchState,
}: {
  matchState: MatchState;
}) {
  const jp = matchState.jeopardy;
  if (!jp) return null;

  const activeClue =
    jp.selectedClue &&
    jp.categories?.[jp.selectedClue.categoryIndex]?.clues?.[jp.selectedClue.clueIndex];
  const activeCategoryTitle =
    jp.selectedClue && jp.categories?.[jp.selectedClue.categoryIndex]?.title;

  const buzzedPos = jp.buzzedPlayer || matchState.buzzedPlayer;
  const showMiniBoard = shouldShowJeopardyMiniBoardOverlay(jp);
  const showClue = shouldShowJeopardyClueOverlay(jp) && Boolean(activeClue);

  const highlightedIdx = jp.highlightedCategoryIndex;
  const highlightedCategory =
    highlightedIdx !== null && highlightedIdx !== undefined
      ? jp.categories?.[highlightedIdx]
      : null;

  const remainingClues = (jp.categories || []).reduce(
    (sum, cat) => sum + (cat.clues || []).filter((c) => !c.isAnswered).length,
    0
  );

  return (
    <div className="w-full h-full flex flex-col justify-end relative pb-2">
      {/* Container holding Mini-board / Category Banner / Question Frame & Candidate Scores Bar */}
      <div className="w-full space-y-3">
        {/* Compact Jeopardy Mini-Board (like Ma Trận Kép) */}
        <AnimatePresence mode="wait">
          {showMiniBoard ? (
            <motion.div
              key="jeopardy_mini_board"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-end justify-between gap-4 w-full"
            >
              <div className={`w-[50vw] max-w-[820px] ${OVERLAY_SURFACE_BG} rounded-2xl border-2 border-sky-400/70 p-3.5 shadow-2xl space-y-2.5`}>
                <div className="flex items-center justify-between border-b border-[#1f3b6e] pb-1.5 px-1">
                  <span className="text-sm font-black text-sky-300 uppercase tracking-widest font-player">
                    JEOPARDY! • {jp.boardSize}
                  </span>
                  <span className="text-xs font-bold font-mono text-sky-200 bg-[#102954] px-2.5 py-0.5 rounded-lg border border-sky-400/40">
                    Còn {remainingClues} ô
                  </span>
                </div>

                <div className={`grid gap-1.5 ${jp.boardSize === '6x5' ? 'grid-cols-6' : 'grid-cols-5'}`}>
                  {(jp.categories || []).map((cat, cIdx) => {
                    const isRevealed = Boolean(cat.isRevealed);
                    const isHighlighted = highlightedIdx === cIdx;

                    return (
                      <div key={cIdx} className="space-y-1.5 min-w-0">
                        {/* Category Header */}
                        <div
                          className={`h-12 px-1.5 py-1 rounded-lg border flex flex-col items-center justify-center text-center transition-all ${
                            isHighlighted
                              ? 'bg-[#194a96] border-sky-200 text-white shadow-[0_0_18px_rgba(56,189,248,0.55)]'
                              : isRevealed
                              ? 'bg-[#102b59] border-sky-500/60 text-sky-100'
                              : 'bg-[#071329] border-[#1c335e] text-slate-500'
                          }`}
                        >
                          <span className="text-[10px] font-black uppercase leading-tight line-clamp-2">
                            {isRevealed ? cat.title : `CHỦ ĐỀ ${cIdx + 1}`}
                          </span>
                        </div>

                        {/* Clue Point Cells */}
                        <div className="space-y-1">
                          {(cat.clues || []).map((clue, kIdx) => {
                            const isAnswered = Boolean(clue.isAnswered);
                            return (
                              <div
                                key={kIdx}
                                className={`h-8 rounded-md border flex items-center justify-center font-mono font-black text-sm transition-all ${
                                  isAnswered
                                    ? 'bg-[#050c19] border-[#11203b] text-transparent'
                                    : 'bg-[#0d244d] border-[#2e589e] text-sky-200'
                                }`}
                              >
                                {!isAnswered ? clue.points : ''}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Revealed Category Title Spotlight Card beside Mini-Board */}
              <AnimatePresence>
                {highlightedCategory?.isRevealed && (
                  <motion.div
                    key={`jp_cat_spotlight_${highlightedIdx}`}
                    initial={{ opacity: 0, x: 24, scale: 0.95 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 16, scale: 0.95 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className={`flex-1 max-w-[540px] ${OVERLAY_SURFACE_BG} border-2 border-sky-300 rounded-2xl px-6 py-5 shadow-[0_0_32px_rgba(56,189,248,0.35)] text-center space-y-1.5`}
                  >
                    <span className="inline-block px-3 py-0.5 bg-[#13356d] border border-sky-300/70 text-sky-200 text-xs font-black rounded-full uppercase tracking-widest">
                      CHỦ ĐỀ {(highlightedIdx ?? 0) + 1}
                    </span>
                    <h3 className="text-2xl md:text-3xl font-black text-white uppercase tracking-wide leading-snug">
                      {highlightedCategory.title}
                    </h3>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ) : showClue && activeClue ? (
            <motion.div
              key={`jp_clue_${jp.selectedClue?.categoryIndex}_${jp.selectedClue?.clueIndex}`}
              initial={{ opacity: 0, y: 30, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className={`w-full ${OVERLAY_SURFACE_BG} border-2 border-[#2a4a85] rounded-2xl p-5 shadow-2xl flex flex-col justify-between space-y-3 relative overflow-hidden`}
            >
              {/* Header: Category Title & Point Value */}
              <div className="flex items-center justify-between border-b border-[#1f3b6e] pb-2">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-0.5 bg-[#142d59] border border-sky-400/60 text-sky-300 font-bold text-sm rounded-full uppercase tracking-wider">
                    J!
                  </span>
                  <span className="text-base md:text-lg font-bold text-sky-200 uppercase tracking-wide">
                    {activeCategoryTitle}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-0.5 bg-[#142d59] text-sky-200 border border-sky-400/60 text-sm md:text-base font-bold rounded-full uppercase tracking-wider">
                    {activeClue.points} ĐIỂM
                  </span>
                </div>
              </div>

              {/* Question Text & Media Content */}
              <div className="flex flex-col md:flex-row items-center gap-4 text-center md:text-left py-1 min-h-[64px]">
                {activeClue.media?.url && (
                  <div className="shrink-0 max-w-xs max-h-28 overflow-hidden rounded-lg border-2 border-[#233e70] bg-[#040a18] flex items-center justify-center">
                    {activeClue.media.type === 'video' ? (
                      <video src={activeClue.media.url} controls autoPlay className="max-h-28 rounded-lg" />
                    ) : activeClue.media.type === 'audio' ? (
                      <audio src={activeClue.media.url} controls autoPlay className="w-full p-1" />
                    ) : (
                      <img src={activeClue.media.url} alt="Gợi ý" className="max-h-28 object-contain rounded-lg" />
                    )}
                  </div>
                )}
                <div className="flex-1 w-full">
                  <h2 className={`text-white font-question tracking-wide ${getQuestionFontSize(activeClue.question || '')}`}>
                    {activeClue.question}
                  </h2>
                </div>
              </div>

              {/* 10-Segmented Time Bar (5s Timer) */}
              <div className="w-full pt-1.5 border-t border-[#1f3b6e]">
                <div className="grid grid-cols-10 gap-1.5 w-full">
                  {Array.from({ length: 10 }).map((_, i) => {
                    const dist = Math.min(i, 9 - i);
                    const sec = jp.timer5sSeconds ?? matchState.timerSeconds ?? 0;
                    const isRunning = jp.is5sTimerRunning || matchState.isTimerRunning;
                    const isActive = isRunning && sec > (4 - dist);

                    return (
                      <div
                        key={i}
                        className={`h-1.5 rounded-full transition-all duration-200 border ${
                          isActive
                            ? 'bg-sky-400 border-sky-300 shadow-sm'
                            : 'bg-[#0b1830] border-[#1f3b6e]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ) : highlightedCategory?.isRevealed ? (
            /* Category Reveal Banner when Mini-Board is hidden */
            <motion.div
              key={`jp_cat_banner_${highlightedIdx}`}
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.96 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`w-full ${OVERLAY_SURFACE_BG} border-2 border-sky-300 rounded-2xl px-8 py-5 shadow-[0_0_32px_rgba(56,189,248,0.3)] flex items-center justify-center gap-5`}
            >
              <span className="px-4 py-1 bg-[#13356d] border border-sky-300/70 text-sky-200 text-sm md:text-base font-black rounded-full uppercase tracking-widest shrink-0">
                CHỦ ĐỀ {(highlightedIdx ?? 0) + 1}
              </span>
              <h3 className="text-2xl md:text-4xl font-black text-white uppercase tracking-wide">
                {highlightedCategory.title}
              </h3>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Candidate Scores Bar at the bottom */}
        <CandidateScoresBar
          matchState={matchState}
          buzzedPosition={buzzedPos}
        />
      </div>
    </div>
  );
}

// ----------------------------------------------------
// MA TRẬN KÉP OVERLAY
// ----------------------------------------------------
function MaTranKepOverlay({ matchState }: { matchState: MatchState }) {
  const mtk = matchState.ma_tran_kep;
  const timerLeft = mtk?.timerSecondsLeft ?? 180;
  const totalTimer = mtk?.timerTotalSeconds || 180;
  const questions = mtk?.questions || (matchState as any)?.matchQuestions?.ma_tran_kep?.cau_hoi || [];
  const activePos = mtk?.activePlayerPosition || 1;

  // Local ticker state for smooth 5s countdown rendering
  const [now, setNow] = React.useState(Date.now());

  React.useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 250);
    return () => clearInterval(interval);
  }, []);

  const activePlayer = matchState.players[activePos];
  const activePlayerState = mtk?.playerStates?.[activePos];
  const activeBoard = activePlayerState?.board || [];
  const activeSelectedIndices = activePlayerState?.selectedCellIndices || [];
  const activeFeedback = activePlayerState?.feedbackState || 'NONE';

  // Calculate time bar percentage
  const timerPercent = Math.max(0, Math.min(100, (timerLeft / totalTimer) * 100));

  return (
    <div className="w-full h-full flex flex-col justify-end p-4 md:p-6 text-white font-sans relative overflow-hidden">
      {/* Top Left / Above 4 Boxes: Active Contestant Board */}
      <div className="mb-3 self-start">
        <div className={`w-[32vw] max-w-[460px] ${OVERLAY_SURFACE_BG} rounded-2xl border-2 border-indigo-400/60 p-3 flex flex-col gap-2 shadow-2xl`}>
          <div className="flex items-center justify-between border-b border-[#1f3b6e] pb-1.5 px-1">
            <span className="text-sm font-extrabold text-indigo-200 uppercase tracking-wide truncate">
              Bảng {activePos}: {activePlayer?.name || `Thí sinh ${activePos}`}
            </span>
          </div>

          {/* 4x3 Board Grid */}
          <div className="grid grid-cols-4 gap-1 flex-1">
            {activeBoard.map((card, cIdx) => {
              const isSelected = activeSelectedIndices.includes(cIdx);
              let bg = 'bg-slate-900 border-slate-800 text-slate-300';
              if (isSelected) {
                if (activeFeedback === 'BOTH_CORRECT') bg = 'bg-emerald-600 border-emerald-400 text-white font-black animate-pulse';
                else if (activeFeedback === 'ONE_CORRECT') bg = 'bg-amber-600 border-amber-400 text-white font-black animate-pulse';
                else if (activeFeedback === 'BOTH_INCORRECT') bg = 'bg-rose-600 border-rose-400 text-white font-black animate-bounce';
                else bg = 'bg-indigo-600 border-indigo-400 text-white font-black shadow-md';
              }

              return (
                <div key={cIdx} className={`h-9 rounded-lg border text-[10px] leading-tight font-extrabold flex items-center justify-center text-center p-1 ${bg}`}>
                  <span className="line-clamp-2">
                    {mtk?.status === 'RUNNING' || mtk?.status === 'ENDED' ? card.text : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: 4 Boxes for 4 Contestants */}
      <div className="grid grid-cols-4 gap-3.5 w-full">
        {[1, 2, 3, 4].map(pos => {
          const p = matchState.players[pos];
          const pState = mtk?.playerStates?.[pos];
          const solvedCount = pState?.solvedQuestionIds?.length || 0;
          const isFinished = pState?.isFinished || false;
          const isLocked = pState?.isLocked || false;
          const lockEnd = pState?.lockEndTime || 0;
          const feedbackState = pState?.feedbackState || 'NONE';
          const currentQIdx = pState?.currentQuestionIndex ?? 0;
          const activeQ = questions[currentQIdx];
          const board = pState?.board || [];
          const selectedIndices = pState?.selectedCellIndices || [];

          // Selected card texts
          const selectedCards = selectedIndices.map(idx => board[idx]?.text).filter(Boolean);

          // Calculate lock remaining seconds
          const lockRemainingSec = isLocked && lockEnd ? Math.max(0, Math.ceil((lockEnd - now) / 1000)) : 0;

          // Box styling (100% opaque blue-black broadcast palette)
          let boxStyle = `${OVERLAY_SURFACE_BG} border-[#26457d] text-white`;
          if (isFinished) {
            boxStyle = 'bg-[#0b2e26] border-emerald-400 text-emerald-100';
          } else if (feedbackState === 'BOTH_CORRECT' || feedbackState === 'ONE_CORRECT') {
            boxStyle = 'bg-[#0f4034] border-emerald-300 text-emerald-50 animate-pulse ring-2 ring-emerald-400 shadow-lg shadow-emerald-500/30';
          } else if (isLocked || lockRemainingSec > 0) {
            boxStyle = 'bg-[#070b14] border-rose-900 text-slate-500 shadow-none';
          }

          return (
            <div key={pos} className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-2.5 shadow-2xl transition-all ${boxStyle}`}>
              {/* Contestant Header: "1", "2", "3", "4" */}
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-1.5">
                <div className="flex items-center gap-1.5 truncate max-w-[180px]">
                  <span className="w-5 h-5 flex items-center justify-center rounded-full bg-indigo-600 text-white text-[10px] font-black shrink-0">
                    {pos}
                  </span>
                  <span className="font-bold text-xs text-white truncate">
                    {p?.name || `Thí sinh ${pos}`}
                  </span>
                </div>
              </div>

              {/* Progress & Question Info */}
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-300">
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> Đúng: {solvedCount}/12
                </span>
                {isLocked || lockRemainingSec > 0 ? (
                  <span className="text-rose-400 font-black flex items-center gap-1 animate-pulse">
                    <Lock className="w-3 h-3 text-rose-400" /> Bỏ qua ({lockRemainingSec}s)
                  </span>
                ) : (
                  <span className="text-slate-400">Câu {currentQIdx + 1}/12</span>
                )}
              </div>

              {/* Current Question Prompt */}
              <div className="bg-[#0b1b38] p-2 rounded-lg border border-[#233e70] text-xs font-semibold text-amber-200 line-clamp-2 h-11 flex items-center">
                {mtk?.status !== 'RUNNING' && mtk?.status !== 'ENDED' ? (
                  <span className="text-slate-500 italic">Chờ bắt đầu...</span>
                ) : isFinished ? (
                  <span className="text-emerald-400 font-bold">Đã hoàn thành 12 câu!</span>
                ) : (
                  <span>{activeQ ? activeQ.noi_dung : `Câu ${currentQIdx + 1}`}</span>
                )}
              </div>

              {/* Contestant's 2 Selected Answers */}
              <div className="bg-indigo-950/50 p-1.5 rounded-lg border border-indigo-500/30 flex items-center justify-between text-[10px]">
                <span className="text-indigo-300 font-extrabold uppercase shrink-0">Đã chọn:</span>
                <div className="font-bold text-slate-100 truncate text-right pl-1">
                  {mtk?.status === 'RUNNING' || mtk?.status === 'ENDED' ? (
                    selectedCards.length > 0 ? selectedCards.join(' + ') : <span className="text-slate-500 italic">Chưa chọn ô</span>
                  ) : (
                    <span className="text-slate-500 italic">Chưa chọn</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Time Progress Bar directly below the 4 contestant boxes */}
      <div className="w-full bg-[#060f22] h-2.5 rounded-full overflow-hidden border border-[#233e70] mt-2.5 shadow-inner">
        <div
          className="bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-400 h-full transition-all duration-300 ease-linear rounded-full"
          style={{ width: `${timerPercent}%` }}
        />
      </div>
    </div>
  );
}
