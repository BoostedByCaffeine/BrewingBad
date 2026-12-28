import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';

type ParticleKind =
  | 'steam'
  | 'dust'
  | 'sparkle'
  | 'chimney'
  | 'milk_steam'
  | 'chaff'
  | 'ember'
  | 'droplet'
  | 'sprinkle'
  | 'purge_steam';

interface ParticleSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
  spin: number;
  phase: number;
  kind: ParticleKind;
  colorHex: number;
  hidden: boolean;
}

let cachedPuffTexture: THREE.CanvasTexture | null = null;

function getSoftCloudPuffTexture(): THREE.CanvasTexture {
  if (cachedPuffTexture) return cachedPuffTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // 4-lobe soft Gaussian vapor cloud with zero hard edge polygon silhouette
  const lobes: [number, number, number, number][] = [
    [64, 64, 52, 0.56],
    [48, 56, 36, 0.38],
    [80, 58, 34, 0.36],
    [62, 78, 34, 0.34],
  ];
  for (const [lx, ly, lr, alpha] of lobes) {
    const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.45, `rgba(255, 255, 255, ${alpha * 0.48})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCachedTexture = true;
  tex.needsUpdate = true;
  cachedPuffTexture = tex;
  return tex;
}

/**
 * Zero-GC InstancedMesh billboarded particle ring buffer with active-only slot updates:
 * - Dead slots are zeroed ONCE and skipped completely on subsequent frames (no wasted matrix writes).
 * - Pools Bunsen steam, pressure purge steam jets, milk microfoam vapor, grinder chaff bursts,
 *   pooled liquid pour/pump droplets, spice/reagent sprinkles, roof exhaust vapor, and Blue Crema bursts.
 */
export class LabComputeParticles {
  public readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private slots: ParticleSlot[] = [];
  private readonly capacity: number;
  private activeCount: number;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpQuat = new THREE.Quaternion();
  private tmpRollQuat = new THREE.Quaternion();
  private readonly zAxis = new THREE.Vector3(0, 0, 1);
  private boilerActive = false;
  private boilerTempC = 72;
  private spawnAccum = 0;
  private elapsed = 0;
  private cursor = 0;

  constructor(initialActiveCount = 650, maxCapacity = 1400) {
    this.capacity = Math.max(maxCapacity, initialActiveCount);
    this.activeCount = Math.min(this.capacity, Math.max(80, initialActiveCount));

    const geo = new THREE.PlaneGeometry(0.068, 0.068);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: getSoftCloudPuffTexture(),
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.capacity);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;

    for (let i = 0; i < this.capacity; i++) {
      this.slots.push({
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 99,
        life: 1,
        scale: 0,
        spin: 0,
        phase: Math.random() * Math.PI * 2,
        kind: 'dust',
        colorHex: 0xffffff,
        hidden: true,
      });
      this.dummy.position.set(0, -10, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.setHex(0xffffff);
      this.mesh.setColorAt(i, this.tmpColor);
    }

    // Seed initial ambient sunbeam dust motes safely forward of the camera
    const seedDust = Math.min(54, Math.floor(this.activeCount * 0.16));
    for (let i = 0; i < seedDust; i++) {
      this.spawnParticle('dust', (Math.random() - 0.5) * 1.9, 0.95 + Math.random() * 1.35, -2.1 + Math.random() * 1.5);
    }

    this.group.add(this.mesh);
  }

  /**
   * Dynamically adjusts the active particle ceiling on preset switches without reallocating GPU buffers.
   */
  setActiveCount(count: number): void {
    const clamped = Math.max(80, Math.min(this.capacity, Math.round(count)));
    if (clamped < this.activeCount) {
      for (let i = clamped; i < this.activeCount; i++) {
        const s = this.slots[i];
        s.age = 99;
        if (!s.hidden) {
          s.hidden = true;
          this.dummy.position.set(0, -10, 0);
          this.dummy.scale.set(0, 0, 0);
          this.dummy.updateMatrix();
          this.mesh.setMatrixAt(i, this.dummy.matrix);
        }
      }
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    this.activeCount = clamped;
    if (this.cursor >= this.activeCount) this.cursor = 0;
  }

  setBoilerActive(active: boolean, tempC = 72): void {
    this.boilerActive = active;
    this.boilerTempC = tempC;
  }

  setBoilerTemp(tempC: number): void {
    this.boilerTempC = tempC;
  }

  emitBlueCremaBurst(x = 0.74, y = 1.33, z = -0.74): void {
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const spd = 0.28 + Math.random() * 0.52;
      const slot = this.findFreeSlot();
      slot.kind = 'sparkle';
      slot.colorHex = 0x00e5ff;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = 0.45 + Math.random() * 0.65;
      slot.vz = Math.sin(ang) * spd;
      slot.age = 0;
      slot.life = 0.6 + Math.random() * 0.42;
      slot.scale = 0.45 + Math.random() * 0.45;
      slot.spin = (Math.random() - 0.5) * 4;
      slot.hidden = false;
    }
  }

  emitMilkSteamPuff(x = 0.38, y = 1.36, z = -1.16): void {
    for (let i = 0; i < 16; i++) {
      const slot = this.findFreeSlot();
      slot.kind = 'milk_steam';
      slot.colorHex = 0xfff7e8;
      slot.x = x + (Math.random() - 0.5) * 0.06;
      slot.y = y;
      slot.z = z + (Math.random() - 0.5) * 0.06;
      slot.vx = (Math.random() - 0.5) * 0.24;
      slot.vy = 0.34 + Math.random() * 0.32;
      slot.vz = 0.08 + (Math.random() - 0.5) * 0.18;
      slot.age = 0;
      slot.life = 0.75 + Math.random() * 0.45;
      slot.scale = 0.9 + Math.random() * 0.85;
      slot.spin = (Math.random() - 0.5) * 2.2;
      slot.hidden = false;
    }
  }

  emitGrinderChaffBurst(x = -0.84, y = 1.35, z = -1.24): void {
    for (let i = 0; i < 18; i++) {
      const slot = this.findFreeSlot();
      slot.kind = 'chaff';
      slot.colorHex = 0x4b2a16;
      slot.x = x + (Math.random() - 0.5) * 0.05;
      slot.y = y;
      slot.z = z + (Math.random() - 0.5) * 0.04;
      slot.vx = (Math.random() - 0.5) * 0.26;
      slot.vy = 0.14 + Math.random() * 0.24;
      slot.vz = 0.12 + Math.random() * 0.18;
      slot.age = 0;
      slot.life = 0.48 + Math.random() * 0.32;
      slot.scale = 0.26 + Math.random() * 0.24;
      slot.spin = (Math.random() - 0.5) * 5;
      slot.hidden = false;
    }
  }

  /**
   * Pooled arced liquid droplet stream between a source vessel (flask / pitcher / pump nozzle)
   * and the target cup on the stainless counter.
   */
  emitLiquidDropletArc(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    colorHex: number,
    count = 14
  ): void {
    const flightTime = 0.36;
    const gravity = 2.6;
    for (let i = 0; i < count; i++) {
      const slot = this.findFreeSlot();
      const jitterT = flightTime * (0.85 + Math.random() * 0.32);
      const dx = toX - fromX + (Math.random() - 0.5) * 0.035;
      const dy = toY - fromY;
      const dz = toZ - fromZ + (Math.random() - 0.5) * 0.035;
      slot.kind = 'droplet';
      slot.colorHex = colorHex;
      slot.x = fromX + (Math.random() - 0.5) * 0.025;
      slot.y = fromY + (Math.random() - 0.5) * 0.02;
      slot.z = fromZ + (Math.random() - 0.5) * 0.025;
      slot.vx = dx / jitterT;
      slot.vy = (dy + 0.5 * gravity * jitterT * jitterT) / jitterT;
      slot.vz = dz / jitterT;
      slot.age = 0;
      slot.life = jitterT;
      slot.scale = 0.24 + Math.random() * 0.18;
      slot.spin = (Math.random() - 0.5) * 3.5;
      slot.hidden = false;
    }
  }

  /**
   * Pooled falling spice / crystalline powder sprinkle burst (Chili-P or Ricin-amon).
   */
  emitSpiceSprinkle(x = 0.74, y = 1.44, z = -0.74, colorHex = 0xef4444, count = 18): void {
    for (let i = 0; i < count; i++) {
      const slot = this.findFreeSlot();
      slot.kind = 'sprinkle';
      slot.colorHex = colorHex;
      slot.x = x + (Math.random() - 0.5) * 0.055;
      slot.y = y + Math.random() * 0.05;
      slot.z = z + (Math.random() - 0.5) * 0.055;
      slot.vx = (Math.random() - 0.5) * 0.14;
      slot.vy = -0.18 - Math.random() * 0.22;
      slot.vz = (Math.random() - 0.5) * 0.14;
      slot.age = 0;
      slot.life = 0.34 + Math.random() * 0.22;
      slot.scale = 0.18 + Math.random() * 0.14;
      slot.spin = (Math.random() - 0.5) * 6;
      slot.hidden = false;
    }
  }

  /**
   * High-velocity lateral steam hiss from the Bunsen pressure relief purge valve.
   */
  emitPurgeSteamJet(x = -0.44, y = 1.54, z = -1.3): void {
    for (let i = 0; i < 20; i++) {
      const slot = this.findFreeSlot();
      slot.kind = 'purge_steam';
      slot.colorHex = 0xe0f2fe;
      slot.x = x;
      slot.y = y + (Math.random() - 0.5) * 0.03;
      slot.z = z + (Math.random() - 0.5) * 0.03;
      slot.vx = -0.42 - Math.random() * 0.36;
      slot.vy = 0.42 + Math.random() * 0.38;
      slot.vz = 0.14 + (Math.random() - 0.5) * 0.22;
      slot.age = 0;
      slot.life = 0.55 + Math.random() * 0.38;
      slot.scale = 0.85 + Math.random() * 0.75;
      slot.spin = (Math.random() - 0.5) * 3.2;
      slot.hidden = false;
    }
  }

  private findFreeSlot(): ParticleSlot {
    for (let n = 0; n < this.activeCount; n++) {
      const idx = (this.cursor + n) % this.activeCount;
      if (this.slots[idx].age >= this.slots[idx].life) {
        this.cursor = (idx + 1) % this.activeCount;
        return this.slots[idx];
      }
    }
    const idx = this.cursor % this.activeCount;
    this.cursor = (idx + 1) % this.activeCount;
    return this.slots[idx];
  }

  private spawnParticle(kind: ParticleKind, x: number, y: number, z: number): void {
    const slot = this.findFreeSlot();
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.age = 0;
    slot.spin = (Math.random() - 0.5) * 1.6;
    slot.phase = Math.random() * Math.PI * 2;
    slot.hidden = false;

    if (kind === 'steam') {
      slot.colorHex = 0xe8eef2;
      slot.vx = (Math.random() - 0.5) * 0.11;
      slot.vy = 0.34 + Math.random() * 0.22;
      slot.vz = (Math.random() - 0.5) * 0.11;
      slot.life = 1.05 + Math.random() * 0.7;
      slot.scale = 1.15 + Math.random() * 0.95;
    } else if (kind === 'chimney') {
      slot.colorHex = 0xe8eef2;
      slot.vx = 0.24 + Math.random() * 0.24;
      slot.vy = 0.62 + Math.random() * 0.42;
      slot.vz = (Math.random() - 0.5) * 0.18;
      slot.life = 2.5 + Math.random() * 1.4;
      slot.scale = 3.2 + Math.random() * 3.0;
    } else if (kind === 'ember') {
      slot.colorHex = 0xffb020;
      slot.vx = (Math.random() - 0.5) * 0.16;
      slot.vy = 0.48 + Math.random() * 0.36;
      slot.vz = (Math.random() - 0.5) * 0.16;
      slot.life = 0.55 + Math.random() * 0.38;
      slot.scale = 0.22 + Math.random() * 0.16;
    } else {
      slot.colorHex = 0xffe1ad;
      slot.vx = (Math.random() - 0.5) * 0.045;
      slot.vy = 0.012 + Math.random() * 0.025;
      slot.vz = (Math.random() - 0.5) * 0.045;
      slot.life = 4.2 + Math.random() * 3.6;
      slot.scale = 0.24 + Math.random() * 0.18;
    }
  }

  update(dt: number, cameraQuaternion?: THREE.Quaternion): void {
    this.elapsed += dt;
    this.spawnAccum += dt;
    const spawnCadence = this.activeCount >= 900 ? 0.065 : 0.09;
    if (this.spawnAccum > spawnCadence) {
      this.spawnAccum = 0;
      // Roof exhaust vapor (always gently rising for Title/Credits & exterior life)
      this.spawnParticle('chimney', -0.68, 3.58, -1.25);

      // Bunsen boiler steam plume + >92C rising amber micro-sparks
      if (this.boilerActive) {
        this.spawnParticle('steam', -0.28, 1.56, -1.25);
        this.spawnParticle('steam', -0.28, 1.58, -1.23);
        if (this.boilerTempC > 92 && Math.random() < 0.75) {
          this.spawnParticle(
            'ember',
            -0.28 + (Math.random() - 0.5) * 0.08,
            1.36,
            -1.25 + (Math.random() - 0.5) * 0.08
          );
        }
      } else if (Math.random() < 0.34) {
        this.spawnParticle(
          'dust',
          (Math.random() - 0.5) * 1.9,
          0.95 + Math.random() * 1.35,
          -2.0 + Math.random() * 1.4
        );
      }
    }

    let matrixDirty = false;
    let colorDirty = false;

    for (let i = 0; i < this.activeCount; i++) {
      const s = this.slots[i];
      if (s.age >= s.life) {
        // Active-only optimization: hide dead slot ONCE, then skip cleanly on future frames
        if (!s.hidden) {
          s.hidden = true;
          this.dummy.position.set(0, -10, 0);
          this.dummy.scale.set(0, 0, 0);
          this.dummy.updateMatrix();
          this.mesh.setMatrixAt(i, this.dummy.matrix);
          matrixDirty = true;
        }
        continue;
      }

      s.age += dt;
      if (s.age >= s.life) {
        s.hidden = true;
        this.dummy.position.set(0, -10, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        matrixDirty = true;
        continue;
      }

      const t = s.age / s.life;

      // Curl-like organic horizontal turbulence drift on vapor & dust
      if (
        s.kind === 'steam' ||
        s.kind === 'chimney' ||
        s.kind === 'milk_steam' ||
        s.kind === 'purge_steam' ||
        s.kind === 'dust'
      ) {
        const curlFreq = s.kind === 'dust' ? 1.1 : 2.6;
        const curlAmp = s.kind === 'chimney' ? 0.24 : s.kind === 'dust' ? 0.028 : 0.085;
        s.vx += Math.sin(this.elapsed * curlFreq + s.y * 4.2 + s.phase) * curlAmp * dt;
        s.vz += Math.cos(this.elapsed * (curlFreq * 0.85) + s.x * 4.2 + s.phase) * curlAmp * dt;
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      if (s.kind === 'droplet') {
        s.vy -= 2.6 * dt;
      } else if (s.kind === 'sparkle' || s.kind === 'chaff' || s.kind === 'sprinkle') {
        s.vy -= 1.35 * dt;
      }

      const env = t < 0.16 ? t / 0.16 : Math.max(0, 1 - (t - 0.16) / 0.84);
      const puffGrowth =
        s.kind === 'chimney' || s.kind === 'steam' || s.kind === 'milk_steam' || s.kind === 'purge_steam'
          ? 1 + t * 1.45
          : 1;
      const curScale = s.scale * env * puffGrowth;

      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.scale.set(curScale, curScale, curScale);
      if (cameraQuaternion) {
        this.tmpQuat.copy(cameraQuaternion);
        this.tmpRollQuat.setFromAxisAngle(this.zAxis, s.phase + s.age * s.spin);
        this.tmpQuat.multiply(this.tmpRollQuat);
        this.dummy.quaternion.copy(this.tmpQuat);
      } else {
        this.dummy.rotation.set(0, 0, s.phase + s.age * s.spin);
      }
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      matrixDirty = true;

      this.tmpColor.setHex(s.colorHex);
      this.mesh.setColorAt(i, this.tmpColor);
      colorDirty = true;
    }

    if (matrixDirty) this.mesh.instanceMatrix.needsUpdate = true;
    if (colorDirty && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
