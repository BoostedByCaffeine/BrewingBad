import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';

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
  private activeBackdrop: BaseBackdrop | null = null;
  private clutterScale = 1.0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.horizonGroup.name = 'AntiVoidHorizonLayer3';
    this.scene.add(this.horizonGroup);

    // Warm/cool 3-point outdoor daylight contrast rig
    this.sunLight = new THREE.DirectionalLight(0xffd2a1, 2.35);
    this.sunLight.position.set(18, 22, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 65;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 16;
    this.sunLight.shadow.camera.bottom = -16;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0x8bb6db, 0x805132, 0.85);
    this.scene.add(this.hemiLight);
  }

  getSunLight(): THREE.DirectionalLight {
    return this.sunLight;
  }

  setShadowMapSize(size: number): void {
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

    // 4. Color-Matched FogExp2 & Light Temperature Sync
    this.scene.fog = new THREE.FogExp2(palette.fogHex, palette.fogDensity);
    this.scene.background = new THREE.Color(palette.fogHex);
    this.sunLight.color.setHex(palette.sunColor);
    this.sunLight.intensity = palette.sunIntensity;
    this.hemiLight.color.setHex(palette.hemiSky);
    this.hemiLight.groundColor.setHex(palette.hemiGround);
    this.hemiLight.intensity = palette.hemiIntensity;
  }

  mountBackdrop(backdrop: BaseBackdrop): void {
    if (this.activeBackdrop) {
      this.activeBackdrop.dispose(this.scene);
      this.activeBackdrop = null;
    }
    this.buildLayer3Horizon(backdrop.palette);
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
    disposeObject3D(this.horizonGroup);
    this.scene.remove(this.horizonGroup);
    this.scene.remove(this.sunLight);
    this.scene.remove(this.hemiLight);
  }
}
