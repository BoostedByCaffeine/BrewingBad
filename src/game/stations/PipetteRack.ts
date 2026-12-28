import * as THREE from 'three/webgpu';
import { color, float, mix, oscSine, positionLocal, time } from 'three/tsl';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial, createWoodPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial, createSubsurfacePhysicalMaterial } from '../core/TSLMaterialEnhancers';

export class PipetteRack {
  public readonly milkGroup = new THREE.Group();
  public readonly pipetteGroup = new THREE.Group();
  private milkGlowRing: THREE.Mesh;
  private pipetteGlowRing: THREE.Mesh;
  private blueSyrupBottleGroup = new THREE.Group();
  private ricinAmonBottleGroup = new THREE.Group();
  private steamWandPulse = 0;
  private dropPulse = 0;

  constructor() {
    // 1. Flagship Commercial Milk Steamer & Mini-Carafe Station (Center-Right counter)
    this.milkGroup.position.set(0.38, 1.185, -1.28);

    const chromeMat = createBrushedSteelPBRMaterial({ color: 0xdce2e8, roughness: 0.18, metalness: 0.92 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b2025, roughness: 0.44, metalness: 0.56 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: 0.3, metalness: 0.85 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), chromeMat);
    body.position.y = 0.175;
    body.castShadow = true;
    const baseTray = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.028, 0.28), darkMat);
    baseTray.position.y = 0.014;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.032, 0.255), darkMat);
    cap.position.y = 0.355;

    // Top cup-warming chrome rail
    const railL = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.22, 6), chromeMat);
    railL.rotation.x = Math.PI / 2;
    railL.position.set(-0.11, 0.395, 0);
    railL.userData.lodTier = 'high';
    const railR = railL.clone();
    railR.position.x = 0.11;
    railR.userData.lodTier = 'high';
    const railBack = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.22, 6), chromeMat);
    railBack.rotation.z = Math.PI / 2;
    railBack.position.set(0, 0.395, -0.11);
    railBack.userData.lodTier = 'high';

    // Front steam pressure gauge & rotary valve knob
    const pressureBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 16), brassMat);
    pressureBezel.rotation.x = Math.PI / 2;
    pressureBezel.position.set(-0.04, 0.255, 0.122);
    const pressureDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.026, 14),
      new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.5 })
    );
    pressureDial.position.set(-0.04, 0.255, 0.132);
    const steamKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.03, 12), darkMat);
    steamKnob.rotation.x = Math.PI / 2;
    steamKnob.position.set(0.07, 0.285, 0.128);

    // Articulated stainless steam wand + rubber anti-burn sleeve
    const wandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.075, 0.255, 0.11),
      new THREE.Vector3(0.115, 0.18, 0.155),
      new THREE.Vector3(0.09, 0.08, 0.155),
    ]);
    const wand = new THREE.Mesh(new THREE.TubeGeometry(wandCurve, 14, 0.0075, 8, false), chromeMat);
    const burnGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.04, 10), darkMat);
    burnGrip.position.set(0.108, 0.195, 0.145);
    burnGrip.rotation.x = 0.35;

    // Flared stainless frothing pitcher with handle
    const pitcher = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.058, 0.132, 18), chromeMat);
    pitcher.position.set(0.085, 0.08, 0.155);
    const pitcherHandle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 12, Math.PI * 1.2), chromeMat);
    pitcherHandle.position.set(0.135, 0.085, 0.155);
    pitcherHandle.rotation.z = -Math.PI * 0.6;

    // Printed milk carton beside steamer
    const cartonCanvas = document.createElement('canvas');
    cartonCanvas.width = 128;
    cartonCanvas.height = 192;
    const mCtx = cartonCanvas.getContext('2d')!;
    mCtx.fillStyle = '#F7F8FA';
    mCtx.fillRect(0, 0, 128, 192);
    mCtx.fillStyle = '#1D63B8';
    mCtx.fillRect(0, 0, 128, 42);
    mCtx.fillRect(0, 148, 128, 44);
    mCtx.fillStyle = '#1D63B8';
    mCtx.font = 'bold 26px Montserrat, sans-serif';
    mCtx.textAlign = 'center';
    mCtx.fillText('WHOLE', 64, 92);
    mCtx.fillText('MILK', 64, 124);
    const cartonTex = new THREE.CanvasTexture(cartonCanvas);
    cartonTex.colorSpace = THREE.SRGBColorSpace;

    const carton = new THREE.Mesh(
      new THREE.BoxGeometry(0.076, 0.175, 0.076),
      createSubsurfacePhysicalMaterial({
        map: cartonTex,
        color: 0xffffff,
        roughness: 0.56,
        sssTintHex: 0xffe8c2,
        sssStrength: 0.16,
      })
    );
    carton.position.set(-0.16, 0.09, 0.06);
    const cartonPeak = new THREE.Mesh(
      new THREE.ConeGeometry(0.052, 0.042, 4),
      new THREE.MeshStandardMaterial({ color: 0x1d63b8, roughness: 0.6 })
    );
    cartonPeak.rotation.y = Math.PI / 4;
    cartonPeak.position.set(-0.16, 0.198, 0.06);

    const milkShadow = createContactShadowDisc(0.22, 0.34);
    milkShadow.position.set(-0.02, 0.004, 0.02);
    milkShadow.userData.lowMediumContactShadow = true;
    this.milkGroup.add(milkShadow);

    this.milkGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 0.195, 24),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.1,
        side: THREE.DoubleSide,
      })
    );
    this.milkGlowRing.rotation.x = -Math.PI / 2;
    this.milkGlowRing.position.y = 0.008;
    this.milkGlowRing.visible = false;

    const milkHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.46, 0.44),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    milkHit.position.y = 0.2;
    this.milkGroup.add(
      body,
      baseTray,
      cap,
      railL,
      railR,
      railBack,
      pressureBezel,
      pressureDial,
      steamKnob,
      wand,
      burnGrip,
      pitcher,
      pitcherHandle,
      carton,
      cartonPeak,
      this.milkGlowRing,
      milkHit
    );

    // 2. Walnut Chemistry Pipette Rack (Right counter: Chili-P Shaker + Emissive Blue Crysta-Syrup + Amber Ricin-amon Dust)
    this.pipetteGroup.position.set(0.88, 1.185, -1.04);
    this.pipetteGroup.rotation.y = -Math.PI / 2;

    const rackWood = createWoodPBRMaterial({ baseHex: '#6F492A', grainHex: '#3B2312', plankCount: 4, roughness: 0.72 });
    const basePlank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.028, 0.14), rackWood);
    basePlank.position.y = 0.014;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.022, 0.1), rackWood);
    topRail.position.y = 0.145;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.155, 0.065), rackWood);
    postL.position.set(-0.21, 0.078, 0);
    const postR = postL.clone();
    postR.position.x = 0.21;
    this.pipetteGroup.add(basePlank, topRail, postL, postR);

    // Chili-P Red Spice Shaker with ribbed glass & perforated chrome cap
    const chiliGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.035, 0.16, 14),
      new THREE.MeshStandardMaterial({
        color: 0xd84315,
        emissive: 0x5c1405,
        emissiveIntensity: 0.48,
        roughness: 0.42,
      })
    );
    chiliGlass.position.set(-0.125, 0.1, 0);
    const chiliCap = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.032, 14), chromeMat);
    chiliCap.position.set(-0.125, 0.195, 0);
    const chiliLabel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0345, 0.0355, 0.055, 14),
      new THREE.MeshStandardMaterial({ color: 0xf4ebd0, roughness: 0.78 })
    );
    chiliLabel.position.set(-0.125, 0.095, 0);

    // TSL Emissive Blue Crysta-Syrup Reagent Bottle + Dropper Bulb (stashable under floorboards!)
    const blueSyrupMat = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.1, clearcoat: 1.0 });
    const swirl = oscSine(time.mul(3.4).add(positionLocal.y.mul(28.0)));
    const cyanColor = mix(color(0x0088cc), color(0x00e5ff), swirl);
    blueSyrupMat.colorNode = cyanColor;
    blueSyrupMat.emissiveNode = cyanColor.mul(float(2.4));

    const blueVial = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.037, 0.17, 16), blueSyrupMat);
    blueVial.position.set(-0.015, 0.105, 0);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.022, 12), darkMat);
    collar.position.set(-0.015, 0.196, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), darkMat);
    bulb.scale.set(0.9, 1.35, 0.9);
    bulb.position.set(-0.015, 0.224, 0);
    this.blueSyrupBottleGroup.add(blueVial, collar, bulb);

    // Amber Ricin-amon Dust Contraband Apothecary Bottle (Part 2 Stage 3)
    const ricinMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.72,
      roughness: 0.34,
    });
    const ricinJar = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.155, 14), ricinMat);
    ricinJar.position.set(0.09, 0.098, 0);
    const ricinStopper = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.03, 10), brassMat);
    ricinStopper.position.set(0.09, 0.188, 0);
    const ricinBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0335, 0.034, 0.044, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e1915, roughness: 0.72 })
    );
    ricinBand.position.set(0.09, 0.096, 0);
    this.ricinAmonBottleGroup.add(ricinJar, ricinStopper, ricinBand);

    // Extra borosilicate test tube with rubber stopper (trimmed on MEDIUM/LOW via lodTier)
    const tubeGlass = createLabGlassMaterial({
      tintHex: 0x9cf4ff,
      edgeTintHex: 0x67e8f9,
      baseOpacity: 0.24,
      fresnelOpacity: 0.78,
      roughness: 0.06,
    });
    const labTube1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 10), tubeGlass);
    labTube1.position.set(0.17, 0.115, 0);
    labTube1.userData.lodTier = 'high';
    const cork1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.022, 8), rackWood);
    cork1.position.set(0.17, 0.21, 0);
    cork1.userData.lodTier = 'high';

    const pipShadow = createContactShadowDisc(0.20, 0.32);
    pipShadow.scale.set(1.08, 0.42, 1);
    pipShadow.position.y = 0.004;
    pipShadow.userData.lowMediumContactShadow = true;
    this.pipetteGroup.add(pipShadow);

    this.pipetteGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.21, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.2,
        side: THREE.DoubleSide,
      })
    );
    this.pipetteGlowRing.rotation.x = -Math.PI / 2;
    this.pipetteGlowRing.position.y = 0.008;
    this.pipetteGlowRing.visible = false;

    const pipHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.36, 0.34),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pipHit.position.y = 0.15;
    this.pipetteGroup.add(
      chiliGlass,
      chiliCap,
      chiliLabel,
      this.blueSyrupBottleGroup,
      this.ricinAmonBottleGroup,
      labTube1,
      cork1,
      this.pipetteGlowRing,
      pipHit
    );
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

  setBlueSyrupStashed(stashed: boolean): void {
    this.blueSyrupBottleGroup.visible = !stashed;
  }

  setRicinAmonVisible(visible: boolean): void {
    this.ricinAmonBottleGroup.visible = visible;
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
