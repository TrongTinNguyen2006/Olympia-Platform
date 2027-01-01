import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OMH_AUCTION_BID_STEP,
  OMH_AUCTION_MIN_BID,
  OMH_TRAD_DEFAULT_REWARD,
  calculateOmhWrongCnvPenalty,
  canPlayerBidOmh,
  createInitialOmhState,
  getNextOmhBidAmount,
  sanitizeMatchQuestionsForPublic,
  sanitizeMatchStateForPublic,
} from './vcnvOmh.js';

test('createInitialOmhState initializes defaults for Traditional and Auction modes', () => {
  const trad = createInitialOmhState('TRADITIONAL');
  assert.equal(trad.ruleMode, 'TRADITIONAL');
  assert.equal(trad.phase, 'IDLE');
  assert.equal(trad.isOverlayVisible, false);
  assert.equal(trad.contentVisible, false);
  assert.equal(trad.traditionalRewardPoints, OMH_TRAD_DEFAULT_REWARD);
  assert.equal(trad.minBid, OMH_AUCTION_MIN_BID);
  assert.equal(trad.bidStep, OMH_AUCTION_BID_STEP);

  const auction = createInitialOmhState('AUCTION');
  assert.equal(auction.ruleMode, 'AUCTION');
  assert.equal(auction.isOverlayVisible, false);
  assert.equal(auction.contentVisible, false);
  assert.equal(auction.currentHighestBid, 0);
  assert.equal(auction.highestBidder, null);
});

test('getNextOmhBidAmount starts at 10 and increments by 5', () => {
  assert.equal(getNextOmhBidAmount(0), 10);
  assert.equal(getNextOmhBidAmount(10), 15);
  assert.equal(getNextOmhBidAmount(15), 20);
  assert.equal(getNextOmhBidAmount(55), 60);
});

test('canPlayerBidOmh enforces score >= 10, max <= score, 1s cooldown, phase, and elimination', () => {
  const now = 10_000;

  assert.equal(
    canPlayerBidOmh({
      phase: 'AUCTION_BIDDING',
      playerScore: 5,
      currentHighestBid: 0,
      nowMs: now,
    }).allowed,
    false
  );

  const first = canPlayerBidOmh({
    phase: 'AUCTION_BIDDING',
    playerScore: 10,
    currentHighestBid: 0,
    nowMs: now,
  });
  assert.equal(first.allowed, true);
  assert.equal(first.nextBid, 10);

  const cooldownBlocked = canPlayerBidOmh({
    phase: 'AUCTION_BIDDING',
    playerScore: 50,
    currentHighestBid: 10,
    cooldownUntilMs: now + 600,
    nowMs: now,
  });
  assert.equal(cooldownBlocked.allowed, false);
  assert.equal(cooldownBlocked.cooldownLeftMs, 600);

  const afterCooldown = canPlayerBidOmh({
    phase: 'AUCTION_BIDDING',
    playerScore: 50,
    currentHighestBid: 10,
    cooldownUntilMs: now - 10,
    nowMs: now,
  });
  assert.equal(afterCooldown.allowed, true);
  assert.equal(afterCooldown.nextBid, 15);

  assert.equal(
    canPlayerBidOmh({
      phase: 'AUCTION_BIDDING',
      playerScore: 15,
      currentHighestBid: 15,
      nowMs: now,
    }).allowed,
    false
  );

  assert.equal(
    canPlayerBidOmh({
      phase: 'AUCTION_BIDDING',
      playerScore: 80,
      currentHighestBid: 10,
      isBlockedFromCnv: true,
      nowMs: now,
    }).allowed,
    false
  );

  const serverAhead = canPlayerBidOmh({
    phase: 'AUCTION_BIDDING',
    playerScore: 50,
    currentHighestBid: 10,
    cooldownUntilMs: now + 6000 + 800,
    nowMs: now,
    serverOffsetMs: 6000,
  });
  assert.equal(serverAhead.allowed, false);
  assert.equal(serverAhead.cooldownLeftMs, 800);

  const serverBehindExpired = canPlayerBidOmh({
    phase: 'AUCTION_BIDDING',
    playerScore: 50,
    currentHighestBid: 10,
    cooldownUntilMs: now - 6000 - 50,
    nowMs: now,
    serverOffsetMs: -6000,
  });
  assert.equal(serverBehindExpired.allowed, true);
  assert.equal(serverBehindExpired.cooldownLeftMs, 0);

  assert.equal(
    canPlayerBidOmh({
      phase: 'IDLE',
      playerScore: 80,
      currentHighestBid: 0,
      nowMs: now,
    }).allowed,
    false
  );
});

test('calculateOmhWrongCnvPenalty halves positive score rounded down to multiple of 5', () => {
  assert.equal(calculateOmhWrongCnvPenalty(100), 50);
  assert.equal(calculateOmhWrongCnvPenalty(75), 35);
  assert.equal(calculateOmhWrongCnvPenalty(35), 15);
  assert.equal(calculateOmhWrongCnvPenalty(25), 10);
  assert.equal(calculateOmhWrongCnvPenalty(10), 5);
  assert.equal(calculateOmhWrongCnvPenalty(5), 0);
  assert.equal(calculateOmhWrongCnvPenalty(1), 0);
  assert.equal(calculateOmhWrongCnvPenalty(0), 0);
  assert.equal(calculateOmhWrongCnvPenalty(-20), 0);
});

test('sanitizeMatchStateForPublic and sanitizeMatchQuestionsForPublic strip secret OMH content and answers', () => {
  const mockState: any = {
    vcnv: {
      showRows: true,
      omh: {
        ...createInitialOmhState('TRADITIONAL'),
        phase: 'TRAD_ANSWERING',
        secretContent: 'Câu hỏi mật OMH',
        answer: 'ĐÁP ÁN MẬT',
      },
    },
  };
  const pubState = sanitizeMatchStateForPublic(mockState, 123456789);
  assert.equal(pubState.vcnv.omh?.secretContent, undefined);
  assert.equal(pubState.vcnv.omh?.answer, undefined);
  assert.equal(pubState.vcnv.omh?.serverNow, 123456789);
  assert.equal(mockState.vcnv.omh.secretContent, 'Câu hỏi mật OMH');
  assert.equal(mockState.vcnv.omh.answer, 'ĐÁP ÁN MẬT');

  const mockQuestions: any = {
    vuot_chuong_ngai_vat: {
      id: 'CNV_1',
      tu_khoa_chinh: 'TEST',
      anh_goc_url: '',
      o_mao_hiem: 'Bí mật CNV 1',
      hang_ngang: [],
    },
    vcnv_list: [
      { id: 'CNV_1', tu_khoa_chinh: 'TEST', anh_goc_url: '', o_mao_hiem: 'Bí mật CNV 1', hang_ngang: [] },
      { id: 'CNV_2', tu_khoa_chinh: 'TWO', anh_goc_url: '', o_mao_hiem: 'Bí mật CNV 2', hang_ngang: [] },
    ],
  };
  const pubQuestions = sanitizeMatchQuestionsForPublic(mockQuestions);
  assert.equal(pubQuestions.vuot_chuong_ngai_vat.o_mao_hiem, undefined);
  assert.equal(pubQuestions.vcnv_list[0].o_mao_hiem, undefined);
  assert.equal(pubQuestions.vcnv_list[1].o_mao_hiem, undefined);
  assert.equal(mockQuestions.vuot_chuong_ngai_vat.o_mao_hiem, 'Bí mật CNV 1');
});
