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

    // 1. 3-Stop Gradient Sky Dome (180m radius)
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 64;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d')!;
    const grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, palette.skyTop);
    grad.addColorStop(0.48, palette.skyMid);
    grad.addColorStop(0.68, palette.skyBottom);
    grad.addColorStop(1.0, palette.skyBottom);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 256);

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(175, 28, 18),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    this.horizonGroup.add(skyDome);

    // 2. Seamless 360-degree Horizon Silhouette Cylinder (135m radius)
    const horCanvas = document.createElement('canvas');
    horCanvas.width = 1024;
    horCanvas.height = 256;
    const hctx = horCanvas.getContext('2d')!;
    hctx.clearRect(0, 0, 1024, 256);

    // Subtle atmospheric horizon glow strip
    const hGrad = hctx.createLinearGradient(0, 100, 0, 256);
    hGrad.addColorStop(0, 'rgba(0,0,0,0)');
    hGrad.addColorStop(0.55, palette.horizonGlowHex);
    hGrad.addColorStop(1, palette.horizonSilhouetteHex);
    hctx.fillStyle = hGrad;
    hctx.fillRect(0, 120, 1024, 136);

    // Painted New Mexico flat-top mesas & distant mountain ridge silhouette (wraps seamlessly)
    hctx.fillStyle = palette.horizonSilhouetteHex;
    hctx.beginPath();
    hctx.moveTo(0, 256);
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 2;
      const mesaPlateau =
        Math.sin(angle * 3) * 26 +
        Math.cos(angle * 7 + 0.8) * 14 +
        (Math.sin(angle * 5) > 0.45 ? -22 : 0);
      const y = Math.max(92, Math.min(205, 168 + mesaPlateau));
      hctx.lineTo(t * 1024, y);
    }
    hctx.lineTo(1024, 256);
    hctx.closePath();
    hctx.fill();

    const horTex = new THREE.CanvasTexture(horCanvas);
    horTex.wrapS = THREE.RepeatWrapping;
    horTex.colorSpace = THREE.SRGBColorSpace;
    const horizonRing = new THREE.Mesh(
      new THREE.CylinderGeometry(132, 132, 54, 48, 1, true),
      new THREE.MeshBasicMaterial({
        map: horTex,
        transparent: true,
        side: THREE.BackSide,
        fog: true,
        depthWrite: false,
      })
    );
    horizonRing.position.y = 14;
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
