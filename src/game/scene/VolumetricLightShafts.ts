import * as THREE from 'three/webgpu';
import {
  abs,
  clamp,
  dot,
  float,
  normalView,
  oscSine,
  positionViewDirection,
  pow,
  smoothstep,
  time,
  uniform,
  uv,
} from 'three/tsl';
import { disposeObject3D } from '../core/disposeUtils';
import type { GraphicsPreset } from '../types';

interface StageBeamProfile {
  colorHex: number;
  interiorOpacity: number;
  exteriorOpacity: number;
  exteriorColorHex: number;
}

const STAGE_BEAM_PROFILES: Record<number, StageBeamProfile> = {
  1: { colorHex: 0xffd796, interiorOpacity: 0.145, exteriorOpacity: 0.0, exteriorColorHex: 0xffd796 },
  2: { colorHex: 0xf7bd74, interiorOpacity: 0.135, exteriorOpacity: 0.11, exteriorColorHex: 0xffe4b2 },
  3: { colorHex: 0xf49d68, interiorOpacity: 0.13, exteriorOpacity: 0.145, exteriorColorHex: 0xffad58 },
  4: { colorHex: 0x8fb8e6, interiorOpacity: 0.075, exteriorOpacity: 0.165, exteriorColorHex: 0xcbe4ff },
};

/**
 * Lightweight additive TSL volumetric light shafts for RV sunbeams (serving window & cab windshield)
 * and exterior downward light cones under Stage 2 halogen towers, Stage 3 sodium streetlamps,
 * and Stage 4 night LED parking-lot masts.
 */
export class VolumetricLightShafts {
  public readonly group = new THREE.Group();
  private readonly interiorGroup = new THREE.Group();
  private readonly stageConesGroup = new THREE.Group();

  private readonly interiorColorU = uniform(new THREE.Color(0xffd796));
  private readonly interiorOpacityU = uniform(0.14);
  private readonly exteriorColorU = uniform(new THREE.Color(0xcbe4ff));
  private readonly exteriorOpacityU = uniform(0.0);

  private readonly windowBeamPrimary: THREE.Mesh;
  private readonly windowBeamSecondary: THREE.Mesh;
  private readonly windshieldBeam: THREE.Mesh;

  private activeStageId = 1;
  private userEnabled = true;
  private presetAllows = true;
  private currentStageConeId = -1;

  constructor() {
    this.group.name = 'VolumetricLightShafts';
    this.group.add(this.interiorGroup, this.stageConesGroup);

    const interiorMat = this.createShaftMaterial(this.interiorColorU, this.interiorOpacityU, true);

    // 1. Primary RV Serving Window Sunbeam slanting across stainless workbench
    const winGeoA = new THREE.CylinderGeometry(0.46, 0.92, 2.55, 16, 1, true);
    this.windowBeamPrimary = new THREE.Mesh(winGeoA, interiorMat);
    this.windowBeamPrimary.position.set(0.54, 1.56, -0.46);
    this.windowBeamPrimary.rotation.set(0.14, 0.06, -0.78);
    this.windowBeamPrimary.renderOrder = 4;

    // 2. Secondary Narrow Serving Window Beam catching Bunsen steam & coffee cup
    const winGeoB = new THREE.CylinderGeometry(0.24, 0.56, 2.25, 14, 1, true);
    this.windowBeamSecondary = new THREE.Mesh(winGeoB, interiorMat);
    this.windowBeamSecondary.position.set(0.48, 1.64, -0.82);
    this.windowBeamSecondary.rotation.set(0.08, -0.1, -0.86);
    this.windowBeamSecondary.renderOrder = 4;

    // 3. Front Cab Panoramic Windshield Sunbeam dusting across dashboard & steering column
    const cabGeo = new THREE.CylinderGeometry(0.62, 1.05, 2.2, 16, 1, true);
    this.windshieldBeam = new THREE.Mesh(cabGeo, interiorMat);
    this.windshieldBeam.position.set(-0.08, 1.62, -2.56);
    this.windshieldBeam.rotation.set(0.84, 0.08, -0.14);
    this.windshieldBeam.renderOrder = 4;

    this.interiorGroup.add(this.windowBeamPrimary, this.windowBeamSecondary, this.windshieldBeam);
    this.setStage(1);
  }

  private createShaftMaterial(
    colorU: typeof this.interiorColorU,
    opacityU: typeof this.interiorOpacityU,
    isInterior: boolean
  ): THREE.MeshBasicNodeMaterial {
    const mat = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const vCoord = uv().y;
    const uCoord = uv().x;
    // Soft fade at top aperture and bottom ground contact so no hard geometry edge ever appears
    const topFade = smoothstep(float(1.0), float(0.84), vCoord);
    const botFade = smoothstep(float(0.0), float(0.32), vCoord);
    const lengthFade = topFade.mul(botFade);

    // Fresnel edge falloff: bright through center of shaft, zero at grazing cylinder silhouettes
    const viewAlign = abs(dot(normalView, positionViewDirection));
    const edgeFade = pow(clamp(viewAlign, float(0.0), float(1.0)), float(isInterior ? 1.85 : 1.55));

    // Gentle drifting dust-mote shimmer bands inside the beam
    const wispA = oscSine(uCoord.mul(12.56).add(time.mul(0.28)).add(vCoord.mul(3.5))).mul(0.16).add(0.84);
    const wispB = oscSine(vCoord.mul(9.2).sub(time.mul(0.42))).mul(0.12).add(0.88);

    mat.colorNode = colorU;
    mat.opacityNode = opacityU.mul(lengthFade).mul(edgeFade).mul(wispA).mul(wispB);
    return mat;
  }

  private rebuildStageCones(stageId: number): void {
    if (this.currentStageConeId === stageId) return;
    this.currentStageConeId = stageId;

    disposeObject3D(this.stageConesGroup);
    this.stageConesGroup.clear();

    if (stageId === 1) return;

    const coneMat = this.createShaftMaterial(this.exteriorColorU, this.exteriorOpacityU, false);

    if (stageId === 2) {
      // Stage 2 Halogen Floodlight Towers
      const towers: [number, number][] = [
        [14.2, 5.2],
        [14.8, -12.0],
      ];
      const geo = new THREE.CylinderGeometry(0.42, 3.6, 8.2, 16, 1, true);
      for (const [fx, fz] of towers) {
        const cone = new THREE.Mesh(geo, coneMat);
        cone.position.set(fx - 1.4, 4.1, fz);
        cone.rotation.z = 0.28;
        cone.renderOrder = 3;
        this.stageConesGroup.add(cone);
      }
    } else if (stageId === 3) {
      // Stage 3 Dusk Sodium Gooseneck Streetlamps
      const lamps: [number, number][] = [
        [12.0, -12.8],
        [12.0, 11.6],
        [26.5, -16.5],
        [26.5, 16.5],
      ];
      const geo = new THREE.CylinderGeometry(0.28, 3.2, 7.6, 16, 1, true);
      for (const [lx, lz] of lamps) {
        const cone = new THREE.Mesh(geo, coneMat);
        cone.position.set(lx, 3.85, lz);
        cone.renderOrder = 3;
        this.stageConesGroup.add(cone);
      }
    } else {
      // Stage 4 Night LED Double Parking Lot Masts
      const masts: [number, number][] = [
        [15.8, -17.6],
        [15.8, 17.6],
        [15.8, -2.4],
        [15.8, 4.8],
        [-12.0, -14.0],
        [-12.0, 14.0],
      ];
      const geo = new THREE.CylinderGeometry(0.55, 4.4, 8.8, 16, 1, true);
      for (const [mx, mz] of masts) {
        const cone = new THREE.Mesh(geo, coneMat);
        cone.position.set(mx, 4.4, mz);
        cone.renderOrder = 3;
        this.stageConesGroup.add(cone);
      }
    }
  }

  setStage(stageId: number): void {
    this.activeStageId = Math.max(1, Math.min(4, stageId));
    const prof = STAGE_BEAM_PROFILES[this.activeStageId] ?? STAGE_BEAM_PROFILES[1];
    this.interiorColorU.value.setHex(prof.colorHex);
    this.interiorOpacityU.value = prof.interiorOpacity;
    this.exteriorColorU.value.setHex(prof.exteriorColorHex);
    this.exteriorOpacityU.value = prof.exteriorOpacity;
    this.rebuildStageCones(this.activeStageId);
    this.syncVisibility();
  }

  setQualityPreset(preset: GraphicsPreset): void {
    this.presetAllows = preset === 'HIGH' || preset === 'ULTRA';
    this.syncVisibility();
  }

  setEnabled(enabled: boolean): void {
    this.userEnabled = enabled;
    this.syncVisibility();
  }

  private syncVisibility(): void {
    this.group.visible = this.userEnabled && this.presetAllows;
  }

  update(_dt: number, elapsed: number, sunPos?: THREE.Vector3): void {
    if (!this.group.visible) return;
    // Gently align interior sunbeam slant with sun elevation/azimuth across the shift
    if (sunPos) {
      const len = Math.max(1, Math.hypot(sunPos.x, sunPos.y, sunPos.z));
      const elev = sunPos.y / len;
      const slantZ = -0.62 - (1 - elev) * 0.34;
      const sway = Math.sin(elapsed * 0.45) * 0.015;
      this.windowBeamPrimary.rotation.z = slantZ + sway;
      this.windowBeamSecondary.rotation.z = slantZ - 0.08 - sway;
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
