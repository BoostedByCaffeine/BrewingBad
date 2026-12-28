import * as THREE from 'three/webgpu';
import { createBatcherRig, type StreetRunnerRig } from '../assets/characters/batcher';
import { createSkinnyLatteRig } from '../assets/characters/skinnyLatte';
import { BalanceEngine } from '../systems/BalanceEngine';
import type { StreetRunnerId, StreetRunnerSnapshot } from '../types';

export class StreetRunners {
  public readonly group = new THREE.Group();
  private activeRig: StreetRunnerRig | null = null;
  private runnerId: StreetRunnerId | null = null;
  private state: 'idle' | 'arriving' | 'waiting' | 'departing' = 'idle';
  private thermosesNeeded = 3;
  private thermosesFilled = 0;
  private timeRemaining = 0;
  private turfReward = 0;
  private nextSpawnTimer = 38;

  // Dedicated Lane 4 (X=3.85) cleanly clears Lane 1 Customer (1.88), Lane 2 Hank (2.48), Sprout (2.55) & Lane 3 Jane + Moto (2.55..2.90)
  private readonly startPos = new THREE.Vector3(3.95, 0, -3.4);
  private readonly windowPos = new THREE.Vector3(3.78, 0, 0.22);
  private readonly departPos = new THREE.Vector3(4.15, 0, 6.8);

  isActive(): boolean {
    return this.state === 'arriving' || this.state === 'waiting';
  }

  getSnapshot(): StreetRunnerSnapshot {
    return {
      active: this.isActive(),
      runnerId: this.runnerId,
      name: this.runnerId === 'batcher' ? 'Batcher (Moped)' : this.runnerId === 'skinny_latte' ? 'Skinny Latte (BMX)' : '',
      thermosesNeeded: this.thermosesNeeded,
      thermosesFilled: this.thermosesFilled,
      timeRemaining: Math.ceil(this.timeRemaining),
      turfReward: this.turfReward,
    };
  }

  getHeadWorldPosition(out: THREE.Vector3): boolean {
    if (!this.activeRig || !this.isActive()) return false;
    out.copy(this.activeRig.group.position);
    out.y += 1.95;
    return true;
  }

  spawnRunner(id: StreetRunnerId, stageId: number): StreetRunnerSnapshot {
    this.clear();
    this.runnerId = id;
    this.activeRig = id === 'batcher' ? createBatcherRig() : createSkinnyLatteRig();
    this.activeRig.group.position.copy(this.startPos);
    this.activeRig.group.rotation.y = 0; // Ride forward along +Z across the serving window
    this.activeRig.setRideState('arriving');
    this.activeRig.setThermosCount(0);
    this.group.add(this.activeRig.group);

    this.state = 'arriving';
    this.thermosesNeeded = 3;
    this.thermosesFilled = 0;
    this.timeRemaining = 48;
    this.turfReward = BalanceEngine.calculateStreetRunnerTurfSpike(stageId);

    return this.getSnapshot();
  }

  fillOneThermos(): { completed: boolean; turfSpike: number; cashBonus: number } {
    if (!this.isActive() || !this.activeRig) {
      return { completed: false, turfSpike: 0, cashBonus: 0 };
    }
    this.thermosesFilled = Math.min(this.thermosesNeeded, this.thermosesFilled + 1);
    this.activeRig.setThermosCount(this.thermosesFilled);
    this.activeRig.triggerOrderHandOff();

    if (this.thermosesFilled >= this.thermosesNeeded) {
      this.state = 'departing';
      this.activeRig.setRideState('departing');
      this.nextSpawnTimer = 52;
      return { completed: true, turfSpike: this.turfReward, cashBonus: 65 };
    }
    return { completed: false, turfSpike: 0, cashBonus: 18 };
  }

  clear(): void {
    if (this.activeRig) {
      this.group.remove(this.activeRig.group);
      this.activeRig.dispose();
      this.activeRig = null;
    }
    this.runnerId = null;
    this.state = 'idle';
    this.timeRemaining = 0;
  }

  update(dt: number, elapsed: number, allowAutoSpawn: boolean, stageId: number): StreetRunnerId | null {
    let justSpawned: StreetRunnerId | null = null;

    if (this.state === 'idle' && allowAutoSpawn) {
      this.nextSpawnTimer -= dt;
      if (this.nextSpawnTimer <= 0) {
        const pick: StreetRunnerId = Math.random() < 0.5 ? 'batcher' : 'skinny_latte';
        this.spawnRunner(pick, stageId);
        justSpawned = pick;
      }
    }

    if (this.activeRig) {
      if (this.state === 'arriving') {
        this.activeRig.group.position.lerp(this.windowPos, 1 - Math.exp(-4.2 * dt));
        if (this.activeRig.group.position.distanceTo(this.windowPos) < 0.14) {
          this.state = 'waiting';
          this.activeRig.setRideState('window_idle');
          this.activeRig.group.rotation.y = -Math.PI * 0.34;
        }
      } else if (this.state === 'waiting') {
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          this.state = 'departing';
          this.activeRig.setRideState('departing');
          this.activeRig.group.rotation.y = 0;
          this.nextSpawnTimer = 46;
        }
      } else if (this.state === 'departing') {
        this.activeRig.group.rotation.y = 0;
        this.activeRig.group.position.lerp(this.departPos, 1 - Math.exp(-3.0 * dt));
        if (this.activeRig.group.position.distanceTo(this.departPos) < 0.4) {
          this.clear();
          return justSpawned;
        }
      }
      this.activeRig.update(dt, elapsed);
    }

    return justSpawned;
  }

  dispose(): void {
    this.clear();
  }
}
