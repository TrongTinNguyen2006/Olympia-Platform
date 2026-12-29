import type { MatchState } from '../types.js';

export type ControllerToastType =
  | 'CONNECT'
  | 'DISCONNECT'
  | 'SCORE_UP'
  | 'SCORE_DOWN'
  | 'BUZZ'
  | 'ERROR'
  | 'INFO';

export interface ControllerToast {
  id: string;
  type: ControllerToastType;
  title: string;
  message: string;
  durationMs: number;
  timerKey: number;
  isHovered: boolean;
  createdAt: number;
}

export const MAX_CONTROLLER_TOASTS = 3;
export const TOAST_DEFAULT_DURATION_MS = 10_000;
export const TOAST_HOVER_DURATION_MS = 3_000;

/**
 * FIFO queue enqueue: adds the new toast at the end and drops the oldest
 * entries if the queue exceeds `max`.
 */
export function enqueueControllerToast(
  queue: ControllerToast[],
  input: {
    id: string;
    type: ControllerToastType;
    title: string;
    message: string;
    durationMs?: number;
    createdAt?: number;
  },
  max: number = MAX_CONTROLLER_TOASTS
): ControllerToast[] {
  const newToast: ControllerToast = {
    id: input.id,
    type: input.type,
    title: input.title,
    message: input.message,
    durationMs: input.durationMs ?? TOAST_DEFAULT_DURATION_MS,
    timerKey: 0,
    isHovered: false,
    createdAt: input.createdAt ?? Date.now(),
  };

  const next = [...queue, newToast];
  if (next.length > max) {
    return next.slice(next.length - max);
  }
  return next;
}

/**
 * Remove a toast by id.
 */
export function dismissControllerToast(
  queue: ControllerToast[],
  id: string
): ControllerToast[] {
  return queue.filter((t) => t.id !== id);
}

/**
 * Mark a toast as hovered and switch its countdown duration to 3s (restarting the bar).
 * If it is already switched to hover mode, keep it unchanged so jitter doesn't reset the timer.
 */
export function markToastHovered(
  queue: ControllerToast[],
  id: string,
  hoverDurationMs: number = TOAST_HOVER_DURATION_MS
): ControllerToast[] {
  return queue.map((t) => {
    if (t.id !== id || t.isHovered) return t;
    return {
      ...t,
      isHovered: true,
      durationMs: hoverDurationMs,
      timerKey: t.timerKey + 1,
    };
  });
}

/**
 * Returns the unique list of contestant desk positions (1..4) that currently
 * hold an active buzzer signal in the given matchState across all rounds.
 */
export function getActiveBuzzedPositions(matchState: MatchState | null | undefined): (1 | 2 | 3 | 4)[] {
  if (!matchState) return [];
  const positions = new Set<1 | 2 | 3 | 4>();

  const addPos = (p: number | null | undefined) => {
    if (p === 1 || p === 2 || p === 3 || p === 4) {
      positions.add(p);
    }
  };

  if (matchState.buzzerState === 'BUZZED') {
    addPos(matchState.buzzedPlayer);
  }

  switch (matchState.currentRound) {
    case 'VCNV': {
      const list = matchState.vcnv?.cnvBuzzedPlayers;
      if (Array.isArray(list) && list.length > 0) {
        list.forEach((bp) => addPos(bp?.position));
      } else {
        addPos(matchState.vcnv?.cnvBuzzedPlayer);
      }
      break;
    }
    case 'TANG_TOC':
      addPos(matchState.tang_toc?.buzzedPlayer);
      break;
    case 'VE_DICH': {
      const idx = matchState.ve_dich?.currentPlayerIndex;
      if (typeof idx === 'number' && idx >= 0 && idx <= 3) {
        const turn = matchState.ve_dich.turns[(idx + 1) as 1 | 2 | 3 | 4];
        if (turn?.claimBuzzerState === 'BUZZED') {
          addPos(turn.claimBuzzerPlayer);
        }
      }
      break;
    }
    case 'CH_PHU':
      addPos(matchState.cau_hoi_phu?.buzzedPlayer);
      break;
    case 'JEOPARDY':
      addPos(matchState.jeopardy?.buzzedPlayer);
      break;
    case 'DAU_TRI':
      addPos(matchState.dau_tri?.buzzedPlayer);
      break;
    default:
      break;
  }

  return Array.from(positions);
}
