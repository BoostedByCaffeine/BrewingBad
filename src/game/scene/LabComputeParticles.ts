import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';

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
  kind: 'steam' | 'dust' | 'sparkle' | 'chimney';
}

/**
 * Zero-GC InstancedMesh particle ring buffer for RV Bunsen steam,
 * desert sunbeam dust motes, roof exhaust vapor, and 99.1% Blue Crema bursts.
 */
export class LabComputeParticles {
  public readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private slots: ParticleSlot[] = [];
  private maxCount: number;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private boilerActive = false;
  private spawnAccum = 0;

  constructor(maxCount = 420) {
    this.maxCount = maxCount;
    const geo = new THREE.DodecahedronGeometry(0.014, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      metalness: 0.05,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < maxCount; i++) {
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
        kind: 'dust',
      });
      this.dummy.position.set(0, -10, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.setHex(0xffffff);
      this.mesh.setColorAt(i, this.tmpColor);
    }

    // Seed initial ambient sunbeam dust motes safely forward of the camera
    for (let i = 0; i < Math.min(48, maxCount); i++) {
      this.spawnParticle('dust', (Math.random() - 0.5) * 1.9, 0.95 + Math.random() * 1.35, -2.1 + Math.random() * 1.5);
    }

    this.group.add(this.mesh);
  }

  setBoilerActive(active: boolean): void {
    this.boilerActive = active;
  }

  emitBlueCremaBurst(x = 0.62, y = 1.32, z = -0.78): void {
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const spd = 0.35 + Math.random() * 0.55;
      const slot = this.findFreeSlot();
      slot.kind = 'sparkle';
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = 0.55 + Math.random() * 0.75;
      slot.vz = Math.sin(ang) * spd;
      slot.age = 0;
      slot.life = 0.65 + Math.random() * 0.45;
      slot.scale = 1.1 + Math.random() * 0.9;
    }
  }

  private findFreeSlot(): ParticleSlot {
    for (const s of this.slots) {
      if (s.age >= s.life) return s;
    }
    return this.slots[Math.floor(Math.random() * this.slots.length)];
  }

  private spawnParticle(kind: ParticleSlot['kind'], x: number, y: number, z: number): void {
    const slot = this.findFreeSlot();
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.age = 0;

    if (kind === 'steam') {
      slot.vx = (Math.random() - 0.5) * 0.14;
      slot.vy = 0.38 + Math.random() * 0.25;
      slot.vz = (Math.random() - 0.5) * 0.14;
      slot.life = 1.0 + Math.random() * 0.7;
      slot.scale = 1.5 + Math.random() * 1.2;
    } else if (kind === 'chimney') {
      slot.vx = 0.22 + Math.random() * 0.25;
      slot.vy = 0.65 + Math.random() * 0.45;
      slot.vz = (Math.random() - 0.5) * 0.18;
      slot.life = 2.4 + Math.random() * 1.4;
      slot.scale = 4.2 + Math.random() * 3.8;
    } else {
      slot.vx = (Math.random() - 0.5) * 0.05;
      slot.vy = 0.015 + Math.random() * 0.03;
      slot.vz = (Math.random() - 0.5) * 0.05;
      slot.life = 4.0 + Math.random() * 3.5;
      slot.scale = 0.32 + Math.random() * 0.24;
    }
  }

  update(dt: number): void {
    this.spawnAccum += dt;
    if (this.spawnAccum > 0.09) {
      this.spawnAccum = 0;
      // Roof exhaust vapor (always gently rising for Title/Credits & exterior life)
      this.spawnParticle('chimney', -0.68, 3.58, -1.25);

      // Bunsen boiler steam plume when boiling
      if (this.boilerActive) {
        this.spawnParticle('steam', -0.22, 1.56, -1.35);
        this.spawnParticle('steam', -0.22, 1.58, -1.33);
      } else if (Math.random() < 0.28) {
        this.spawnParticle('dust', (Math.random() - 0.5) * 1.9, 0.95 + Math.random() * 1.35, -2.0 + Math.random() * 1.4);
      }
    }

    for (let i = 0; i < this.maxCount; i++) {
      const s = this.slots[i];
      if (s.age >= s.life) {
        this.dummy.position.set(0, -10, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      s.age += dt;
      const t = s.age / s.life;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.kind === 'sparkle') {
        s.vy -= 1.4 * dt;
      }

      const env = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      const curScale = s.scale * env * (s.kind === 'chimney' || s.kind === 'steam' ? 1 + t * 1.3 : 1);

      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.scale.set(curScale, curScale, curScale);
      this.dummy.rotation.set(t * 2, t * 3, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);

      if (s.kind === 'sparkle') {
        this.tmpColor.setHex(0x00e5ff);
      } else if (s.kind === 'dust') {
        this.tmpColor.setHex(0xffe1ad);
      } else {
        this.tmpColor.setHex(0xe8eef2);
      }
      this.mesh.setColorAt(i, this.tmpColor);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
