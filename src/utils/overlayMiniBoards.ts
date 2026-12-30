import type { ChinhPhucState, JeopardyState } from '../types.js';

/**
 * Check whether all clues across all categories on the Jeopardy board have been answered.
 */
export function isJeopardyBoardFinished(jp?: Pick<JeopardyState, 'categories'> | null): boolean {
  if (!jp?.categories || jp.categories.length === 0) return false;
  let totalClues = 0;
  for (const cat of jp.categories) {
    for (const clue of cat.clues || []) {
      totalClues += 1;
      if (!clue.isAnswered) return false;
    }
  }
  return totalClues > 0;
}

/**
 * Whether the compact Jeopardy mini-board should appear on the Livestream Overlay.
 * - Off if controller hasn't toggled `showMiniBoard` ON.
 * - Off when all clues on the board are finished.
 * - Off while a clue is actively being displayed/answered (clueStage !== 'FINISHED').
 * - Automatically reappears once the clue is graded/finished or closed.
 */
export function shouldShowJeopardyMiniBoardOverlay(
  jp?: Pick<JeopardyState, 'showMiniBoard' | 'selectedClue' | 'clueStage' | 'categories'> | null
): boolean {
  if (!jp || !jp.showMiniBoard) return false;
  if (isJeopardyBoardFinished(jp)) return false;
  if (jp.selectedClue && jp.clueStage !== 'FINISHED') return false;
  return true;
}

/**
 * Whether the Jeopardy active clue question box should appear on the Livestream Overlay.
 * When the mini-board is enabled and the clue has finished grading, hide the clue box
 * so the mini-board takes its place immediately.
 */
export function shouldShowJeopardyClueOverlay(
  jp?: Pick<JeopardyState, 'showMiniBoard' | 'selectedClue' | 'clueStage' | 'categories'> | null
): boolean {
  if (!jp || !jp.selectedClue) return false;
  if (shouldShowJeopardyMiniBoardOverlay(jp)) return false;
  return true;
}

/**
 * Whether the compact Chinh Phuc 6x6 mini-board should appear on the Livestream Overlay.
 * - Off if controller hasn't toggled `showMiniBoard` ON or board hasn't been entered.
 * - Off while a question is actively showing or timer is running.
 * - Stays visible while waiting after selecting a cell (IDLE) and reappears after grading.
 */
export function shouldShowChinhPhucMiniBoardOverlay(
  cp?: Pick<ChinhPhucState, 'showMiniBoard' | 'isBoardShown' | 'selectedCellIndex' | 'questionState'> | null
): boolean {
  if (!cp || !cp.showMiniBoard || !cp.isBoardShown) return false;
  const hasSelectedCell = cp.selectedCellIndex !== null && cp.selectedCellIndex !== undefined;
  if (hasSelectedCell && (cp.questionState === 'SHOWING_QUESTION' || cp.questionState === 'TIMER_RUNNING')) {
    return false;
  }
  return true;
}

/**
 * Whether the Chinh Phuc cell selection announcement notice should appear on the overlay.
 * Shown as soon as a cell is selected and kept visible until the question is revealed.
 */
export function shouldShowChinhPhucSelectionNotice(
  cp?: Pick<ChinhPhucState, 'isBoardShown' | 'selectedCellIndex' | 'questionState'> | null
): boolean {
  if (!cp || !cp.isBoardShown) return false;
  const hasSelectedCell = cp.selectedCellIndex !== null && cp.selectedCellIndex !== undefined;
  return hasSelectedCell && cp.questionState === 'IDLE';
}

/**
 * Format the exact Vietnamese selection notice for Chinh Phuc overlay.
 */
export function formatChinhPhucSelectionNotice(
  playerName: string,
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | undefined,
  points?: number
): string {
  const safeName = (playerName || '').trim() || 'Thí sinh';
  if (difficulty === 'MEDIUM') {
    return `${safeName} lựa chọn câu hỏi Trung bình ${points ?? 20} điểm`;
  }
  if (difficulty === 'HARD') {
    return `${safeName} lựa chọn câu hỏi Khó ${points ?? 30} điểm`;
  }
  return `${safeName} lựa chọn câu hỏi Dễ ${points ?? 10} điểm`;
}
