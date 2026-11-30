import * as THREE from 'three';
import { GESTURES } from './gestures.js';

export const SCALE_DENOMINATOR = 70;
export const SCALE_RATIO = 1 / SCALE_DENOMINATOR;
export const REFERENCE_HUMAN_HEIGHT_M = 1.70;
export const REFERENCE_EYE_HEIGHT_M = 1.60;
export const SCALED_EYE_HEIGHT_UNITS = REFERENCE_EYE_HEIGHT_M * SCALE_RATIO;

export class LocomotionController {
  constructor(playerRig, camera, options = {}) {
    this.playerRig = playerRig;
    this.camera = camera;

    this.walkSpeedMetersPerSec = options.walkSpeed ?? 2.6;
    this.turnSpeedRadPerSec = options.turnSpeed ?? THREE.MathUtils.degToRad(55);

    this.spawnPosition = options.spawnPosition?.clone() ?? new THREE.Vector3(0, 0, 8.2);
    this.spawnYaw = options.spawnYaw ?? 0;

    this._forwardDir = new THREE.Vector3();
    this._headWorldQuat = new THREE.Quaternion();
    this._headWorldPos = new THREE.Vector3();
    this._pivotOffset = new THREE.Vector3();

    this.currentForwardSpeed = 0;
    this.currentRotationSpeedDeg = 0;
    this.isXRActive = false;

    this.resetPosition();
  }

  setXRMode(isXR) {
    this.isXRActive = isXR;
    if (!isXR) {
      this.camera.position.set(0, REFERENCE_EYE_HEIGHT_M, 0);
      this.camera.rotation.set(0, 0, 0);
    } else {
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
    }
  }

  resetPosition() {
    this.playerRig.position.copy(this.spawnPosition);
    this.playerRig.rotation.set(0, this.spawnYaw, 0);
    this.currentForwardSpeed = 0;
    this.currentRotationSpeedDeg = 0;
    this.setXRMode(this.isXRActive);
  }

  update(gesture, deltaTime, renderer, options = {}) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.1);

    this.currentForwardSpeed = 0;
    this.currentRotationSpeedDeg = 0;

    if (gesture === GESTURES.NONE || dt === 0 || options.blockWalk) {
      return;
    }

    const activeCam = (this.isXRActive && renderer.xr.isPresenting)
      ? renderer.xr.getCamera()
      : this.camera;

    if (gesture === GESTURES.WALK_FORWARD || gesture === 'WALK_BACKWARD') {
      const dirSign = gesture === 'WALK_BACKWARD' ? -1 : 1;
      activeCam.getWorldQuaternion(this._headWorldQuat);
      this._forwardDir.set(0, 0, -1).applyQuaternion(this._headWorldQuat);
      this._forwardDir.y = 0;

      if (this._forwardDir.lengthSq() > 1e-6) {
        this._forwardDir.normalize();
        const step = this.walkSpeedMetersPerSec * dt * dirSign;
        this.playerRig.position.addScaledVector(this._forwardDir, step);
        this.currentForwardSpeed = this.walkSpeedMetersPerSec * dirSign;
      }
    } else if (gesture === GESTURES.ROTATE_RIGHT || gesture === GESTURES.ROTATE_LEFT) {
      const sign = gesture === GESTURES.ROTATE_LEFT ? 1 : -1;
      const yawDelta = sign * this.turnSpeedRadPerSec * dt;

      activeCam.getWorldPosition(this._headWorldPos);
      this._pivotOffset.subVectors(this.playerRig.position, this._headWorldPos);
      this._pivotOffset.y = 0;
      this._pivotOffset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yawDelta);

      this.playerRig.position.x = this._headWorldPos.x + this._pivotOffset.x;
      this.playerRig.position.z = this._headWorldPos.z + this._pivotOffset.z;
      this.playerRig.rotateOnWorldAxis(THREE.Object3D.DEFAULT_UP, yawDelta);

      this.currentRotationSpeedDeg = THREE.MathUtils.radToDeg(this.turnSpeedRadPerSec) * sign;
    }
  }
}
