import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enqueueControllerToast,
  dismissControllerToast,
  markToastHovered,
  getActiveBuzzedPositions,
  MAX_CONTROLLER_TOASTS,
  TOAST_DEFAULT_DURATION_MS,
  TOAST_HOVER_DURATION_MS,
} from './toastQueue.ts';

test('enqueueControllerToast enforces FIFO cap of 3', () => {
  let q = enqueueControllerToast([], { id: '1', type: 'INFO', title: 'T1', message: 'm1' });
  q = enqueueControllerToast(q, { id: '2', type: 'BUZZ', title: 'T2', message: 'm2' });
  q = enqueueControllerToast(q, { id: '3', type: 'SCORE_UP', title: 'T3', message: 'm3' });
  assert.equal(q.length, MAX_CONTROLLER_TOASTS);
  assert.deepEqual(q.map((t) => t.id), ['1', '2', '3']);

  q = enqueueControllerToast(q, { id: '4', type: 'ERROR', title: 'T4', message: 'm4' });
  assert.equal(q.length, 3);
  assert.deepEqual(q.map((t) => t.id), ['2', '3', '4']);
  assert.equal(q[2].durationMs, TOAST_DEFAULT_DURATION_MS);
});

test('markToastHovered switches duration to 3s once and increments timerKey', () => {
  const q = enqueueControllerToast([], { id: 'a', type: 'BUZZ', title: 'Buzz', message: 'An' });
  const hovered = markToastHovered(q, 'a');
  assert.equal(hovered[0].isHovered, true);
  assert.equal(hovered[0].durationMs, TOAST_HOVER_DURATION_MS);
  assert.equal(hovered[0].timerKey, 1);

  // Calling again does not reset timerKey
  const hoveredAgain = markToastHovered(hovered, 'a');
  assert.equal(hoveredAgain[0].timerKey, 1);
});

test('dismissControllerToast removes target toast only', () => {
  let q = enqueueControllerToast([], { id: '1', type: 'CONNECT', title: 'Join', message: 'A' });
  q = enqueueControllerToast(q, { id: '2', type: 'DISCONNECT', title: 'Leave', message: 'B' });
  const after = dismissControllerToast(q, '1');
  assert.deepEqual(after.map((t) => t.id), ['2']);
});

test('getActiveBuzzedPositions deduplicates across main and round-specific fields', () => {
  const state: any = {
    currentRound: 'DAU_TRI',
    buzzerState: 'BUZZED',
    buzzedPlayer: 2,
    dau_tri: { buzzedPlayer: 2 },
  };
  assert.deepEqual(getActiveBuzzedPositions(state), [2]);

  const vcnvState: any = {
    currentRound: 'VCNV',
    buzzerState: 'IDLE',
    buzzedPlayer: null,
    vcnv: { cnvBuzzedPlayers: [{ position: 3, timestamp: 10 }, { position: 1, timestamp: 20 }] },
  };
  assert.deepEqual(getActiveBuzzedPositions(vcnvState), [3, 1]);
});
