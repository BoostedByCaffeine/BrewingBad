import * as THREE from 'three/webgpu';
import {
  createBaseHumanoidRig,
  updateHeadLookAt,
  updateRigBlinkingAndBreath,
  type HumanoidRigParts,
} from '../assets/characters/characterUtils';
import { disposeObject3D } from '../core/disposeUtils';
import { getEnvDetailTier } from '../scene/backdrops/kit/GeometryMergeUtils';
import { createFederalDEASUV } from '../scene/backdrops/kit/SculptedVehicles';
import { BalanceEngine } from './BalanceEngine';

export interface HankInspectionEvent {
  type: 'passed' | 'busted';
}

/**
 * Manages the exterior Black DEA SUV (visible from 25%+ Heat) and
 * ASAC Hank Brew-der's 25s (30s with Stray Cat) Spot Check walk-up & counter scan.
 */
export class DEAInspectionManager {
  public readonly group = new THREE.Group();
  private suvGroup = new THREE.Group();
  private redStrobeMat: THREE.MeshStandardMaterial;
  private blueStrobeMat: THREE.MeshStandardMaterial;

  private hankRig: HumanoidRigParts;
  private active = false;
  private phase: 'idle' | 'approaching' | 'scanning' | 'departing' = 'idle';
  private timer = 0;
  private totalCheckSec = 25;
  private scanElapsed = 0;
  private departTimer = 0;

  private readonly startPos = new THREE.Vector3(6.8, 0, -2.8);
  // Lane 2 offset (-0.82 Z) keeps Hank cleanly beside any active Lane 1 customer at (1.88, -0.22)
  private readonly windowPos = new THREE.Vector3(2.48, 0, -0.82);

  // Stage-specific collision-free pull-up bays for Hank's Federal DEA SUV (including contact-shadow clearance)
  private static readonly STAGE_SUV_BAYS: Record<number, { x: number; z: number; rotY: number; hankStartX: number; hankStartZ: number }> = {
    1: { x: 8.6, z: 3.4, rotY: -2.25, hankStartX: 6.4, hankStartZ: 2.1 },
    2: { x: 6.6, z: 3.9, rotY: -2.38, hankStartX: 5.4, hankStartZ: 2.3 },
    3: { x: 9.15, z: -3.5, rotY: -Math.PI / 2, hankStartX: 6.6, hankStartZ: -2.8 },
    4: { x: 7.55, z: -4.2, rotY: -0.58, hankStartX: 6.2, hankStartZ: -2.7 },
  };

  constructor() {
    this.group.name = 'DEAInspectionManager';

    // 1. Sculpted Unmarked Black Federal DEA Tactical SUV (visible at 25%+ Heat)
    const builtSuv = createFederalDEASUV(getEnvDetailTier());
    this.suvGroup = builtSuv.group;
    this.redStrobeMat = builtSuv.redStrobeMat;
    this.blueStrobeMat = builtSuv.blueStrobeMat;
    this.suvGroup.position.set(8.6, 0, -4.4);
    this.suvGroup.rotation.y = -0.58;
    this.suvGroup.visible = false;
    this.group.add(this.suvGroup);

    // 2. ASAC Hank Brew-der High-Polish Composite Character Rig
    this.hankRig = createBaseHumanoidRig({
      skinHex: '#E5B293',
      skinColor: 0xe5b293,
      shirtColor: 0xc2b083, // Khaki short-sleeve polo
      shirtPattern: 'cotton',
      pantsColor: 0x3b444f, // Charcoal tactical slacks
      pantsPattern: 'cotton',
      shoeColor: 0x261d17,
      isBoot: true,
      shortSleeves: true,
      beltColor: 0x1c1714,
      eyeHex: '#3B5C70',
      browHex: '#5E4738',
      stubbleAlpha: 0.16,
      smirk: false,
      frown: true,
      cheekLines: true,
      heightScale: 1.04,
      torsoBulk: 1.18, // Broad-shouldered federal agent build
    });

    // Polo collar flap + buttoned placket
    const poloMat = new THREE.MeshStandardMaterial({ color: 0xb7a477, roughness: 0.72 });
    const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.055), poloMat);
    collarL.position.set(-0.052, 0.525, 0.068);
    collarL.rotation.set(0.28, 0.3, -0.2);
    const collarR = collarL.clone();
    collarR.position.x = 0.052;
    collarR.rotation.y = -0.3;
    collarR.rotation.z = 0.2;
    this.hankRig.torso.add(collarL, collarR);

    // Clipped gleaming Gold DEA Shield Badge on belt & chest lanyard
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf5c542,
      emissive: 0x5c4200,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.92,
    });
    const badgeHolder = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.095, 0.022),
      new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.65 })
    );
    badgeHolder.position.set(0.145, 0.06, 0.132);
    const badgeShield = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.01, 6), goldMat);
    badgeShield.rotation.x = Math.PI / 2;
    badgeShield.position.set(0.145, 0.065, 0.145);
    this.hankRig.hips.add(badgeHolder, badgeShield);

    // Wraparound dark aviator shades
    const shadesMat = new THREE.MeshStandardMaterial({ color: 0x111519, roughness: 0.12, metalness: 0.78 });
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.028, 0.012), shadesMat);
    lensL.position.set(-0.036, 0.018, 0.114);
    const lensR = lensL.clone();
    lensR.position.x = 0.036;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.01), goldMat);
    bridge.position.set(0, 0.024, 0.114);
    this.hankRig.head.add(lensL, lensR, bridge);

    this.hankRig.root.position.copy(this.startPos);
    this.hankRig.root.visible = false;
    this.group.add(this.hankRig.root);
  }

  setHeatLevel(deaHeat: number, stageId: number): void {
    const bay = DEAInspectionManager.STAGE_SUV_BAYS[stageId] ?? DEAInspectionManager.STAGE_SUV_BAYS[4];
    this.suvGroup.position.set(bay.x, 0, bay.z);
    this.suvGroup.rotation.y = bay.rotY;
    this.startPos.set(bay.hankStartX, 0, bay.hankStartZ);
    // Unmarked SUV parks across the lot at 25%+ DEA Heat on Stage 3+ (or any stage if Heat >= 25 via dev trigger)
    this.suvGroup.visible = deaHeat >= 25 || this.active || (stageId >= 3 && deaHeat >= 20);
  }

  startSpotCheck(hasStrayCat: boolean): void {
    this.active = true;
    this.phase = 'approaching';
    this.totalCheckSec = BalanceEngine.getHankSpotCheckDuration(hasStrayCat ? ['junkyard_cat'] : []);
    this.timer = this.totalCheckSec;
    this.scanElapsed = 0;
    this.suvGroup.visible = true;
    this.hankRig.root.visible = true;
    this.hankRig.root.position.copy(this.startPos);
    this.hankRig.root.rotation.y = -Math.PI / 2;
  }

  cancel(): void {
    this.active = false;
    this.phase = 'idle';
    this.timer = 0;
    this.hankRig.root.visible = false;
    this.redStrobeMat.emissiveIntensity = 0;
    this.blueStrobeMat.emissiveIntensity = 0;
  }

  isActive(): boolean {
    return this.active;
  }

  getRemainingSec(): number {
    return this.active ? Math.max(0, this.timer) : 0;
  }

  getHankHeadWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    out.copy(this.hankRig.root.position);
    out.y += 1.98;
    return out;
  }

  update(
    dt: number,
    elapsed: number,
    blueSyrupExposed: boolean,
    walterWorldPos?: THREE.Vector3
  ): HankInspectionEvent | null {
    // Dashboard strobes flash only while active inspection is underway
    if (this.active && (this.phase === 'approaching' || this.phase === 'scanning')) {
      const alt = Math.floor(elapsed * 7) % 2 === 0;
      this.redStrobeMat.emissiveIntensity = alt ? 3.2 : 0.1;
      this.blueStrobeMat.emissiveIntensity = alt ? 0.1 : 3.2;
    } else {
      this.redStrobeMat.emissiveIntensity = 0;
      this.blueStrobeMat.emissiveIntensity = 0;
    }

    if (!this.active) return null;

    updateRigBlinkingAndBreath(this.hankRig, dt, elapsed);

    if (this.phase === 'approaching') {
      this.timer = Math.max(0, this.timer - dt);
      const progress = Math.min(1, 1 - this.timer / Math.max(1, this.totalCheckSec - 2.2));
      this.hankRig.root.position.lerpVectors(this.startPos, this.windowPos, progress);
      this.hankRig.root.rotation.y = -Math.PI / 2 + Math.atan2(this.windowPos.z - this.startPos.z, this.windowPos.x - this.startPos.x) * 0.1;

      // Confident federal stride
      const walk = Math.sin(elapsed * 6.4);
      this.hankRig.legL.rotation.x = walk * 0.42;
      this.hankRig.legR.rotation.x = -walk * 0.42;
      this.hankRig.armL.rotation.x = -walk * 0.3;
      this.hankRig.armR.rotation.x = walk * 0.3;
      this.hankRig.hips.position.y = 0.96 + Math.abs(Math.cos(elapsed * 6.4)) * 0.03;
      if (walterWorldPos) {
        updateHeadLookAt(this.hankRig, walterWorldPos, dt, 0.52, 0.24);
      }

      if (this.timer <= 2.2) {
        this.phase = 'scanning';
        this.scanElapsed = 0;
      }
      return null;
    }

    if (this.phase === 'scanning') {
      this.timer = Math.max(0, this.timer - dt);
      this.scanElapsed += dt;
      this.hankRig.root.position.copy(this.windowPos);
      this.hankRig.root.rotation.y = -Math.PI / 2;

      // Hands-on-hips counter inspection sweep
      this.hankRig.legL.rotation.x *= 0.85;
      this.hankRig.legR.rotation.x *= 0.85;
      this.hankRig.armL.rotation.set(0.12, 0, 0.36);
      this.hankRig.armR.rotation.set(0.12, 0, -0.36);
      this.hankRig.forearmL.rotation.set(-0.45, 0, -0.35);
      this.hankRig.forearmR.rotation.set(-0.45, 0, 0.35);
      this.hankRig.head.rotation.y = Math.sin(this.scanElapsed * 3.1) * 0.45;
      this.hankRig.head.rotation.x = 0.12;

      if (this.timer <= 0) {
        this.phase = 'departing';
        this.departTimer = 2.6;
        return { type: blueSyrupExposed ? 'busted' : 'passed' };
      }
      return null;
    }

    if (this.phase === 'departing') {
      this.departTimer = Math.max(0, this.departTimer - dt);
      const t = 1 - this.departTimer / 2.6;
      this.hankRig.root.position.lerpVectors(this.windowPos, this.startPos, t);
      this.hankRig.root.rotation.y = Math.PI / 2;
      const walk = Math.sin(elapsed * 6.8);
      this.hankRig.legL.rotation.x = walk * 0.44;
      this.hankRig.legR.rotation.x = -walk * 0.44;
      this.hankRig.armL.rotation.set(-walk * 0.32, 0, 0);
      this.hankRig.armR.rotation.set(walk * 0.32, 0, 0);
      this.hankRig.forearmL.rotation.set(0, 0, 0);
      this.hankRig.forearmR.rotation.set(0, 0, 0);
      this.hankRig.head.rotation.set(0, 0, 0);

      if (this.departTimer <= 0) {
        this.active = false;
        this.phase = 'idle';
        this.hankRig.root.visible = false;
      }
    }

    return null;
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
