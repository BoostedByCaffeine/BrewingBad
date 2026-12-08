import * as THREE from 'three/webgpu';
import type { CompanionId } from '../types';
import { disposeObject3D } from '../core/disposeUtils';

export class DesertCompanions {
  public readonly group = new THREE.Group();
  private tortoise = new THREE.Group();
  private strayCat = new THREE.Group();
  private coyotePup = new THREE.Group();

  constructor() {
    // 1. Cartel Tortoise on Dashboard left side
    this.tortoise.position.set(-0.52, 1.37, -2.84);
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x4c6b3b, roughness: 0.78 })
    );
    shell.scale.set(1.0, 0.72, 1.25);
    const tHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x6b7c4f, roughness: 0.85 })
    );
    tHead.position.set(0, 0.03, 0.14);
    this.tortoise.add(shell, tHead);
    this.tortoise.visible = false;

    // 2. Junkyard Stray Cat on Dashboard right side
    this.strayCat.position.set(0.62, 1.37, -2.86);
    const tabbyMat = new THREE.MeshStandardMaterial({ color: 0xa67448, roughness: 0.85 });
    const cBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 6, 10), tabbyMat);
    cBody.rotation.z = Math.PI / 2;
    cBody.position.y = 0.065;
    const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), tabbyMat);
    cHead.position.set(0.07, 0.125, 0.02);
    const earGeo = new THREE.ConeGeometry(0.018, 0.04, 4);
    const cEarL = new THREE.Mesh(earGeo, tabbyMat);
    cEarL.position.set(0.055, 0.175, 0.04);
    const cEarR = cEarL.clone();
    cEarR.position.z = 0.0;
    this.strayCat.add(cBody, cHead, cEarL, cEarR);
    this.strayCat.visible = false;

    // 3. Desert Coyote Pup curled near front-left bench base
    this.coyotePup.position.set(-0.78, 0.52, -2.25);
    const furMat = new THREE.MeshStandardMaterial({ color: 0xb08c62, roughness: 0.92 });
    const pBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 6, 10), furMat);
    pBody.rotation.z = Math.PI / 2;
    pBody.position.y = 0.1;
    const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), furMat);
    pHead.position.set(0.11, 0.19, 0.04);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 8), furMat);
    snout.rotation.z = -Math.PI / 2;
    snout.position.set(0.18, 0.17, 0.04);
    this.coyotePup.add(pBody, pHead, snout);
    this.coyotePup.visible = false;

    this.group.add(this.tortoise, this.strayCat, this.coyotePup);
  }

  syncUnlocked(companions: CompanionId[]): void {
    this.tortoise.visible = companions.includes('cartel_tortoise');
    this.strayCat.visible = companions.includes('junkyard_cat');
    this.coyotePup.visible = companions.includes('coyote_pup');
  }

  update(_dt: number, elapsed: number): void {
    if (this.tortoise.visible) {
      this.tortoise.rotation.y = Math.sin(elapsed * 0.7) * 0.15;
    }
    if (this.strayCat.visible) {
      this.strayCat.rotation.y = -0.3 + Math.sin(elapsed * 1.4) * 0.18;
    }
    if (this.coyotePup.visible) {
      this.coyotePup.position.y = 0.52 + Math.abs(Math.sin(elapsed * 2.6)) * 0.02;
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
