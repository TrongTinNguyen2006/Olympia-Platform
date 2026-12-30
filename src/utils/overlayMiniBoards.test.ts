import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isJeopardyBoardFinished,
  shouldShowJeopardyMiniBoardOverlay,
  shouldShowJeopardyClueOverlay,
  shouldShowChinhPhucMiniBoardOverlay,
  shouldShowChinhPhucSelectionNotice,
  formatChinhPhucSelectionNotice,
} from './overlayMiniBoards';

const makeCats = (answeredFlags: boolean[][]) =>
  answeredFlags.map((row, cIdx) => ({
    title: `Cat ${cIdx + 1}`,
    clues: row.map((isAnswered, kIdx) => ({
      id: `c${cIdx}_q${kIdx}`,
      categoryIndex: cIdx,
      clueIndex: kIdx,
      points: (kIdx + 1) * 10,
      question: 'Q',
      dap_an_dung: 'A',
      isAnswered,
    })),
  }));

test('isJeopardyBoardFinished detects when all clues are answered', () => {
  assert.equal(isJeopardyBoardFinished({ categories: [] }), false);
  assert.equal(isJeopardyBoardFinished({ categories: makeCats([[false, true]]) }), false);
  assert.equal(isJeopardyBoardFinished({ categories: makeCats([[true, true], [true, true]]) }), true);
});

test('Jeopardy mini-board toggles around active clue and hides when round finishes', () => {
  const openCats = makeCats([[false, true], [false, false]]);
  const doneCats = makeCats([[true, true], [true, true]]);

  // Disabled
  assert.equal(
    shouldShowJeopardyMiniBoardOverlay({
      showMiniBoard: false,
      selectedClue: null,
      clueStage: 'CLOSED',
      categories: openCats,
    }),
    false
  );

  // Enabled, no clue selected -> shows mini-board
  assert.equal(
    shouldShowJeopardyMiniBoardOverlay({
      showMiniBoard: true,
      selectedClue: null,
      clueStage: 'CLOSED',
      categories: openCats,
    }),
    true
  );

  // Enabled, clue reading/open -> hides mini-board, shows clue box
  for (const stage of ['READING', 'OPEN'] as const) {
    const jp = {
      showMiniBoard: true,
      selectedClue: { categoryIndex: 0, clueIndex: 0 },
      clueStage: stage,
      categories: openCats,
    };
    assert.equal(shouldShowJeopardyMiniBoardOverlay(jp), false);
    assert.equal(shouldShowJeopardyClueOverlay(jp), true);
  }

  // Enabled, clue finished -> mini-board reappears immediately, clue box hides
  const finishedJp = {
    showMiniBoard: true,
    selectedClue: { categoryIndex: 0, clueIndex: 0 },
    clueStage: 'FINISHED' as const,
    categories: openCats,
  };
  assert.equal(shouldShowJeopardyMiniBoardOverlay(finishedJp), true);
  assert.equal(shouldShowJeopardyClueOverlay(finishedJp), false);

  // Disabled, clue finished -> clue box still shown until manually closed
  const disabledFinishedJp = {
    showMiniBoard: false,
    selectedClue: { categoryIndex: 0, clueIndex: 0 },
    clueStage: 'FINISHED' as const,
    categories: openCats,
  };
  assert.equal(shouldShowJeopardyMiniBoardOverlay(disabledFinishedJp), false);
  assert.equal(shouldShowJeopardyClueOverlay(disabledFinishedJp), true);

  // All clues answered -> mini-board hides
  assert.equal(
    shouldShowJeopardyMiniBoardOverlay({
      showMiniBoard: true,
      selectedClue: null,
      clueStage: 'CLOSED',
      categories: doneCats,
    }),
    false
  );
});

test('Chinh Phuc mini-board and selection notice behave correctly across cell lifecycle', () => {
  // Mini-board off
  assert.equal(
    shouldShowChinhPhucMiniBoardOverlay({
      showMiniBoard: false,
      isBoardShown: true,
      selectedCellIndex: null,
      questionState: 'IDLE',
    }),
    false
  );

  // Mini-board on, no cell selected
  assert.equal(
    shouldShowChinhPhucMiniBoardOverlay({
      showMiniBoard: true,
      isBoardShown: true,
      selectedCellIndex: null,
      questionState: 'IDLE',
    }),
    true
  );

  // Cell selected, question not yet shown -> mini-board stays visible AND notice shows
  const selectedIdle = {
    showMiniBoard: true,
    isBoardShown: true,
    selectedCellIndex: 4,
    questionState: 'IDLE' as const,
  };
  assert.equal(shouldShowChinhPhucMiniBoardOverlay(selectedIdle), true);
  assert.equal(shouldShowChinhPhucSelectionNotice(selectedIdle), true);

  // Question shown or timer running -> both mini-board and notice hide
  for (const state of ['SHOWING_QUESTION', 'TIMER_RUNNING'] as const) {
    const active = {
      showMiniBoard: true,
      isBoardShown: true,
      selectedCellIndex: 4,
      questionState: state,
    };
    assert.equal(shouldShowChinhPhucMiniBoardOverlay(active), false);
    assert.equal(shouldShowChinhPhucSelectionNotice(active), false);
  }

  // After grading -> mini-board reappears, notice stays hidden
  for (const state of ['ANSWERED_CORRECT', 'ANSWERED_INCORRECT'] as const) {
    const graded = {
      showMiniBoard: true,
      isBoardShown: true,
      selectedCellIndex: 4,
      questionState: state,
    };
    assert.equal(shouldShowChinhPhucMiniBoardOverlay(graded), true);
    assert.equal(shouldShowChinhPhucSelectionNotice(graded), false);
  }
});

test('formatChinhPhucSelectionNotice produces exact Vietnamese strings', () => {
  assert.equal(
    formatChinhPhucSelectionNotice('Trọng Tín', 'EASY', 10),
    'Trọng Tín lựa chọn câu hỏi Dễ 10 điểm'
  );
  assert.equal(
    formatChinhPhucSelectionNotice('Lan Anh', 'MEDIUM', 20),
    'Lan Anh lựa chọn câu hỏi Trung bình 20 điểm'
  );
  assert.equal(
    formatChinhPhucSelectionNotice('Minh Quân', 'HARD', 30),
    'Minh Quân lựa chọn câu hỏi Khó 30 điểm'
  );
  assert.equal(
    formatChinhPhucSelectionNotice('', 'HARD'),
    'Thí sinh lựa chọn câu hỏi Khó 30 điểm'
  );
});
