import React, { useState, useEffect, useRef } from 'react';
import { useGameSocket } from '../hooks/useGameSocket.js';
import { useSoundEngine } from '../hooks/useSoundEngine.js';
import { MatchDbModel, SocketEvent, GameRound, PlayerColor, getTangTocImprovedPoints } from '../types.js';
import { MessageSquare, Send, Check, UserCheck, ShieldAlert, Star, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import UniversalMediaPlayer from './UniversalMediaPlayer.js';
import SmoothTimerBar from './SmoothTimerBar.js';
import { safeFetchJson } from '../utils/api.js';
import { RoundLogoRenderer } from './common/RoundLogoAssets.js';
import { resolveDisplayedRound } from '../utils/roundDisplay.js';
import ShootoutScoreDots, { ImprovedScoreDots } from './ShootoutScoreDots.js';
import MCVcnvBoard from './mc/MCVcnvBoard.js';
import MCJeopardyPanel from './mc/MCJeopardyPanel.js';
import MCMaTranKepPanel from './mc/MCMaTranKepPanel.js';
import MCChinhPhucPanel from './mc/MCChinhPhucPanel.js';
import MCDauTriPanel from './mc/MCDauTriPanel.js';
import {
  getMCCHPhuPlayerStatus,
  getMCHeaderMeta,
  getMCPlayerDisplayScore,
  getMCQuestionInfo,
  getMCRoundLabel,
  getTangTocSubmissionRanks,
  isTangTocHintRevealed,
} from '../utils/mcDisplay.js';

const CP_PLAYER_DOT_CLASS: Record<PlayerColor, string> = {
  RED: 'bg-red-500 border-red-300',
  YELLOW: 'bg-amber-400 border-amber-200',
  BLUE: 'bg-blue-500 border-blue-300',
  GREEN: 'bg-emerald-500 border-emerald-300',
};

const ADMIN_TOKEN = 'OLYMPIA_ADMIN_SECRET_KEY';

export default function MCView() {
  const {
    matchState,
    isConnected,
    chatMessages,
    sendChatMessage,
    adminAuth,
    omhPrivateData,
    registerRole,
    socket,
  } = useGameSocket();

  useSoundEngine(matchState, socket);

  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authError, setAuthError] = useState('');
  const getMcAuthCredentials = () => {
    const roleToken = typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('token')
      : null;
    const sessionToken = typeof window !== 'undefined'
      ? localStorage.getItem('olympia_token')
      : null;
    return { roleToken, sessionToken };
  };

  useEffect(() => {
    let active = true;
    const targetCode = (matchState?.matchCode || '').trim().toUpperCase();

    adminAuth(ADMIN_TOKEN, targetCode).then((res) => {
      if (active && res.success) {
        setIsAuthorized(true);
        registerRole('MC', undefined, getMcAuthCredentials());
      }
    });

    return () => {
      active = false;
    };
  }, [isConnected, matchState?.matchCode]);

  const [matchQuestions, setMatchQuestions] = useState<MatchDbModel | null>(null);

  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatEndRef.current) {
      const container = chatEndRef.current.parentElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }
  }, [chatMessages]);

  useEffect(() => {
    if (matchState?.matchCode && matchState.matchCode.trim()) {
      const { roleToken, sessionToken } = getMcAuthCredentials();
      const headers: Record<string, string> = {};
      if (roleToken) headers['x-role-token'] = roleToken;
      if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;
      safeFetchJson<any>(`/api/match/${encodeURIComponent(matchState.matchCode.trim())}?t=${matchState.loadedAt || Date.now()}`, { headers })
        .then((data) => {
          if (data && data.success && data.match) {
            setMatchQuestions(data.match);
          }
        })
        .catch((err) => console.error('Failed to fetch match questions:', err));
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

  const handleManualConnect = async () => {
    const targetCode = (matchState?.matchCode || '').trim().toUpperCase();
    const res = await adminAuth(ADMIN_TOKEN, targetCode);
    if (res.success) {
      setIsAuthorized(true);
      registerRole('MC', undefined, getMcAuthCredentials());
    } else {
      setAuthError('Đang kết nối lại máy chủ MC...');
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendChatMessage('MC', chatInput.trim());
    setChatInput('');
  };

  const round: GameRound = resolveDisplayedRound(matchState);
  const isTimerRunning = matchState?.isTimerRunning || false;
  const customSetting = matchState?.roundCustomSettings?.[round];
  const roundLogo = customSetting?.customLogoUrl || customSetting?.logoUrl;
  const roundLabel = getMCRoundLabel(round, customSetting?.customName);

  const { question, answer, label, extra, media, foulText, isEmpty } = getMCQuestionInfo(
    round,
    matchState,
    matchQuestions
  );

  const tangTocRanks = round === 'TANG_TOC'
    ? getTangTocSubmissionRanks(matchState?.tang_toc?.answers)
    : {};

  // Live ticker only when Ma trận kép is running (for 5s lock countdowns)
  const [mtkNow, setMtkNow] = useState(Date.now());
  useEffect(() => {
    if (round !== 'MA_TRAN_KEP') return;
    const interval = setInterval(() => setMtkNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, [round]);

  const headerMeta = getMCHeaderMeta(round, matchState, matchQuestions, label);

  if (!isAuthorized) {
    return (
      <div className="h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl text-center"
        >
          <div className="flex flex-col items-center mb-5">
            <div className="p-3 bg-teal-500/10 border border-teal-500/20 rounded-full mb-3 text-teal-400">
              <UserCheck className="w-7 h-7" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-teal-300">Cổng MC</h1>
            <p className="text-slate-400 text-xs mt-1">Đang đồng bộ dữ liệu trận đấu</p>
          </div>

          <div className="space-y-3">
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300">
              {isConnected ? 'Đang xác thực quyền MC...' : 'Đang kết nối máy chủ...'}
            </div>

            {authError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-xs flex items-start gap-2 text-left">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              onClick={handleManualConnect}
              type="button"
              className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              Vào giao diện MC
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const isChinhPhucColorActive = Boolean(
    round === 'CHINH_PHUC' &&
      matchState?.chinh_phuc &&
      (matchState.chinh_phuc.colorMethod === 'HIGH_TO_LOW' ||
        matchState.chinh_phuc.colorMethod === 'LOW_TO_HIGH' ||
        matchState.chinh_phuc.gmdt?.step === 'KET_QUA' ||
        matchState.chinh_phuc.isBoardShown)
  );

  const isKhoiDongUnselected = round === 'KHOI_DONG' && !matchState?.khoi_dong?.isConfirmed;
  const isKhoiDongNonTraditional =
    round === 'KHOI_DONG' &&
    matchState?.khoi_dong?.isConfirmed &&
    (matchState?.khoi_dong?.subRound === 'INDIVIDUAL'
      ? matchState?.khoi_dong?.individualScoringMode
      : matchState?.khoi_dong?.collectiveScoringMode) !== 'TRADITIONAL';

  const isTangTocImproved = round === 'TANG_TOC' && matchState?.tang_toc?.mode === 'IMPROVED';
  const tangTocQIdx = matchState?.tang_toc?.currentQuestionIndex ?? -1;
  const isTangTocQuestionVisible = round === 'TANG_TOC' && tangTocQIdx >= 0;
  const isVcnvRowsVisible = round === 'VCNV' && Boolean(matchState?.vcnv?.showRows);

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-slate-950 text-slate-100 flex flex-col relative">
      {/* 3s prep countdown overlay */}
      {round === 'KHOI_DONG' && matchState?.khoi_dong?.isPrepRunning && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-6 text-center">
          <div className="p-8 bg-slate-900 border border-emerald-500/40 rounded-3xl shadow-2xl max-w-md w-full flex flex-col items-center gap-5">
            <span className="text-emerald-400 font-bold text-xs tracking-wider uppercase">
              Chuẩn bị bắt đầu
            </span>
            <h2 className="text-xl font-bold text-white">
              {matchState.khoi_dong.subRound === 'INDIVIDUAL'
                ? (matchState.khoi_dong.currentPlayerIndex !== null
                    ? `TS${matchState.khoi_dong.currentPlayerIndex + 1}: ${matchState.players[(matchState.khoi_dong.currentPlayerIndex + 1) as 1 | 2 | 3 | 4]?.name || ''}`
                    : 'Khởi động cá nhân')
                : 'Khởi động chung'}
            </h2>
            <motion.div
              key={matchState.khoi_dong.prepCountdown ?? 3}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1.15, opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="text-8xl font-black font-mono text-emerald-400 tabular-nums"
            >
              {matchState.khoi_dong.prepCountdown ?? 3}
            </motion.div>
          </div>
        </div>
      )}

      {/* Compact single-row header */}
      <header className="shrink-0 h-12 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <UserCheck className="w-4 h-4 text-teal-400 shrink-0" />
          <span className="text-sm font-bold text-white whitespace-nowrap shrink-0">MC</span>
          <span className="text-slate-600 shrink-0" aria-hidden="true">/</span>
          <div className="flex items-center gap-2 min-w-0">
            {roundLogo && roundLogo !== 'none' && (
              <div className="w-5 h-5 shrink-0 flex items-center justify-center">
                <RoundLogoRenderer logoIdOrUrl={roundLogo} className="w-5 h-5 object-contain" />
              </div>
            )}
            <span className="text-sm font-semibold text-teal-300 truncate whitespace-nowrap">
              {roundLabel}
            </span>
          </div>
          {headerMeta.label && !isKhoiDongUnselected && (
            <>
              <span className="text-slate-600 shrink-0" aria-hidden="true">·</span>
              <span className="text-sm font-medium text-slate-300 truncate max-w-[40vw] tabular-nums">
                {headerMeta.label}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs shrink-0">
          {headerMeta.timerText && (
            <span
              className={`font-mono font-bold tabular-nums whitespace-nowrap ${
                headerMeta.timerUrgent ? 'text-rose-400 animate-pulse' : 'text-teal-300'
              }`}
            >
              {headerMeta.timerText}
            </span>
          )}
          {matchState?.matchCode && (
            <span className="font-mono font-bold text-slate-200 tabular-nums whitespace-nowrap">
              {matchState.matchCode}
            </span>
          )}
          <span className={`font-semibold whitespace-nowrap ${isConnected ? 'text-emerald-400' : 'text-red-400'}`}>
            {isConnected ? 'Trực tuyến' : 'Mất kết nối'}
          </span>
        </div>
      </header>

      {/* Single-viewport 2-column workspace (no page scroll) */}
      <main className="flex-1 min-h-0 overflow-hidden w-full max-w-[1760px] mx-auto p-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* LEFT COLUMN */}
        <section className="lg:col-span-8 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          {round === 'JEOPARDY' && matchState ? (
            <MCJeopardyPanel
              matchState={matchState}
              roundLabel={roundLabel}
              roundLogo={roundLogo}
            />
          ) : round === 'MA_TRAN_KEP' && matchState ? (
            <MCMaTranKepPanel
              matchState={matchState}
              matchQuestions={matchQuestions}
              roundLabel={roundLabel}
              roundLogo={roundLogo}
            />
          ) : round === 'CHINH_PHUC' && matchState ? (
            <MCChinhPhucPanel
              matchState={matchState}
              roundLabel={roundLabel}
              roundLogo={roundLogo}
            />
          ) : round === 'DAU_TRI' && matchState ? (
            <MCDauTriPanel
              matchState={matchState}
              matchQuestions={matchQuestions}
              roundLabel={roundLabel}
              roundLogo={roundLogo}
            />
          ) : round === 'VCNV' && matchState ? (
            <>
              {/* Dominant VCNV crossword + image board (hidden until showRows is enabled) */}
              <MCVcnvBoard
                matchState={matchState}
                matchQuestions={matchQuestions}
                omhPrivateData={omhPrivateData}
              />

              {/* Compact active horizontal row question & answer bar (only shown when rows board is visible) */}
              {isVcnvRowsVisible && (
                <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 relative overflow-hidden space-y-1.5">
                  <div className="flex items-start gap-3">
                    {media?.url && (
                      <div className="w-28 h-16 shrink-0 bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
                        <UniversalMediaPlayer
                          media={media}
                          mediaControl={matchState?.mediaControl}
                          largeMode={false}
                          round={round}
                          isTimerRunning={isTimerRunning}
                          hideControls={true}
                          hideFrame={true}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-baseline gap-2 min-w-0">
                        {label && (
                          <span className="text-xs font-bold text-amber-300 shrink-0 whitespace-nowrap">
                            {label}
                          </span>
                        )}
                        <p className={`text-sm lg:text-base font-semibold leading-snug ${isEmpty ? 'text-slate-400 font-normal' : 'text-slate-100'}`}>
                          {question}
                        </p>
                      </div>
                      {answer !== '—' && (
                        <div className="flex items-center gap-2 text-xs lg:text-sm">
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="text-slate-400 shrink-0">Đáp án</span>
                          <span className="font-mono font-bold text-emerald-300 uppercase">
                            {answer}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {isTimerRunning && (
                    <SmoothTimerBar
                      seconds={matchState?.timerSeconds ?? 0}
                      total={matchState?.timerTotal || 15}
                      isRunning={isTimerRunning}
                      className="absolute bottom-0 left-0 right-0 z-20"
                      heightClass="h-1.5"
                    />
                  )}
                </div>
              )}
            </>
          ) : isTangTocImproved && isTangTocQuestionVisible ? (
            <>
              {/* Compact question on top */}
              <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-5 py-3 relative overflow-hidden">
                <p className={`text-lg lg:text-xl xl:text-2xl font-bold leading-snug text-center text-balance ${isEmpty ? 'text-slate-400 font-medium' : 'text-slate-100'}`}>
                  {question}
                </p>
                {isTimerRunning && (
                  <SmoothTimerBar
                    seconds={matchState?.timerSeconds ?? 0}
                    total={matchState?.timerTotal || 40}
                    isRunning={isTimerRunning}
                    className="absolute bottom-0 left-0 right-0 z-20"
                    heightClass="h-1.5"
                  />
                )}
              </div>

              {/* Optional media centered wide underneath question if provided */}
              {media?.url && (
                <div className="shrink-0 h-[24vh] min-h-[140px] max-h-[260px] w-full bg-slate-950/75 border border-slate-800 rounded-xl p-1.5 flex items-center justify-center overflow-hidden">
                  <UniversalMediaPlayer
                    media={media}
                    mediaControl={matchState?.mediaControl}
                    largeMode={true}
                    round={round}
                    isTimerRunning={isTimerRunning}
                    hideControls={true}
                    hideFrame={true}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}

              {/* Full-width hint rows underneath (revealed hints show COMPLETE text with no ellipsis; unrevealed stay hidden) */}
              {(() => {
                const caiTienQ = matchQuestions?.tang_toc?.cai_tien_cau_hoi?.[tangTocQIdx];
                const maxHints: 3 | 4 = caiTienQ?.loai_cau_hoi === 4 ? 4 : 3;
                const currentHintIdx = matchState?.tang_toc?.currentHintIndex ?? 0;
                const showExplanation = Boolean(matchState?.tang_toc?.showExplanation);

                return (
                  <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto pr-0.5">
                    {Array.from({ length: maxHints }, (_, idx) => {
                      const hintData = caiTienQ?.goi_y?.[idx];
                      const isCurrent = idx === currentHintIdx && isTimerRunning;
                      const isRevealed = isTangTocHintRevealed(
                        idx,
                        currentHintIdx,
                        isTimerRunning,
                        showExplanation
                      );
                      const pts = getTangTocImprovedPoints(idx, maxHints);
                      const statusLabel = isCurrent ? 'Đang mở' : isRevealed ? 'Đã mở' : 'Chưa mở';

                      return (
                        <div
                          key={idx}
                          className={`px-4 py-3 rounded-xl border flex items-start gap-3.5 shrink-0 transition-colors ${
                            isCurrent
                              ? 'bg-purple-950/75 border-purple-400 text-purple-50'
                              : isRevealed
                              ? 'bg-slate-900 border-slate-700 text-slate-100'
                              : 'bg-slate-900/50 border-slate-800/80 text-slate-500'
                          }`}
                        >
                          <div className="shrink-0 w-20 font-mono tabular-nums pt-0.5">
                            <span className={`text-xs font-bold block ${isCurrent ? 'text-purple-300' : isRevealed ? 'text-purple-400/90' : 'text-slate-500'}`}>
                              Gợi ý {idx + 1}
                            </span>
                            <span className="text-[11px] text-slate-500">+{pts}đ</span>
                          </div>
                          <p className={`flex-1 min-w-0 text-sm lg:text-base font-medium leading-relaxed whitespace-normal break-words ${isRevealed ? '' : 'italic text-slate-500'}`}>
                            {isRevealed ? (hintData?.noi_dung || '—') : 'Chưa mở'}
                          </p>
                          <span
                            className={`shrink-0 text-[11px] font-semibold whitespace-nowrap pt-0.5 ${
                              isCurrent
                                ? 'text-purple-300'
                                : isRevealed
                                ? 'text-emerald-400'
                                : 'text-slate-500'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Answer bar */}
              {(answer !== '—' || extra) && (
                <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-medium text-slate-400 shrink-0">Đáp án</span>
                    <span className="text-base lg:text-lg font-bold text-emerald-300 font-mono truncate" title={answer}>
                      {answer}
                    </span>
                  </div>
                  {extra && (
                    <div className="text-xs lg:text-sm text-slate-300 truncate max-w-full md:max-w-[50%]" title={extra}>
                      {extra}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Standard / Tăng Tốc Truyền thống card */}
              <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative">
                {isKhoiDongUnselected ? (
                  <div
                    className="flex-1 min-h-0 flex flex-col items-center justify-center text-center p-6 gap-4"
                    id="mc-khoi-dong-unselected"
                  >
                    {roundLogo && roundLogo !== 'none' && (
                      <div className="w-24 h-24 rounded-2xl bg-slate-950 border border-emerald-500/30 p-3 flex items-center justify-center">
                        <RoundLogoRenderer logoIdOrUrl={roundLogo} className="w-full h-full object-contain" />
                      </div>
                    )}
                    <h2 className="text-3xl lg:text-5xl font-black uppercase tracking-wider text-teal-200">
                      {roundLabel}
                    </h2>
                  </div>
                ) : (
                  <>
                    {foulText && (
                      <div className="shrink-0 px-4 py-2 bg-amber-500/15 border-b border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{foulText}</span>
                      </div>
                    )}

                    {media?.url ? (
                      /* Question on top, centered full-width media underneath */
                      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                        <div className="shrink-0 px-5 py-3 border-b border-slate-800/80">
                          <p className={`text-lg lg:text-xl xl:text-2xl font-bold text-center leading-snug text-balance ${isEmpty ? 'text-slate-400 font-medium' : 'text-slate-100'}`}>
                            {question}
                          </p>
                        </div>
                        <div className="flex-1 min-h-0 w-full p-2 bg-slate-950/75 flex items-center justify-center overflow-hidden">
                          <UniversalMediaPlayer
                            media={media}
                            mediaControl={matchState?.mediaControl}
                            largeMode={true}
                            round={round}
                            isTimerRunning={isTimerRunning}
                            hideControls={true}
                            hideFrame={true}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 min-h-0 p-6 flex items-center justify-center overflow-y-auto">
                        <p className={`max-w-4xl text-2xl lg:text-3xl xl:text-4xl font-bold text-center leading-snug text-balance ${isEmpty ? 'text-slate-400 font-medium' : 'text-slate-100'}`}>
                          {question}
                        </p>
                      </div>
                    )}

                    {(matchState?.khoi_dong?.threeSecCountdown ?? 0) > 0 && (
                      <div className="absolute bottom-4 right-4 bg-amber-500/25 border-2 border-amber-400 text-amber-300 font-mono font-black text-2xl px-3.5 py-1 rounded-xl tabular-nums z-30 pointer-events-none">
                        {matchState?.khoi_dong?.threeSecCountdown}
                      </div>
                    )}

                    {isTimerRunning && (
                      <SmoothTimerBar
                        seconds={matchState?.timerSeconds ?? 0}
                        total={matchState?.timerTotal || 60}
                        isRunning={isTimerRunning}
                        className="absolute bottom-0 left-0 right-0 z-30"
                        heightClass="h-2"
                      />
                    )}
                  </>
                )}
              </div>

              {/* Merged Answer & Note row */}
              {!isKhoiDongUnselected && (answer !== '—' || extra) && (
                <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-medium text-slate-400 shrink-0">Đáp án</span>
                    <span className="text-base lg:text-lg font-bold text-emerald-300 font-mono truncate" title={answer}>
                      {answer}
                    </span>
                  </div>
                  {extra && (
                    <div className="text-xs lg:text-sm text-slate-300 truncate max-w-full md:max-w-[50%]" title={extra}>
                      {extra}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* RIGHT COLUMN: 4 contestant cards (single source of live answers) + Internal chat */}
        <aside className="lg:col-span-4 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          <div className="shrink-0 bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
            {([1, 2, 3, 4] as const).map((pos) => {
              const player = matchState?.players?.[pos];
              const hasBuzzed = matchState?.buzzerState === 'BUZZED' && matchState?.buzzedPlayer === pos;
              const vcnvBuzzed = round === 'VCNV' && matchState?.vcnv?.cnvBuzzedPlayer === pos;
              const tangTocBuzzed = isTangTocImproved && matchState?.tang_toc?.buzzedPlayer === pos;
              const veDichIdx = matchState?.ve_dich?.currentPlayerIndex;
              const hasActiveVeDichIdx = typeof veDichIdx === 'number' && veDichIdx >= 0 && veDichIdx <= 3;
              const veDichClaimBuzzed =
                round === 'VE_DICH' &&
                hasActiveVeDichIdx &&
                matchState?.ve_dich?.turns?.[(veDichIdx + 1) as 1 | 2 | 3 | 4]?.claimBuzzerPlayer === pos;

              const displayScore = getMCPlayerDisplayScore(round, pos, matchState);
              const chPhuStatus = round === 'CH_PHU' ? getMCCHPhuPlayerStatus(pos, matchState) : null;
              const jpControl = round === 'JEOPARDY' && matchState?.jeopardy?.controlPlayer === pos;
              const jpBuzzed = round === 'JEOPARDY' && (matchState?.jeopardy?.buzzedPlayer === pos || hasBuzzed);
              const cpActive = round === 'CHINH_PHUC' && matchState?.chinh_phuc?.activePlayerPosition === pos;
              const cpColor = isChinhPhucColorActive ? matchState?.chinh_phuc?.playerColors?.[pos] : undefined;
              const dtBuzzed = round === 'DAU_TRI' && matchState?.dau_tri?.buzzedPlayer === pos;
              const dtBonusOwner = round === 'DAU_TRI' && matchState?.dau_tri?.activeBonusPlayerPosition === pos;
              const dtWrong = round === 'DAU_TRI' && Boolean(matchState?.dau_tri?.foulOrWrongPlayers?.includes(pos));

              const mtkPlayerState = round === 'MA_TRAN_KEP' ? matchState?.ma_tran_kep?.playerStates?.[pos] : undefined;
              const mtkSolved = mtkPlayerState?.solvedQuestionIds?.length || 0;
              const mtkSkipped = mtkPlayerState?.skippedQuestionIds?.length || 0;
              const mtkPassed = mtkSolved + mtkSkipped;
              const mtkLockRemaining =
                mtkPlayerState?.isLocked && mtkPlayerState?.lockEndTime
                  ? Math.max(0, Math.ceil((mtkPlayerState.lockEndTime - mtkNow) / 1000))
                  : 0;
              const mtkSelectedCards = (mtkPlayerState?.selectedCellIndices || [])
                .map((idx) => mtkPlayerState?.board?.[idx]?.text)
                .filter(Boolean);

              const isAnyBuzzed =
                hasBuzzed ||
                vcnvBuzzed ||
                tangTocBuzzed ||
                veDichClaimBuzzed ||
                Boolean(chPhuStatus?.isBuzzed) ||
                jpBuzzed ||
                dtBuzzed;

              const isCurrentTurn =
                (round === 'KHOI_DONG' &&
                  matchState?.khoi_dong?.isConfirmed &&
                  matchState?.khoi_dong?.subRound === 'INDIVIDUAL' &&
                  typeof matchState?.khoi_dong?.currentPlayerIndex === 'number' &&
                  matchState.khoi_dong.currentPlayerIndex >= 0 &&
                  matchState.khoi_dong.currentPlayerIndex + 1 === pos) ||
                (round === 'VE_DICH' &&
                  hasActiveVeDichIdx &&
                  veDichIdx + 1 === pos) ||
                Boolean(chPhuStatus?.isCurrentTurn) ||
                jpControl ||
                cpActive ||
                dtBonusOwner;

              let liveAnswer = '';
              let timestampStr = '';
              let rankNum: number | undefined;
              if (isVcnvRowsVisible && matchState?.vcnv?.selectedRow) {
                liveAnswer = matchState.vcnv.rows?.[matchState.vcnv.selectedRow]?.playerAnswers?.[pos] || '';
              } else if (isTangTocQuestionVisible) {
                const ansObj = matchState?.tang_toc?.answers?.find((a) => a.playerPosition === pos);
                if (ansObj) {
                  liveAnswer = ansObj.answer;
                  timestampStr = `${ansObj.timestamp}s`;
                  rankNum = tangTocRanks[pos];
                }
              }

              const veDichTurn = round === 'VE_DICH' ? matchState?.ve_dich?.turns?.[pos] : undefined;
              const hasVeDichPackage = Boolean(veDichTurn?.chosenPackage?.length);

              const showChPhuDots = Boolean(
                chPhuStatus?.isConfirmed &&
                  (chPhuStatus.ruleMode === 'IMPROVED' || chPhuStatus.ruleMode === 'SHOOTOUT')
              );

              let statusBadgeText: string | undefined;
              let statusBadgeClass = 'text-emerald-400';
              if (chPhuStatus?.statusLabel) {
                statusBadgeText = chPhuStatus.statusLabel;
                statusBadgeClass = chPhuStatus.isWinner
                  ? 'text-emerald-300'
                  : chPhuStatus.isBuzzed
                  ? 'text-yellow-300'
                  : chPhuStatus.isFoul
                  ? 'text-red-400'
                  : chPhuStatus.isIncorrect
                  ? 'text-amber-400'
                  : 'text-emerald-400';
              } else if (dtBuzzed) {
                statusBadgeText = matchState?.dau_tri?.buzzedBeforeReveal ? 'Bấm sớm -5đ' : 'Chuông!';
                statusBadgeClass = matchState?.dau_tri?.buzzedBeforeReveal ? 'text-rose-400' : 'text-yellow-300';
              } else if (isAnyBuzzed) {
                statusBadgeText = vcnvBuzzed
                  ? 'CNV!'
                  : tangTocBuzzed
                  ? `Chuông · #${(matchState?.tang_toc?.buzzedHintIndex ?? 0) + 1}`
                  : veDichClaimBuzzed
                  ? 'Giành điểm'
                  : 'Chuông!';
                statusBadgeClass = 'text-yellow-300';
              } else if (dtWrong) {
                statusBadgeText = 'Sai';
                statusBadgeClass = 'text-rose-400';
              } else if (dtBonusOwner) {
                statusBadgeText = 'Gói thưởng';
                statusBadgeClass = 'text-amber-300';
              } else if (jpControl) {
                statusBadgeText = 'Chọn ô';
                statusBadgeClass = 'text-teal-300';
              } else if (isCurrentTurn) {
                statusBadgeText = 'Đang thi';
                statusBadgeClass = 'text-emerald-400';
              }

              const cardTheme = chPhuStatus?.isWinner
                ? 'bg-emerald-500/15 border-emerald-400 text-emerald-100'
                : isAnyBuzzed
                ? 'bg-yellow-400/15 border-yellow-400 text-yellow-200'
                : chPhuStatus?.isFoul || dtWrong
                ? 'bg-rose-500/12 border-rose-500/50 text-rose-200'
                : chPhuStatus?.isIncorrect
                ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                : dtBonusOwner
                ? 'bg-amber-500/12 border-amber-400/60 text-amber-100'
                : isCurrentTurn
                ? 'bg-emerald-500/12 border-emerald-500/50 text-emerald-200'
                : 'bg-slate-950 border-slate-800 text-slate-200';

              const showExtraRow = Boolean(
                liveAnswer ||
                  isKhoiDongNonTraditional ||
                  hasVeDichPackage ||
                  showChPhuDots ||
                  (round === 'MA_TRAN_KEP' && mtkPlayerState)
              );

              return (
                <div
                  key={pos}
                  className={`px-3 py-2 rounded-lg border ${cardTheme} transition-colors space-y-1.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-5 h-5 rounded text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                        chPhuStatus?.isWinner
                          ? 'bg-emerald-500 text-slate-950'
                          : isAnyBuzzed
                          ? 'bg-yellow-400 text-slate-950'
                          : isCurrentTurn
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-white'
                      }`}>
                        {pos}
                      </span>
                      {cpColor && (
                        <span
                          className={`w-2.5 h-2.5 rounded-full border shrink-0 ${CP_PLAYER_DOT_CLASS[cpColor]}`}
                          aria-label={cpColor}
                        />
                      )}
                      <span className="text-sm font-semibold text-white truncate">
                        {player?.name || `Thí sinh ${pos}`}
                      </span>
                      {veDichTurn?.starUsed && (
                        <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400 shrink-0" aria-label="Ngôi sao hy vọng" />
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {statusBadgeText && (
                        <span className={`text-[11px] font-bold whitespace-nowrap ${statusBadgeClass}`}>
                          {statusBadgeText}
                        </span>
                      )}
                      <strong className="text-lg font-extrabold font-mono text-white tabular-nums">
                        {displayScore}
                      </strong>
                    </div>
                  </div>

                  {showExtraRow && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      {liveAnswer ? (
                        <div className="w-full px-2 py-1 bg-yellow-500/12 border border-yellow-500/35 rounded flex items-center justify-between gap-2 text-yellow-300 font-mono font-bold">
                          <span className="truncate" title={liveAnswer}>
                            {rankNum ? `#${rankNum} ` : ''}{liveAnswer}
                          </span>
                          {timestampStr && (
                            <span className="text-[11px] text-yellow-200/90 tabular-nums shrink-0">
                              {timestampStr}
                            </span>
                          )}
                        </div>
                      ) : showChPhuDots && chPhuStatus ? (
                        <div className="w-full flex items-center justify-between gap-2">
                          {chPhuStatus.ruleMode === 'IMPROVED' ? (
                            <>
                              <ImprovedScoreDots
                                score={chPhuStatus.score}
                                totalTime={chPhuStatus.totalTime}
                                size="sm"
                                showTime={true}
                              />
                              <span className="text-[11px] font-mono font-bold text-teal-300 tabular-nums shrink-0">
                                {chPhuStatus.score}/5
                              </span>
                            </>
                          ) : (
                            <ShootoutScoreDots
                              history={chPhuStatus.history}
                              isCurrentTurn={chPhuStatus.isCurrentTurn}
                              size="sm"
                            />
                          )}
                        </div>
                      ) : round === 'MA_TRAN_KEP' && mtkPlayerState ? (
                        <div className="w-full flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums">
                          <div className="flex items-center gap-1.5 text-slate-300">
                            <span className="text-emerald-400">Đ:{mtkSolved}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-amber-400">BQ:{mtkSkipped}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-teal-300">{mtkPassed}/12</span>
                          </div>
                          {mtkPlayerState.isFinished ? (
                            <span className="text-emerald-400 font-semibold">Hoàn thành</span>
                          ) : mtkLockRemaining > 0 ? (
                            <span className="text-rose-400 font-semibold animate-pulse">
                              Khoá {mtkLockRemaining}s
                            </span>
                          ) : mtkSelectedCards.length > 0 ? (
                            <span className="text-amber-300 truncate max-w-[160px]" title={mtkSelectedCards.join(' + ')}>
                              {mtkSelectedCards.join(' + ')}
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              Câu {(mtkPlayerState.currentQuestionIndex ?? 0) + 1}
                            </span>
                          )}
                        </div>
                      ) : isKhoiDongNonTraditional ? (
                        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-300">
                          <span className="text-emerald-400">Đ:{matchState?.khoi_dong?.playerStats?.[pos]?.correct ?? 0}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-rose-400">S:{matchState?.khoi_dong?.playerStats?.[pos]?.wrong ?? 0}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-amber-400">BQ:{matchState?.khoi_dong?.playerStats?.[pos]?.skip ?? 0}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-sky-400">T:{matchState?.khoi_dong?.playerStats?.[pos]?.total ?? 0}</span>
                        </div>
                      ) : hasVeDichPackage && veDichTurn ? (
                        <span className="text-[11px] font-mono font-semibold text-amber-300 tabular-nums">
                          Gói {veDichTurn.chosenPackage.map((p) => `${p.points}`).join('-')}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Internal chat fills remaining right-column height; only messages scroll */}
          <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl p-2.5 flex flex-col overflow-hidden">
            <div className="shrink-0 flex items-center gap-2 text-xs font-semibold text-slate-300 pb-1.5 border-b border-slate-800">
              <MessageSquare className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span>Chat nội bộ</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto bg-slate-950/80 border border-slate-800/70 rounded-lg p-2 space-y-1.5 my-2">
              {chatMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                  Chưa có tin nhắn.
                </div>
              ) : (
                chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.sender === 'MC' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`px-2.5 py-1.5 rounded-lg max-w-[85%] text-xs leading-snug ${
                        msg.sender === 'MC'
                          ? 'bg-teal-500/15 border border-teal-500/25 text-teal-100'
                          : 'bg-indigo-500/15 border border-indigo-500/25 text-indigo-100'
                      }`}
                    >
                      <span className="text-[10px] font-semibold text-slate-400 block">
                        {msg.sender === 'MC' ? 'MC' : 'Admin'}
                      </span>
                      <p>{msg.text}</p>
                    </div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendChat} className="shrink-0 flex gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn cho Admin..."
                aria-label="Nội dung tin nhắn cho Admin"
                className="flex-1 min-w-0 bg-slate-950 border border-slate-800 focus:border-teal-500 rounded-lg px-3 py-1.5 text-xs focus:outline-none text-white"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                className="bg-teal-500/20 hover:bg-teal-500/30 border border-teal-500/30 px-3 rounded-lg text-teal-300 flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </aside>
      </main>

      {/* External media modal */}
      {(() => {
        const extMedia = matchState?.activeExternalMedia;
        const isExtActive = extMedia && extMedia.isPlaying !== false;
        if (!isExtActive) return null;

        const rawExtType = (extMedia.type || '').toLowerCase().trim();
        const extUrl = extMedia.url || '';
        const isAudioExt = rawExtType === 'audio' || (extUrl && extUrl.match(/\.(mp3|wav|ogg|m4a|aac|flac)($|\?)/i) !== null);
        const isVisualExt = !isAudioExt;

        return (
          <AnimatePresence>
            {isVisualExt && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-[9999] p-4"
              >
                <motion.div
                  initial={{ scale: 0.95, y: 16 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.95, y: 16 }}
                  className="bg-slate-900 border border-teal-500/40 rounded-2xl w-full max-w-4xl p-4 shadow-2xl space-y-3 flex flex-col max-h-[90vh]"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2 px-1">
                    <span className="text-xs font-bold text-teal-300 truncate">
                      {extMedia.name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 uppercase shrink-0 ml-2">
                      {extMedia.type}
                    </span>
                  </div>

                  <div className="flex-1 overflow-hidden flex items-center justify-center bg-black rounded-xl p-1 min-h-[300px]">
                    <UniversalMediaPlayer
                      media={{ url: extMedia.url, type: (extMedia.type || 'video').toLowerCase() as any }}
                      mediaControl={{ isPlaying: extMedia.isPlaying, key: extMedia.key }}
                      className="max-h-[75vh] w-full object-contain mx-auto"
                      largeMode={true}
                      hideControls={false}
                    />
                  </div>
                </motion.div>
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
        );
      })()}
    </div>
  );
}
