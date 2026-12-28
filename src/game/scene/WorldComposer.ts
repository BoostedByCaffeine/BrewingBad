import * as THREE from 'three/webgpu';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { disposeObject3D } from '../core/disposeUtils';
import type { GraphicsPreset } from '../types';

export interface HorizonPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogHex: number;
  fogDensity: number;
  horizonSilhouetteHex: string;
  horizonGlowHex: string;
  skirtHex: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
}

export abstract class BaseBackdrop {
  public readonly group = new THREE.Group();
  abstract readonly stageId: number;
  abstract readonly palette: HorizonPalette;

  abstract build(clutterScale: number): void;

  mount(scene: THREE.Scene, clutterScale: number): void {
    this.build(clutterScale);
    scene.add(this.group);
  }

  update(_dt: number, _elapsed: number): void {
    // Optional animated distant elements
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    disposeObject3D(this.group);
    this.group.clear();
  }
}

/**
 * WorldComposer implements the mandatory 4-Layer Anti-Void Horizon System:
 * Layer 0 (0-4.5m): Tactile foreground (RV apron/dirt/asphalt)
 * Layer 1 (4.5-22m): Active street/lot, Rival storefront, boss vehicles
 * Layer 2 (22-65m): Dense InstancedMesh midground (mesas, scrub, salvage, poles)
 * Layer 3 (65-180m): Seamless 360-degree Horizon Silhouette Cylinder + 3-stop Gradient Sky Dome
 *                    + Raised Perimeter Terrain Skirt + color-matched FogExp2
 */
export class WorldComposer {
  private scene: THREE.Scene;
  private horizonGroup = new THREE.Group();
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private windowBounceLight: THREE.PointLight;
  private csmNode: CSMShadowNode | null = null;
  private activeBackdrop: BaseBackdrop | null = null;
  private activePreset: GraphicsPreset = 'HIGH';
  private activeStageId = 1;
  private clutterScale = 1.0;

  // Reusable zero-GC scratch state for shift time-of-day solar progression
  private readonly baseSunPos = new THREE.Vector3(18, 22, 12);
  private readonly baseSunColor = new THREE.Color(0xffd2a1);
  private readonly lateSunWarm = new THREE.Color(0xff9c5b);
  private readonly lateNightCool = new THREE.Color(0x95bee8);
  private readonly bounceTmpA = new THREE.Color();
  private readonly bounceTmpB = new THREE.Color();
  private shiftProgress = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.horizonGroup.name = 'AntiVoidHorizonLayer3';
    this.scene.add(this.horizonGroup);

    // Warm/cool 3-point outdoor daylight contrast rig
    this.sunLight = this.createSunLight(2048, true, true);
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0x8bb6db, 0x805132, 0.85);
    this.scene.add(this.hemiLight);

    // Non-shadow indirect desert/lot bounce spilling through the RV serving window
    this.windowBounceLight = new THREE.PointLight(0xffe0b2, 0.85, 6.6, 1.6);
    this.windowBounceLight.position.set(1.48, 1.64, -0.12);
    this.scene.add(this.windowBounceLight);
  }

  private createSunLight(mapSize: number, castShadow: boolean, useCsm: boolean): THREE.DirectionalLight {
    const light = new THREE.DirectionalLight(this.baseSunColor.getHex(), 2.35);
    light.position.copy(this.baseSunPos);
    light.castShadow = castShadow;
    const clampedSize = Math.max(512, mapSize || 1024);
    light.shadow.mapSize.set(clampedSize, clampedSize);
    light.shadow.camera.near = 2;
    light.shadow.camera.far = 65;
    light.shadow.camera.left = -16;
    light.shadow.camera.right = 16;
    light.shadow.camera.top = 16;
    light.shadow.camera.bottom = -16;
    light.shadow.bias = -0.0005;
    light.shadow.normalBias = 0.025;

    if (castShadow && useCsm) {
      const csm = new CSMShadowNode(light, {
        cascades: 3,
        maxFar: 58,
        mode: 'practical',
        lightMargin: 45,
      });
      csm.fade = true;
      (light.shadow as unknown as { shadowNode?: CSMShadowNode }).shadowNode = csm;
      this.csmNode = csm;
    } else {
      this.csmNode = null;
    }
    return light;
  }

  getSunLight(): THREE.DirectionalLight {
    return this.sunLight;
  }

  getActivePalette(): HorizonPalette | null {
    return this.activeBackdrop?.palette ?? null;
  }

  /**
   * Configures 3-cascade CSM (HIGH 1024px / ULTRA 2048px), single PCF shadow (MEDIUM 1024px),
   * or shadow-off (LOW), cleanly replacing the DirectionalLight so AnalyticLightNode rebuilds
   * its shadow graph without stale caches.
   */
  configureShadows(preset: GraphicsPreset): void {
    this.activePreset = preset;
    const useCsm = preset === 'HIGH' || preset === 'ULTRA';
    const castShadow = preset !== 'LOW';
    const mapSize = preset === 'ULTRA' ? 2048 : 1024;

    const prevColor = this.sunLight.color.getHex();
    const prevIntensity = this.sunLight.intensity;
    const prevPos = this.sunLight.position.clone();

    if (this.csmNode) {
      this.csmNode.dispose();
      this.csmNode = null;
    }
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
    this.scene.remove(this.sunLight);

    this.sunLight = this.createSunLight(mapSize, castShadow, useCsm);
    this.sunLight.color.setHex(prevColor);
    this.sunLight.intensity = prevIntensity;
    this.sunLight.position.copy(prevPos);
    this.scene.add(this.sunLight);

    this.syncBounceIntensity();
  }

  private syncBounceIntensity(): void {
    const stageFactor = this.activeStageId === 4 ? 0.52 : this.activeStageId === 3 ? 0.8 : 1.0;
    const presetGain =
      this.activePreset === 'LOW'
        ? 0.0
        : this.activePreset === 'ULTRA'
          ? 0.58
          : this.activePreset === 'HIGH'
            ? 0.88
            : 0.92;
    this.windowBounceLight.intensity = presetGain * stageFactor;
  }

  setShadowMapSize(size: number): void {
    if (size <= 0) return;
    if (this.sunLight.shadow.mapSize.x !== size) {
      this.sunLight.shadow.mapSize.set(size, size);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  setClutterScale(scale: number): void {
    this.clutterScale = scale;
  }

  /**
   * Smoothly arcs the directional sun/moon across each 180s shift (~20deg azimuth, subtle elevation drop
   * & golden-hour warmth over the final 45 seconds) with zero per-frame allocations.
   */
  setShiftProgress(norm01: number): void {
    const t = Math.max(0, Math.min(1, norm01));
    if (Math.abs(t - this.shiftProgress) < 0.0005) return;
    this.shiftProgress = t;

    const azDelta = (t - 0.5) * 0.35; // ~20 degrees total sweep
    const cosA = Math.cos(azDelta);
    const sinA = Math.sin(azDelta);
    const rx = this.baseSunPos.x * cosA - this.baseSunPos.z * sinA;
    const rz = this.baseSunPos.x * sinA + this.baseSunPos.z * cosA;
    const elevDrop = this.activeStageId === 4 ? Math.sin(t * Math.PI) * 1.4 : -t * 3.1;
    this.sunLight.position.set(rx, Math.max(7.0, this.baseSunPos.y + elevDrop), rz);

    // Subtle Kelvin warmth shift in final 25% of shift (or crisp moonlit slate on Stage 4)
    const lateT = Math.max(0, (t - 0.72) / 0.28);
    if (this.activeStageId === 4) {
      this.sunLight.color.copy(this.baseSunColor).lerp(this.lateNightCool, lateT * 0.22);
    } else {
      this.sunLight.color.copy(this.baseSunColor).lerp(this.lateSunWarm, lateT * 0.34);
    }
  }

  private buildLayer3Horizon(palette: HorizonPalette): void {
    disposeObject3D(this.horizonGroup);
    this.horizonGroup.clear();

    // 1. Rich Gradient Sky Dome with subtle Southwest cirrus clouds & atmospheric sun/dusk halo (180m radius)
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 512;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d')!;
    const grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, palette.skyTop);
    grad.addColorStop(0.46, palette.skyMid);
    grad.addColorStop(0.67, palette.skyBottom);
    grad.addColorStop(1.0, palette.skyBottom);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 512, 256);

    // Subtle glowing sun / dusk / moon atmospheric bloom disc in upper-right quadrant (visible out RV window)
    const sunX = 330;
    const sunY = 122;
    const sunHalo = sctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 72);
    sunHalo.addColorStop(0, 'rgba(255, 248, 224, 0.82)');
    sunHalo.addColorStop(0.2, palette.horizonGlowHex);
    sunHalo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sctx.fillStyle = sunHalo;
    sctx.fillRect(sunX - 74, sunY - 74, 148, 148);

    // Painted wispy high-altitude desert cirrus cloud streaks (seamless wrap)
    for (let i = 0; i < 16; i++) {
      const cx = (i * 67 + 29) % 512;
      const cy = 54 + ((i * 23) % 64);
      const cw = 36 + (i % 4) * 26;
      const ch = 4 + (i % 3) * 3;
      const cGrad = sctx.createRadialGradient(cx, cy, 1, cx, cy, cw);
      cGrad.addColorStop(0, 'rgba(255, 244, 228, 0.22)');
      cGrad.addColorStop(0.6, 'rgba(255, 232, 206, 0.08)');
      cGrad.addColorStop(1, 'rgba(255, 232, 206, 0)');
      sctx.save();
      sctx.translate(cx, cy);
      sctx.scale(1, ch / cw);
      sctx.fillStyle = cGrad;
      sctx.beginPath();
      sctx.arc(0, 0, cw, 0, Math.PI * 2);
      sctx.fill();
      sctx.restore();
    }

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(176, 32, 20),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    this.horizonGroup.add(skyDome);

    // 2. Seamless 360-degree Dual-Band Horizon Silhouette Cylinder (distant Sandia peaks + foreground mesa ridge)
    const horCanvas = document.createElement('canvas');
    horCanvas.width = 1536;
    horCanvas.height = 256;
    const hctx = horCanvas.getContext('2d')!;
    hctx.clearRect(0, 0, 1536, 256);

    // Atmospheric horizon scattering strip
    const hGrad = hctx.createLinearGradient(0, 86, 0, 256);
    hGrad.addColorStop(0, 'rgba(0,0,0,0)');
    hGrad.addColorStop(0.54, palette.horizonGlowHex);
    hGrad.addColorStop(1, palette.horizonSilhouetteHex);
    hctx.fillStyle = hGrad;
    hctx.fillRect(0, 96, 1536, 160);

    // Back band: Hazy distant Sandia mountain peaks (lighter atmospheric perspective)
    hctx.save();
    hctx.globalAlpha = 0.56;
    hctx.fillStyle = palette.horizonSilhouetteHex;
    hctx.beginPath();
    hctx.moveTo(0, 256);
    const farSteps = 128;
    for (let i = 0; i <= farSteps; i++) {
      const t = i / farSteps;
      const angle = t * Math.PI * 2;
      const peak =
        Math.sin(angle * 2 + 0.4) * 32 +
        Math.sin(angle * 5 - 1.1) * 18 +
        Math.cos(angle * 11 + 0.3) * 8 +
        Math.sin(angle * 19) * 4;
      const y = Math.max(66, Math.min(188, 134 + peak));
      hctx.lineTo(t * 1536, y);
    }
    hctx.lineTo(1536, 256);
    hctx.closePath();
    hctx.fill();
    hctx.restore();

    // Front band: Crisp Southwest flat-top mesas & stepped canyon buttes
    hctx.fillStyle = palette.horizonSilhouetteHex;
    hctx.beginPath();
    hctx.moveTo(0, 256);
    const nearSteps = 96;
    for (let i = 0; i <= nearSteps; i++) {
      const t = i / nearSteps;
      const angle = t * Math.PI * 2;
      const plateauGate = Math.sin(angle * 4 + 0.2);
      const flatMesa = plateauGate > 0.32 ? -28 : plateauGate < -0.55 ? -16 : 0;
      const ridge =
        Math.sin(angle * 3 - 0.5) * 16 +
        Math.cos(angle * 8 + 0.9) * 9 +
        flatMesa;
      const y = Math.max(106, Math.min(212, 174 + ridge));
      hctx.lineTo(t * 1536, y);
    }
    hctx.lineTo(1536, 256);
    hctx.closePath();
    hctx.fill();

    const horTex = new THREE.CanvasTexture(horCanvas);
    horTex.wrapS = THREE.RepeatWrapping;
    horTex.colorSpace = THREE.SRGBColorSpace;
    const horizonRing = new THREE.Mesh(
      new THREE.CylinderGeometry(132, 132, 58, 56, 1, true),
      new THREE.MeshBasicMaterial({
        map: horTex,
        transparent: true,
        side: THREE.BackSide,
        fog: true,
        depthWrite: false,
      })
    );
    horizonRing.position.y = 15;
    this.horizonGroup.add(horizonRing);

    // 3. Raised Perimeter Terrain Skirt (65m -> 150m saucer preventing any under-horizon gap)
    const skirtGeo = new THREE.RingGeometry(58, 152, 48, 2);
    skirtGeo.rotateX(-Math.PI / 2);
    const pos = skirtGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const lift = Math.max(0, (r - 60) * 0.085) + Math.sin(Math.atan2(z, x) * 6) * 1.1;
      pos.setY(i, lift - 0.15);
    }
    skirtGeo.computeVertexNormals();
    const skirtMat = new THREE.MeshStandardMaterial({
      color: palette.skirtHex,
      roughness: 0.96,
      metalness: 0.02,
    });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    this.horizonGroup.add(skirt);

    // 4. Color-Matched FogExp2, Stage Solar Rig & Indirect Window Bounce Sync
    this.scene.fog = new THREE.FogExp2(palette.fogHex, palette.fogDensity);
    this.scene.background = new THREE.Color(palette.fogHex);
    this.baseSunColor.setHex(palette.sunColor);
    this.sunLight.color.setHex(palette.sunColor);
    this.sunLight.intensity = palette.sunIntensity;
    this.hemiLight.color.setHex(palette.hemiSky);
    this.hemiLight.groundColor.setHex(palette.hemiGround);
    this.hemiLight.intensity = palette.hemiIntensity;

    // Tint indirect window bounce light from stage sun + ground bounce colors
    this.bounceTmpA.setHex(palette.sunColor);
    this.bounceTmpB.setHex(palette.hemiGround);
    this.windowBounceLight.color.copy(this.bounceTmpA).lerp(this.bounceTmpB, 0.38);
    this.syncBounceIntensity();
  }

  mountBackdrop(backdrop: BaseBackdrop): void {
    if (this.activeBackdrop) {
      this.activeBackdrop.dispose(this.scene);
      this.activeBackdrop = null;
    }
    this.activeStageId = backdrop.stageId;
    if (backdrop.stageId === 1) {
      this.baseSunPos.set(18, 22, 12);
    } else if (backdrop.stageId === 2) {
      this.baseSunPos.set(20, 17, 10);
    } else if (backdrop.stageId === 3) {
      this.baseSunPos.set(24, 10.5, 6);
    } else {
      this.baseSunPos.set(16, 20, -8);
    }
    this.sunLight.position.copy(this.baseSunPos);
    this.shiftProgress = -1;
    this.buildLayer3Horizon(backdrop.palette);
    this.setShiftProgress(0);
    backdrop.mount(this.scene, this.clutterScale);
    this.activeBackdrop = backdrop;
  }

  update(dt: number, elapsed: number): void {
    this.activeBackdrop?.update(dt, elapsed);
  }

  dispose(): void {
    if (this.activeBackdrop) {
      this.activeBackdrop.dispose(this.scene);
      this.activeBackdrop = null;
    }
    if (this.csmNode) {
      this.csmNode.dispose();
      this.csmNode = null;
    }
    disposeObject3D(this.horizonGroup);
    this.scene.remove(this.horizonGroup);
    this.scene.remove(this.sunLight);
    this.scene.remove(this.hemiLight);
    this.scene.remove(this.windowBounceLight);
  }
}
