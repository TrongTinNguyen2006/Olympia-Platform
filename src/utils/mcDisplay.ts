import { GameRound, MatchDbModel, MatchState, MediaAttachment, TangTocAnswer } from '../types.js';

export const MC_ROUND_LABELS: Record<GameRound, string> = {
  WAITING: 'Phòng đợi',
  KHOI_DONG: 'Khởi động',
  VCNV: 'VCNV',
  TANG_TOC: 'Tăng tốc',
  VE_DICH: 'Về đích',
  CH_PHU: 'Câu hỏi phụ',
  JEOPARDY: 'Jeopardy!',
  MA_TRAN_KEP: 'Ma trận kép',
  CHINH_PHUC: 'Chinh phục',
  DAU_TRI: 'Đấu trí',
  SUMMARY: 'Tổng kết',
};

export interface MCQuestionInfo {
  question: string;
  answer: string;
  label?: string;
  extra?: string;
  media?: MediaAttachment;
  foulText?: string;
  isEmpty?: boolean;
}

export function getMCObstacleClassification(text: string): { count: number; label: string } {
  const cleanText = (text || '').replace(/\s+/g, '');
  const count = cleanText.length;
  if (count === 0) return { count: 0, label: 'KÝ TỰ' };
  if (/^[0-9]+$/.test(cleanText)) return { count, label: 'CHỮ SỐ' };

  let hasLetter = false;
  let hasDigits = false;
  let hasSpecial = false;
  for (const char of cleanText) {
    if (/[0-9]/.test(char)) hasDigits = true;
    else if (/\p{L}/u.test(char)) hasLetter = true;
    else hasSpecial = true;
  }

  if (hasSpecial || (hasLetter && hasDigits)) return { count, label: 'KÝ TỰ' };
  if (hasLetter) return { count, label: 'CHỮ CÁI' };
  if (hasDigits) return { count, label: 'CHỮ SỐ' };
  return { count, label: 'KÝ TỰ' };
}

export function getMCRoundLabel(round: GameRound, customName?: string | null): string {
  const trimmed = customName?.trim();
  if (trimmed) return trimmed;
  return MC_ROUND_LABELS[round] || round;
}

export function getMCActiveVcnvData(matchState?: Partial<MatchState> | null, matchQuestions?: MatchDbModel | null) {
  const selectedIdx = matchState?.vcnv?.selectedCnvIndex;
  const list = matchQuestions?.vcnv_list;
  if (typeof selectedIdx === 'number' && Array.isArray(list) && list[selectedIdx]) {
    return list[selectedIdx];
  }
  return matchQuestions?.vuot_chuong_ngai_vat ?? null;
}

export function getMCVcnvRowIds(matchState?: Partial<MatchState> | null, matchQuestions?: MatchDbModel | null): number[] {
  const vcnvData = getMCActiveVcnvData(matchState, matchQuestions);
  const configuredCount = matchState?.vcnv?.soHangNgang;
  if (configuredCount === 4) return [1, 2, 3, 4];
  if (configuredCount === 8) return [1, 2, 3, 4, 5, 6, 7, 8];
  const dataCount = vcnvData?.hang_ngang?.length || 0;
  if (dataCount >= 5) return [1, 2, 3, 4, 5, 6, 7, 8].slice(0, Math.max(dataCount, 5));
  return [1, 2, 3, 4];
}

export function getTangTocSubmissionRanks(answers?: TangTocAnswer[]): Record<number, number> {
  if (!answers || answers.length === 0) return {};
  const sorted = [...answers].sort((a, b) => a.timestamp - b.timestamp);
  const ranks: Record<number, number> = {};
  sorted.forEach((ans, idx) => {
    if (ranks[ans.playerPosition] === undefined) {
      ranks[ans.playerPosition] = idx + 1;
    }
  });
  return ranks;
}

function cleanNote(...parts: Array<string | undefined | null>): string | undefined {
  const valid = parts
    .map((p) => (p ?? '').trim())
    .filter((p) => p.length > 0 && p.toLowerCase() !== 'không có chú thích');
  return valid.length > 0 ? valid.join(' · ') : undefined;
}

export function isTangTocHintRevealed(
  hintIndex: number,
  currentHintIndex: number,
  isTimerRunning: boolean,
  showExplanation: boolean
): boolean {
  return (
    (hintIndex <= currentHintIndex && (isTimerRunning || currentHintIndex > 0)) ||
    showExplanation
  );
}

export function getMCQuestionInfo(
  round: GameRound,
  matchState?: Partial<MatchState> | null,
  matchQuestions?: MatchDbModel | null
): MCQuestionInfo {
  if (!matchQuestions) {
    return {
      question: 'Chưa nạp đề thi.',
      answer: '—',
      isEmpty: true,
    };
  }

  switch (round) {
    case 'KHOI_DONG': {
      const sub = matchState?.khoi_dong?.subRound;
      const isConfirmed = Boolean(matchState?.khoi_dong?.isConfirmed);
      const isStarted = Boolean(matchState?.khoi_dong?.isStarted);
      const qIdx = matchState?.khoi_dong?.currentQuestionIndex ?? 0;
      const qList = matchQuestions.khoi_dong?.cau_hoi;

      if (!isConfirmed || !isStarted) {
        if (sub === 'INDIVIDUAL') {
          const activeIdx = matchState?.khoi_dong?.currentPlayerIndex;
          return {
            question: activeIdx === null || activeIdx === undefined
              ? 'Chờ chọn thí sinh bắt đầu lượt.'
              : 'Chờ bắt đầu lượt thi.',
            answer: '—',
            label: activeIdx === null || activeIdx === undefined ? 'Cá nhân' : `TS${activeIdx + 1}`,
            isEmpty: true,
          };
        }
        return {
          question: 'Chờ bắt đầu lượt thi chung.',
          answer: '—',
          label: 'Chung',
          isEmpty: true,
        };
      }

      if (sub === 'INDIVIDUAL') {
        const activeIdx = matchState?.khoi_dong?.currentPlayerIndex;
        if (activeIdx === null || activeIdx === undefined) {
          return {
            question: 'Chờ chọn thí sinh bắt đầu lượt.',
            answer: '—',
            label: 'Cá nhân',
            isEmpty: true,
          };
        }
        const qObj = qList?.[qIdx];
        return {
          question: qObj ? qObj.noi_dung : 'Đã hết câu hỏi.',
          answer: qObj ? qObj.dap_an_dung : '—',
          label: `TS${activeIdx + 1} · Câu ${qIdx + 1}`,
          extra: cleanNote(qObj?.chu_thich),
          media: qObj?.media,
          isEmpty: !qObj,
        };
      }

      const qObj = qList?.[qIdx];
      return {
        question: qObj ? qObj.noi_dung : 'Đã hết câu hỏi.',
        answer: qObj ? qObj.dap_an_dung : '—',
        label: `Chung · Câu ${qIdx + 1}`,
        extra: cleanNote(qObj?.chu_thich),
        media: qObj?.media,
        isEmpty: !qObj,
      };
    }

    case 'VCNV': {
      if (!matchState?.vcnv?.showRows) {
        return {
          question: 'Chờ mở bảng hàng ngang.',
          answer: '—',
          isEmpty: true,
        };
      }
      const rowId = matchState?.vcnv?.selectedRow;
      if (!rowId || matchState?.vcnv?.cnvSolved || matchState?.vcnv?.rows?.[rowId]?.isAnswered) {
        return {
          question: matchState?.vcnv?.cnvSolved ? 'Chướng ngại vật đã được giải.' : 'Chờ chọn hàng ngang.',
          answer: '—',
          isEmpty: true,
        };
      }
      const vcnvData = getMCActiveVcnvData(matchState, matchQuestions);
      const rowObj = vcnvData?.hang_ngang?.find((r) => r.id === rowId);
      return {
        question: rowObj ? rowObj.cau_hoi : 'Không tìm thấy câu hỏi.',
        answer: rowObj ? rowObj.dap_an : '—',
        label: `Hàng ${rowId}`,
        media: rowObj?.media,
        isEmpty: !rowObj,
      };
    }

    case 'TANG_TOC': {
      const qIdx = matchState?.tang_toc?.currentQuestionIndex ?? -1;
      if (qIdx < 0) {
        return {
          question: 'Chờ mở câu hỏi.',
          answer: '—',
          isEmpty: true,
        };
      }
      const mode = matchState?.tang_toc?.mode || 'TRADITIONAL';

      if (mode === 'IMPROVED') {
        const qObj = matchQuestions.tang_toc?.cai_tien_cau_hoi?.[qIdx];
        return {
          question: qObj ? qObj.noi_dung : 'Chưa có câu hỏi.',
          answer: qObj ? qObj.dap_an_dung : '—',
          label: `Câu ${qIdx + 1}`,
          media: (qObj as { media?: MediaAttachment } | undefined)?.media,
          isEmpty: !qObj,
        };
      }

      const qObj = matchQuestions.tang_toc?.cau_hoi?.[qIdx];
      return {
        question: qObj ? qObj.noi_dung : 'Chưa có câu hỏi.',
        answer: qObj ? qObj.dap_an_dung : '—',
        label: `Câu ${qIdx + 1}`,
        extra: cleanNote(qObj?.chu_thich),
        media: qObj?.media,
        isEmpty: !qObj,
      };
    }

    case 'VE_DICH': {
      const activeIdx = matchState?.ve_dich?.currentPlayerIndex;
      if (activeIdx === null || activeIdx === undefined || activeIdx < 0 || activeIdx > 3) {
        return {
          question: 'Chờ chọn lượt thí sinh Về đích.',
          answer: '—',
          isEmpty: true,
        };
      }
      const playerPos = (activeIdx + 1) as 1 | 2 | 3 | 4;
      const turn = matchState?.ve_dich?.turns?.[playerPos];
      if (!turn?.packageConfirmed) {
        return {
          question: 'Chờ thí sinh chọn gói điểm.',
          answer: '—',
          label: `TS${playerPos}`,
          isEmpty: true,
        };
      }

      const currentQIdx = turn.currentQuestionIndex ?? 0;
      const packageChoice = turn.chosenPackage?.[currentQIdx];
      if (!packageChoice) {
        return {
          question: 'Chờ mở câu hỏi.',
          answer: '—',
          label: `TS${playerPos}`,
          isEmpty: true,
        };
      }

      const points = packageChoice.points;
      if (!turn.currentQuestionConfirmed || !packageChoice.questionId) {
        return {
          question: 'Chờ mở câu hỏi.',
          answer: '—',
          label: `TS${playerPos} · Câu ${currentQIdx + 1} · ${points}đ`,
          isEmpty: true,
        };
      }

      const qList = matchQuestions.ve_dich?.cau_hoi;
      const qObj = qList?.find((q) => q.id === packageChoice.questionId);

      return {
        question: qObj ? qObj.noi_dung : 'Chưa nạp câu hỏi.',
        answer: qObj ? qObj.dap_an_dung : '—',
        label: `TS${playerPos} · Câu ${currentQIdx + 1} · ${points}đ`,
        extra: cleanNote(qObj?.linh_vuc, qObj?.chu_thich),
        media: qObj?.media,
        isEmpty: !qObj,
      };
    }

    case 'CH_PHU': {
      const qIdx = matchState?.cau_hoi_phu?.currentQuestionIndex ?? 0;
      const confirmedPlayers = matchState?.cau_hoi_phu?.confirmedPlayers || [];
      const questionRevealed = Boolean(matchState?.cau_hoi_phu?.questionRevealed);
      const isFoul = matchState?.buzzerState === 'BUZZED' && !matchState?.isTimerRunning;
      const foulText = isFoul && matchState?.buzzedPlayer
        ? `Bàn ${matchState.buzzedPlayer} bấm trước khi tính giờ`
        : undefined;

      if (confirmedPlayers.length === 0) {
        return {
          question: 'Chờ xác nhận thí sinh.',
          answer: '—',
          foulText,
          isEmpty: true,
        };
      }

      if (!questionRevealed) {
        return {
          question: `Chờ công bố câu hỏi phụ số ${qIdx + 1}.`,
          answer: '—',
          label: `Câu ${qIdx + 1}`,
          foulText,
          isEmpty: true,
        };
      }

      const qObj = matchQuestions.cau_hoi_phu?.cau_hoi?.[qIdx];
      return {
        question: qObj ? qObj.noi_dung : 'Chưa có câu hỏi phụ.',
        answer: qObj ? qObj.dap_an_dung : '—',
        label: `Câu ${qIdx + 1}`,
        extra: cleanNote(qObj?.chu_thich),
        media: qObj?.media,
        foulText,
        isEmpty: !qObj,
      };
    }

    case 'WAITING':
      return {
        question: 'Phòng đợi — chờ bắt đầu vòng thi.',
        answer: '—',
        isEmpty: true,
      };

    case 'SUMMARY':
      return {
        question: 'Tổng kết trận đấu.',
        answer: '—',
        isEmpty: true,
      };

    default:
      return {
        question: 'Chưa có câu hỏi hiển thị.',
        answer: '—',
        isEmpty: true,
      };
  }
}

export function formatMCDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export interface MCCHPhuPlayerStatus {
  isConfirmed: boolean;
  ruleMode: 'TRADITIONAL' | 'IMPROVED' | 'SHOOTOUT';
  score: number;
  totalTime: number;
  history: boolean[];
  isCurrentTurn: boolean;
  isWinner: boolean;
  isFoul: boolean;
  isIncorrect: boolean;
  isBuzzed: boolean;
  statusLabel?: string;
}

export function getMCCHPhuPlayerStatus(
  pos: 1 | 2 | 3 | 4,
  matchState?: Partial<MatchState> | null
): MCCHPhuPlayerStatus {
  const chPhu = matchState?.cau_hoi_phu;
  const ruleMode = chPhu?.ruleMode || 'TRADITIONAL';
  const confirmedPlayers = chPhu?.confirmedPlayers || [];
  const isConfirmed = confirmedPlayers.includes(pos);
  const isWinner = chPhu?.winnerPosition === pos;
  const isFoul = Boolean(chPhu?.foulPlayers?.includes(pos));
  const isIncorrect = Boolean(chPhu?.incorrectPlayers?.includes(pos));
  const isBuzzed = chPhu?.buzzedPlayer === pos || (matchState?.buzzerState === 'BUZZED' && matchState?.buzzedPlayer === pos);
  const isCurrentTurn = ruleMode === 'SHOOTOUT' && chPhu?.currentTurnPlayer === pos && !isWinner;
  const score = chPhu?.scores?.[pos] ?? 0;
  const totalTime = chPhu?.totalTime?.[pos] ?? 0;
  const history = Array.isArray(chPhu?.history?.[pos]) ? chPhu!.history![pos] : [];

  let statusLabel: string | undefined;
  if (isWinner) statusLabel = 'Thắng';
  else if (isBuzzed) statusLabel = 'Chuông!';
  else if (isFoul) statusLabel = 'Phạm quy';
  else if (isIncorrect) statusLabel = 'Sai';
  else if (isCurrentTurn) statusLabel = 'Đang thi';

  return {
    isConfirmed,
    ruleMode,
    score,
    totalTime,
    history,
    isCurrentTurn,
    isWinner,
    isFoul,
    isIncorrect,
    isBuzzed,
    statusLabel,
  };
}

export function getMCPlayerDisplayScore(
  round: GameRound,
  pos: 1 | 2 | 3 | 4,
  matchState?: Partial<MatchState> | null
): number {
  const baseScore = matchState?.players?.[pos]?.score ?? 0;
  if (round === 'JEOPARDY' && matchState?.jeopardy?.scoringMode === 'SEPARATE') {
    return matchState.jeopardy.separateScores?.[pos] ?? 0;
  }
  if (round === 'MA_TRAN_KEP') {
    return matchState?.ma_tran_kep?.playerStates?.[pos]?.score ?? baseScore;
  }
  return baseScore;
}

export function getMCMaTranKepVisibility(
  matchState?: Partial<MatchState> | null,
  matchQuestions?: MatchDbModel | null
) {
  const mtk = matchState?.ma_tran_kep;
  const status: string = mtk?.status || 'IDLE';
  const questions =
    mtk?.questions ||
    matchQuestions?.ma_tran_kep?.cau_hoi ||
    (matchState as { matchQuestions?: MatchDbModel } | null | undefined)?.matchQuestions?.ma_tran_kep?.cau_hoi ||
    [];
  const isFinished = status === 'ENDED' || status === 'FINISHED';
  const isActiveOrDone = status === 'RUNNING' || isFinished;
  const maxReachedIdx = isFinished
    ? questions.length - 1
    : Math.max(
        -1,
        ...([1, 2, 3, 4] as const).map((pos) => mtk?.playerStates?.[pos]?.currentQuestionIndex ?? -1)
      );
  const visibleQuestions = isActiveOrDone
    ? questions.filter((_, idx) => idx <= maxReachedIdx)
    : [];

  return { status, isFinished, isActiveOrDone, questions, visibleQuestions };
}

export function isMCDauTriBonusQuestionRevealed(
  dauTri: Partial<MatchState['dau_tri']> | null | undefined,
  idx: number
): boolean {
  if (!dauTri || dauTri.stage !== 'BONUS_QUESTION') return false;
  const curIdx = dauTri.currentBonusQuestionIndex ?? 0;
  return idx < curIdx || (idx === curIdx && Boolean(dauTri.isBonusQuestionRevealed));
}

export interface MCHeaderMeta {
  label?: string;
  timerText?: string;
  timerUrgent?: boolean;
}

export function getMCHeaderMeta(
  round: GameRound,
  matchState?: Partial<MatchState> | null,
  matchQuestions?: MatchDbModel | null,
  defaultLabel?: string
): MCHeaderMeta {
  const isTimerRunning = Boolean(matchState?.isTimerRunning);

  switch (round) {
    case 'CH_PHU': {
      const chPhu = matchState?.cau_hoi_phu;
      const mode = chPhu?.ruleMode || 'TRADITIONAL';
      const qIdx = (chPhu?.currentQuestionIndex ?? 0) + 1;
      if (mode === 'IMPROVED') {
        const maxQ = chPhu?.maxQuestions;
        return {
          label: maxQ ? `Cải tiến · Câu ${qIdx}/${maxQ}` : `Cải tiến · Câu ${qIdx}`,
          timerText: isTimerRunning ? `${matchState?.timerSeconds ?? 0}s / ${matchState?.timerTotal ?? 0}s` : undefined,
        };
      }
      if (mode === 'SHOOTOUT') {
        const stageText = chPhu?.stage === 'SUDDEN_DEATH' ? 'Đột tử' : `Câu ${qIdx}`;
        return {
          label: `Luân lưu · ${stageText}`,
          timerText: isTimerRunning ? `${matchState?.timerSeconds ?? 0}s / ${matchState?.timerTotal ?? 0}s` : undefined,
        };
      }
      return {
        label: defaultLabel,
        timerText: isTimerRunning ? `${matchState?.timerSeconds ?? 0}s / ${matchState?.timerTotal ?? 0}s` : undefined,
      };
    }

    case 'JEOPARDY': {
      const jp = matchState?.jeopardy;
      if (!jp) return {};
      const sel = jp.selectedClue;
      const cat = sel ? jp.categories?.[sel.categoryIndex] : undefined;
      const clue = sel ? cat?.clues?.[sel.clueIndex] : undefined;
      const label = clue
        ? `${cat?.title || 'Chủ đề'} · ${clue.points}đ`
        : jp.isBoardShown
        ? `Bảng ${jp.boardSize}`
        : undefined;
      const timerText = jp.is5sTimerRunning ? `${jp.timer5sSeconds ?? 0}s` : undefined;
      return { label, timerText };
    }

    case 'MA_TRAN_KEP': {
      const mtk = matchState?.ma_tran_kep;
      const status: string = mtk?.status || 'IDLE';
      const label =
        status === 'RUNNING'
          ? 'Đang thi'
          : status === 'READY'
          ? 'Sẵn sàng'
          : status === 'ENDED' || status === 'FINISHED'
          ? 'Kết thúc'
          : 'Chờ';
      const secs = mtk?.timerSecondsLeft ?? 180;
      return {
        label,
        timerText: formatMCDuration(secs),
        timerUrgent: status === 'RUNNING' && secs <= 30,
      };
    }

    case 'CHINH_PHUC': {
      const cp = matchState?.chinh_phuc;
      if (!cp) return {};
      const isGmdtActive = cp.colorMethod === 'GMDT' && cp.gmdt?.step !== 'KET_QUA' && !cp.isBoardShown;
      if (isGmdtActive) {
        const secs = Math.ceil(cp.gmdt?.timerSecondsLeft ?? 0);
        return {
          label: 'Giải mã điện thoại',
          timerText: cp.gmdt?.step === 'DEM_GIO' && cp.gmdt?.isTimerRunning ? `${secs}s` : undefined,
        };
      }
      if (!cp.isBoardShown && cp.colorMethod === null) {
        return {};
      }
      const secs = Math.ceil(cp.timerSecondsLeft ?? 0);
      return {
        label: `Lượt ${cp.roundNumber || 1}`,
        timerText: cp.isTimerRunning ? `${secs}s` : undefined,
      };
    }

    case 'DAU_TRI': {
      const dt = matchState?.dau_tri;
      if (!dt || dt.status === 'CONFIG' || dt.status === 'READY') return {};
      const total = dt.endRule === 'QUESTIONS_LIMIT'
        ? dt.maxQuestions
        : matchQuestions?.dau_tri?.cau_hoi?.length || dt.maxQuestions || 0;
      const parts = [`Câu ${(dt.currentMainQuestionIndex ?? 0) + 1}${total ? `/${total}` : ''}`];
      if (dt.endRule === 'SCORE_LIMIT' && dt.targetScore) {
        parts.push(`Mục tiêu ${dt.targetScore}đ`);
      } else if (dt.stage === 'BONUS_QUESTION') {
        parts.push(`Thưởng #${(dt.currentBonusQuestionIndex ?? 0) + 1}`);
      }
      const showOverall = dt.endRule === 'TIME_LIMIT';
      const overallSecs = dt.overallSecondsLeft ?? 0;
      return {
        label: parts.join(' · '),
        timerText: showOverall ? formatMCDuration(overallSecs) : undefined,
        timerUrgent: showOverall && overallSecs <= 180,
      };
    }

    default:
      return {
        label: defaultLabel,
        timerText: isTimerRunning ? `${matchState?.timerSeconds ?? 0}s / ${matchState?.timerTotal ?? 0}s` : undefined,
      };
  }
}

