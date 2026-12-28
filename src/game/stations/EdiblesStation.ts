import * as THREE from 'three/webgpu';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial } from '../core/TSLMaterialEnhancers';
import { SpringDamper1D } from '../core/MicroPhysics';

export class EdiblesStation {
  public readonly group = new THREE.Group();
  private sandwichGroup = new THREE.Group();
  private hoodPivot = new THREE.Group();
  private glowRing: THREE.Mesh;
  private readonly hoodSpring = new SpringDamper1D(64, 7.2, 1.1);
  private openTimer = 0;

  constructor() {
    this.group.name = 'EdiblesStation';
    // Seated cleanly on right countertop with guaranteed clearance from Cup (Z=-0.74) and Window Serve Pad (X>=1.01)
    this.group.position.set(0.84, 1.188, -0.36);

    const frameMat = createBrushedSteelPBRMaterial({ color: 0x3b4248, roughness: 0.34, metalness: 0.8 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: 0.28, metalness: 0.88 });
    const domeMat = createLabGlassMaterial({
      tintHex: 0xf4faff,
      edgeTintHex: 0xcbeee9,
      baseOpacity: 0.16,
      fresnelOpacity: 0.68,
      roughness: 0.06,
    });
    const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xf2e8d4, roughness: 0.88 });
    const brownieMat = new THREE.MeshStandardMaterial({ color: 0x3a1e10, roughness: 0.82 });
    const ganacheMat = new THREE.MeshStandardMaterial({ color: 0x241108, roughness: 0.28 });
    const chiliDustMat = new THREE.MeshStandardMaterial({ color: 0xd03814, roughness: 0.86 });

    // Stainless countertop bakery warmer base + parchment liner + brass corner posts
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.024, 0.32), frameMat);
    tray.position.y = 0.012;
    const liner = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.004, 0.28), parchmentMat);
    liner.position.y = 0.026;
    const warmLightBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.012, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffc66e, emissiveIntensity: 1.7 })
    );
    warmLightBar.position.set(0, 0.162, 0);
    this.group.add(tray, liner, warmLightBar);

    for (const px of [-0.105, 0.105]) {
      for (const pz of [-0.145, 0.145]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.155, 6), brassMat);
        post.position.set(px, 0.092, pz);
        this.group.add(post);
      }
    }

    // Chili-P Brownie stack with ganache top & chili flakes
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.032, 0.064), brownieMat);
      b.position.set(-0.036 + (i % 2) * 0.072, 0.044 + Math.floor(i / 2) * 0.034, -0.072);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.006, 0.06), ganacheMat);
      top.position.set(b.position.x, b.position.y + 0.018, b.position.z);
      const dust = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.003, 0.044), chiliDustMat);
      dust.position.set(b.position.x, b.position.y + 0.022, b.position.z);
      this.group.add(b, top, dust);
    }

    // Krazy-8's Crustless Diagonal Sandwiches
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xf4e6ca, roughness: 0.84 });
    const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x6cb03a, roughness: 0.78 });
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.55 });
    const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xd63a28, roughness: 0.45 });
    const triGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.009, 3);
    for (let i = 0; i < 2; i++) {
      const yBase = 0.036 + i * 0.032;
      const rotY = i * 0.52;
      const bBot = new THREE.Mesh(triGeo, breadMat);
      bBot.position.set(0.01, yBase, 0.068);
      bBot.rotation.y = rotY;
      const letM = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.004, 3), lettuceMat);
      letM.position.set(0.01, yBase + 0.007, 0.068);
      letM.rotation.y = rotY + 0.1;
      const chM = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.004, 3), cheeseMat);
      chM.position.set(0.01, yBase + 0.011, 0.068);
      chM.rotation.y = rotY;
      const tomM = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.004, 8), tomatoMat);
      tomM.position.set(0.01, yBase + 0.015, 0.068);
      const bTop = new THREE.Mesh(triGeo, breadMat);
      bTop.position.set(0.01, yBase + 0.022, 0.068);
      bTop.rotation.y = rotY;
      this.sandwichGroup.add(bBot, letM, chM, tomM, bTop);
    }
    this.sandwichGroup.visible = false;

    // Hinged acrylic bakery hood + brass handle (pivots open along right edge when grabbing an edible!)
    this.hoodPivot.position.set(0.11, 0.024, 0);
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.148, 0.295), domeMat);
    dome.position.set(-0.11, 0.074, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.305), frameMat);
    topBar.position.set(-0.11, 0.15, 0);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.09, 8), brassMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(-0.222, 0.06, 0);
    this.hoodPivot.add(dome, topBar, handle);

    const contactShadow = createContactShadowDisc(0.17, 0.26);
    contactShadow.scale.set(0.7, 0.96, 1);
    contactShadow.position.y = 0.003;
    contactShadow.userData.lowMediumContactShadow = true;
    this.group.add(contactShadow);

    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.135, 0.175, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.1,
        side: THREE.DoubleSide,
      })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.007;
    this.glowRing.visible = false;

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.26, 0.38),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.12;

    this.group.add(this.sandwichGroup, this.hoodPivot, this.glowRing, hitBox);
  }

  setSandwichesUnlocked(unlocked: boolean): void {
    this.sandwichGroup.visible = unlocked;
  }

  triggerServeOpen(): void {
    this.openTimer = 0.7;
  }

  setHighlight(active: boolean): void {
    this.glowRing.visible = active;
  }

  update(dt: number, elapsed: number): void {
    if (this.openTimer > 0) {
      this.openTimer = Math.max(0, this.openTimer - dt);
    }
    const targetAngle = this.openTimer > 0.12 ? -0.68 : 0;
    this.hoodPivot.rotation.z = this.hoodSpring.step(dt, targetAngle);

    if (this.glowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5) * 0.12;
      this.glowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
