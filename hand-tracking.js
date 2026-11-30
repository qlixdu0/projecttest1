import * as THREE from 'three';

const XR_TO_CANONICAL_JOINTS = [
  'wrist',
  'thumb-metacarpal',
  'thumb-phalanx-proximal',
  'thumb-phalanx-distal',
  'thumb-tip',
  'index-finger-metacarpal',
  'index-finger-phalanx-proximal',
  'index-finger-phalanx-intermediate',
  'index-finger-tip',
  'middle-finger-metacarpal',
  'middle-finger-phalanx-proximal',
  'middle-finger-phalanx-intermediate',
  'middle-finger-tip',
  'ring-finger-metacarpal',
  'ring-finger-phalanx-proximal',
  'ring-finger-phalanx-intermediate',
  'ring-finger-tip',
  'pinky-finger-metacarpal',
  'pinky-finger-phalanx-proximal',
  'pinky-finger-phalanx-intermediate',
  'pinky-finger-tip'
];

export class WebXRHandTracker {
  constructor(renderer, playerRig) {
    this.renderer = renderer;
    this.playerRig = playerRig;

    this.handControllers = [
      this.renderer.xr.getHand(0),
      this.renderer.xr.getHand(1)
    ];

    this.handednessMap = new Map();
    this.jointMeshes = new Map();

    this._jointGeo = new THREE.SphereGeometry(0.008, 8, 8);
    this._defaultMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      roughness: 0.4,
      metalness: 0.1
    });
    this._pinchTipMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.6
    });

    this._initHands();
  }

  _initHands() {
    this.handControllers.forEach((handObj, index) => {
      this.playerRig.add(handObj);

      const spheres = XR_TO_CANONICAL_JOINTS.map((_, jIdx) => {
        const isActionTip = jIdx === 4 || jIdx === 8 || jIdx === 16 || jIdx === 20;
        const mesh = new THREE.Mesh(
          this._jointGeo,
          isActionTip ? this._pinchTipMat : this._defaultMat
        );
        mesh.visible = false;
        handObj.add(mesh);
        return mesh;
      });
      this.jointMeshes.set(handObj, spheres);

      handObj.addEventListener('connected', (event) => {
        const handedness = event.data?.handedness;
        if (handedness === 'left' || handedness === 'right') {
          this.handednessMap.set(handObj, handedness);
        } else {
          this.handednessMap.set(handObj, index === 0 ? 'left' : 'right');
        }
      });

      handObj.addEventListener('disconnected', () => {
        this.handednessMap.delete(handObj);
        spheres.forEach((s) => { s.visible = false; });
      });
    });
  }

  update(xrFrame) {
    const result = { left: null, right: null, anyTracked: false, worldIndexTips: [] };
    const session = this.renderer.xr.getSession();
    const refSpace = this.renderer.xr.getReferenceSpace();

    if (!xrFrame || !session || !refSpace) {
      return result;
    }

    for (const inputSource of session.inputSources) {
      if (!inputSource.hand) continue;

      const side = inputSource.handedness;
      if (side !== 'left' && side !== 'right') continue;

      const landmarks = new Array(XR_TO_CANONICAL_JOINTS.length);
      let validJoints = 0;

      let matchingSpheres = null;
      for (const [handObj, mappedSide] of this.handednessMap.entries()) {
        if (mappedSide === side) {
          matchingSpheres = this.jointMeshes.get(handObj);
          break;
        }
      }

      for (let i = 0; i < XR_TO_CANONICAL_JOINTS.length; i++) {
        const jointName = XR_TO_CANONICAL_JOINTS[i];
        const jointSpace = inputSource.hand.get(jointName);
        if (!jointSpace) continue;

        const jointPose = xrFrame.getJointPose(jointSpace, refSpace);
        if (jointPose) {
          const { x, y, z } = jointPose.transform.position;
          landmarks[i] = { x, y, z };
          validJoints++;

          if (matchingSpheres && matchingSpheres[i]) {
            matchingSpheres[i].position.set(x, y, z);
            matchingSpheres[i].visible = true;

            if (i === 8) {
              const worldTip = new THREE.Vector3();
              matchingSpheres[i].getWorldPosition(worldTip);
              result.worldIndexTips.push(worldTip);
            }
          }
        } else if (matchingSpheres && matchingSpheres[i]) {
          matchingSpheres[i].visible = false;
        }
      }

      if (validJoints === XR_TO_CANONICAL_JOINTS.length) {
        result[side] = landmarks;
        result.anyTracked = true;
      }
    }

    return result;
  }

  dispose() {
    this._jointGeo.dispose();
    this._defaultMat.dispose();
    this._pinchTipMat.dispose();
  }
}
