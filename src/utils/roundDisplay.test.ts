import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isMediaPlayingForRound,
  shouldPauseAudioOnTimerStop,
  shouldResetVideoOnTimerStart,
  resolveDisplayedRound,
  toggleRoundDisplayState,
  isRoundInterfaceDisplayed,
} from './roundDisplay';

test('VCNV media only plays when mediaControlPlaying is true, ignoring timer', () => {
  assert.equal(
    isMediaPlayingForRound({ round: 'VCNV', mediaControlPlaying: false, isTimerRunning: true }),
    false
  );
  assert.equal(
    isMediaPlayingForRound({ round: 'VCNV', mediaControlPlaying: false, isTimerRunning: false }),
    false
  );
  assert.equal(
    isMediaPlayingForRound({ round: 'VCNV', mediaControlPlaying: true, isTimerRunning: false }),
    true
  );
  assert.equal(
    isMediaPlayingForRound({ round: 'VCNV', mediaControlPlaying: true, isTimerRunning: true }),
    true
  );
});

test('non-VCNV rounds preserve existing media playback rules', () => {
  assert.equal(
    isMediaPlayingForRound({ round: 'TANG_TOC', mediaControlPlaying: false, isTimerRunning: true }),
    true
  );
  assert.equal(
    isMediaPlayingForRound({ round: 'TANG_TOC', mediaControlPlaying: false, isTimerRunning: false }),
    false
  );
  assert.equal(
    isMediaPlayingForRound({ round: 'KHOI_DONG', mediaControlPlaying: false, isTimerRunning: false }),
    true
  );
  assert.equal(
    isMediaPlayingForRound({ round: undefined, mediaControlPlaying: false, isTimerRunning: false }),
    true
  );
});

test('VCNV timer events do not pause audio or reset video', () => {
  assert.equal(shouldPauseAudioOnTimerStop('VCNV'), false);
  assert.equal(shouldPauseAudioOnTimerStop('VE_DICH'), true);
  assert.equal(shouldResetVideoOnTimerStart('VCNV'), false);
  assert.equal(shouldResetVideoOnTimerStart('TANG_TOC'), true);
});

test('round display defaults to WAITING when not explicitly shown', () => {
  assert.equal(resolveDisplayedRound(null), 'WAITING');
  assert.equal(resolveDisplayedRound({ displayedRound: null }), 'WAITING');
  assert.equal(resolveDisplayedRound({ displayedRound: undefined }), 'WAITING');
  assert.equal(resolveDisplayedRound({ displayedRound: 'VCNV' }), 'VCNV');
});

test('toggleRoundDisplayState toggles ON/OFF and switches cleanly between rounds', () => {
  assert.equal(toggleRoundDisplayState(null, 'KHOI_DONG'), 'KHOI_DONG');
  assert.equal(toggleRoundDisplayState('KHOI_DONG', 'KHOI_DONG'), null);
  assert.equal(toggleRoundDisplayState('KHOI_DONG', 'VCNV'), 'VCNV');
  assert.equal(toggleRoundDisplayState('VCNV', 'WAITING'), null);

  assert.equal(isRoundInterfaceDisplayed({ displayedRound: 'VCNV' }, 'VCNV'), true);
  assert.equal(isRoundInterfaceDisplayed({ displayedRound: 'VCNV' }, 'TANG_TOC'), false);
  assert.equal(isRoundInterfaceDisplayed({ displayedRound: null }, 'VCNV'), false);
  assert.equal(isRoundInterfaceDisplayed({ displayedRound: 'WAITING' }, 'WAITING'), false);
});
