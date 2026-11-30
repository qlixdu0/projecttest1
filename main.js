import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { GestureEngine, GESTURES } from './gestures.js';
import {
  LocomotionController,
  SCALE_DENOMINATOR,
  REFERENCE_EYE_HEIGHT_M
} from './locomotion.js';
import { WebXRHandTracker } from './hand-tracking.js';
import { DesktopHandTracker } from './desktop-hands.js';
import { XRManager } from './xr-manager.js';
import { SensoryPlazaBuilder } from './sensory-plaza.js';
import { EXPERIMENT_DURATION_SEC, getEEGStateAtTime } from './eeg-data.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

class SensoryWebXRApp {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.banner = document.getElementById('status-banner');

    this.btnEnterVr = document.getElementById('btn-enter-vr');
    this.btnStartCam = document.getElementById('btn-start-cam');
    this.btnStopCam = document.getElementById('btn-stop-cam');
    this.btnPlayPause = document.getElementById('btn-play-pause');
    this.btnResetPos = document.getElementById('btn-reset-pos');
    this.timelineSlider = document.getElementById('timeline-slider');

    this.ui = {
      phase: document.getElementById('stat-phase'),
      time: document.getElementById('stat-time'),
      valAtt: document.getElementById('val-attention'),
      valMed: document.getElementById('val-meditation'),
      valCalm: document.getElementById('val-calm'),
      valAro: document.getElementById('val-arousal'),
      barAtt: document.getElementById('bar-attention'),
      barMed: document.getElementById('bar-meditation'),
      barCalm: document.getElementById('bar-calm'),
      barAro: document.getElementById('bar-arousal'),
      tracking: document.getElementById('stat-tracking'),
      gesture: document.getElementById('stat-gesture'),
      scentTrigger: document.getElementById('stat-scent-trigger'),
      scale: document.getElementById('stat-scale')
    };

    this.experimentTimeSec = 0;
    this.isPlaying = true;
    this.keysPressed = new Set();

    this._initRendererAndScene();
    this._buildSensoryPlaza();
    this._buildVRStatusHUD();

    this.gestureEngine = new GestureEngine({
      pressThreshold: 0.30,
      releaseThreshold: 0.42,
      inhaleDistanceM: 0.16
    });

    this.locomotion = new LocomotionController(this.playerRig, this.camera, {
      walkSpeed: 2.6,
      turnSpeed: THREE.MathUtils.degToRad(55),
      spawnPosition: new THREE.Vector3(0, 0, 8.2),
      spawnYaw: 0
    });

    this.xrHandTracker = new WebXRHandTracker(this.renderer, this.playerRig);
    this.desktopHandTracker = new DesktopHandTracker(
      document.getElementById('webcam-video'),
      document.getElementById('webcam-overlay'),
      document.getElementById('webcam-wrapper')
    );

    this.xrManager = new XRManager(this.renderer, this.btnEnterVr, {
      onSessionStart: () => this._onVRSessionStart(),
      onSessionEnd: () => this._onVRSessionEnd(),
      onStatusMessage: (msg, type) => this.showBanner(msg, type)
    });

    this.lastFrameTime = performance.now();
    this.fpsFrames = 0;
    this.fpsLastSample = performance.now();
    this.currentFps = 60;

    this._bindUI();
    this._bindKeyboard();
    this.xrManager.init();
    this.renderer.setAnimationLoop((time, xrFrame) => this._animate(time, xrFrame));
  }

  _initRendererAndScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a10);
    this.scene.fog = new THREE.FogExp2(0x070a10, 0.015);

    this.camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.04,
      220
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.xr.enabled = true;
    this.container.appendChild(this.renderer.domElement);

    this.playerRig = new THREE.Group();
    this.playerRig.name = 'XRPlayerRig';
    this.playerRig.add(this.camera);
    this.scene.add(this.playerRig);

    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.enableDamping = true;
    this.orbitControls.enablePan = false;
    this.orbitControls.enableZoom = false;
    this.orbitControls.target.set(0, REFERENCE_EYE_HEIGHT_M * 0.9, 4.5);

    const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x0f172a, 1.25);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight.position.set(12, 26, 14);
    this.scene.add(dirLight);

    window.addEventListener('resize', () => this._onResize());
  }

  _buildSensoryPlaza() {
    this.modelRoot1to70 = new THREE.Group();
    this.modelRoot1to70.name = 'ArchitecturalModel_1_to_70';
    this.modelRoot1to70.scale.setScalar(SCALE_DENOMINATOR);
    this.scene.add(this.modelRoot1to70);

    this.plaza = new SensoryPlazaBuilder(this.modelRoot1to70);
  }

  async loadArchitecturalModel(url) {
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          this.modelRoot1to70.add(gltf.scene);
          resolve(gltf.scene);
        },
        undefined,
        (err) => reject(err)
      );
    });
  }

  _buildVRStatusHUD() {
    this.vrHudCanvas = document.createElement('canvas');
    this.vrHudCanvas.width = 640;
    this.vrHudCanvas.height = 192;
    this.vrHudCtx = this.vrHudCanvas.getContext('2d');

    this.vrHudTexture = new THREE.CanvasTexture(this.vrHudCanvas);
    const hudMat = new THREE.MeshBasicMaterial({
      map: this.vrHudTexture,
      transparent: true,
      depthTest: false
    });

    this.vrHudMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.126), hudMat);
    this.vrHudMesh.position.set(0, -0.34, -0.85);
    this.vrHudMesh.rotation.x = -0.32;
    this.vrHudMesh.visible = false;
    this.camera.add(this.vrHudMesh);
    this._lastHudTick = 0;
  }

  _updateVRStatusHUD(timestampMs, eegState, gesture, isInhaling) {
    if (!this.vrHudMesh.visible) return;
    if (timestampMs - this._lastHudTick < 120) return;
    this._lastHudTick = timestampMs;

    const ctx = this.vrHudCtx;
    ctx.clearRect(0, 0, 640, 192);

    ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
    drawRoundedRect(ctx, 8, 8, 624, 176, 22);
    ctx.fill();

    const activePhase = isInhaling ? 'EXPOSURE (INHALE)' : eegState.phase;
    ctx.strokeStyle = activePhase.startsWith('EXPOSURE') ? '#f43f5e' : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`FAZ: ${activePhase}  |  ${this._formatTime(eegState.timeSec)} / 02:16`, 26, 46);

    ctx.font = '20px monospace';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`Attention: ${eegState.attention.toFixed(1)}`, 26, 86);
    ctx.fillStyle = '#fda4af';
    ctx.fillText(`Meditation: ${eegState.meditation.toFixed(1)}`, 330, 86);

    ctx.fillStyle = '#c4b5fd';
    ctx.fillText(`Calm: ${eegState.calm.toFixed(1)}`, 26, 122);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`Arousal: ${eegState.arousal.toFixed(1)}`, 330, 122);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Jest: ${gesture} | 5 Gül · 3 Turunç · 2 Lavanta`, 26, 160);

    this.vrHudTexture.needsUpdate = true;
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.keysPressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keysPressed.delete(e.code);
    });
  }

  _getKeyboardOverride() {
    let gesture = GESTURES.NONE;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) {
      gesture = GESTURES.WALK_FORWARD;
    } else if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) {
      gesture = 'WALK_BACKWARD';
    } else if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) {
      gesture = GESTURES.ROTATE_RIGHT;
    } else if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) {
      gesture = GESTURES.ROTATE_LEFT;
    }
    const isInhaling = this.keysPressed.has('Space');
    return { gesture, isInhaling };
  }

  _bindUI() {
    this.btnStartCam.addEventListener('click', async () => {
      this.hideBanner();
      this.btnStartCam.disabled = true;
      try {
        await this.desktopHandTracker.start();
        this.btnStopCam.disabled = false;
      } catch (err) {
        this.btnStartCam.disabled = false;
        this.showBanner(err.message, 'error');
      }
    });

    this.btnStopCam.addEventListener('click', () => {
      this.desktopHandTracker.stop();
      this.gestureEngine.reset();
      this.btnStartCam.disabled = false;
      this.btnStopCam.disabled = true;
    });

    this.btnPlayPause.addEventListener('click', () => {
      this.isPlaying = !this.isPlaying;
      this.btnPlayPause.textContent = this.isPlaying ? 'Pause' : 'Play';
    });

    this.timelineSlider.addEventListener('input', (e) => {
      this.experimentTimeSec = parseFloat(e.target.value);
    });

    this.btnResetPos.addEventListener('click', () => {
      this.locomotion.resetPosition();
      this.experimentTimeSec = 0;
      if (!this.renderer.xr.isPresenting) {
        this.orbitControls.target.set(0, REFERENCE_EYE_HEIGHT_M * 0.9, 4.5);
      }
    });
  }

  _onVRSessionStart() {
    if (this.desktopHandTracker.isRunning) {
      this.desktopHandTracker.stop();
      this.btnStartCam.disabled = false;
      this.btnStopCam.disabled = true;
    }
    this.gestureEngine.reset();
    this.orbitControls.enabled = false;
    this.locomotion.setXRMode(true);
    this.vrHudMesh.visible = true;
    this.hideBanner();
  }

  _onVRSessionEnd() {
    this.gestureEngine.reset();
    this.locomotion.setXRMode(false);
    this.vrHudMesh.visible = false;
    this.orbitControls.enabled = true;
  }

  showBanner(message, type = 'error') {
    this.banner.textContent = message;
    this.banner.classList.toggle('info', type === 'info');
    this.banner.classList.remove('hidden');
  }

  hideBanner() {
    this.banner.classList.add('hidden');
  }

  _onResize() {
    if (this.renderer.xr.isPresenting) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _formatTime(sec) {
    const s = Math.floor(sec);
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  _animate(timestampMs, xrFrame) {
    const dt = Math.min((timestampMs - this.lastFrameTime) * 0.001, 0.1);
    this.lastFrameTime = timestampMs;
    const elapsedSec = timestampMs * 0.001;
    const isPresenting = this.renderer.xr.isPresenting;

    let handsData = { left: null, right: null, anyTracked: false, worldIndexTips: [] };
    let trackingStatus = 'Masaüstü (WASD + Fare)';
    let headPos = null;

    if (isPresenting) {
      handsData = this.xrHandTracker.update(xrFrame);
      trackingStatus = handsData.anyTracked ? 'Quest 3 Hand Tracking' : 'VR El Aranıyor';
      const xrCam = this.renderer.xr.getCamera();
      headPos = { x: xrCam.position.x, y: xrCam.position.y, z: xrCam.position.z };
    } else if (this.desktopHandTracker.isRunning) {
      handsData = this.desktopHandTracker.update(timestampMs);
      trackingStatus = handsData.anyTracked ? 'MediaPipe Webcam' : 'Kamera El Aranıyor';
    }

    const handEval = this.gestureEngine.update(handsData, {
      headPosition: headPos,
      isWorldSpace: isPresenting
    });

    const kb = !isPresenting ? this._getKeyboardOverride() : { gesture: GESTURES.NONE, isInhaling: false };
    const finalGesture = handEval.gesture !== GESTURES.NONE ? handEval.gesture : kb.gesture;
    const finalInhale = handEval.isInhaling || kb.isInhaling;
    const activeSourceLabel = handEval.gesture !== GESTURES.NONE
      ? handEval.activeHand
      : (kb.gesture !== GESTURES.NONE ? 'Klavye' : 'Yok');

    const altarResult = this.plaza.handleHandInteractions(
      handsData.worldIndexTips,
      finalGesture === GESTURES.WALK_FORWARD
    );

    if (altarResult.scrubbedTime !== null) {
      this.experimentTimeSec = altarResult.scrubbedTime;
    } else if (this.isPlaying) {
      this.experimentTimeSec += dt;
      if (this.experimentTimeSec > EXPERIMENT_DURATION_SEC) {
        this.experimentTimeSec = 0;
      }
    }

    const prevRigX = this.playerRig.position.x;
    const prevRigZ = this.playerRig.position.z;

    this.locomotion.update(finalGesture, dt, this.renderer, {
      blockWalk: altarResult.scrubbedTime !== null || altarResult.touchedDroplet !== null
    });

    if (!isPresenting && this.orbitControls.enabled) {
      this.orbitControls.target.x += (this.playerRig.position.x - prevRigX);
      this.orbitControls.target.z += (this.playerRig.position.z - prevRigZ);
      this.orbitControls.update();
    }

    const eegState = getEEGStateAtTime(this.experimentTimeSec);
    this.plaza.update(elapsedSec, dt, eegState, finalInhale);

    this._updateVRStatusHUD(timestampMs, eegState, finalGesture, finalInhale);
    this._updateDesktopUI(timestampMs, trackingStatus, activeSourceLabel, finalGesture, finalInhale, altarResult, eegState);

    this.renderer.render(this.scene, this.camera);
  }

  _updateDesktopUI(timestampMs, trackingStatus, activeHand, gesture, isInhaling, altarResult, eegState) {
    this.fpsFrames++;
    if (timestampMs - this.fpsLastSample >= 500) {
      this.currentFps = Math.round((this.fpsFrames * 1000) / (timestampMs - this.fpsLastSample));
      this.fpsFrames = 0;
      this.fpsLastSample = timestampMs;
    }

    const displayPhase = isInhaling ? 'EXPOSURE (INHALE)' : eegState.phase;
    this.ui.phase.textContent = displayPhase;
    this.ui.phase.className = 'phase-pill ' + (
      displayPhase.startsWith('EXPOSURE') ? 'phase-exposure' :
      displayPhase === 'REMOVED' ? 'phase-removed' : 'phase-baseline'
    );

    this.ui.time.textContent = `${this._formatTime(eegState.timeSec)} / 02:16`;
    this.timelineSlider.value = eegState.timeSec.toFixed(1);

    this.ui.valAtt.textContent = eegState.attention.toFixed(1);
    this.ui.valMed.textContent = eegState.meditation.toFixed(1);
    this.ui.valCalm.textContent = eegState.calm.toFixed(1);
    this.ui.valAro.textContent = eegState.arousal.toFixed(1);

    this.ui.barAtt.style.width = `${Math.min(100, eegState.attention)}%`;
    this.ui.barMed.style.width = `${Math.min(100, eegState.meditation)}%`;
    this.ui.barCalm.style.width = `${Math.min(100, eegState.calm)}%`;
    this.ui.barAro.style.width = `${Math.min(100, eegState.arousal)}%`;

    this.ui.tracking.textContent = trackingStatus;
    this.ui.gesture.textContent = `${activeHand} · ${gesture}`;
    this.ui.scentTrigger.textContent = isInhaling
      ? 'Koku Çekiliyor (Inhale)'
      : (altarResult.touchedDroplet ? `Damlacık: ${altarResult.touchedDroplet.toUpperCase()}` : 'Zaman Çizelgesi');
    this.ui.scale.textContent = `1:${SCALE_DENOMINATOR} · ${this.currentFps} FPS`;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.app = new SensoryWebXRApp();
});
