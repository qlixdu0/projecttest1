import * as THREE from 'three';
import { SCALE_DENOMINATOR, EXPERIMENT_DURATION_SEC } from './locomotion_constants.js';

/**
 * 1:70 Ölçekli Açık Duyusal Meydan (Open-Space Sensory Plaza)
 * -----------------------------------------------------------
 * 1. Merkezi Etkileşim Sunağı (Interactive Scent Altar):
 *    - 3B canlı beyin dalgası topografyası (Attention, Meditation, Calm, Arousal)
 *    - 10 adet uçucu yağ damlacığı (5 Gül, 3 Turunç, 2 Lavanta) — el ile dokunulabilir/pinch yapılabilir
 *    - 3B Zaman Çizelgesi Sürgüsü (0s - 136s arası el ile kaydırılabilir)
 * 2. Baseline Monoliti (Sol): Koku öncesi dingin kristal prizmalar
 * 3. Botanik Kubbe (Sağ): 5 Gül kemeri, 3 Turunç ışık sütunu, 2 Lavanta zemin dalga halkası
 * 4. Artçı Etki Yankısı (Arka Orta): Koku uzaklaştırıldıktan sonraki kalıcı gevşeme bulutu
 */
export class SensoryPlazaBuilder {
  constructor(parentGroup) {
    this.root = parentGroup;
    this.S = 1 / SCALE_DENOMINATOR;

    this.droplets = [];
    this.roseRibs = [];
    this.citrusBeams = [];
    this.lavenderRings = [];
    this.baselinePrisms = [];
    this.boostTimers = { rose: 0, citrus: 0, lavender: 0 };

    this._buildGroundPlaza();
    this._buildCentralAltar();
    this._buildBaselineMonolith();
    this._buildBotanicalCanopy();
    this._buildAftereffectEcho();
    this._buildAmbientParticles();
  }

  _buildGroundPlaza() {
    const S = this.S;

    // Açık dairesel meydan zemini (R = 36m)
    const plazaGeo = new THREE.CircleGeometry(36 * S, 64);
    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0x0d1320,
      roughness: 0.88,
      metalness: 0.12
    });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    this.root.add(plaza);

    // İnce radial zemin halkaları ve pusula çizgileri
    const ringRadii = [4.5, 11.5, 18.5, 26.0];
    ringRadii.forEach((r, idx) => {
      const ringGeo = new THREE.RingGeometry((r - 0.04) * S, (r + 0.04) * S, 96);
      const ringMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xf59e0b : 0x26354d,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: idx === 0 ? 0.65 : 0.45
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.003 * S;
      this.root.add(ring);
    });

    // 1.70m İnsan Ölçek Referansı (1:70 = 0.02429 birim)
    const refHuman = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * S, 0.22 * S, 1.70 * S, 16),
      new THREE.MeshStandardMaterial({ color: 0x10b981, transparent: true, opacity: 0.45 })
    );
    refHuman.position.set(-2.6 * S, 0.85 * S, 4.2 * S);
    this.root.add(refHuman);
  }

  _buildCentralAltar() {
    const S = this.S;
    this.altarGroup = new THREE.Group();
    this.altarGroup.position.set(0, 0, 4.5 * S);
    this.root.add(this.altarGroup);

    // Bel hizasında (0.95m) silindirik sunak gövdesi
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15 * S, 1.35 * S, 0.92 * S, 48),
      new THREE.MeshStandardMaterial({
        color: 0x172033,
        roughness: 0.4,
        metalness: 0.5
      })
    );
    pedestal.position.y = 0.46 * S;
    this.altarGroup.add(pedestal);

    // Sunak üstü ışıklı halka
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.16 * S, 0.025 * S, 16, 64),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.93 * S;
    this.altarGroup.add(rim);

    // Canlı 3B Beyin Dalgası Topografyası (Mesh)
    this.waveGeo = new THREE.PlaneGeometry(1.85 * S, 1.85 * S, 32, 32);
    this.waveGeo.rotateX(-Math.PI / 2);
    this.waveBasePositions = Float32Array.from(this.waveGeo.attributes.position.array);

    this.waveMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x881337,
      emissiveIntensity: 0.55,
      wireframe: true
    });
    this.waveMesh = new THREE.Mesh(this.waveGeo, this.waveMat);
    this.waveMesh.position.y = 1.02 * S;
    this.altarGroup.add(this.waveMesh);

    // 10 Adet Uçucu Yağ Damlacığı (5 Gül, 3 Turunç, 2 Lavanta)
    const dropSpecs = [
      ...Array(5).fill({ type: 'rose', color: 0xf43f5e, emissive: 0xbe123c }),
      ...Array(3).fill({ type: 'citrus', color: 0xf59e0b, emissive: 0xb45309 }),
      ...Array(2).fill({ type: 'lavender', color: 0x8b5cf6, emissive: 0x5b21b6 })
    ];

    const dropGeo = new THREE.OctahedronGeometry(0.065 * S, 2);
    dropGeo.scale(0.85, 1.35, 0.85);

    dropSpecs.forEach((spec, idx) => {
      const angle = (idx / dropSpecs.length) * Math.PI * 2;
      const radius = (0.42 + (idx % 3) * 0.16) * S;
      const baseHeight = (1.32 + (idx % 2) * 0.14) * S;

      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.emissive,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.1
      });

      const mesh = new THREE.Mesh(dropGeo, mat);
      mesh.position.set(Math.cos(angle) * radius, baseHeight, Math.sin(angle) * radius);
      this.altarGroup.add(mesh);

      this.droplets.push({
        mesh,
        type: spec.type,
        angle,
        radius,
        baseHeight,
        pulse: 0
      });
    });

    // Sunak Önünde El İle Kaydırılabilir 3B Zaman Çizelgesi Sürgüsü (0s - 136s)
    const trackLen = 1.4 * S;
    const track = new THREE.Mesh(
      new THREE.BoxGeometry(trackLen, 0.025 * S, 0.04 * S),
      new THREE.MeshBasicMaterial({ color: 0x334155 })
    );
    track.position.set(0, 1.02 * S, 1.24 * S);
    this.altarGroup.add(track);

    this.scrubberKnob = new THREE.Mesh(
      new THREE.SphereGeometry(0.055 * S, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.8
      })
    );
    this.scrubberKnob.position.set(-trackLen * 0.5, 1.04 * S, 1.24 * S);
    this.altarGroup.add(this.scrubberKnob);
    this.scrubberTrackLen = trackLen;
  }

  /**
   * 1. Anıt: Baseline Monoliti (Sol Bölge: x = -9m, z = -3m)
   */
  _buildBaselineMonolith() {
    const S = this.S;
    const group = new THREE.Group();
    group.position.set(-9.5 * S, 0, -3.5 * S);
    this.root.add(group);

    const prismMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.6
    });

    const prismConfigs = [
      { x: 0, z: 0, h: 5.2, w: 0.85, tilt: 0.04 },
      { x: -1.1, z: 0.7, h: 3.8, w: 0.65, tilt: -0.08 },
      { x: 1.0, z: 0.6, h: 4.3, w: 0.7, tilt: 0.09 },
      { x: -0.6, z: -0.9, h: 3.1, w: 0.55, tilt: -0.05 },
      { x: 0.8, z: -0.8, h: 3.5, w: 0.6, tilt: 0.07 }
    ];

    prismConfigs.forEach((cfg) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w * S, cfg.h * S, cfg.w * S),
        prismMat
      );
      mesh.position.set(cfg.x * S, (cfg.h * 0.5) * S, cfg.z * S);
      mesh.rotation.z = cfg.tilt;
      group.add(mesh);
      this.baselinePrisms.push({ mesh, baseH: cfg.h });
    });
  }

  /**
   * 2. Anıt: Botanik Kubbe (Sağ Bölge: x = +9m, z = -3m)
   * 5 Gül kemeri + 3 Turunç ışık sütunu + 2 Lavanta zemin halkası
   */
  _buildBotanicalCanopy() {
    const S = this.S;
    this.canopyGroup = new THREE.Group();
    this.canopyGroup.position.set(9.5 * S, 0, -3.5 * S);
    this.root.add(this.canopyGroup);

    // 5 Gül Yağı Kemeri (50% oran)
    const roseMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.78,
      roughness: 0.35
    });

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(4.6 * S, 0, 0),
        new THREE.Vector3(4.1 * S, 3.4 * S, 0),
        new THREE.Vector3(2.1 * S, 6.2 * S, 0),
        new THREE.Vector3(0.35 * S, 7.1 * S, 0)
      ]);
      const ribGeo = new THREE.TubeGeometry(curve, 28, 0.24 * S, 10, false);
      const rib = new THREE.Mesh(ribGeo, roseMat);

      const pivot = new THREE.Group();
      pivot.rotation.y = angle;
      pivot.add(rib);
      this.canopyGroup.add(pivot);
      this.roseRibs.push(pivot);
    }

    // 3 Mandalina / Turunç Işık Sütunu (30% oran)
    const citrusMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72
    });

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08 * S, 0.34 * S, 5.4 * S, 16),
        citrusMat
      );
      beam.position.set(Math.cos(a) * 1.1 * S, 2.7 * S, Math.sin(a) * 1.1 * S);
      this.canopyGroup.add(beam);
      this.citrusBeams.push(beam);
    }

    // 2 Lavanta Zemin Dalga Halkası (20% oran)
    const lavMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65
    });

    [2.6, 3.8].forEach((r) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry((r - 0.14) * S, (r + 0.14) * S, 64),
        lavMat
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02 * S;
      this.canopyGroup.add(ring);
      this.lavenderRings.push(ring);
    });
  }

  /**
   * 3. Anıt: Artçı Etki Yankısı (Arka Orta Bölge: x = 0, z = -13m)
   */
  _buildAftereffectEcho() {
    const S = this.S;
    this.echoGroup = new THREE.Group();
    this.echoGroup.position.set(0, 0, -13.5 * S);
    this.root.add(this.echoGroup);

    const count = 180;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const cRose = new THREE.Color(0xf43f5e);
    const cLav = new THREE.Color(0x8b5cf6);
    const cSky = new THREE.Color(0x38bdf8);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const rad = (0.6 + Math.random() * 2.8) * S;
      const y = (0.6 + Math.random() * 4.8) * S;
      positions[i * 3] = Math.cos(theta) * rad;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * rad;

      const mix = i % 3 === 0 ? cRose : (i % 3 === 1 ? cLav : cSky);
      colors[i * 3] = mix.r;
      colors[i * 3 + 1] = mix.g;
      colors[i * 3 + 2] = mix.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.echoPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.14 * S,
        vertexColors: true,
        transparent: true,
        opacity: 0.85
      })
    );
    this.echoGroup.add(this.echoPoints);
  }

  _buildAmbientParticles() {
    const S = this.S;
    const count = 260;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 32 * S;
      pos[i * 3 + 1] = (0.3 + Math.random() * 6.5) * S;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 32 * S;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.ambientMotes = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xfda4af,
        size: 0.08 * S,
        transparent: true,
        opacity: 0.5
      })
    );
    this.root.add(this.ambientMotes);
  }

  /**
   * El takibi ile sunaktaki damlacıklara pinch/dokunma ve 3B zaman sürgüsünü kontrol etme.
   * @param {Array<THREE.Vector3>} worldHandTips  1:1 metre dünya uzayındaki parmak ucu noktaları
   * @param {boolean} isPinching
   * @returns {{ scrubbedTime: number|null, touchedDroplet: string|null }}
   */
  handleHandInteractions(worldHandTips, isPinching) {
    const result = { scrubbedTime: null, touchedDroplet: null };
    if (!worldHandTips || worldHandTips.length === 0) return result;

    // 1. Zaman çizelgesi sürgüsü kontrolü (1:1 dünya koordinatında sunak önü)
    const knobWorldPos = new THREE.Vector3();
    this.scrubberKnob.getWorldPosition(knobWorldPos);

    for (const tip of worldHandTips) {
      if (tip.distanceTo(knobWorldPos) < 0.14) {
        const localPt = this.altarGroup.worldToLocal(tip.clone());
        const half = this.scrubberTrackLen * 0.5;
        const clampedX = Math.max(-half, Math.min(half, localPt.x));
        const ratio = (clampedX + half) / this.scrubberTrackLen;
        result.scrubbedTime = ratio * EXPERIMENT_DURATION_SEC;
        break;
      }
    }

    // 2. Yüzen uçucu yağ damlacıklarına dokunma / pinch
    const dropWorldPos = new THREE.Vector3();
    for (const drop of this.droplets) {
      drop.mesh.getWorldPosition(dropWorldPos);
      for (const tip of worldHandTips) {
        if (tip.distanceTo(dropWorldPos) < 0.11) {
          drop.pulse = 1.0;
          this.boostTimers[drop.type] = 2.5;
          result.touchedDroplet = drop.type;
          break;
        }
      }
    }

    return result;
  }

  /**
   * EEG ve faz verilerine göre tüm açık meydanı gerçek zamanlı günceller.
   */
  update(elapsedSec, dt, eegState, isInhalingOverride = false) {
    const att = eegState.attention / 100;
    const med = eegState.meditation / 100;
    const calm = eegState.calm / 100;
    const aro = eegState.arousal / 100;

    const effectivePhase = isInhalingOverride ? 'EXPOSURE' : eegState.phase;

    // Boost sayaçlarını azalt
    for (const k of ['rose', 'citrus', 'lavender']) {
      this.boostTimers[k] = Math.max(0, this.boostTimers[k] - dt);
    }

    // 1. Zaman sürgüsü konumu
    const tRatio = Math.max(0, Math.min(1, eegState.timeSec / EXPERIMENT_DURATION_SEC));
    this.scrubberKnob.position.x = (tRatio - 0.5) * this.scrubberTrackLen;

    // 2. Sunak 3B EEG dalga yüzeyi deformasyonu
    const posAttr = this.waveGeo.attributes.position;
    const arr = posAttr.array;
    const base = this.waveBasePositions;
    const S = this.S;

    for (let i = 0; i < arr.length; i += 3) {
      const bx = base[i] / S;
      const bz = base[i + 2] / S;
      const wAtt = Math.sin(bx * 5.0 + elapsedSec * (2.0 + att * 4.0)) * (0.04 + att * 0.11);
      const wMed = Math.cos(bz * 4.0 + elapsedSec * (1.2 + med * 2.0)) * (0.03 + med * 0.10);
      arr[i + 1] = (wAtt + wMed) * S;
    }
    posAttr.needsUpdate = true;

    if (effectivePhase === 'EXPOSURE') {
      this.waveMat.color.setHex(0xf43f5e);
      this.waveMat.emissive.setHex(0xbe123c);
    } else if (effectivePhase === 'REMOVED') {
      this.waveMat.color.setHex(0x8b5cf6);
      this.waveMat.emissive.setHex(0x5b21b6);
    } else {
      this.waveMat.color.setHex(0x38bdf8);
      this.waveMat.emissive.setHex(0x0369a1);
    }

    // 3. Yüzen yağ damlacıkları yörüngesi (Inhale sırasında merkeze yoğunlaşır)
    this.droplets.forEach((d, idx) => {
      d.angle += dt * (0.45 + aro * 0.7);
      d.pulse = Math.max(0, d.pulse - dt * 1.8);
      const rFactor = isInhalingOverride ? 0.55 : (effectivePhase === 'EXPOSURE' ? 0.82 : 1.08);
      const r = d.radius * rFactor;
      d.mesh.position.x = Math.cos(d.angle) * r;
      d.mesh.position.z = Math.sin(d.angle) * r;
      d.mesh.position.y = d.baseHeight + Math.sin(elapsedSec * 2.2 + idx) * 0.04 * S;
      d.mesh.rotation.y += dt * 1.5;
      const scaleBoost = 1 + d.pulse * 0.65 + (isInhalingOverride ? 0.25 : 0);
      d.mesh.scale.setScalar(scaleBoost);
    });

    // 4. Botanik Kubbe Kinetikleri (5 Gül, 3 Turunç, 2 Lavanta)
    const roseBoost = this.boostTimers.rose > 0 ? 0.22 : 0;
    const breath = Math.sin(elapsedSec * (1.1 + calm * 1.5)) * 0.08 + med * 0.22 + roseBoost;
    this.roseRibs.forEach((pivot, i) => {
      pivot.scale.set(1 + breath, 1 + med * 0.18, 1 + breath);
      pivot.rotation.y = (i / 5) * Math.PI * 2 + Math.sin(elapsedSec * 0.4) * 0.06;
    });

    const citrusBoost = this.boostTimers.citrus > 0 ? 0.4 : 0;
    this.citrusBeams.forEach((beam, idx) => {
      const pulse = 0.75 + att * 0.75 + Math.sin(elapsedSec * (4 + aro * 6) + idx) * 0.15 + citrusBoost;
      beam.scale.set(1, pulse, 1);
      beam.material.opacity = Math.min(0.95, 0.35 + att * 0.55 + citrusBoost);
    });

    const lavBoost = this.boostTimers.lavender > 0 ? 0.2 : 0;
    this.lavenderRings.forEach((ring, idx) => {
      const wave = 1 + Math.sin(elapsedSec * (1.0 + calm) - idx) * (0.06 + calm * 0.12) + lavBoost;
      ring.scale.setScalar(wave);
    });

    // 5. Artçı Etki Yankısı (Koku uzaklaştırıldığında parlar ve yükselir)
    const removedGlow = effectivePhase === 'REMOVED' ? 1.25 : 0.85;
    this.echoPoints.rotation.y += dt * (0.18 + med * 0.35);
    this.echoPoints.scale.setScalar(removedGlow + med * 0.2);

    // 6. Ortam partikülleri
    this.ambientMotes.rotation.y += dt * 0.05;
  }
}
