import * as THREE from 'three/webgpu';
import type { BeanId } from '../types';
import { disposeObject3D } from '../core/disposeUtils';

export class GrinderStation {
  public readonly group = new THREE.Group();
  private hopperBeansMat: THREE.MeshStandardMaterial;
  private glowRing: THREE.Mesh;
  private grindSpinTime = 0;
  private burrDisk: THREE.Mesh;

  constructor() {
    this.group.position.set(-0.78, 1.185, -1.28);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xa4adb5,
      roughness: 0.28,
      metalness: 0.82,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x202428,
      roughness: 0.55,
      metalness: 0.4,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xeaf4f8,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.44,
    });

    // Base plinth + stainless body
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.26), darkMat);
    base.position.y = 0.02;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.28, 18), steelMat);
    body.position.y = 0.17;
    body.castShadow = true;

    // Chute & portafilter fork
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.09), darkMat);
    chute.position.set(0, 0.19, 0.095);

    // Clear bean hopper + swappable roasted bean mass
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.055, 0.2, 16), glassMat);
    hopper.position.y = 0.4;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.02, 16), darkMat);
    lid.position.y = 0.51;

    this.hopperBeansMat = new THREE.MeshStandardMaterial({
      color: 0x4b2c1a,
      roughness: 0.78,
      metalness: 0.05,
    });
    const beanMass = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.048, 0.13, 14), this.hopperBeansMat);
    beanMass.position.y = 0.37;

    this.burrDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 8), steelMat);
    this.burrDisk.position.y = 0.31;

    // Tutorial / hover glow ring
    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.185, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.6,
        side: THREE.DoubleSide,
      })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.008;
    this.glowRing.visible = false;

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.58, 0.36),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.28;

    this.group.add(base, body, chute, hopper, lid, beanMass, this.burrDisk, this.glowRing, hitBox);
  }

  setBeanTier(bean: BeanId): void {
    if (bean === 'bulk_roast') this.hopperBeansMat.color.setHex(0x523420);
    else if (bean === 'cartel_reserve') this.hopperBeansMat.color.setHex(0x2d180e);
    else this.hopperBeansMat.color.setHex(0x1f3a2e);
  }

  triggerGrindPulse(): void {
    this.grindSpinTime = 0.55;
  }

  setHighlight(active: boolean): void {
    this.glowRing.visible = active;
  }

  update(dt: number, elapsed: number): void {
    if (this.grindSpinTime > 0) {
      this.grindSpinTime = Math.max(0, this.grindSpinTime - dt);
      this.burrDisk.rotation.y += dt * 26;
      this.group.position.x = -0.78 + Math.sin(elapsed * 70) * 0.004;
    } else {
      this.group.position.x = -0.78;
    }

    if (this.glowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5) * 0.12;
      this.glowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
