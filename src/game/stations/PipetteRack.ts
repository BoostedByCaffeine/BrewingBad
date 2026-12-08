import * as THREE from 'three/webgpu';
import { color, float, mix, oscSine, positionLocal, time } from 'three/tsl';
import { disposeObject3D } from '../core/disposeUtils';

export class PipetteRack {
  public readonly milkGroup = new THREE.Group();
  public readonly pipetteGroup = new THREE.Group();
  private milkGlowRing: THREE.Mesh;
  private pipetteGlowRing: THREE.Mesh;
  private steamWandPulse = 0;
  private dropPulse = 0;

  constructor() {
    // 1. Milk Steamer & Mini-Carafe Station (Center-Right counter)
    this.milkGroup.position.set(0.38, 1.185, -1.28);

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd1d7dc,
      roughness: 0.18,
      metalness: 0.9,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1c2126,
      roughness: 0.46,
      metalness: 0.55,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), chromeMat);
    body.position.y = 0.17;
    body.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.26), darkMat);
    cap.position.y = 0.35;

    // Curved steam wand
    const wandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 0.26, 0.1),
      new THREE.Vector3(0.11, 0.18, 0.14),
      new THREE.Vector3(0.09, 0.08, 0.14),
    ]);
    const wand = new THREE.Mesh(new THREE.TubeGeometry(wandCurve, 10, 0.008, 8, false), chromeMat);

    // Stainless milk frothing pitcher
    const pitcher = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.056, 0.13, 14), chromeMat);
    pitcher.position.set(0.08, 0.065, 0.14);

    // Milk carton beside steamer
    const carton = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.18, 0.075),
      new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.65 })
    );
    carton.position.set(-0.15, 0.09, 0.06);

    this.milkGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 0.195, 24),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.5,
        side: THREE.DoubleSide,
      })
    );
    this.milkGlowRing.rotation.x = -Math.PI / 2;
    this.milkGlowRing.position.y = 0.008;
    this.milkGlowRing.visible = false;

    const milkHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.44, 0.42),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    milkHit.position.y = 0.2;
    this.milkGroup.add(body, cap, wand, pitcher, carton, this.milkGlowRing, milkHit);

    // 2. Wooden Chemistry Pipette Rack (Right counter: Chili-P Shaker + Emissive TSL Blue Crysta-Syrup Vial)
    this.pipetteGroup.position.set(0.88, 1.185, -1.04);
    this.pipetteGroup.rotation.y = -Math.PI / 2;

    const rackWood = new THREE.MeshStandardMaterial({ color: 0x6b472a, roughness: 0.78 });
    const basePlank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.14), rackWood);
    basePlank.position.y = 0.014;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.1), rackWood);
    topRail.position.y = 0.14;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.15, 0.06), rackWood);
    postL.position.set(-0.19, 0.075, 0);
    const postR = postL.clone();
    postR.position.x = 0.19;
    this.pipetteGroup.add(basePlank, topRail, postL, postR);

    // Chili-P Red Spice Shaker
    const chiliGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.034, 0.16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xd84315,
        emissive: 0x5c1405,
        emissiveIntensity: 0.45,
        roughness: 0.48,
      })
    );
    chiliGlass.position.set(-0.1, 0.1, 0);
    const chiliCap = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.03, 12), chromeMat);
    chiliCap.position.set(-0.1, 0.195, 0);

    // TSL Emissive Blue Crysta-Syrup Reagent Bottle + Dropper (catches MRT Selective Bloom)
    const blueSyrupMat = new THREE.MeshPhysicalNodeMaterial({
      roughness: 0.12,
      clearcoat: 1.0,
    });
    const swirl = oscSine(time.mul(3.4).add(positionLocal.y.mul(28.0)));
    const cyanColor = mix(color(0x0088cc), color(0x00e5ff), swirl);
    blueSyrupMat.colorNode = cyanColor;
    blueSyrupMat.emissiveNode = cyanColor.mul(float(2.4));

    const blueVial = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.17, 14), blueSyrupMat);
    blueVial.position.set(0.02, 0.105, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), darkMat);
    bulb.position.set(0.02, 0.215, 0);

    // Extra clean lab test tube
    const labTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.19, 12),
      new THREE.MeshPhysicalMaterial({ color: 0x80f0ff, transparent: true, opacity: 0.52, roughness: 0.1 })
    );
    labTube.position.set(0.12, 0.12, 0);

    this.pipetteGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.21, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.8,
        side: THREE.DoubleSide,
      })
    );
    this.pipetteGlowRing.rotation.x = -Math.PI / 2;
    this.pipetteGlowRing.position.y = 0.008;
    this.pipetteGlowRing.visible = false;

    const pipHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.34, 0.32),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pipHit.position.y = 0.15;
    this.pipetteGroup.add(chiliGlass, chiliCap, blueVial, bulb, labTube, this.pipetteGlowRing, pipHit);
  }

  triggerMilkPulse(): void {
    this.steamWandPulse = 0.4;
  }

  triggerDropPulse(): void {
    this.dropPulse = 0.35;
  }

  setMilkHighlight(active: boolean): void {
    this.milkGlowRing.visible = active;
  }

  setPipetteHighlight(active: boolean): void {
    this.pipetteGlowRing.visible = active;
  }

  update(dt: number, elapsed: number): void {
    if (this.steamWandPulse > 0) {
      this.steamWandPulse = Math.max(0, this.steamWandPulse - dt);
      this.milkGroup.position.y = 1.185 + Math.sin(elapsed * 45) * 0.004;
    } else {
      this.milkGroup.position.y = 1.185;
    }

    if (this.dropPulse > 0) {
      this.dropPulse = Math.max(0, this.dropPulse - dt);
      this.pipetteGroup.position.y = 1.185 + Math.sin(this.dropPulse * 14) * 0.012;
    } else {
      this.pipetteGroup.position.y = 1.185;
    }

    if (this.milkGlowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5) * 0.12;
      this.milkGlowRing.scale.set(s, s, 1);
    }
    if (this.pipetteGlowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5.4) * 0.12;
      this.pipetteGlowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.milkGroup);
    disposeObject3D(this.pipetteGroup);
  }
}
