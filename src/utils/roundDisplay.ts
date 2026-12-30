import type { GameRound } from '../types.js';

/**
 * Determine whether media should currently be playing for a given round.
 * In VCNV, audio/video playback is strictly controlled by explicit Play/Pause
 * buttons (`mediaControl.isPlaying`) and MUST NOT auto-play when the timer runs.
 */
export function isMediaPlayingForRound(params: {
  round?: string;
  mediaControlPlaying?: boolean;
  isTimerRunning?: boolean;
}): boolean {
  const { round, mediaControlPlaying, isTimerRunning } = params;
  if (round === 'VCNV') {
    return Boolean(mediaControlPlaying);
  }
  const isKhoiDong = round === 'KHOI_DONG';
  return Boolean(mediaControlPlaying || isTimerRunning || isKhoiDong || !round);
}

/**
 * Whether audio should automatically pause when the round timer stops.
 * VCNV is excluded so audio playback follows manual Play/Pause controls only.
 */
export function shouldPauseAudioOnTimerStop(round?: string): boolean {
  return round === 'VE_DICH';
}

/**
 * Whether video should rewind to 0 when the round timer starts.
 * VCNV is excluded so starting the timer does not interfere with manual media controls.
 */
export function shouldResetVideoOnTimerStart(round?: string): boolean {
  return round !== 'VCNV';
}

/**
 * Resolve which round should be rendered on audience/viewer/overlay screens.
 * Only an explicitly displayed round is shown; otherwise falls back to WAITING.
 */
export function resolveDisplayedRound(
  state?: { displayedRound?: GameRound | null } | null
): GameRound {
  return state?.displayedRound || 'WAITING';
}

/**
 * Toggle visibility of a round's public interface.
 * - Clicking while hidden (or while a different round is shown) displays `targetRound`.
 * - Clicking again while `targetRound` is already displayed hides it (`null` -> WAITING).
 */
export function toggleRoundDisplayState(
  currentDisplayed: GameRound | null | undefined,
  targetRound: GameRound
): GameRound | null {
  if (targetRound === 'WAITING') {
    return null;
  }
  return currentDisplayed === targetRound ? null : targetRound;
}

/**
 * Whether the specified round's interface is currently displayed to viewers.
 */
export function isRoundInterfaceDisplayed(
  state: { displayedRound?: GameRound | null } | null | undefined,
  round: GameRound
): boolean {
  return round !== 'WAITING' && state?.displayedRound === round;
}

/**
 * Determine whether the Livestream Overlay should render the opaque fullscreen
 * blue-black backdrop behind the stage.
 * - VCNV: Hidden until "Hiện hàng ngang" (showRows) is pressed (or answers are shown);
 *   temporarily hidden while the timer is actively running (unless answers are shown).
 * - TANG_TOC: Hidden until a question is selected (currentQuestionIndex >= 0).
 * - Other rounds: Always false (transparent overlay over camera).
 */
export function shouldShowOverlayFullscreenBackdrop(
  matchState:
    | {
        isTimerRunning?: boolean;
        vcnv?: {
          showRows?: boolean;
          selectedRow?: number | null;
          rows?: Record<number, { showAnswers?: boolean } | undefined>;
        };
        tang_toc?: {
          currentQuestionIndex?: number | null;
        };
      }
    | null
    | undefined,
  round: GameRound
): boolean {
  if (!matchState) return false;

  if (round === 'VCNV') {
    const selectedRow = matchState.vcnv?.selectedRow;
    const vcnvShowAnswers = Boolean(
      selectedRow && matchState.vcnv?.rows?.[selectedRow]?.showAnswers
    );
    if (vcnvShowAnswers) return true;
    return Boolean(matchState.vcnv?.showRows) && !matchState.isTimerRunning;
  }

  if (round === 'TANG_TOC') {
    const qIdx = matchState.tang_toc?.currentQuestionIndex ?? -1;
    return qIdx >= 0;
  }

  return false;
}

