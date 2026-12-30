import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isMediaPlayingForRound,
  shouldPauseAudioOnTimerStop,
  shouldResetVideoOnTimerStart,
  resolveDisplayedRound,
  toggleRoundDisplayState,
  isRoundInterfaceDisplayed,
  shouldShowOverlayFullscreenBackdrop,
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

test('shouldShowOverlayFullscreenBackdrop gates VCNV on showRows/timer/showAnswers', () => {
  // Just toggled "Hiển thị giao diện" -> showRows false => no backdrop
  assert.equal(
    shouldShowOverlayFullscreenBackdrop(
      { isTimerRunning: false, vcnv: { showRows: false, selectedRow: null, rows: {} } },
      'VCNV'
    ),
    false
  );
  // Pressed "Hiện hàng ngang" -> backdrop visible
  assert.equal(
    shouldShowOverlayFullscreenBackdrop(
      { isTimerRunning: false, vcnv: { showRows: true, selectedRow: null, rows: {} } },
      'VCNV'
    ),
    true
  );
  // Timer running -> backdrop hides to show camera
  assert.equal(
    shouldShowOverlayFullscreenBackdrop(
      { isTimerRunning: true, vcnv: { showRows: true, selectedRow: 1, rows: { 1: { showAnswers: false } } } },
      'VCNV'
    ),
    false
  );
  // Showing answers -> backdrop visible even if showRows is false or timer flag still true
  assert.equal(
    shouldShowOverlayFullscreenBackdrop(
      { isTimerRunning: true, vcnv: { showRows: false, selectedRow: 2, rows: { 2: { showAnswers: true } } } },
      'VCNV'
    ),
    true
  );
});

test('shouldShowOverlayFullscreenBackdrop gates Tang Toc on question selection', () => {
  // Just toggled "Hiển thị giao diện" with no question selected => no backdrop
  assert.equal(
    shouldShowOverlayFullscreenBackdrop(
      { tang_toc: { currentQuestionIndex: -1 } },
      'TANG_TOC'
    ),
    false
  );
  assert.equal(
    shouldShowOverlayFullscreenBackdrop(
      { tang_toc: { currentQuestionIndex: null } },
      'TANG_TOC'
    ),
    false
  );
  // Question selected (index 0+) => backdrop visible
  assert.equal(
    shouldShowOverlayFullscreenBackdrop(
      { tang_toc: { currentQuestionIndex: 0 } },
      'TANG_TOC'
    ),
    true
  );
  assert.equal(
    shouldShowOverlayFullscreenBackdrop(
      { tang_toc: { currentQuestionIndex: 3 } },
      'TANG_TOC'
    ),
    true
  );
  // Other rounds never use fullscreen backdrop
  assert.equal(shouldShowOverlayFullscreenBackdrop({ isTimerRunning: false }, 'KHOI_DONG'), false);
  assert.equal(shouldShowOverlayFullscreenBackdrop({ isTimerRunning: false }, 'VE_DICH'), false);
  assert.equal(shouldShowOverlayFullscreenBackdrop({ isTimerRunning: false }, 'WAITING'), false);
});

