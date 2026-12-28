import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';
import { STAGE_WARDROBES } from '../data/NPCWardrobeConfig';
import { createGenericCustomerRig, type AnimatedGenericCustomer } from '../scene/CharacterAnimator';
import {
  calculateRivalSaleTurfDrain,
  decideCustomerShopChoice,
  evaluateShopAttraction,
  type RivalCompetitionInput,
} from './rivalCompetition';
import type { NPCSeparationSolver, SeparationOutput } from './NPCSeparationSolver';

type RivalShopperState = 'walking_to_krazy' | 'queued_at_krazy' | 'leaving_krazy' | 'defecting_to_rv';

interface RivalShopper {
  id: string;
  rig: AnimatedGenericCustomer;
  carriedDonut: THREE.Group;
  state: RivalShopperState;
  slotIndex: number;
  waitTimer: number;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  faceAngle: number;
}

export interface RivalTrafficCallbacks {
  onKrazyServe: () => void;
  onKrazySale: (turfDrain: number) => void;
  onPromoToggle: (active: boolean) => void;
  onPoachedToRV: (shopperName: string) => void;
}

const KRAZY_COUNTER_WORLD = new THREE.Vector3(6.45, 0, -1.78);
// Positioned strictly in front of Krazy-Bake (5.95, -0.95) & porch deck (shack-local lz >= 3.05), clear of RV Lane 4 (X=3.85)
const KRAZY_QUEUE_SLOTS: { x: number; z: number }[] = [
  { x: 5.18, z: -0.62 },
  { x: 4.82, z: -1.52 },
  { x: 5.12, z: 0.36 },
];

// All spawn & exit anchors lie on the open south-front desert lot so shoppers never walk through Krazy Cake's walls
const SPAWN_POINTS: { x: number; z: number }[] = [
  { x: 6.6, z: 5.8 },
  { x: 8.2, z: 5.4 },
  { x: 5.4, z: 6.2 },
];

const EXIT_POINTS: { x: number; z: number }[] = [
  { x: 9.8, z: 6.2 },
  { x: 6.8, z: 7.2 },
  { x: 11.2, z: 4.8 },
];

/**
 * Manages live desert pedestrians choosing between Walter's RV and Krazy-Bake's Krazy Cake shack.
 * Shoppers visibly queue at Krazy Cake, get served donuts & hot drip, drain modest Turf per sale,
 * respond to Krazy-Bake's $1 Flash Promo megaphone, and defect across the lot to the player's RV
 * when Walter delivers high-purity streaks!
 */
export class RivalShopTraffic {
  public readonly group = new THREE.Group();

  private shoppers: RivalShopper[] = [];
  private nextId = 1;
  private wardrobeCursor = 0;

  private spawnTimer = 3.5;
  private promoActive = false;
  private promoTimer = 22; // First promo hits ~22s into a shift
  private rivalSalesCount = 0;
  private customersPoached = 0;
  private callbacks: RivalTrafficCallbacks;

  private readonly bubbleAnchor = new THREE.Vector3(6.85, 2.78, -1.55);
  private readonly _steerOut: SeparationOutput = { vx: 0, vz: 0 };
  private readonly _hardPos = { x: 0, z: 0 };

  constructor(callbacks: RivalTrafficCallbacks) {
    this.group.name = 'RivalShopTraffic';
    this.callbacks = callbacks;
  }

  registerForSeparation(solver: NPCSeparationSolver): void {
    for (let i = 0; i < this.shoppers.length; i++) {
      const s = this.shoppers[i];
      solver.registerAgent(s.id, s.x, s.z, 0.44, s.state !== 'queued_at_krazy');
    }
  }

  private createCarriedSnack(): THREE.Group {
    const snack = new THREE.Group();
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.032, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.55 })
    );
    const donut = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.02, 8, 12),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.34 })
    );
    donut.rotation.x = Math.PI / 2;
    donut.position.set(0.06, 0.02, 0);
    snack.add(cup, donut);
    snack.position.set(0.24, 1.02, 0.2);
    snack.visible = false;
    return snack;
  }

  resetForStage(stageId: number, seedAmbientShoppers = true): void {
    this.clearAll();
    this.rivalSalesCount = 0;
    this.customersPoached = 0;
    this.promoActive = false;
    this.promoTimer = 20;
    this.spawnTimer = 4.0;
    this.callbacks.onPromoToggle(false);

    if (stageId !== 1) return;
    if (seedAmbientShoppers) {
      // Seed 2 immediate Krazy Cake shoppers so the rival shop is visibly active from frame 1
      this.spawnKrazyShopper(0, true);
      this.spawnKrazyShopper(1, false);
    }
  }

  clearAll(): void {
    for (const s of this.shoppers) {
      this.group.remove(s.rig.group);
      s.rig.dispose();
    }
    this.shoppers = [];
  }

  getQueueLength(): number {
    return this.shoppers.filter((s) => s.state === 'queued_at_krazy' || s.state === 'walking_to_krazy').length;
  }

  isPromoActive(): boolean {
    return this.promoActive;
  }

  getRivalSalesCount(): number {
    return this.rivalSalesCount;
  }

  getCustomersPoached(): number {
    return this.customersPoached;
  }

  getBubbleAnchorWorld(): THREE.Vector3 {
    return this.bubbleAnchor;
  }

  triggerPromoNow(): void {
    this.promoActive = true;
    this.promoTimer = 14;
    this.callbacks.onPromoToggle(true);
    if (this.getQueueLength() < KRAZY_QUEUE_SLOTS.length) {
      const slot = this.findFreeSlot();
      if (slot >= 0) this.spawnKrazyShopper(slot, false);
    }
  }

  /**
   * Attempts to poach a shopper out of Krazy Cake's line after Walter serves a high-purity cup.
   * Returns true if a visible Krazy Cake shopper defects and walks across the lot to the RV!
   */
  tryPoachCustomer(input: RivalCompetitionInput, force = false): boolean {
    const candidates = this.shoppers.filter((s) => s.state === 'queued_at_krazy' || s.state === 'walking_to_krazy');
    if (candidates.length === 0) return false;

    const { poachChance } = evaluateShopAttraction(input);
    if (!force && Math.random() > poachChance) return false;

    const target = candidates[candidates.length - 1];
    target.state = 'defecting_to_rv';
    target.slotIndex = -1;
    target.targetX = 2.45;
    target.targetZ = 0.25;
    target.rig.setWalking(true);
    this.customersPoached += 1;
    return true;
  }

  private findFreeSlot(): number {
    for (let i = 0; i < KRAZY_QUEUE_SLOTS.length; i++) {
      const occupied = this.shoppers.some(
        (s) => s.slotIndex === i && (s.state === 'queued_at_krazy' || s.state === 'walking_to_krazy')
      );
      if (!occupied) return i;
    }
    return -1;
  }

  private spawnKrazyShopper(slotIndex: number, startNearSlot: boolean): void {
    const wardrobes = STAGE_WARDROBES[1];
    const palette = wardrobes[(this.wardrobeCursor + 2) % wardrobes.length];
    this.wardrobeCursor += 1;

    const rig = createGenericCustomerRig(palette);
    const carriedDonut = this.createCarriedSnack();
    rig.group.add(carriedDonut);

    const slot = KRAZY_QUEUE_SLOTS[slotIndex];
    const spawn = SPAWN_POINTS[this.nextId % SPAWN_POINTS.length];
    const startX = startNearSlot ? slot.x - 0.35 : spawn.x;
    const startZ = startNearSlot ? slot.z + 1.45 : spawn.z;

    rig.group.position.set(startX, 0, startZ);
    rig.setWalking(true);
    this.group.add(rig.group);

    const faceAngle = Math.atan2(KRAZY_COUNTER_WORLD.x - slot.x, KRAZY_COUNTER_WORLD.z - slot.z);

    this.shoppers.push({
      id: `krazy_shopper_${this.nextId++}`,
      rig,
      carriedDonut,
      state: 'walking_to_krazy',
      slotIndex,
      waitTimer: 5.5 + Math.random() * 3.5,
      x: startX,
      z: startZ,
      targetX: slot.x,
      targetZ: slot.z,
      faceAngle,
    });
  }

  update(
    dt: number,
    elapsed: number,
    stageId: number,
    activeGameplay: boolean,
    competitionInput: RivalCompetitionInput,
    separationSolver?: NPCSeparationSolver
  ): void {
    if (stageId !== 1) return;

    // 1. Promo megaphone cycle during active gameplay
    if (activeGameplay) {
      this.promoTimer -= dt;
      if (this.promoTimer <= 0) {
        this.promoActive = !this.promoActive;
        this.promoTimer = this.promoActive ? 14 : 26;
        this.callbacks.onPromoToggle(this.promoActive);
      }

      // 2. Spawn desert foot traffic & decide shop preference
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = this.promoActive ? 5.2 : 7.8;
        const freeSlot = this.findFreeSlot();
        if (freeSlot >= 0) {
          const choice = decideCustomerShopChoice(
            { ...competitionInput, krazyQueueLength: this.getQueueLength(), krazyPromoActive: this.promoActive },
            Math.random()
          );
          if (choice === 'krazy_cake' || this.getQueueLength() === 0) {
            this.spawnKrazyShopper(freeSlot, false);
          }
        }
      }
    }

    // 3. Advance all shoppers cleanly
    const toRemove: string[] = [];
    for (const s of this.shoppers) {
      s.rig.update(dt, elapsed);

      if (s.state === 'walking_to_krazy') {
        const dx = s.targetX - s.x;
        const dz = s.targetZ - s.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.16) {
          s.x = s.targetX;
          s.z = s.targetZ;
          s.state = 'queued_at_krazy';
          s.rig.setWalking(false);
          s.rig.group.rotation.y = s.faceAngle;
        } else {
          const speed = 1.48;
          if (separationSolver) {
            separationSolver.computeSteeredVelocity(s.id, s.x, s.z, dx / dist, dz / dist, 0.44, speed, this._steerOut);
            separationSolver.resolveHardPosition(s.id, s.x + this._steerOut.vx * dt, s.z + this._steerOut.vz * dt, 0.44, this._hardPos);
            s.x = this._hardPos.x;
            s.z = this._hardPos.z;
            s.rig.group.rotation.y = Math.atan2(this._steerOut.vx, this._steerOut.vz);
          } else {
            s.x += (dx / dist) * speed * dt;
            s.z += (dz / dist) * speed * dt;
            s.rig.group.rotation.y = Math.atan2(dx, dz);
          }
        }
      } else if (s.state === 'queued_at_krazy') {
        // Gentle idle head turn toward Krazy Cake counter
        s.rig.group.rotation.y = s.faceAngle + Math.sin(elapsed * 1.1 + s.slotIndex) * 0.08;
        if (activeGameplay) {
          // Only front-most occupied slot gets served briskly
          s.waitTimer -= dt * (this.promoActive ? 1.35 : 1.0);
          if (s.waitTimer <= 0) {
            s.state = 'leaving_krazy';
            s.slotIndex = -1;
            s.carriedDonut.visible = true;
            s.rig.setExpression?.('delighted');
            const exit = EXIT_POINTS[this.rivalSalesCount % EXIT_POINTS.length];
            s.targetX = exit.x;
            s.targetZ = exit.z;
            s.rig.setWalking(true);

            this.rivalSalesCount += 1;
            this.callbacks.onKrazyServe();
            const drain = calculateRivalSaleTurfDrain(competitionInput.turfPercent, this.promoActive);
            this.callbacks.onKrazySale(drain);
          }
        }
      } else if (s.state === 'leaving_krazy') {
        const dx = s.targetX - s.x;
        const dz = s.targetZ - s.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.42) {
          toRemove.push(s.id);
        } else {
          const speed = 1.55;
          if (separationSolver) {
            separationSolver.computeSteeredVelocity(s.id, s.x, s.z, dx / dist, dz / dist, 0.44, speed, this._steerOut);
            separationSolver.resolveHardPosition(s.id, s.x + this._steerOut.vx * dt, s.z + this._steerOut.vz * dt, 0.44, this._hardPos);
            s.x = this._hardPos.x;
            s.z = this._hardPos.z;
            s.rig.group.rotation.y = Math.atan2(this._steerOut.vx, this._steerOut.vz);
          } else {
            s.x += (dx / dist) * speed * dt;
            s.z += (dz / dist) * speed * dt;
            s.rig.group.rotation.y = Math.atan2(dx, dz);
          }
        }
      } else if (s.state === 'defecting_to_rv') {
        const dx = s.targetX - s.x;
        const dz = s.targetZ - s.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.5) {
          toRemove.push(s.id);
          this.callbacks.onPoachedToRV('Desert Regular');
        } else {
          const speed = 1.95;
          s.rig.setExpression?.('eager');
          if (separationSolver) {
            separationSolver.computeSteeredVelocity(s.id, s.x, s.z, dx / dist, dz / dist, 0.44, speed, this._steerOut);
            separationSolver.resolveHardPosition(s.id, s.x + this._steerOut.vx * dt, s.z + this._steerOut.vz * dt, 0.44, this._hardPos);
            s.x = this._hardPos.x;
            s.z = this._hardPos.z;
            s.rig.group.rotation.y = Math.atan2(this._steerOut.vx, this._steerOut.vz);
          } else {
            s.x += (dx / dist) * speed * dt;
            s.z += (dz / dist) * speed * dt;
            s.rig.group.rotation.y = Math.atan2(dx, dz);
          }
        }
      }

      s.rig.group.position.set(s.x, 0, s.z);
    }

    if (toRemove.length > 0) {
      this.shoppers = this.shoppers.filter((s) => {
        if (!toRemove.includes(s.id)) return true;
        this.group.remove(s.rig.group);
        s.rig.dispose();
        return false;
      });
    }
  }

  dispose(): void {
    this.clearAll();
    disposeObject3D(this.group);
  }
}
