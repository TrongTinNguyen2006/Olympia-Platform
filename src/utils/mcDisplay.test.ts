import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatMCDuration,
  getMCCHPhuPlayerStatus,
  getMCHeaderMeta,
  getMCMaTranKepVisibility,
  getMCObstacleClassification,
  getMCPlayerDisplayScore,
  getMCQuestionInfo,
  getMCRoundLabel,
  getMCVcnvRowIds,
  getTangTocSubmissionRanks,
  isMCDauTriBonusQuestionRevealed,
  isTangTocHintRevealed,
} from './mcDisplay.js';

const mockQuestions: any = {
  khoi_dong: {
    cau_hoi: [
      { id: 'kd1', noi_dung: 'Thủ đô của Việt Nam là gì?', dap_an_dung: 'Hà Nội', chu_thich: '  ' },
      { id: 'kd2', noi_dung: 'Sông nào dài nhất Việt Nam?', dap_an_dung: 'Sông Đồng Nai', chu_thich: 'Tính trong lãnh thổ' },
    ],
  },
  vuot_chuong_ngai_vat: {
    tu_khoa_chinh: 'HÀ NỘI',
    hang_ngang: [
      { id: 1, cau_hoi: 'Từ nào còn thiếu?', dap_an: 'HỌC SINH' },
      { id: 2, cau_hoi: 'Câu 2?', dap_an: 'TRƯỜNG' },
    ],
  },
  tang_toc: {
    cau_hoi: [
      { id: 'tt1', noi_dung: 'Đây là sơ đồ thiết bị an toàn nào?', dap_an_dung: 'CỘT THU LÔI' },
    ],
    cai_tien_cau_hoi: [
      { id: 'ttc1', noi_dung: 'Đây là nhà khoa học nào?', dap_an_dung: 'Einstein', loai_cau_hoi: 3, goi_y: [] },
    ],
  },
  ve_dich: {
    cau_hoi: [
      { id: 'vd1', muc_diem: 20, noi_dung: 'Câu thơ của Tạ Hữu Yên nói về nơi nào?', dap_an_dung: 'Lăng Bác', linh_vuc: 'Văn học', chu_thich: 'Không có chú thích' },
    ],
  },
  cau_hoi_phu: {
    cau_hoi: [
      { id: 'cp1', noi_dung: 'Câu phụ số 1?', dap_an_dung: 'Đáp án 1' },
    ],
  },
  ma_tran_kep: {
    cau_hoi: [
      { id: 1, noi_dung: 'MTK 1', dap_an_1: 'A1', dap_an_2: 'B1' },
      { id: 2, noi_dung: 'MTK 2', dap_an_1: 'A2', dap_an_2: 'B2' },
      { id: 3, noi_dung: 'MTK 3', dap_an_1: 'A3', dap_an_2: 'B3' },
    ],
  },
  dau_tri: {
    cau_hoi: [
      { id: 1, noi_dung: 'DT 1', dap_an_dung: 'Ans 1' },
      { id: 2, noi_dung: 'DT 2', dap_an_dung: 'Ans 2' },
    ],
  },
};

test('getMCRoundLabel returns clean Vietnamese labels and honors custom names', () => {
  assert.equal(getMCRoundLabel('TANG_TOC'), 'Tăng tốc');
  assert.equal(getMCRoundLabel('KHOI_DONG'), 'Khởi động');
  assert.equal(getMCRoundLabel('VCNV'), 'VCNV');
  assert.equal(getMCRoundLabel('TANG_TOC', 'Siêu tốc độ'), 'Siêu tốc độ');
});

test('KHOI_DONG hides question until both isConfirmed and isStarted are true', () => {
  const hiddenConfirmed = getMCQuestionInfo(
    'KHOI_DONG',
    {
      khoi_dong: {
        subRound: 'INDIVIDUAL',
        isConfirmed: true,
        isStarted: false,
        currentPlayerIndex: 0,
        currentQuestionIndex: 1,
      } as any,
    },
    mockQuestions
  );
  assert.equal(hiddenConfirmed.isEmpty, true);
  assert.equal(hiddenConfirmed.answer, '—');
  assert.equal(hiddenConfirmed.question.includes('Sông'), false);

  const visible = getMCQuestionInfo(
    'KHOI_DONG',
    {
      khoi_dong: {
        subRound: 'INDIVIDUAL',
        isConfirmed: true,
        isStarted: true,
        currentPlayerIndex: 0,
        currentQuestionIndex: 1,
        individualScoringMode: 'TRADITIONAL',
      } as any,
    },
    mockQuestions
  );
  assert.equal(visible.question, 'Sông nào dài nhất Việt Nam?');
  assert.equal(visible.answer, 'Sông Đồng Nai');
  assert.equal(visible.label, 'TS1 · Câu 2');
  assert.equal(visible.extra, 'Tính trong lãnh thổ');
  assert.equal(visible.question.includes('['), false);
});

test('VCNV hides question until showRows is true and does not duplicate tu_khoa_chinh', () => {
  const hidden = getMCQuestionInfo(
    'VCNV',
    { vcnv: { showRows: false, selectedRow: 1, cnvSolved: false, rows: {} } as any },
    mockQuestions
  );
  assert.equal(hidden.isEmpty, true);
  assert.equal(hidden.answer, '—');

  const visible = getMCQuestionInfo(
    'VCNV',
    { vcnv: { showRows: true, selectedRow: 1, cnvSolved: false, rows: {} } as any },
    mockQuestions
  );
  assert.equal(visible.question, 'Từ nào còn thiếu?');
  assert.equal(visible.answer, 'HỌC SINH');
  assert.equal(visible.label, 'Hàng 1');
  assert.equal(visible.extra, undefined);
});

test('TANG_TOC hides question when currentQuestionIndex is undefined or -1', () => {
  const hidden = getMCQuestionInfo(
    'TANG_TOC',
    { tang_toc: { mode: 'TRADITIONAL' } as any },
    mockQuestions
  );
  assert.equal(hidden.isEmpty, true);
  assert.equal(hidden.answer, '—');

  const hiddenNeg = getMCQuestionInfo(
    'TANG_TOC',
    { tang_toc: { mode: 'IMPROVED', currentQuestionIndex: -1 } as any },
    mockQuestions
  );
  assert.equal(hiddenNeg.isEmpty, true);

  const visible = getMCQuestionInfo(
    'TANG_TOC',
    { tang_toc: { mode: 'TRADITIONAL', currentQuestionIndex: 0 } as any },
    mockQuestions
  );
  assert.equal(visible.question, 'Đây là sơ đồ thiết bị an toàn nào?');
  assert.equal(visible.answer, 'CỘT THU LÔI');
  assert.equal(visible.label, 'Câu 1');
});

test('isTangTocHintRevealed matches viewer reveal logic strictly', () => {
  assert.equal(isTangTocHintRevealed(0, 0, false, false), false);
  assert.equal(isTangTocHintRevealed(0, 0, true, false), true);
  assert.equal(isTangTocHintRevealed(1, 0, true, false), false);
  assert.equal(isTangTocHintRevealed(1, 1, false, false), true);
  assert.equal(isTangTocHintRevealed(2, 0, false, true), true);
});

test('VE_DICH hides question until packageConfirmed and currentQuestionConfirmed are both true', () => {
  const unconfirmedPkg = getMCQuestionInfo(
    'VE_DICH',
    {
      ve_dich: {
        currentPlayerIndex: 0,
        turns: {
          1: {
            packageConfirmed: false,
            currentQuestionConfirmed: false,
            currentQuestionIndex: 0,
            chosenPackage: [{ points: 20, questionId: 'vd1' }],
          },
        },
      } as any,
    },
    mockQuestions
  );
  assert.equal(unconfirmedPkg.isEmpty, true);
  assert.equal(unconfirmedPkg.answer, '—');

  const unconfirmedQ = getMCQuestionInfo(
    'VE_DICH',
    {
      ve_dich: {
        currentPlayerIndex: 0,
        turns: {
          1: {
            packageConfirmed: true,
            currentQuestionConfirmed: false,
            currentQuestionIndex: 0,
            chosenPackage: [{ points: 20, questionId: 'vd1' }],
          },
        },
      } as any,
    },
    mockQuestions
  );
  assert.equal(unconfirmedQ.isEmpty, true);
  assert.equal(unconfirmedQ.answer, '—');

  const visible = getMCQuestionInfo(
    'VE_DICH',
    {
      ve_dich: {
        currentPlayerIndex: 0,
        turns: {
          1: {
            packageConfirmed: true,
            currentQuestionConfirmed: true,
            currentQuestionIndex: 0,
            chosenPackage: [{ points: 20, questionId: 'vd1' }],
            starUsed: true,
            claimBuzzerPlayer: 2,
          },
        },
      } as any,
    },
    mockQuestions
  );
  assert.equal(visible.question, 'Câu thơ của Tạ Hữu Yên nói về nơi nào?');
  assert.equal(visible.label, 'TS1 · Câu 1 · 20đ');
  assert.equal(visible.extra, 'Văn học');
});

test('CH_PHU hides question until confirmedPlayers is non-empty and questionRevealed is true', () => {
  const unconfirmed = getMCQuestionInfo(
    'CH_PHU',
    {
      cau_hoi_phu: { currentQuestionIndex: 0, confirmedPlayers: [], questionRevealed: true } as any,
    },
    mockQuestions
  );
  assert.equal(unconfirmed.isEmpty, true);
  assert.equal(unconfirmed.answer, '—');

  const unrevealed = getMCQuestionInfo(
    'CH_PHU',
    {
      cau_hoi_phu: { currentQuestionIndex: 0, confirmedPlayers: [1, 2], questionRevealed: false } as any,
      buzzerState: 'BUZZED',
      buzzedPlayer: 3,
      isTimerRunning: false,
    },
    mockQuestions
  );
  assert.equal(unrevealed.isEmpty, true);
  assert.equal(unrevealed.answer, '—');
  assert.equal(unrevealed.foulText, 'Bàn 3 bấm trước khi tính giờ');

  const revealed = getMCQuestionInfo(
    'CH_PHU',
    {
      cau_hoi_phu: { currentQuestionIndex: 0, confirmedPlayers: [1, 2], questionRevealed: true } as any,
    },
    mockQuestions
  );
  assert.equal(revealed.question, 'Câu phụ số 1?');
  assert.equal(revealed.answer, 'Đáp án 1');
});

test('getTangTocSubmissionRanks computes 1-based fastest order', () => {
  const ranks = getTangTocSubmissionRanks([
    { playerPosition: 3, answer: 'C', timestamp: 9.2 },
    { playerPosition: 1, answer: 'A', timestamp: 4.1 },
    { playerPosition: 2, answer: 'B', timestamp: 6.5 },
  ]);
  assert.deepEqual(ranks, { 1: 1, 2: 2, 3: 3 });
});

test('getMCVcnvRowIds respects 4 and 8 row configurations', () => {
  assert.deepEqual(getMCVcnvRowIds({ vcnv: { soHangNgang: 4 } as any }, mockQuestions), [1, 2, 3, 4]);
  assert.deepEqual(getMCVcnvRowIds({ vcnv: { soHangNgang: 8 } as any }, mockQuestions), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('getMCObstacleClassification classifies letters, digits, mixed, and empty text', () => {
  assert.deepEqual(getMCObstacleClassification('HÀ NỘI'), { count: 5, label: 'CHỮ CÁI' });
  assert.deepEqual(getMCObstacleClassification('19 45'), { count: 4, label: 'CHỮ SỐ' });
  assert.deepEqual(getMCObstacleClassification('A1-B'), { count: 4, label: 'KÝ TỰ' });
  assert.deepEqual(getMCObstacleClassification(''), { count: 0, label: 'KÝ TỰ' });
});

test('getMCCHPhuPlayerStatus returns IMPROVED and SHOOTOUT score dots state accurately', () => {
  const improved = getMCCHPhuPlayerStatus(2, {
    cau_hoi_phu: {
      ruleMode: 'IMPROVED',
      confirmedPlayers: [1, 2],
      scores: { 1: 1, 2: 3 },
      totalTime: { 1: 5.2, 2: 9.75 },
      foulPlayers: [],
      incorrectPlayers: [],
      buzzedPlayer: null,
      winnerPosition: 2,
      currentQuestionIndex: 4,
    } as any,
  });
  assert.equal(improved.isConfirmed, true);
  assert.equal(improved.ruleMode, 'IMPROVED');
  assert.equal(improved.score, 3);
  assert.equal(improved.totalTime, 9.75);
  assert.equal(improved.isWinner, true);
  assert.equal(improved.statusLabel, 'Thắng');

  const shootoutActive = getMCCHPhuPlayerStatus(1, {
    cau_hoi_phu: {
      ruleMode: 'SHOOTOUT',
      confirmedPlayers: [1, 3],
      currentTurnPlayer: 1,
      history: { 1: [true, false, true], 3: [true, true] },
      foulPlayers: [],
      incorrectPlayers: [],
      buzzedPlayer: null,
      currentQuestionIndex: 5,
    } as any,
  });
  assert.equal(shootoutActive.isConfirmed, true);
  assert.equal(shootoutActive.ruleMode, 'SHOOTOUT');
  assert.deepEqual(shootoutActive.history, [true, false, true]);
  assert.equal(shootoutActive.isCurrentTurn, true);
  assert.equal(shootoutActive.statusLabel, 'Đang thi');
});

test('getMCPlayerDisplayScore handles Jeopardy separate mode and Ma trận kép scores', () => {
  const state: any = {
    players: { 1: { score: 120 }, 2: { score: 80 } },
    jeopardy: { scoringMode: 'SEPARATE', separateScores: { 1: 400, 2: 200 } },
    ma_tran_kep: { playerStates: { 1: { score: 90 }, 2: { score: 60 } } },
  };
  assert.equal(getMCPlayerDisplayScore('JEOPARDY', 1, state), 400);
  assert.equal(
    getMCPlayerDisplayScore('JEOPARDY', 1, { ...state, jeopardy: { scoringMode: 'COMBINED', separateScores: { 1: 400 } } }),
    120
  );
  assert.equal(getMCPlayerDisplayScore('MA_TRAN_KEP', 1, state), 90);
  assert.equal(getMCPlayerDisplayScore('CHINH_PHUC', 2, state), 80);
});

test('getMCMaTranKepVisibility gates questions by status and maxReachedQuestionIndex', () => {
  const ready = getMCMaTranKepVisibility({ ma_tran_kep: { status: 'READY', playerStates: {} } as any }, mockQuestions);
  assert.equal(ready.isActiveOrDone, false);
  assert.equal(ready.visibleQuestions.length, 0);

  const running = getMCMaTranKepVisibility(
    {
      ma_tran_kep: {
        status: 'RUNNING',
        playerStates: { 1: { currentQuestionIndex: 0 }, 2: { currentQuestionIndex: 1 } },
      } as any,
    },
    mockQuestions
  );
  assert.equal(running.isActiveOrDone, true);
  assert.equal(running.visibleQuestions.length, 2);

  const ended = getMCMaTranKepVisibility({ ma_tran_kep: { status: 'ENDED', playerStates: {} } as any }, mockQuestions);
  assert.equal(ended.isFinished, true);
  assert.equal(ended.visibleQuestions.length, 3);
});

test('isMCDauTriBonusQuestionRevealed gates bonus questions strictly', () => {
  const dt = { stage: 'BONUS_QUESTION' as const, currentBonusQuestionIndex: 1, isBonusQuestionRevealed: false };
  assert.equal(isMCDauTriBonusQuestionRevealed(dt, 0), true);
  assert.equal(isMCDauTriBonusQuestionRevealed(dt, 1), false);
  assert.equal(isMCDauTriBonusQuestionRevealed(dt, 2), false);
  assert.equal(isMCDauTriBonusQuestionRevealed({ ...dt, isBonusQuestionRevealed: true }, 1), true);
  assert.equal(isMCDauTriBonusQuestionRevealed({ ...dt, stage: 'BONUS_THEME' }, 0), false);
});

test('getMCHeaderMeta formats timer and labels cleanly across rounds', () => {
  assert.equal(formatMCDuration(185), '3:05');
  assert.deepEqual(
    getMCHeaderMeta('CH_PHU', { cau_hoi_phu: { ruleMode: 'IMPROVED', currentQuestionIndex: 2, maxQuestions: 15 } as any }, mockQuestions),
    { label: 'Cải tiến · Câu 3/15', timerText: undefined }
  );
  assert.deepEqual(
    getMCHeaderMeta('CH_PHU', { cau_hoi_phu: { ruleMode: 'SHOOTOUT', stage: 'SUDDEN_DEATH', currentQuestionIndex: 7 } as any }, mockQuestions),
    { label: 'Luân lưu · Đột tử', timerText: undefined }
  );
  assert.deepEqual(
    getMCHeaderMeta('MA_TRAN_KEP', { ma_tran_kep: { status: 'RUNNING', timerSecondsLeft: 25 } as any }, mockQuestions),
    { label: 'Đang thi', timerText: '0:25', timerUrgent: true }
  );
  assert.deepEqual(
    getMCHeaderMeta(
      'DAU_TRI',
      { dau_tri: { status: 'PLAYING', endRule: 'TIME_LIMIT', currentMainQuestionIndex: 0, overallSecondsLeft: 120, stage: 'MAIN_QUESTION' } as any },
      mockQuestions
    ),
    { label: 'Câu 1/2', timerText: '2:00', timerUrgent: true }
  );
});
