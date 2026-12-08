import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';

export class EdiblesStation {
  public readonly group = new THREE.Group();
  private sandwichGroup = new THREE.Group();
  private glowRing: THREE.Mesh;

  constructor() {
    this.group.position.set(0.92, 1.185, -0.48);

    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x373c42,
      roughness: 0.45,
      metalness: 0.62,
    });
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4faff,
      roughness: 0.1,
      metalness: 0.05,
      transparent: true,
      opacity: 0.36,
    });
    const brownieMat = new THREE.MeshStandardMaterial({
      color: 0x3b2012,
      roughness: 0.88,
    });
    const chiliDustMat = new THREE.MeshStandardMaterial({
      color: 0xc23816,
      roughness: 0.9,
    });

    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.34), trayMat);
    tray.position.y = 0.01;

    // Chili-P Brownie stack
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 0.065), brownieMat);
      b.position.set(-0.04 + (i % 2) * 0.075, 0.036 + Math.floor(i / 2) * 0.032, -0.075);
      const dust = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.004, 0.052), chiliDustMat);
      dust.position.set(b.position.x, b.position.y + 0.018, b.position.z);
      this.group.add(b, dust);
    }

    // Krazy-8's Crustless Diagonal Sandwiches (unlocked via shop)
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xf1e3c6, roughness: 0.86 });
    const fillingMat = new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.8 });
    const triGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.024, 3);
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(triGeo, breadMat);
      s.position.set(0.01, 0.034 + i * 0.026, 0.075);
      s.rotation.y = i * 0.55;
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.007, 3), fillingMat);
      f.position.copy(s.position);
      this.sandwichGroup.add(s, f);
    }
    this.sandwichGroup.visible = false;

    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.31), domeMat);
    dome.position.y = 0.085;

    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.185, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        side: THREE.DoubleSide,
      })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.008;
    this.glowRing.visible = false;

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, 0.42),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.12;

    this.group.add(tray, this.sandwichGroup, dome, this.glowRing, hitBox);
  }

  setSandwichesUnlocked(unlocked: boolean): void {
    this.sandwichGroup.visible = unlocked;
  }

  setHighlight(active: boolean): void {
    this.glowRing.visible = active;
  }

  update(_dt: number, elapsed: number): void {
    if (this.glowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5) * 0.12;
      this.glowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
