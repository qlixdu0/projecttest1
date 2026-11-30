/**
 * Ortak Jest ve Yakınlık Algılama Motoru
 * - Pinch Locomotion (WALK_FORWARD, ROTATE_RIGHT, ROTATE_LEFT)
 * - Inhale Proximity (El yüze/kameraya 16 cm yaklaştığında kokuyu içine çekme)
 */

export const GESTURES = Object.freeze({
  NONE: 'NONE',
  WALK_FORWARD: 'WALK_FORWARD',   // Başparmak + İşaret parmağı pinch
  ROTATE_RIGHT: 'ROTATE_RIGHT',   // Başparmak + Serçe parmak pinch
  ROTATE_LEFT: 'ROTATE_LEFT'      // Başparmak + Yüzük parmağı pinch
});

const GESTURE_PRIORITY = [
  GESTURES.WALK_FORWARD,
  GESTURES.ROTATE_RIGHT,
  GESTURES.ROTATE_LEFT
];

export class GestureEngine {
  constructor(options = {}) {
    this.pressThreshold = options.pressThreshold ?? 0.30;
    this.releaseThreshold = options.releaseThreshold ?? 0.42;
    this.inhaleDistanceM = options.inhaleDistanceM ?? 0.16;

    this.handStates = {
      left: { activeGesture: GESTURES.NONE, distances: {} },
      right: { activeGesture: GESTURES.NONE, distances: {} }
    };

    this.currentGesture = GESTURES.NONE;
    this.activeHand = 'Yok';
    this.isInhaling = false;
  }

  reset() {
    this.handStates.left = { activeGesture: GESTURES.NONE, distances: {} };
    this.handStates.right = { activeGesture: GESTURES.NONE, distances: {} };
    this.currentGesture = GESTURES.NONE;
    this.activeHand = 'Yok';
    this.isInhaling = false;
  }

  static distance3D(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = (a.z ?? 0) - (b.z ?? 0);
    return Math.hypot(dx, dy, dz);
  }

  static computeHandScale(landmarks) {
    const wrist = landmarks[0];
    const indexMcp = landmarks[5];
    const middleMcp = landmarks[9];
    const pinkyMcp = landmarks[17];

    if (!wrist || !indexMcp || !middleMcp || !pinkyMcp) return 0;

    const palmLength = GestureEngine.distance3D(wrist, middleMcp);
    const palmWidth = GestureEngine.distance3D(indexMcp, pinkyMcp);
    return (palmLength + palmWidth) * 0.5;
  }

  evaluateHand(handedness, landmarks) {
    const state = this.handStates[handedness];
    if (!landmarks || landmarks.length < 21) {
      state.activeGesture = GESTURES.NONE;
      state.distances = {};
      return GESTURES.NONE;
    }

    const handScale = GestureEngine.computeHandScale(landmarks);
    if (handScale < 1e-5) {
      state.activeGesture = GESTURES.NONE;
      state.distances = {};
      return GESTURES.NONE;
    }

    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const ringTip = landmarks[16];
    const pinkyTip = landmarks[20];

    const distances = {
      [GESTURES.WALK_FORWARD]: GestureEngine.distance3D(thumbTip, indexTip) / handScale,
      [GESTURES.ROTATE_RIGHT]: GestureEngine.distance3D(thumbTip, pinkyTip) / handScale,
      [GESTURES.ROTATE_LEFT]: GestureEngine.distance3D(thumbTip, ringTip) / handScale
    };
    state.distances = distances;

    if (state.activeGesture !== GESTURES.NONE) {
      const currentDist = distances[state.activeGesture];
      if (currentDist <= this.releaseThreshold) {
        for (const candidate of GESTURE_PRIORITY) {
          if (candidate === state.activeGesture) break;
          if (distances[candidate] <= this.pressThreshold) {
            state.activeGesture = candidate;
            return candidate;
          }
        }
        return state.activeGesture;
      }
    }

    for (const candidate of GESTURE_PRIORITY) {
      if (distances[candidate] <= this.pressThreshold) {
        state.activeGesture = candidate;
        return candidate;
      }
    }

    state.activeGesture = GESTURES.NONE;
    return GESTURES.NONE;
  }

  /**
   * @param {{ left: Array|null, right: Array|null }} hands
   * @param {{ headPosition?: {x:number, y:number, z:number}|null, isWorldSpace?: boolean }} context
   */
  update(hands, context = {}) {
    const trackedHands = [];
    if (hands?.left) trackedHands.push('Sol');
    if (hands?.right) trackedHands.push('Sağ');

    if (trackedHands.length === 0) {
      this.reset();
      return {
        gesture: GESTURES.NONE,
        activeHand: 'Yok',
        trackedHands,
        isInhaling: false
      };
    }

    const leftGesture = this.evaluateHand('left', hands.left);
    const rightGesture = this.evaluateHand('right', hands.right);

    let resolvedGesture = GESTURES.NONE;
    let resolvedHand = trackedHands.join(' + ');

    for (const candidate of GESTURE_PRIORITY) {
      if (rightGesture === candidate) {
        resolvedGesture = candidate;
        resolvedHand = 'Sağ';
        break;
      }
      if (leftGesture === candidate) {
        resolvedGesture = candidate;
        resolvedHand = 'Sol';
        break;
      }
    }

    // Yüze yaklaştırma (Inhale) algılama:
    // VR uzayında (metre) elin avuç merkezi (9) kafaya 16cm yakınsa veya masaüstü kamerada el çok büyüdüyse
    let inhaling = false;
    for (const side of ['left', 'right']) {
      const lm = hands[side];
      if (!lm || lm.length < 21) continue;

      if (context.isWorldSpace && context.headPosition) {
        const palmCenter = lm[9];
        const distToNose = GestureEngine.distance3D(palmCenter, context.headPosition);
        if (distToNose <= this.inhaleDistanceM) {
          inhaling = true;
        }
      } else if (!context.isWorldSpace) {
        const apparentScale = GestureEngine.computeHandScale(lm);
        if (apparentScale >= 0.34) {
          inhaling = true;
        }
      }
    }

    this.currentGesture = resolvedGesture;
    this.activeHand = resolvedHand;
    this.isInhaling = inhaling;

    return {
      gesture: resolvedGesture,
      activeHand: resolvedHand,
      trackedHands,
      isInhaling: inhaling
    };
  }
}
