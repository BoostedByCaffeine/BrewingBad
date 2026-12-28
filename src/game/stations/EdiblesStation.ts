import * as THREE from 'three/webgpu';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial } from '../core/TSLMaterialEnhancers';

export class EdiblesStation {
  public readonly group = new THREE.Group();
  private sandwichGroup = new THREE.Group();
  private glowRing: THREE.Mesh;

  constructor() {
    this.group.position.set(0.92, 1.185, -0.48);

    const frameMat = createBrushedSteelPBRMaterial({ color: 0x3b4248, roughness: 0.36, metalness: 0.78 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59a4a, roughness: 0.32, metalness: 0.85 });
    const domeMat = createLabGlassMaterial({
      tintHex: 0xf4faff,
      edgeTintHex: 0xcbeee9,
      baseOpacity: 0.16,
      fresnelOpacity: 0.68,
      roughness: 0.06,
      transmissionOnUltra: true,
      thickness: 0.04,
    });
    const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xf2e8d4, roughness: 0.88 });
    const brownieMat = new THREE.MeshStandardMaterial({ color: 0x3a1e10, roughness: 0.82 });
    const ganacheMat = new THREE.MeshStandardMaterial({ color: 0x241108, roughness: 0.28 });
    const chiliDustMat = new THREE.MeshStandardMaterial({ color: 0xd03814, roughness: 0.86 });

    // Stainless countertop bakery warmer base + parchment liner + brass corner posts
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.024, 0.36), frameMat);
    tray.position.y = 0.012;
    const liner = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.004, 0.31), parchmentMat);
    liner.position.y = 0.026;
    const warmLightBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.012, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffc66e, emissiveIntensity: 1.8 })
    );
    warmLightBar.position.set(0, 0.165, 0);
    this.group.add(tray, liner, warmLightBar);

    for (const px of [-0.11, 0.11]) {
      for (const pz of [-0.16, 0.16]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), brassMat);
        post.position.set(px, 0.095, pz);
        this.group.add(post);
      }
    }

    // Chili-P Brownie stack with ganache top & chili flakes
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.032, 0.066), brownieMat);
      b.position.set(-0.04 + (i % 2) * 0.076, 0.044 + Math.floor(i / 2) * 0.034, -0.08);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.006, 0.062), ganacheMat);
      top.position.set(b.position.x, b.position.y + 0.018, b.position.z);
      const dust = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.003, 0.046), chiliDustMat);
      dust.position.set(b.position.x, b.position.y + 0.022, b.position.z);
      this.group.add(b, top, dust);
    }

    // Krazy-8's Crustless Diagonal Sandwiches (layered bread, lettuce, cheddar, tomato)
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xf4e6ca, roughness: 0.84 });
    const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x6cb03a, roughness: 0.78 });
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.55 });
    const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xd63a28, roughness: 0.45 });
    const triGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.009, 3);
    for (let i = 0; i < 2; i++) {
      const yBase = 0.036 + i * 0.032;
      const rotY = i * 0.52;
      const bBot = new THREE.Mesh(triGeo, breadMat);
      bBot.position.set(0.01, yBase, 0.075);
      bBot.rotation.y = rotY;
      const letM = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.004, 3), lettuceMat);
      letM.position.set(0.01, yBase + 0.007, 0.075);
      letM.rotation.y = rotY + 0.1;
      const chM = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 3), cheeseMat);
      chM.position.set(0.01, yBase + 0.011, 0.075);
      chM.rotation.y = rotY;
      const tomM = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.004, 8), tomatoMat);
      tomM.position.set(0.01, yBase + 0.015, 0.075);
      const bTop = new THREE.Mesh(triGeo, breadMat);
      bTop.position.set(0.01, yBase + 0.022, 0.075);
      bTop.rotation.y = rotY;
      this.sandwichGroup.add(bBot, letM, chM, tomM, bTop);
    }
    this.sandwichGroup.visible = false;

    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.15, 0.32), domeMat);
    dome.position.y = 0.098;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.012, 0.33), frameMat);
    topBar.position.y = 0.176;

    const contactShadow = createContactShadowDisc(0.18, 0.32);
    contactShadow.scale.set(0.68, 0.98, 1);
    contactShadow.position.y = 0.004;
    contactShadow.userData.lowMediumContactShadow = true;
    this.group.add(contactShadow);

    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.185, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.1,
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

    this.group.add(this.sandwichGroup, dome, topBar, this.glowRing, hitBox);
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
