import * as THREE from 'three/webgpu';
import type { CompanionId } from '../types';
import { disposeObject3D } from '../core/disposeUtils';

export interface CompanionUpdateState {
  hankAlertActive?: boolean;
  streak?: number;
}

export class DesertCompanions {
  public readonly group = new THREE.Group();
  private tortoise = new THREE.Group();
  private tortoiseHead: THREE.Mesh;

  private strayCat = new THREE.Group();
  private catHeadPivot = new THREE.Group();
  private catEarL: THREE.Mesh;
  private catEarR: THREE.Mesh;
  private catTailPivot = new THREE.Group();

  private coyotePup = new THREE.Group();
  private pupHeadPivot = new THREE.Group();
  private pupEarL: THREE.Mesh;
  private pupEarR: THREE.Mesh;
  private pupTailPivot = new THREE.Group();

  constructor() {
    // 1. Cartel Tortoise seated cleanly on Dashboard left side (shell lower rim clears dashPad top Y = 1.41)
    this.tortoise.position.set(-0.68, 1.425, -2.84);
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x4c6b3b, roughness: 0.78 })
    );
    shell.scale.set(1.0, 0.72, 1.25);
    this.tortoiseHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x6b7c4f, roughness: 0.85 })
    );
    this.tortoiseHead.position.set(0, 0.036, 0.14);
    this.tortoise.add(shell, this.tortoiseHead);
    this.tortoise.visible = false;

    // 2. Junkyard Stray Cat seated flush on Dashboard right side (clear of Stereo X=[-0.17..+0.45])
    this.strayCat.position.set(0.68, 1.41, -2.86);
    const tabbyMat = new THREE.MeshStandardMaterial({ color: 0xa67448, roughness: 0.85 });
    const cBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 6, 10), tabbyMat);
    cBody.rotation.z = Math.PI / 2;
    cBody.position.y = 0.065;

    this.catHeadPivot.position.set(0.07, 0.125, 0.02);
    const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), tabbyMat);
    const earGeo = new THREE.ConeGeometry(0.018, 0.04, 4);
    this.catEarL = new THREE.Mesh(earGeo, tabbyMat);
    this.catEarL.position.set(-0.015, 0.05, 0.02);
    this.catEarR = new THREE.Mesh(earGeo, tabbyMat);
    this.catEarR.position.set(-0.015, 0.05, -0.02);
    this.catHeadPivot.add(cHead, this.catEarL, this.catEarR);

    // Articulated upright curved tabby tail (kept within strayCat footprint, well clear of Stereo)
    this.catTailPivot.position.set(-0.095, 0.085, 0);
    const tailSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.095, 5, 8), tabbyMat);
    tailSeg.position.set(-0.015, 0.055, 0);
    tailSeg.rotation.z = 0.35;
    this.catTailPivot.add(tailSeg);

    this.strayCat.add(cBody, this.catHeadPivot, this.catTailPivot);
    this.strayCat.visible = false;

    // 3. Desert Coyote Pup curled on woven pad behind front-left cabinet (clear of driver seat pedestal at Z=-2.38 & Jesse aisle)
    this.coyotePup.position.set(-0.84, 0.51, -1.86);
    const petMat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.21, 0.012, 14),
      new THREE.MeshStandardMaterial({ color: 0x7c4a32, roughness: 0.94 })
    );
    petMat.position.set(0.02, 0.006, 0);
    this.coyotePup.add(petMat);
    const furMat = new THREE.MeshStandardMaterial({ color: 0xb08c62, roughness: 0.92 });
    const pBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 6, 10), furMat);
    pBody.rotation.z = Math.PI / 2;
    pBody.position.y = 0.1;

    this.pupHeadPivot.position.set(0.11, 0.19, 0.04);
    const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), furMat);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 8), furMat);
    snout.rotation.z = -Math.PI / 2;
    snout.position.set(0.07, -0.02, 0);
    const pupEarGeo = new THREE.ConeGeometry(0.022, 0.055, 5);
    this.pupEarL = new THREE.Mesh(pupEarGeo, furMat);
    this.pupEarL.position.set(-0.01, 0.07, 0.032);
    this.pupEarR = new THREE.Mesh(pupEarGeo, furMat);
    this.pupEarR.position.set(-0.01, 0.07, -0.032);
    this.pupHeadPivot.add(pHead, snout, this.pupEarL, this.pupEarR);

    this.pupTailPivot.position.set(-0.12, 0.11, 0);
    const pupTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.1, 5, 8), furMat);
    pupTail.position.set(-0.03, 0.05, 0);
    pupTail.rotation.z = 0.52;
    this.pupTailPivot.add(pupTail);

    this.coyotePup.add(pBody, this.pupHeadPivot, this.pupTailPivot);
    this.coyotePup.visible = false;

    this.group.add(this.tortoise, this.strayCat, this.coyotePup);
  }

  syncUnlocked(companions: CompanionId[]): void {
    this.tortoise.visible = companions.includes('cartel_tortoise');
    this.strayCat.visible = companions.includes('junkyard_cat');
    this.coyotePup.visible = companions.includes('coyote_pup');
  }

  update(dt: number, elapsed: number, state?: CompanionUpdateState): void {
    const k = 1 - Math.exp(-8 * dt);

    if (this.tortoise.visible) {
      this.tortoise.rotation.y = Math.sin(elapsed * 0.55) * 0.14;
      // Slow deliberate head extension & gentle vertical nod
      const ext = Math.sin(elapsed * 0.42) * 0.5 + 0.5;
      this.tortoiseHead.position.z = 0.128 + ext * 0.026;
      this.tortoiseHead.position.y = 0.036 + Math.sin(elapsed * 0.84) * 0.004;
    }

    if (this.strayCat.visible) {
      const hankAlert = Boolean(state?.hankAlertActive);
      // Urgent alert look toward serving window (+X) & perked ears during Hank Spot Checks!
      const targetBodyYaw = hankAlert ? -0.52 : -0.3 + Math.sin(elapsed * 1.1) * 0.14;
      const targetHeadYaw = hankAlert ? 0.55 + Math.sin(elapsed * 5.2) * 0.08 : Math.sin(elapsed * 0.9) * 0.16;
      const targetHeadPitch = hankAlert ? -0.14 : 0.04;
      const targetEarTilt = hankAlert ? -0.26 : 0.06;

      this.strayCat.rotation.y += (targetBodyYaw - this.strayCat.rotation.y) * k;
      this.catHeadPivot.rotation.y += (targetHeadYaw - this.catHeadPivot.rotation.y) * k;
      this.catHeadPivot.rotation.z += (targetHeadPitch - this.catHeadPivot.rotation.z) * k;
      this.catEarL.rotation.z += (targetEarTilt - this.catEarL.rotation.z) * k;
      this.catEarR.rotation.z += (targetEarTilt - this.catEarR.rotation.z) * k;

      const tailFreq = hankAlert ? 7.4 : 2.1;
      const tailAmp = hankAlert ? 0.48 : 0.24;
      this.catTailPivot.rotation.x = Math.sin(elapsed * tailFreq) * tailAmp;
    }

    if (this.coyotePup.visible) {
      const hyped = (state?.streak ?? 0) >= 3;
      const bounceFreq = hyped ? 5.6 : 2.6;
      const bounceAmp = hyped ? 0.026 : 0.014;
      this.coyotePup.position.y = 0.51 + Math.abs(Math.sin(elapsed * bounceFreq)) * bounceAmp;

      const wagFreq = hyped ? 12.5 : 3.2;
      const wagAmp = hyped ? 0.65 : 0.2;
      this.pupTailPivot.rotation.x = Math.sin(elapsed * wagFreq) * wagAmp;

      // Subtle playful ear twitch & curious head tilt on streak
      const earTwitch = Math.sin(elapsed * (hyped ? 9.0 : 3.0)) > 0.85 ? 0.22 : 0;
      this.pupEarL.rotation.x = earTwitch;
      this.pupEarR.rotation.x = -earTwitch * 0.6;
      const targetTilt = hyped ? Math.sin(elapsed * 2.4) * 0.18 : 0.04;
      this.pupHeadPivot.rotation.x += (targetTilt - this.pupHeadPivot.rotation.x) * k;
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
