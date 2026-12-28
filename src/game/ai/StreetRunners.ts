import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';
import { createBatcherRig, type StreetRunnerRig } from '../assets/characters/batcher';
import { createSkinnyLatteRig } from '../assets/characters/skinnyLatte';
import { BalanceEngine } from '../systems/BalanceEngine';
import type { StreetRunnerId, StreetRunnerSnapshot } from '../types';

/**
 * Side Express Curb Street Runner manager (Batcher on Moped / Skinny Latte on BMX).
 * Parks strictly in the right-side Express Curb zone clear of the main serving line,
 * exposes a directly clickable 3D bike/beacon target, and pays out a crisp 2-cup turf burst.
 */
export class StreetRunners {
  public readonly group = new THREE.Group();
  /** Directly raycastable 3D click proxy + curb beacon synced to the active bike. */
  public readonly clickTargetGroup = new THREE.Group();

  private activeRig: StreetRunnerRig | null = null;
  private runnerId: StreetRunnerId | null = null;
  private state: 'idle' | 'arriving' | 'waiting' | 'departing' = 'idle';
  private thermosesNeeded = 2;
  private thermosesFilled = 0;
  private timeRemaining = 0;
  private turfReward = 0;
  private nextSpawnTimer = 34;
  private wheeliePitch = 0;

  // Dedicated Side Express Curb (X=3.65, Z=2.25) — clearly visible through window right-hand sightline,
  // zero obstruction of Lane 1 Customer (1.88, -0.22), Hank (2.48, -0.82), Sprout (2.55, 0.58), or Jane (2.55, 1.35)
  private readonly startPos = new THREE.Vector3(4.95, 0, 5.6);
  private readonly curbPos = new THREE.Vector3(3.65, 0, 2.25);
  private readonly departPos = new THREE.Vector3(5.6, 0, -4.8);
  private readonly curbYaw = -Math.PI * 0.68;

  private readonly curbRingMat: THREE.MeshStandardMaterial;
  private readonly slotMats: THREE.MeshStandardMaterial[] = [];

  constructor() {
    this.group.name = 'StreetRunners';
    this.clickTargetGroup.name = 'StreetRunnerExpressClickTarget';

    // Subtle brushed-cyan Express Curb ring on ground around parked bike
    this.curbRingMat = new THREE.MeshStandardMaterial({
      color: 0x0a2b33,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.9,
      roughness: 0.4,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.82, 32), this.curbRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    ring.receiveShadow = false;
    ring.castShadow = false;

    // 2 illuminated thermos charge pips floating cleanly beside the rear carrier rack
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x162226,
        emissive: 0x00e5ff,
        emissiveIntensity: 0.12,
        roughness: 0.3,
        metalness: 0.5,
      });
      this.slotMats.push(mat);
      const pip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12), mat);
      pip.position.set(0, 1.48, -0.22 + i * 0.18);
      pip.castShadow = false;
      this.clickTargetGroup.add(pip);
    }

    // Generous invisible raycast collider covering rider + moped/BMX + rear thermos carrier
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 1.85, 1.75),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false })
    );
    hitBox.position.set(0, 0.92, 0);
    hitBox.castShadow = false;
    hitBox.receiveShadow = false;

    this.clickTargetGroup.add(ring, hitBox);
    this.clickTargetGroup.visible = false;
    this.group.add(this.clickTargetGroup);
  }

  isActive(): boolean {
    return this.state === 'arriving' || this.state === 'waiting';
  }

  getActivePositionXZ(): { x: number; z: number } | null {
    if (!this.activeRig) return null;
    return { x: this.activeRig.group.position.x, z: this.activeRig.group.position.z };
  }

  getSnapshot(): StreetRunnerSnapshot {
    return {
      active: this.isActive(),
      runnerId: this.runnerId,
      name: this.runnerId === 'batcher' ? 'Batcher (Express Moped)' : this.runnerId === 'skinny_latte' ? 'Skinny Latte (Express BMX)' : '',
      thermosesNeeded: this.thermosesNeeded,
      thermosesFilled: this.thermosesFilled,
      timeRemaining: Math.ceil(this.timeRemaining),
      turfReward: this.turfReward,
    };
  }

  getHeadWorldPosition(out: THREE.Vector3): boolean {
    if (!this.activeRig || !this.isActive()) return false;
    out.copy(this.activeRig.group.position);
    out.y += 1.98;
    return true;
  }

  spawnRunner(id: StreetRunnerId, stageId: number): StreetRunnerSnapshot {
    this.clear();
    this.runnerId = id;
    this.activeRig = id === 'batcher' ? createBatcherRig() : createSkinnyLatteRig();
    this.activeRig.group.position.copy(this.startPos);
    const dx = this.curbPos.x - this.startPos.x;
    const dz = this.curbPos.z - this.startPos.z;
    this.activeRig.group.rotation.y = Math.atan2(dx, dz);
    this.activeRig.setRideState('arriving');
    this.activeRig.setThermosCount(0);
    this.group.add(this.activeRig.group);

    this.state = 'arriving';
    this.thermosesNeeded = 2;
    this.thermosesFilled = 0;
    this.timeRemaining = 44;
    this.turfReward = BalanceEngine.calculateStreetRunnerTurfSpike(stageId);
    this.wheeliePitch = 0;

    this.clickTargetGroup.visible = true;
    this.clickTargetGroup.position.copy(this.startPos);
    this.updateSlotVisuals();

    return this.getSnapshot();
  }

  private updateSlotVisuals(): void {
    for (let i = 0; i < this.slotMats.length; i++) {
      const filled = i < this.thermosesFilled;
      this.slotMats[i].emissive.setHex(filled ? 0x10b981 : 0x00e5ff);
      this.slotMats[i].emissiveIntensity = filled ? 1.8 : 0.25;
    }
  }

  fillOneThermos(): { completed: boolean; turfSpike: number; cashBonus: number } {
    if (!this.isActive() || !this.activeRig) {
      return { completed: false, turfSpike: 0, cashBonus: 0 };
    }
    this.thermosesFilled = Math.min(this.thermosesNeeded, this.thermosesFilled + 1);
    this.activeRig.setThermosCount(this.thermosesFilled);
    this.activeRig.triggerOrderHandOff();
    this.updateSlotVisuals();

    if (this.thermosesFilled >= this.thermosesNeeded) {
      this.state = 'departing';
      this.activeRig.setRideState('departing');
      this.clickTargetGroup.visible = false;
      this.wheeliePitch = 0.24; // celebratory wheelie nose-up pop on launch!
      this.nextSpawnTimer = 46;
      return { completed: true, turfSpike: this.turfReward, cashBonus: 85 };
    }
    return { completed: false, turfSpike: 0, cashBonus: 30 };
  }

  clear(): void {
    if (this.activeRig) {
      this.group.remove(this.activeRig.group);
      this.activeRig.dispose();
      this.activeRig = null;
    }
    this.clickTargetGroup.visible = false;
    this.runnerId = null;
    this.state = 'idle';
    this.timeRemaining = 0;
    this.wheeliePitch = 0;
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
        this.activeRig.group.position.lerp(this.curbPos, 1 - Math.exp(-3.8 * dt));
        this.clickTargetGroup.position.copy(this.activeRig.group.position);
        this.clickTargetGroup.rotation.y = this.activeRig.group.rotation.y;
        if (this.activeRig.group.position.distanceTo(this.curbPos) < 0.14) {
          this.state = 'waiting';
          this.activeRig.group.position.copy(this.curbPos);
          this.activeRig.setRideState('window_idle');
        }
      } else if (this.state === 'waiting') {
        // Smoothly angle toward RV serving window on the Side Express Curb
        let dYaw = this.curbYaw - this.activeRig.group.rotation.y;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.activeRig.group.rotation.y += dYaw * (1 - Math.exp(-6.5 * dt));
        this.clickTargetGroup.position.copy(this.activeRig.group.position);
        this.clickTargetGroup.rotation.y = this.activeRig.group.rotation.y;

        // Subtle pulse on the Express Curb beacon ring
        this.curbRingMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 4.5) * 0.28;

        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          this.state = 'departing';
          this.activeRig.setRideState('departing');
          this.clickTargetGroup.visible = false;
          this.nextSpawnTimer = 42;
        }
      } else if (this.state === 'departing') {
        const dx = this.departPos.x - this.activeRig.group.position.x;
        const dz = this.departPos.z - this.activeRig.group.position.z;
        const targetYaw = Math.atan2(dx, dz);
        let dYaw = targetYaw - this.activeRig.group.rotation.y;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.activeRig.group.rotation.y += dYaw * (1 - Math.exp(-6.0 * dt));

        // Celebratory wheelie pitch settles back cleanly as bike accelerates away
        if (this.wheeliePitch > 0.001) {
          this.wheeliePitch *= Math.exp(-2.6 * dt);
        }
        this.activeRig.group.rotation.x = -this.wheeliePitch;

        this.activeRig.group.position.lerp(this.departPos, 1 - Math.exp(-2.8 * dt));
        if (this.activeRig.group.position.distanceTo(this.departPos) < 0.45) {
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
    disposeObject3D(this.group);
  }
}
