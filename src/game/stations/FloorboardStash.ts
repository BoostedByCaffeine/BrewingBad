import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';
import { createLinoleumPBRMaterial, createWoodPBRMaterial } from '../core/ProceduralPBRFactory';
import { SpringDamper1D } from '../core/MicroPhysics';
import { clamp01, easeInOutCubic, easeOutBack } from '../core/BrewActionQueue';

export type HatchAnimStage = 'idle' | 'opening' | 'transferring' | 'closing';

/**
 * Clickable recessed RV Floorboard Stash Hatch seated cleanly in the open RV lab aisle:
 * Position: (0.34, 0.510, -0.58), frame 0.44 x 0.34 (X in [0.12..0.56], Z in [-0.75..-0.41]).
 * Clears rightCabinet (X >= 0.64) by 8cm and frontCabinet (Z <= -0.98) by 23cm with zero overlap.
 *
 * Features a choreographed 3-stage state machine when hiding or retrieving Blue Crysta-Syrup:
 *   1. opening (0.22s): brass pull-ring flips up, hinged floorboard swings smoothly 0 -> 92 deg.
 *   2. transferring (0.34s): Blue Crysta-Syrup bottle arcs cleanly down into the foam-lined
 *      subfloor cradle (with damped settle bounce) or lifts cleanly back out toward the rack.
 *   3. closing (0.24s): hinged lid seals smoothly flush and brass pull-ring folds back flat.
 */
export class FloorboardStash {
  public readonly group = new THREE.Group();
  private lidPivot = new THREE.Group();
  private pullRingPivot = new THREE.Group();
  private hiddenBottle: THREE.Group;
  private alertRing: THREE.Mesh;

  private stashed = false;
  private targetStashed = false;
  private animStage: HatchAnimStage = 'idle';
  private stageTimer = 0;
  private openAnim = 0; // 0 = closed, 1 = open
  private urgentHighlight = false;
  private settleSpring = new SpringDamper1D(160, 14, 0.8);
  private midpointFired = false;
  private onRackBottleVisibilityChange: ((stashed: boolean) => void) | null = null;

  private readonly OPEN_DUR = 0.22;
  private readonly TRANSFER_DUR = 0.34;
  private readonly CLOSE_DUR = 0.24;

  // Local coordinates for the 3-stage bottle drop/lift Bezier arc
  private readonly bottleRestPos = new THREE.Vector3(0, 0.036, 0.01);
  private readonly bottleUpperPos = new THREE.Vector3(0.42, 0.54, -0.14);
  private readonly bottleCtrlPos = new THREE.Vector3(0.18, 0.46, -0.05);

  constructor() {
    this.group.name = 'FloorboardStash';
    // Seated flush on RV floor top (Y = 0.510) in open aisle clear of rightCabinet (X>=0.64) & frontCabinet (Z<=-0.98)
    this.group.position.set(0.34, 0.51, -0.58);

    const linoleumMat = createLinoleumPBRMaterial();
    linoleumMat.polygonOffset = true;
    linoleumMat.polygonOffsetFactor = -1;
    linoleumMat.polygonOffsetUnits = -1;

    const trimWood = createWoodPBRMaterial({ baseHex: '#593B22', grainHex: '#331F0E', plankCount: 3, roughness: 0.78 });
    trimWood.polygonOffset = true;
    trimWood.polygonOffsetFactor = -1;
    trimWood.polygonOffsetUnits = -1;

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xcba142, roughness: 0.3, metalness: 0.86 });
    const cavityMat = new THREE.MeshStandardMaterial({ color: 0x0d1013, roughness: 0.94 });
    const foamMat = new THREE.MeshStandardMaterial({ color: 0x1e252c, roughness: 0.96, metalness: 0.02 });

    // Outer recessed walnut bezel flush with RV floor (0.44 x 0.34)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.014, 0.34), trimWood);
    frame.name = 'FloorboardFrame';
    frame.position.y = 0.004;
    frame.receiveShadow = true;

    // Dark recessed sub-floor compartment + foam-lined bottle cradle rails
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.01, 0.28), cavityMat);
    cavity.position.y = 0.008;

    const foamBackRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.045), foamMat);
    foamBackRail.position.set(0, 0.018, -0.055);
    const foamFrontRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.045), foamMat);
    foamFrontRail.position.set(0, 0.018, 0.075);

    // Stashed Blue Crysta-Syrup bottle resting inside cradle (animated across 3 stages)
    this.hiddenBottle = new THREE.Group();
    this.hiddenBottle.name = 'FloorboardHiddenBottle';
    const bottleMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00b8d4,
      emissiveIntensity: 1.4,
      roughness: 0.16,
    });
    const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.16, 14), bottleMat);
    bottleBody.rotation.z = Math.PI / 2;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.022, 0.032, 10),
      new THREE.MeshStandardMaterial({ color: 0x1b2025, roughness: 0.5 })
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.set(0.094, 0, 0);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.022, 10),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.25 })
    );
    collar.rotation.z = Math.PI / 2;
    collar.position.set(0.072, 0, 0);
    this.hiddenBottle.add(bottleBody, collar, cap);
    this.hiddenBottle.position.copy(this.bottleRestPos);
    this.hiddenBottle.visible = false;

    // Hinged linoleum floorboard hatch lid (pivots cleanly around rear edge -Z = -0.14)
    this.lidPivot.position.set(0, 0.014, -0.14);
    const lidBoard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.016, 0.28), linoleumMat);
    lidBoard.position.set(0, 0, 0.14);
    lidBoard.receiveShadow = true;

    // Brass recessed pull-plate + articulated pull-ring that flips up before opening
    const pullBase = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.005, 0.044), brassMat);
    pullBase.position.set(0, 0.01, 0.235);
    this.pullRingPivot.position.set(0, 0.013, 0.22);
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0038, 8, 16), brassMat);
    pullRing.rotation.x = Math.PI / 2;
    pullRing.position.set(0, 0, 0.015);
    this.pullRingPivot.add(pullRing);

    for (const hx of [-0.125, 0.125]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.044, 8), brassMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(hx, 0.008, 0.005);
      this.lidPivot.add(hinge);
    }

    this.lidPivot.add(lidBoard, pullBase, this.pullRingPivot);

    // Urgent amber halo when ASAC Hank approaches while contraband is exposed
    this.alertRing = new THREE.Mesh(
      new THREE.RingGeometry(0.23, 0.275, 28),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.9,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    this.alertRing.rotation.x = -Math.PI / 2;
    this.alertRing.position.y = 0.018;
    this.alertRing.visible = false;

    // Tightly fitted click collider strictly bounding the hatch + cavity
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.36),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.name = 'FloorboardHitBox';
    hitBox.position.y = 0.07;

    this.group.add(
      frame,
      cavity,
      foamBackRail,
      foamFrontRail,
      this.hiddenBottle,
      this.lidPivot,
      this.alertRing,
      hitBox
    );
  }

  /**
   * Optional hook fired when the bottle physically departs/returns to the upper pipette rack,
   * eliminating instant visibility popping between rack and floorboard cavity.
   */
  setRackBottleCallback(cb: (stashed: boolean) => void): void {
    this.onRackBottleVisibilityChange = cb;
  }

  setStashed(stashed: boolean, animateLift = true): void {
    this.targetStashed = stashed;
    if (!animateLift) {
      this.stashed = stashed;
      this.animStage = 'idle';
      this.stageTimer = 0;
      this.openAnim = 0;
      this.lidPivot.rotation.x = 0;
      this.pullRingPivot.rotation.x = 0;
      this.hiddenBottle.visible = stashed;
      this.hiddenBottle.position.copy(this.bottleRestPos);
      this.hiddenBottle.rotation.set(0, 0, 0);
      this.onRackBottleVisibilityChange?.(stashed);
      return;
    }

    // Begin choreographed 3-stage hatch cycle: opening -> transferring -> closing
    this.animStage = 'opening';
    this.stageTimer = 0;
    this.midpointFired = false;
    if (stashed) {
      // Bottle starts up near rack and will arc down once lid opens
      this.hiddenBottle.visible = false;
    } else {
      // Bottle is already resting inside the cavity ready to lift once lid opens
      this.hiddenBottle.visible = true;
      this.hiddenBottle.position.copy(this.bottleRestPos);
      this.hiddenBottle.rotation.set(0, 0, 0);
    }
  }

  isStashed(): boolean {
    return this.targetStashed;
  }

  getAnimStage(): HatchAnimStage {
    return this.animStage;
  }

  isAnimating(): boolean {
    return this.animStage !== 'idle';
  }

  setUrgentHighlight(active: boolean): void {
    this.urgentHighlight = active;
    this.alertRing.visible = active;
  }

  getWorldCenter(out: THREE.Vector3): THREE.Vector3 {
    return this.group.getWorldPosition(out);
  }

  update(dt: number, elapsed: number): void {
    if (this.animStage === 'opening') {
      this.stageTimer += dt;
      const t = clamp01(this.stageTimer / this.OPEN_DUR);
      this.openAnim = easeInOutCubic(t);
      const ringLift = easeOutBack(clamp01(t * 1.4));
      this.pullRingPivot.rotation.x = -ringLift * 1.35;
      this.lidPivot.rotation.x = -this.openAnim * (Math.PI * 0.51);

      if (t >= 1) {
        this.animStage = 'transferring';
        this.stageTimer = 0;
        if (this.targetStashed && !this.midpointFired) {
          // Bottle leaves upper rack and enters descending arc
          this.midpointFired = true;
          this.onRackBottleVisibilityChange?.(true);
          this.hiddenBottle.visible = true;
        }
      }
    } else if (this.animStage === 'transferring') {
      this.stageTimer += dt;
      const rawT = clamp01(this.stageTimer / this.TRANSFER_DUR);
      const t = easeInOutCubic(rawT);
      // Stashing moves u: 0 (rack) -> 1 (cavity); Retrieving moves u: 1 (cavity) -> 0 (rack)
      const u = this.targetStashed ? t : 1 - t;
      const inv = 1 - u;

      // Quadratic Bezier arc from upper pipette rack into foam subfloor cradle
      const bx =
        inv * inv * this.bottleUpperPos.x +
        2 * inv * u * this.bottleCtrlPos.x +
        u * u * this.bottleRestPos.x;
      const by =
        inv * inv * this.bottleUpperPos.y +
        2 * inv * u * this.bottleCtrlPos.y +
        u * u * this.bottleRestPos.y;
      const bz =
        inv * inv * this.bottleUpperPos.z +
        2 * inv * u * this.bottleCtrlPos.z +
        u * u * this.bottleRestPos.z;

      this.hiddenBottle.visible = true;
      this.hiddenBottle.position.set(bx, by, bz);
      // Smoothly rotate from upright (-90 deg on Z) to flat resting horizontal (0)
      this.hiddenBottle.rotation.set(0, inv * 0.45, -inv * (Math.PI * 0.46));

      if (rawT >= 1) {
        this.stashed = this.targetStashed;
        if (this.targetStashed) {
          this.hiddenBottle.position.copy(this.bottleRestPos);
          this.hiddenBottle.rotation.set(0, 0, 0);
          this.settleSpring.impulse(-0.18);
        } else {
          this.hiddenBottle.visible = false;
          if (!this.midpointFired) {
            this.midpointFired = true;
            this.onRackBottleVisibilityChange?.(false);
          }
        }
        this.animStage = 'closing';
        this.stageTimer = 0;
      }
    } else if (this.animStage === 'closing') {
      this.stageTimer += dt;
      const t = clamp01(this.stageTimer / this.CLOSE_DUR);
      this.openAnim = 1 - easeInOutCubic(t);
      this.lidPivot.rotation.x = -this.openAnim * (Math.PI * 0.51);
      this.pullRingPivot.rotation.x = -this.openAnim * 1.35;

      if (t >= 1) {
        this.openAnim = 0;
        this.lidPivot.rotation.x = 0;
        this.pullRingPivot.rotation.x = 0;
        this.animStage = 'idle';
        this.stageTimer = 0;
      }
    }

    // Damped settle bounce when bottle lands in foam cradle
    const bounceY = this.settleSpring.step(dt, 0);
    if (this.animStage !== 'transferring' && this.hiddenBottle.visible) {
      this.hiddenBottle.position.y = this.bottleRestPos.y + bounceY * 0.04;
    }

    if (this.urgentHighlight) {
      const s = 1 + Math.sin(elapsed * 5.2) * 0.08;
      this.alertRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
