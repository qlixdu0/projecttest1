import test from 'node:test';
import assert from 'node:assert/strict';
import { GestureEngine, GESTURES } from '../js/gestures.js';
import { getEEGStateAtTime, getPhaseAtTime } from '../js/eeg-data.js';

function createMockHand({
  scale = 1.0,
  indexDist = 1.0,
  ringDist = 1.0,
  pinkyDist = 1.0,
  palmPos = { x: 0, y: 1.4, z: -0.5 }
} = {}) {
  const lm = Array.from({ length: 21 }, () => ({ ...palmPos }));
  lm[0] = { x: palmPos.x, y: palmPos.y - 0.5 * scale, z: palmPos.z };
  lm[9] = { x: palmPos.x, y: palmPos.y + 0.5 * scale, z: palmPos.z };
  lm[5] = { x: palmPos.x - 0.5 * scale, y: palmPos.y + 0.3 * scale, z: palmPos.z };
  lm[17] = { x: palmPos.x + 0.5 * scale, y: palmPos.y + 0.3 * scale, z: palmPos.z };

  lm[4] = { x: palmPos.x, y: palmPos.y, z: palmPos.z };
  lm[8] = { x: palmPos.x + indexDist * scale, y: palmPos.y, z: palmPos.z };
  lm[16] = { x: palmPos.x + ringDist * scale, y: palmPos.y, z: palmPos.z };
  lm[20] = { x: palmPos.x + pinkyDist * scale, y: palmPos.y, z: palmPos.z };
  return lm;
}

test('Başparmak + İşaret pinch -> WALK_FORWARD algılar', () => {
  const engine = new GestureEngine();
  const res = engine.update({ left: null, right: createMockHand({ indexDist: 0.22 }) });
  assert.equal(res.gesture, GESTURES.WALK_FORWARD);
});

test('Başparmak + Serçe pinch -> ROTATE_RIGHT algılar', () => {
  const engine = new GestureEngine();
  const res = engine.update({ left: null, right: createMockHand({ pinkyDist: 0.20 }) });
  assert.equal(res.gesture, GESTURES.ROTATE_RIGHT);
});

test('Başparmak + Yüzük pinch -> ROTATE_LEFT algılar', () => {
  const engine = new GestureEngine();
  const res = engine.update({ left: createMockHand({ ringDist: 0.24 }), right: null });
  assert.equal(res.gesture, GESTURES.ROTATE_LEFT);
});

test('El yüze (kameraya) 16cm yaklaştırıldığında inhale tetiklenir', () => {
  const engine = new GestureEngine({ inhaleDistanceM: 0.16 });
  const head = { x: 0, y: 1.60, z: 0 };
  const closeHand = createMockHand({ scale: 0.18, palmPos: { x: 0.02, y: 1.56, z: -0.08 } });
  const res = engine.update({ left: null, right: closeHand }, { headPosition: head, isWorldSpace: true });
  assert.equal(res.isInhaling, true);
});

test('Deney zaman çizelgesi fazları doğru eşleşir', () => {
  assert.equal(getPhaseAtTime(3.0).phase, 'BASELINE');
  assert.equal(getPhaseAtTime(10.0).phase, 'EXPOSURE');
  assert.equal(getPhaseAtTime(18.0).phase, 'REMOVED');
  assert.equal(getPhaseAtTime(55.0).phase, 'EXPOSURE');
  assert.equal(getPhaseAtTime(80.0).phase, 'REMOVED');
});

test('EEG verisi ara saniyelerde yumuşak enterpolasyon üretir', () => {
  const state = getEEGStateAtTime(12.0);
  assert.ok(state.attention > 50 && state.attention < 95);
  assert.equal(state.phase, 'EXPOSURE');
});
