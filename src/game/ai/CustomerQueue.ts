import * as THREE from 'three/webgpu';
import { GENERIC_CUSTOMER_NAMES, STAGE_WARDROBES } from '../data/NPCWardrobeConfig';
import { getRecipeById } from '../data/recipes';
import { createGenericCustomerRig, createJolzAndDuminikiRig, type AnimatedGenericCustomer } from '../scene/CharacterAnimator';
import { createTucoSalamancafeRig, type TucoRig } from '../assets/characters/tucoSalamancafe';
import { createSecretNpcRig, type SecretNpcRig } from '../assets/characters/secretNpc';
import { createSecretNpcPoloCapRig } from '../assets/characters/secretNpcPoloCap';
import { createSecretNpcSkaterRig } from '../assets/characters/secretNpcSkater';
import { createSecretNpcHikerRig } from '../assets/characters/secretNpcHiker';
import { BalanceEngine } from '../systems/BalanceEngine';
import { updateHeadLookAt } from '../assets/characters/characterUtils';
import type { NPCSeparationSolver, SeparationOutput } from './NPCSeparationSolver';
import type { ActiveCustomerSnapshot, CompanionId, CustomerArchetype, RecipeId } from '../types';

export interface ActiveCustomerEntity {
  snapshot: ActiveCustomerSnapshot;
  group: THREE.Group;
  genericRig?: AnimatedGenericCustomer;
  tucoRig?: TucoRig;
  secretRig?: SecretNpcRig;
  targetPos: THREE.Vector3;
  departMidPos: THREE.Vector3;
  departPos: THREE.Vector3;
  departMidReached: boolean;
  leaving: boolean;
  leaveTimer: number;
}

export class CustomerQueue {
  public readonly group = new THREE.Group();
  private current: ActiveCustomerEntity | null = null;
  private departing: ActiveCustomerEntity[] = [];
  private spawnDelay = 1.2;
  private idCounter = 1;
  private cupGlanceTimer = 0;
  private readonly cupLookPos = new THREE.Vector3(0.74, 1.32, -0.74);
  private readonly _steerOut: SeparationOutput = { vx: 0, vz: 0 };
  private readonly _hardPos = { x: 0, z: 0 };
  private onWalkout: (customer: ActiveCustomerSnapshot) => void;

  constructor(onWalkout: (customer: ActiveCustomerSnapshot) => void) {
    this.onWalkout = onWalkout;
  }

  registerForSeparation(solver: NPCSeparationSolver): void {
    if (this.current) {
      const p = this.current.group.position;
      const movable = this.current.snapshot.status !== 'waiting';
      solver.registerAgent(this.current.snapshot.id, p.x, p.z, 0.45, movable);
    }
    for (let i = 0; i < this.departing.length; i++) {
      const d = this.departing[i];
      solver.registerAgent(d.snapshot.id, d.group.position.x, d.group.position.z, 0.44, true);
    }
  }

  getActive(): ActiveCustomerEntity | null {
    return this.current;
  }

  getActiveSnapshot(): ActiveCustomerSnapshot | null {
    return this.current ? { ...this.current.snapshot } : null;
  }

  getHeadWorldPosition(out: THREE.Vector3): boolean {
    if (!this.current) return false;
    out.copy(this.current.group.position);
    out.y += 1.98;
    return true;
  }

  spawnCustomer(options: {
    stageId: number;
    unlockedItems: string[];
    archetype?: CustomerArchetype;
  }): ActiveCustomerSnapshot {
    // Move any existing customer aside if forcing boss cut-in
    if (this.current) {
      this.dismissCurrent(false);
    }

    const archetype: CustomerArchetype = options.archetype ?? 'generic';
    const hasBlue = options.unlockedItems.includes('blue_syrup');
    const hasSandwich = options.unlockedItems.includes('crustless_sandwich');

    let recipeId: RecipeId = 'chili_p_drip';
    let name = 'Desert Customer';
    let requiredMinPurity = options.stageId === 1 ? 45 : 65;
    let forbidsChiliP = false;
    let maxPatience = 58;
    let isBoss = false;
    let isRare = false;

    const entityGroup = new THREE.Group();
    let genericRig: AnimatedGenericCustomer | undefined;
    let tucoRig: TucoRig | undefined;
    let secretRig: SecretNpcRig | undefined;

    if (archetype === 'tuco') {
      name = 'Tuco Salamancafe';
      recipeId = 'tuco_slammer';
      requiredMinPurity = 75;
      forbidsChiliP = true;
      maxPatience = 46;
      isBoss = true;
      tucoRig = createTucoSalamancafeRig();
      tucoRig.triggerCutInLine();
      entityGroup.add(tucoRig.group);
    } else if (archetype === 'jolz_duminiki') {
      name = 'Jolz & Duminiki';
      recipeId = 'jolz_double';
      requiredMinPurity = 75;
      forbidsChiliP = true;
      maxPatience = 70;
      isRare = true;
      genericRig = createJolzAndDuminikiRig();
      entityGroup.add(genericRig.group);
    } else if (archetype.startsWith('secret_')) {
      isRare = true;
      forbidsChiliP = true;
      recipeId = hasBlue ? 'blue_crema_latte' : 'plain_drip';
      requiredMinPurity = 60;
      maxPatience = 75;
      if (archetype === 'secret_polocap') {
        name = 'Secret Traveler (Polo Cap)';
        secretRig = createSecretNpcPoloCapRig();
      } else if (archetype === 'secret_skater') {
        name = 'Secret Traveler (Skater)';
        secretRig = createSecretNpcSkaterRig();
      } else if (archetype === 'secret_hiker') {
        name = 'Secret Traveler (Hiker)';
        secretRig = createSecretNpcHikerRig();
      } else {
        name = 'Secret Traveler';
        secretRig = createSecretNpcRig();
      }
      secretRig.setPoseMode('walk');
      entityGroup.add(secretRig.group);
    } else {
      const stagePool = STAGE_WARDROBES[options.stageId] ?? STAGE_WARDROBES[1];
      const names = GENERIC_CUSTOMER_NAMES[options.stageId] ?? GENERIC_CUSTOMER_NAMES[1];
      const palette = stagePool[Math.floor(Math.random() * stagePool.length)];
      name = names[Math.floor(Math.random() * names.length)];
      genericRig = createGenericCustomerRig(palette);
      genericRig.setWalking(true);
      entityGroup.add(genericRig.group);

      const roll = Math.random();
      const hasRicin = options.unlockedItems.includes('ricin_amon');
      if (options.stageId >= 3 && hasRicin && roll < 0.36) {
        recipeId = 'tio_cortado';
        forbidsChiliP = true;
        requiredMinPurity = options.stageId === 4 ? 75 : 70;
      } else if (options.stageId >= 2 && hasBlue && roll < (options.stageId >= 3 ? 0.76 : 0.55)) {
        recipeId = 'blue_crema_latte';
        forbidsChiliP = true;
        requiredMinPurity = options.stageId === 4 ? 76 : options.stageId === 3 ? 70 : 65;
      } else if (options.stageId <= 2 && roll < 0.55) {
        recipeId = 'chili_p_drip';
      } else {
        recipeId = 'plain_drip';
        requiredMinPurity = options.stageId >= 3 ? 62 : requiredMinPurity;
      }
    }

    // Spawn from desert lot outside serving window and walk right up to window ledge
    entityGroup.position.set(5.4, 0, -0.35 + (Math.random() - 0.5) * 0.4);
    entityGroup.rotation.y = -Math.PI / 2; // Facing left toward RV serving window!
    this.group.add(entityGroup);

    const recipeSpec = getRecipeById(recipeId);
    const wantsEdible =
      archetype === 'generic' && Math.random() < 0.25
        ? hasSandwich && Math.random() < 0.5
          ? 'crustless_sandwich'
          : 'chili_brownie'
        : null;

    const snapshot: ActiveCustomerSnapshot = {
      id: `cust-${this.idCounter++}`,
      name,
      archetype,
      recipeId,
      recipeName: recipeSpec.name,
      requiredMinPurity,
      forbidsChiliP,
      wantsEdible,
      patience: 100,
      maxPatience,
      isBoss,
      isRare,
      status: 'walking_in',
      stepIcons: recipeSpec.steps.map((s) => s.iconId),
    };

    this.current = {
      snapshot,
      group: entityGroup,
      genericRig,
      tucoRig,
      secretRig,
      targetPos: new THREE.Vector3(1.88, 0, -0.22),
      // Curved north-front departure clears Krazy Cake (X>=4.86), Tuco Lowrider (X>=4.5), Hank (2.48,-0.82), Sprout & Jane (+Z)
      departMidPos: new THREE.Vector3(2.95, 0, -2.25),
      departPos: new THREE.Vector3(4.35, 0, -6.4),
      departMidReached: false,
      leaving: false,
      leaveTimer: 0,
    };

    return snapshot;
  }

  dismissCurrent(angry: boolean, delayBeforeWalk = 0.25): void {
    if (!this.current) return;
    const ent = this.current;
    ent.snapshot.status = angry ? 'angry' : 'served';
    if (angry) {
      ent.genericRig?.triggerAngryRecoil?.();
    } else {
      ent.genericRig?.setCarryingCup?.(true);
    }
    ent.leaving = true;
    ent.leaveTimer = delayBeforeWalk;
    this.departing.push(ent);
    this.current = null;
    this.spawnDelay = 1.65;
  }

  /**
   * Directs the waiting customer's gaze down toward cupOnCounter briefly when a brew completes or Blue Crema lands.
   */
  triggerCupGlance(duration = 0.9): void {
    this.cupGlanceTimer = Math.max(this.cupGlanceTimer, duration);
  }

  restorePatience(deltaPct: number): void {
    if (!this.current) return;
    this.current.snapshot.patience = Math.min(100, this.current.snapshot.patience + deltaPct);
  }

  clearAll(): void {
    if (this.current) {
      this.disposeEntity(this.current);
      this.current = null;
    }
    for (const d of this.departing) {
      this.disposeEntity(d);
    }
    this.departing = [];
    this.spawnDelay = 0.9;
  }

  private disposeEntity(ent: ActiveCustomerEntity): void {
    this.group.remove(ent.group);
    ent.genericRig?.dispose();
    ent.tucoRig?.dispose();
    ent.secretRig?.dispose();
  }

  update(
    dt: number,
    elapsed: number,
    opts: {
      allowSpawning: boolean;
      pausePatience: boolean;
      stageId: number;
      unlockedItems: string[];
      companions: CompanionId[];
      shiftsSinceJolz: number;
      bellRushActive?: boolean;
      gothicLatteBuffActive?: boolean;
      withdrawalFrozen?: boolean;
      stakeoutSpawnSlowdown?: boolean;
      stepBackForTwins?: boolean;
      walterWorldPos?: THREE.Vector3;
      separationSolver?: NPCSeparationSolver;
    }
  ): { spawnedRare?: CustomerArchetype } {
    let spawnedRare: CustomerArchetype | undefined;
    if (this.cupGlanceTimer > 0) {
      this.cupGlanceTimer = Math.max(0, this.cupGlanceTimer - dt);
    }

    if (!this.current && opts.allowSpawning && !opts.stepBackForTwins) {
      const spawnRate = opts.stakeoutSpawnSlowdown ? 0.75 : 1.0; // -25% spawns at 75%+ DEA Stakeout
      this.spawnDelay -= dt * spawnRate;
      if (this.spawnDelay <= 0) {
        // Rare studio cameo & Jolz & Duminiki spawn rolls
        let archetype: CustomerArchetype = 'generic';
        const roll = Math.random();
        if (opts.stageId >= 2 && !opts.companions.includes('lilo_3d') && (roll < 0.08 || opts.shiftsSinceJolz >= 4)) {
          archetype = 'jolz_duminiki';
          spawnedRare = archetype;
        } else if (roll > 0.9) {
          const variants: CustomerArchetype[] = ['secret_base', 'secret_polocap', 'secret_skater', 'secret_hiker'];
          archetype = variants[Math.floor(Math.random() * variants.length)];
          spawnedRare = archetype;
        }
        this.spawnCustomer({ stageId: opts.stageId, unlockedItems: opts.unlockedItems, archetype });
      }
    }

    if (this.current) {
      const ent = this.current;
      // During Stage 4 Twins Ambush, regular suburban shoppers freeze and step cautiously back
      const desiredX = opts.stepBackForTwins ? 3.85 : ent.targetPos.x;
      const desiredZ = opts.stepBackForTwins ? -1.45 : ent.targetPos.z;
      const dx = desiredX - ent.group.position.x;
      const dz = desiredZ - ent.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.06) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        const walkSpeed = Math.min(2.15, Math.max(1.15, dist * 2.2));
        if (opts.separationSolver) {
          opts.separationSolver.computeSteeredVelocity(
            ent.snapshot.id,
            ent.group.position.x,
            ent.group.position.z,
            dirX,
            dirZ,
            0.45,
            walkSpeed,
            this._steerOut
          );
          const nextX = ent.group.position.x + this._steerOut.vx * dt;
          const nextZ = ent.group.position.z + this._steerOut.vz * dt;
          opts.separationSolver.resolveHardPosition(ent.snapshot.id, nextX, nextZ, 0.45, this._hardPos);
          ent.group.position.x = this._hardPos.x;
          ent.group.position.z = this._hardPos.z;
          const speedSq = this._steerOut.vx * this._steerOut.vx + this._steerOut.vz * this._steerOut.vz;
          if (speedSq > 0.04) {
            const targetYaw = Math.atan2(this._steerOut.vx, this._steerOut.vz);
            let deltaYaw = targetYaw - ent.group.rotation.y;
            while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
            while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
            ent.group.rotation.y += deltaYaw * (1 - Math.exp(-8 * dt));
          }
        } else {
          const lerpK = 1 - Math.exp(-3.6 * dt);
          ent.group.position.x += dx * lerpK;
          ent.group.position.z += dz * lerpK;
        }
      } else if (ent.snapshot.status === 'walking_in' && !opts.stepBackForTwins) {
        ent.snapshot.status = 'waiting';
        ent.genericRig?.setWalking(false);
        if (ent.secretRig) {
          ent.secretRig.setPoseMode('counter_order');
          ent.secretRig.triggerNodGreeting();
        }
      } else if (ent.snapshot.status === 'waiting') {
        // Smoothly face left (-PI/2) toward the RV serving window
        let deltaYaw = -Math.PI / 2 - ent.group.rotation.y;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        ent.group.rotation.y += deltaYaw * (1 - Math.exp(-7 * dt));
      }

      if (ent.snapshot.status === 'waiting' && !opts.pausePatience && !opts.stepBackForTwins) {
        const baseDecayPerSec = 100 / ent.snapshot.maxPatience;
        const rate = BalanceEngine.calculateWithdrawalDecayRate(baseDecayPerSec, opts.companions, false, {
          bellRushActive: opts.bellRushActive,
          gothicLatteBuffActive: opts.gothicLatteBuffActive,
          withdrawalFrozen: opts.withdrawalFrozen,
        });
        ent.snapshot.patience = Math.max(0, ent.snapshot.patience - rate * dt);

        if (ent.genericRig) {
          const jitter = opts.bellRushActive
            ? 0.95
            : ent.snapshot.patience < 35
              ? (35 - ent.snapshot.patience) / 35
              : 0;
          ent.genericRig.setWithdrawalJitter(jitter);
          if (this.cupGlanceTimer > 0) {
            ent.genericRig.setExpression?.('eager');
          } else if (ent.snapshot.patience < 38 || opts.bellRushActive) {
            ent.genericRig.setExpression?.('impatient');
          } else {
            ent.genericRig.setExpression?.('neutral');
          }
        }

        if (ent.snapshot.patience <= 0) {
          const lost = { ...ent.snapshot };
          this.dismissCurrent(true, 0);
          this.onWalkout(lost);
        }
      }

      const lookAtPos =
        ent.snapshot.status === 'waiting' && !opts.stepBackForTwins
          ? this.cupGlanceTimer > 0
            ? this.cupLookPos
            : opts.walterWorldPos ?? null
          : null;
      ent.genericRig?.setLookTarget?.(lookAtPos);
      ent.genericRig?.update(dt, elapsed);
      ent.tucoRig?.update(dt, elapsed);
      ent.secretRig?.update(dt, elapsed);
      if (ent.secretRig && lookAtPos) {
        updateHeadLookAt(ent.secretRig.parts, lookAtPos, dt, 0.56, 0.25);
      }
    }

    // Update departing customers smoothly walking away
    for (let i = this.departing.length - 1; i >= 0; i--) {
      const ent = this.departing[i];
      if (ent.leaveTimer > 0) {
        ent.leaveTimer -= dt;
      } else {
        ent.genericRig?.setWalking(true);
        ent.secretRig?.setPoseMode('walk');
        const nextWaypoint = ent.departMidReached ? ent.departPos : ent.departMidPos;
        const wdx = nextWaypoint.x - ent.group.position.x;
        const wdz = nextWaypoint.z - ent.group.position.z;
        const wdist = Math.hypot(wdx, wdz) || 1;
        if (opts.separationSolver) {
          opts.separationSolver.computeSteeredVelocity(
            ent.snapshot.id,
            ent.group.position.x,
            ent.group.position.z,
            wdx / wdist,
            wdz / wdist,
            0.44,
            1.88,
            this._steerOut
          );
          const nx = ent.group.position.x + this._steerOut.vx * dt;
          const nz = ent.group.position.z + this._steerOut.vz * dt;
          opts.separationSolver.resolveHardPosition(ent.snapshot.id, nx, nz, 0.44, this._hardPos);
          ent.group.position.x = this._hardPos.x;
          ent.group.position.z = this._hardPos.z;
          const targetYaw = Math.atan2(this._steerOut.vx, this._steerOut.vz);
          let deltaYaw = targetYaw - ent.group.rotation.y;
          while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
          while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
          ent.group.rotation.y += deltaYaw * (1 - Math.exp(-8 * dt));
        } else {
          ent.group.rotation.y = Math.atan2(wdx, wdz);
          ent.group.position.lerp(nextWaypoint, 1 - Math.exp(-2.8 * dt));
        }
        if (!ent.departMidReached && ent.group.position.distanceTo(ent.departMidPos) < 0.55) {
          ent.departMidReached = true;
        }
        if (ent.departMidReached && ent.group.position.distanceTo(ent.departPos) < 0.45) {
          this.disposeEntity(ent);
          this.departing.splice(i, 1);
          continue;
        }
      }
      const lookAtPos =
        ent.snapshot.status === 'waiting' && !opts.stepBackForTwins
          ? this.cupGlanceTimer > 0
            ? this.cupLookPos
            : opts.walterWorldPos ?? null
          : null;
      ent.genericRig?.setLookTarget?.(lookAtPos);
      ent.genericRig?.update(dt, elapsed);
      ent.tucoRig?.update(dt, elapsed);
      ent.secretRig?.update(dt, elapsed);
      if (ent.secretRig && lookAtPos) {
        updateHeadLookAt(ent.secretRig.parts, lookAtPos, dt, 0.56, 0.25);
      }
    }

    return { spawnedRare };
  }

  dispose(): void {
    this.clearAll();
  }
}
