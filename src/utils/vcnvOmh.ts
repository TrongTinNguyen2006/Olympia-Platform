import type {
  MatchDbModel,
  MatchState,
  VcnvOmhRuleMode,
  VcnvOmhState,
} from '../types.js';

export const OMH_TRAD_BUZZ_SECONDS = 5;
export const OMH_TRAD_ANSWER_SECONDS = 15;
export const OMH_TRAD_CNV_THINK_SECONDS = 30;
export const OMH_TRAD_DEFAULT_REWARD = 120;

export const OMH_AUCTION_SECONDS = 15;
export const OMH_AUCTION_MIN_BID = 10;
export const OMH_AUCTION_BID_STEP = 5;
export const OMH_AUCTION_COOLDOWN_MS = 1000;

export function createInitialOmhState(ruleMode: VcnvOmhRuleMode = 'TRADITIONAL'): VcnvOmhState {
  return {
    ruleMode,
    phase: 'IDLE',
    isOverlayVisible: false,
    contentVisible: false,
    isDismissed: false,
    selectedPlayer: null,
    isAnswerSubmitted: false,
    answerGraded: null,
    traditionalRewardPoints: OMH_TRAD_DEFAULT_REWARD,
    buzzedForCnvInOmh: false,
    minBid: OMH_AUCTION_MIN_BID,
    bidStep: OMH_AUCTION_BID_STEP,
    currentHighestBid: 0,
    highestBidder: null,
    bidHistory: [],
    bidCooldownUntil: {},
    auctionWinner: null,
    winningBidAmount: 0,
    timerSeconds: 0,
    timerTotal: 0,
    isTimerRunning: false,
  };
}

export function getNextOmhBidAmount(currentHighestBid: number): number {
  if (!Number.isFinite(currentHighestBid) || currentHighestBid < OMH_AUCTION_MIN_BID) {
    return OMH_AUCTION_MIN_BID;
  }
  return currentHighestBid + OMH_AUCTION_BID_STEP;
}

export interface CanBidParams {
  phase: VcnvOmhState['phase'];
  playerScore: number;
  currentHighestBid: number;
  cooldownUntilMs?: number;
  nowMs: number;
  /** Offset (serverNow - clientNow) in ms to eliminate client/server clock skew */
  serverOffsetMs?: number;
  isBlockedFromCnv?: boolean;
  isCnvSolved?: boolean;
}

export interface CanBidResult {
  allowed: boolean;
  nextBid: number;
  cooldownLeftMs: number;
  reason?: string;
}

export function canPlayerBidOmh(params: CanBidParams): CanBidResult {
  const nextBid = getNextOmhBidAmount(params.currentHighestBid);
  const effectiveNowMs = params.nowMs + (params.serverOffsetMs ?? 0);
  const cooldownLeftMs = Math.max(0, (params.cooldownUntilMs ?? 0) - effectiveNowMs);

  if (params.isCnvSolved) {
    return { allowed: false, nextBid, cooldownLeftMs, reason: 'Chướng ngại vật đã được giải.' };
  }
  if (params.isBlockedFromCnv) {
    return { allowed: false, nextBid, cooldownLeftMs, reason: 'Bạn đã bị loại khỏi CNV này.' };
  }
  if (params.phase !== 'AUCTION_BIDDING') {
    return { allowed: false, nextBid, cooldownLeftMs, reason: 'Phiên đấu giá chưa mở hoặc đã kết thúc.' };
  }
  if (params.playerScore < OMH_AUCTION_MIN_BID) {
    return { allowed: false, nextBid, cooldownLeftMs, reason: 'Cần từ 10 điểm trở lên để tham gia đấu giá.' };
  }
  if (cooldownLeftMs > 0) {
    return { allowed: false, nextBid, cooldownLeftMs, reason: 'Chuông cược đang khóa 1 giây.' };
  }
  if (nextBid > params.playerScore) {
    return { allowed: false, nextBid, cooldownLeftMs, reason: `Không đủ điểm để cược ${nextBid} điểm.` };
  }

  return { allowed: true, nextBid, cooldownLeftMs: 0 };
}

/**
 * Calculates penalty when a contestant answers the CNV incorrectly during OMH Traditional mode.
 * Rule: lose half of current score, rounded down to the nearest multiple of 5 (e.g. 25 -> 10).
 */
export function calculateOmhWrongCnvPenalty(currentScore: number): number {
  if (!Number.isFinite(currentScore) || currentScore <= 0) {
    return 0;
  }
  return Math.floor(currentScore / 10) * 5;
}

/**
 * Removes sensitive OMH fields (`secretContent` and `answer`) from public STATE_SYNC payloads
 * and stamps `serverNow` so clients can compensate for clock skew on the 1s auction cooldown.
 */
export function sanitizeMatchStateForPublic(state: MatchState, serverNowMs: number = Date.now()): MatchState {
  if (!state?.vcnv?.omh) return state;
  const { secretContent: _s, answer: _a, ...publicOmh } = state.vcnv.omh;
  return {
    ...state,
    vcnv: {
      ...state.vcnv,
      omh: {
        ...publicOmh,
        serverNow: serverNowMs,
      },
    },
  };
}

/**
 * Removes `o_mao_hiem` from CNV payloads before exposing match questions to public views (Player/Viewer/Overlay).
 */
export function sanitizeMatchQuestionsForPublic<T extends Partial<MatchDbModel> | null | undefined>(
  questions: T
): T {
  if (!questions) return questions;
  const clone: any = { ...questions };
  if (clone.vuot_chuong_ngai_vat) {
    const { o_mao_hiem: _omh, ...rest } = clone.vuot_chuong_ngai_vat;
    clone.vuot_chuong_ngai_vat = rest;
  }
  if (Array.isArray(clone.vcnv_list)) {
    clone.vcnv_list = clone.vcnv_list.map((item: any) => {
      if (!item || typeof item !== 'object') return item;
      const { o_mao_hiem: _omh, ...rest } = item;
      return rest;
    });
  }
  return clone as T;
}

export function getOmhPhaseLabel(phase: VcnvOmhState['phase']): string {
  switch (phase) {
    case 'TRAD_WAIT_BUZZ':
      return 'Chờ bấm chuông OMH';
    case 'TRAD_DISAPPEARED':
      return 'Ô Mạo Hiểm đã biến mất';
    case 'TRAD_ANSWERING':
      return 'Đang trả lời câu hỏi OMH';
    case 'TRAD_GRADING':
      return 'Chờ chấm câu hỏi OMH';
    case 'TRAD_CNV_THINK':
      return 'Suy nghĩ trả lời CNV';
    case 'TRAD_FINISHED':
      return 'Đã kết thúc OMH';
    case 'AUCTION_BIDDING':
      return 'Đang đấu giá OMH';
    case 'AUCTION_NO_BID':
      return 'Không có lượt cược';
    case 'AUCTION_WON':
      return 'Đã chốt đấu giá OMH';
    default:
      return 'Chưa kích hoạt';
  }
}
