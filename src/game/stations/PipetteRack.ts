import * as THREE from 'three/webgpu';
import { color, float, mix, oscSine, positionLocal, time } from 'three/tsl';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial, createWoodPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial, createSubsurfacePhysicalMaterial } from '../core/TSLMaterialEnhancers';
import { SpringDamper1D } from '../core/MicroPhysics';
import type { ReagentId } from '../types';

export class PipetteRack {
  public readonly milkGroup = new THREE.Group();
  public readonly pipetteGroup = new THREE.Group();
  private milkGlowRing: THREE.Mesh;
  private pipetteGlowRing: THREE.Mesh;
  private blueSyrupBottleGroup = new THREE.Group();
  private syrupPumpHeadGroup = new THREE.Group();
  private syrupSquirtMesh: THREE.Mesh;
  private syrupSquirtMat: THREE.MeshStandardMaterial;
  private chiliBottleGroup = new THREE.Group();
  private ricinAmonBottleGroup = new THREE.Group();
  private wandPivot = new THREE.Group();
  private pitcherPivot = new THREE.Group();
  private pitcherFoamMesh: THREE.Mesh;
  private milkPourRibbon: THREE.Mesh;
  private milkPourMat: THREE.MeshStandardMaterial;
  private pressureNeedlePivot = new THREE.Group();
  private animatedDropper = new THREE.Group();
  private dropperLiquidMat: THREE.MeshStandardMaterial;
  private readonly wandSpring = new SpringDamper1D(68, 7.5, 0.7);
  private readonly pitcherTiltSpring = new SpringDamper1D(55, 6.8, 0.85);
  private readonly pressureSpring = new SpringDamper1D(80, 6.2, 2.2);
  private readonly pumpSpring = new SpringDamper1D(165, 13.5, 0.045);
  private readonly shakerSpring = new SpringDamper1D(110, 9.5, 0.35);
  private steamWandPulse = 0;
  private pitcherFillLevel = 1.0;
  private dropPulse = 0;
  private pumpPulse = 0;
  private sprinklePulse = 0;
  private activeDropReagent: ReagentId = 'blue_syrup';

  constructor() {
    // 1. Commercial Milk Steamer & Articulated Pitcher Station (Center-Right counter, clear of Bunsen & Pipette)
    this.milkGroup.name = 'MilkSteamerStation';
    this.milkGroup.position.set(0.3, 1.188, -1.32);

    const chromeMat = createBrushedSteelPBRMaterial({ color: 0xdce2e8, roughness: 0.18, metalness: 0.92 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b2025, roughness: 0.44, metalness: 0.56 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: 0.28, metalness: 0.88 });
    const glassMat = createLabGlassMaterial({
      tintHex: 0xeef8fc,
      edgeTintHex: 0xc2ebe6,
      baseOpacity: 0.22,
      fresnelOpacity: 0.72,
      roughness: 0.06,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.23), chromeMat);
    body.position.y = 0.175;
    body.castShadow = true;
    const baseTray = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.026, 0.26), darkMat);
    baseTray.position.y = 0.013;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.252, 0.03, 0.242), darkMat);
    cap.position.y = 0.355;

    // Brass corner accent rails + top cup-warming rail
    for (const bx of [-0.118, 0.118]) {
      const brassStrip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.33, 8), brassMat);
      brassStrip.position.set(bx, 0.175, 0.114);
      this.milkGroup.add(brassStrip);
    }

    const railL = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 6), chromeMat);
    railL.rotation.x = Math.PI / 2;
    railL.position.set(-0.105, 0.39, 0);
    railL.userData.lodTier = 'high';
    const railR = railL.clone();
    railR.position.x = 0.105;
    railR.userData.lodTier = 'high';
    const railBack = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.21, 6), chromeMat);
    railBack.rotation.z = Math.PI / 2;
    railBack.position.set(0, 0.39, -0.1);
    railBack.userData.lodTier = 'high';

    // Front steam pressure gauge with live spring-damped needle + rotary valve knob
    const pressureBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 16), brassMat);
    pressureBezel.rotation.x = Math.PI / 2;
    pressureBezel.position.set(-0.04, 0.255, 0.118);
    const pressureDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.026, 14),
      new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.5 })
    );
    pressureDial.position.set(-0.04, 0.255, 0.128);
    this.pressureNeedlePivot.position.set(-0.04, 0.255, 0.13);
    const pNeedle = new THREE.Mesh(
      new THREE.BoxGeometry(0.0035, 0.02, 0.002),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 })
    );
    pNeedle.position.y = 0.008;
    this.pressureNeedlePivot.add(pNeedle);

    const steamKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.03, 12), darkMat);
    steamKnob.rotation.x = Math.PI / 2;
    steamKnob.position.set(0.07, 0.285, 0.122);

    // Articulated swiveling stainless steam wand pivoting from upper ball-joint
    this.wandPivot.position.set(0.075, 0.255, 0.11);
    const wandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.032, -0.075, 0.042),
      new THREE.Vector3(0.008, -0.17, 0.044),
    ]);
    const wand = new THREE.Mesh(new THREE.TubeGeometry(wandCurve, 14, 0.007, 8, false), chromeMat);
    const burnGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.038, 10), darkMat);
    burnGrip.position.set(0.028, -0.06, 0.034);
    burnGrip.rotation.x = 0.35;
    this.wandPivot.add(wand, burnGrip);

    // Articulated frothing pitcher with rising microfoam + animated pour ribbon
    this.pitcherPivot.position.set(0.075, 0.08, 0.152);
    const pitcherPts = [
      new THREE.Vector2(0.0, -0.066),
      new THREE.Vector2(0.056, -0.066),
      new THREE.Vector2(0.052, 0.0),
      new THREE.Vector2(0.044, 0.066),
    ];
    const pitcher = new THREE.Mesh(new THREE.LatheGeometry(pitcherPts, 20), chromeMat);
    const pitcherHandle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0055, 6, 12, Math.PI * 1.2), chromeMat);
    pitcherHandle.position.set(0.048, 0.004, 0);
    pitcherHandle.rotation.z = -Math.PI * 0.6;
    this.pitcherFoamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.042, 0.014, 16),
      new THREE.MeshStandardMaterial({ color: 0xfbf4e8, roughness: 0.58 })
    );
    this.pitcherFoamMesh.position.y = 0.036;
    this.pitcherPivot.add(pitcher, pitcherHandle, this.pitcherFoamMesh);

    const milkArcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.115, 0.15, 0.165),
      new THREE.Vector3(0.185, 0.11, 0.21),
      new THREE.Vector3(0.22, 0.03, 0.25),
    ]);
    this.milkPourMat = new THREE.MeshStandardMaterial({
      color: 0xfaf2e3,
      roughness: 0.32,
      transparent: true,
      opacity: 0.92,
    });
    this.milkPourRibbon = new THREE.Mesh(new THREE.TubeGeometry(milkArcCurve, 12, 0.006, 8, false), this.milkPourMat);
    this.milkPourRibbon.visible = false;

    // Printed milk carton tucked cleanly left of steamer (clear of Bunsen by >14cm)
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
      new THREE.BoxGeometry(0.074, 0.172, 0.074),
      createSubsurfacePhysicalMaterial({
        map: cartonTex,
        color: 0xffffff,
        roughness: 0.56,
        sssTintHex: 0xffe8c2,
        sssStrength: 0.15,
      })
    );
    carton.position.set(-0.17, 0.088, 0.05);
    const cartonPeak = new THREE.Mesh(
      new THREE.ConeGeometry(0.051, 0.04, 4),
      new THREE.MeshStandardMaterial({ color: 0x1d63b8, roughness: 0.6 })
    );
    cartonPeak.rotation.y = Math.PI / 4;
    cartonPeak.position.set(-0.17, 0.194, 0.05);

    const milkShadow = createContactShadowDisc(0.21, 0.28);
    milkShadow.position.set(-0.02, 0.003, 0.02);
    milkShadow.userData.lowMediumContactShadow = true;
    this.milkGroup.add(milkShadow);

    this.milkGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.145, 0.185, 24),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.1,
        side: THREE.DoubleSide,
      })
    );
    this.milkGlowRing.rotation.x = -Math.PI / 2;
    this.milkGlowRing.position.y = 0.007;
    this.milkGlowRing.visible = false;

    const milkHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.44, 0.42),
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
      this.pressureNeedlePivot,
      steamKnob,
      this.wandPivot,
      this.pitcherPivot,
      this.milkPourRibbon,
      carton,
      cartonPeak,
      this.milkGlowRing,
      milkHit
    );

    // 2. Walnut Chemistry Pipette Rack (Right counter: X=[0.85..0.99], Z=[-1.38..-0.94], wide clearance from Cup & Milk)
    this.pipetteGroup.name = 'PipetteRackStation';
    this.pipetteGroup.position.set(0.92, 1.188, -1.16);
    this.pipetteGroup.rotation.y = -Math.PI / 2;

    const rackWood = createWoodPBRMaterial({ baseHex: '#6F492A', grainHex: '#3B2312', plankCount: 4, roughness: 0.72 });
    const basePlank = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.028, 0.135), rackWood);
    basePlank.position.y = 0.014;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.022, 0.095), rackWood);
    topRail.position.y = 0.145;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.155, 0.065), rackWood);
    postL.position.set(-0.2, 0.078, 0);
    const postR = postL.clone();
    postR.position.x = 0.2;
    const brassTieRod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.42, 8), brassMat);
    brassTieRod.rotation.z = Math.PI / 2;
    brassTieRod.position.set(0, 0.105, 0.048);
    this.pipetteGroup.add(basePlank, topRail, postL, postR, brassTieRod);

    // Chili-P Red Spice Shaker (grouped for tilt-and-shake sprinkle animation)
    this.chiliBottleGroup.position.set(-0.125, 0, 0);
    const chiliGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.035, 0.16, 14),
      new THREE.MeshStandardMaterial({
        color: 0xd84315,
        emissive: 0x5c1405,
        emissiveIntensity: 0.48,
        roughness: 0.42,
      })
    );
    chiliGlass.position.set(0, 0.1, 0);
    const chiliCap = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.032, 14), chromeMat);
    chiliCap.position.set(0, 0.195, 0);
    const chiliLabel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0345, 0.0355, 0.055, 14),
      new THREE.MeshStandardMaterial({ color: 0xf4ebd0, roughness: 0.78 })
    );
    chiliLabel.position.set(0, 0.095, 0);
    this.chiliBottleGroup.add(chiliGlass, chiliCap, chiliLabel);

    // TSL Emissive Blue Crysta-Syrup Reagent Bottle + Spring-Loaded Syrup Pump Head + Squirt Jet
    const blueSyrupMat = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.1, clearcoat: 1.0 });
    const swirl = oscSine(time.mul(3.4).add(positionLocal.y.mul(28.0)));
    const cyanColor = mix(color(0x0088cc), color(0x00e5ff), swirl);
    blueSyrupMat.colorNode = cyanColor;
    blueSyrupMat.emissiveNode = cyanColor.mul(float(2.4));

    const blueVial = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.037, 0.17, 16), blueSyrupMat);
    blueVial.position.set(-0.015, 0.105, 0);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.022, 12), darkMat);
    collar.position.set(-0.015, 0.196, 0);

    // Articulated syrup pump plunger & curved spout (depresses & rebounds on pump stroke!)
    this.syrupPumpHeadGroup.position.set(-0.015, 0.214, 0);
    const pumpStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.034, 10), chromeMat);
    pumpStem.position.y = 0.008;
    const pumpCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.014, 12), darkMat);
    pumpCap.position.y = 0.028;
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.026, 0),
      new THREE.Vector3(0.018, 0.03, 0.016),
      new THREE.Vector3(0.036, 0.016, 0.032),
    ]);
    const pumpSpout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 10, 0.004, 6, false), chromeMat);
    this.syrupPumpHeadGroup.add(pumpStem, pumpCap, pumpSpout);

    // Synchronized arcing syrup squirt stream from nozzle toward active cup
    const squirtCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.021, 0.228, 0.032),
      new THREE.Vector3(0.14, 0.185, 0.11),
      new THREE.Vector3(0.28, 0.075, 0.17),
    ]);
    this.syrupSquirtMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.2,
      roughness: 0.12,
      transparent: true,
      opacity: 0.92,
    });
    this.syrupSquirtMesh = new THREE.Mesh(new THREE.TubeGeometry(squirtCurve, 12, 0.0042, 6, false), this.syrupSquirtMat);
    this.syrupSquirtMesh.visible = false;
    this.blueSyrupBottleGroup.add(blueVial, collar, this.syrupPumpHeadGroup, this.syrupSquirtMesh);

    // Amber Ricin-amon Dust Apothecary Bottle (pivoted at own center for sprinkle shake)
    this.ricinAmonBottleGroup.position.set(0.09, 0, 0);
    const ricinMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.72,
      roughness: 0.34,
    });
    const ricinJar = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.155, 14), ricinMat);
    ricinJar.position.set(0, 0.098, 0);
    const ricinStopper = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.03, 10), brassMat);
    ricinStopper.position.set(0, 0.188, 0);
    const ricinBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0335, 0.034, 0.044, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e1915, roughness: 0.72 })
    );
    ricinBand.position.set(0, 0.096, 0);
    this.ricinAmonBottleGroup.add(ricinJar, ricinStopper, ricinBand);

    // Borosilicate test tube
    const labTube1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 10), glassMat);
    labTube1.position.set(0.165, 0.115, 0);
    labTube1.userData.lodTier = 'high';
    const cork1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.022, 8), rackWood);
    cork1.position.set(0.165, 0.21, 0);
    cork1.userData.lodTier = 'high';

    // Animated lifting glass pipette dropper (lifts & squeezes on dosing!)
    this.dropperLiquidMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });
    const dropperStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.0025, 0.12, 10), glassMat);
    const dropperLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.002, 0.055, 8), this.dropperLiquidMat);
    dropperLiquid.position.y = -0.022;
    const dropperBulb = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), darkMat);
    dropperBulb.scale.set(0.85, 1.35, 0.85);
    dropperBulb.position.y = 0.068;
    this.animatedDropper.add(dropperStem, dropperLiquid, dropperBulb);
    this.animatedDropper.visible = false;
    this.pipetteGroup.add(this.animatedDropper);

    const pipShadow = createContactShadowDisc(0.2, 0.26);
    pipShadow.scale.set(1.06, 0.4, 1);
    pipShadow.position.y = 0.003;
    pipShadow.userData.lowMediumContactShadow = true;
    this.pipetteGroup.add(pipShadow);

    this.pipetteGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.155, 0.2, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.2,
        side: THREE.DoubleSide,
      })
    );
    this.pipetteGlowRing.rotation.x = -Math.PI / 2;
    this.pipetteGlowRing.position.y = 0.007;
    this.pipetteGlowRing.visible = false;

    const pipHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.36, 0.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pipHit.position.y = 0.15;
    this.pipetteGroup.add(
      this.chiliBottleGroup,
      this.blueSyrupBottleGroup,
      this.ricinAmonBottleGroup,
      labTube1,
      cork1,
      this.pipetteGlowRing,
      pipHit
    );
  }

  triggerMilkPulse(): void {
    this.steamWandPulse = 0.92;
    this.pitcherFillLevel = 1.0;
    this.pressureSpring.impulse(-4.8);
  }

  triggerDropPulse(reagent: ReagentId = 'blue_syrup'): void {
    this.activeDropReagent = reagent;
    const hex = reagent === 'blue_syrup' ? 0x00e5ff : reagent === 'ricin_amon' ? 0xf59e0b : 0xef4444;
    this.dropperLiquidMat.color.setHex(hex);
    this.dropperLiquidMat.emissive.setHex(hex);

    if (reagent === 'blue_syrup') {
      // Dedicated pump stroke + squirt jet
      this.pumpPulse = 0.46;
      this.pumpSpring.impulse(-0.62);
      this.dropPulse = 0.48;
    } else {
      // Dedicated shaker lift + tilt-sprinkle
      this.sprinklePulse = 0.56;
      this.shakerSpring.impulse(3.2);
      this.dropPulse = 0.45;
    }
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
    // Steaming wand swivel + arced pitcher tilt + synced emptying foam level + milk pour ribbon
    const steaming = this.steamWandPulse > 0;
    const pouringPhase = this.steamWandPulse > 0 && this.steamWandPulse < 0.48;
    if (steaming) {
      this.steamWandPulse = Math.max(0, this.steamWandPulse - dt);
    }

    const wandTarget = steaming && !pouringPhase ? 0.26 : 0;
    this.wandPivot.rotation.x = this.wandSpring.step(dt, wandTarget);

    const pitcherTiltTarget = pouringPhase ? -0.58 : 0;
    const tilt = this.pitcherTiltSpring.step(dt, pitcherTiltTarget);
    this.pitcherPivot.rotation.z = tilt;
    this.pitcherPivot.position.x = 0.075 + Math.abs(tilt) * 0.075;
    this.pitcherPivot.position.y = 0.08 + Math.abs(tilt) * 0.095;
    this.pitcherPivot.position.z = 0.152 + Math.abs(tilt) * 0.045;

    // Source pitcher visibly empties during pour arc and smoothly replenishes back to idle
    const fillTarget = pouringPhase ? 0.24 : 1.0;
    const fillRate = pouringPhase ? 3.8 : 2.1;
    this.pitcherFillLevel += (fillTarget - this.pitcherFillLevel) * (1 - Math.exp(-fillRate * dt));
    this.pitcherFoamMesh.position.y = -0.022 + this.pitcherFillLevel * 0.062 + (steaming && !pouringPhase ? 0.012 : 0);
    const foamScale = 0.86 + this.pitcherFillLevel * 0.14;
    this.pitcherFoamMesh.scale.set(foamScale, 1, foamScale);
    this.pitcherFoamMesh.rotation.y += dt * (steaming ? 5.8 : 0.4);

    this.milkPourRibbon.visible = pouringPhase;
    if (pouringPhase) {
      const s = 0.85 + Math.sin(elapsed * 34) * 0.15;
      this.milkPourRibbon.scale.set(s, 1, s);
      this.milkPourMat.opacity = Math.min(0.92, (this.steamWandPulse / 0.18) * 0.92);
    }

    const pressureTarget = steaming ? -1.4 : 0.7;
    this.pressureNeedlePivot.rotation.z = this.pressureSpring.step(dt, pressureTarget);

    // Syrup pump depress/rebound + synchronized liquid squirt jet
    if (this.pumpPulse > 0) {
      this.pumpPulse = Math.max(0, this.pumpPulse - dt);
    }
    const pumpTarget = this.pumpPulse > 0.24 ? -0.022 : 0;
    const pumpOffset = this.pumpSpring.step(dt, pumpTarget);
    this.syrupPumpHeadGroup.position.y = 0.214 + pumpOffset;

    const squirtActive = this.pumpPulse > 0.1 && this.pumpPulse < 0.42;
    this.syrupSquirtMesh.visible = squirtActive && this.blueSyrupBottleGroup.visible;
    if (this.syrupSquirtMesh.visible) {
      const jetPulse = 0.75 + Math.sin(elapsed * 48) * 0.25;
      this.syrupSquirtMesh.scale.set(1, jetPulse, jetPulse);
      this.syrupSquirtMat.opacity = Math.min(0.95, (this.pumpPulse / 0.22) * 0.95);
    }

    // Dry reagent shaker lift + tilt-and-shake sprinkle choreography
    if (this.sprinklePulse > 0) {
      this.sprinklePulse = Math.max(0, this.sprinklePulse - dt);
      const t = 1 - this.sprinklePulse / 0.56;
      const lift = Math.sin(t * Math.PI);
      const shake = Math.sin(t * Math.PI * 6) * 0.22 * lift;
      const targetBottle = this.activeDropReagent === 'ricin_amon' ? this.ricinAmonBottleGroup : this.chiliBottleGroup;
      const baseX = this.activeDropReagent === 'ricin_amon' ? 0.09 : -0.125;
      targetBottle.position.set(baseX + lift * 0.04, lift * 0.095, lift * 0.075);
      targetBottle.rotation.set(lift * 0.65 + shake, 0, -lift * 0.35 + shake);
    } else {
      const settleK = 1 - Math.exp(-14 * dt);
      this.chiliBottleGroup.position.x += (-0.125 - this.chiliBottleGroup.position.x) * settleK;
      this.chiliBottleGroup.position.y += (0 - this.chiliBottleGroup.position.y) * settleK;
      this.chiliBottleGroup.position.z += (0 - this.chiliBottleGroup.position.z) * settleK;
      this.chiliBottleGroup.rotation.x += (0 - this.chiliBottleGroup.rotation.x) * settleK;
      this.chiliBottleGroup.rotation.z += (0 - this.chiliBottleGroup.rotation.z) * settleK;

      this.ricinAmonBottleGroup.position.x += (0.09 - this.ricinAmonBottleGroup.position.x) * settleK;
      this.ricinAmonBottleGroup.position.y += (0 - this.ricinAmonBottleGroup.position.y) * settleK;
      this.ricinAmonBottleGroup.position.z += (0 - this.ricinAmonBottleGroup.position.z) * settleK;
      this.ricinAmonBottleGroup.rotation.x += (0 - this.ricinAmonBottleGroup.rotation.x) * settleK;
      this.ricinAmonBottleGroup.rotation.z += (0 - this.ricinAmonBottleGroup.rotation.z) * settleK;
    }
    this.shakerSpring.step(dt, 0);

    // Animated lifting glass pipette dropper arc
    if (this.dropPulse > 0) {
      this.dropPulse = Math.max(0, this.dropPulse - dt);
      const t = 1 - this.dropPulse / 0.48;
      const arc = Math.sin(t * Math.PI);
      const baseX = this.activeDropReagent === 'chili_p' ? -0.125 : this.activeDropReagent === 'ricin_amon' ? 0.09 : -0.015;
      this.animatedDropper.visible = this.activeDropReagent === 'blue_syrup';
      this.animatedDropper.position.set(baseX + arc * 0.14, 0.24 + arc * 0.12, arc * 0.12);
      this.animatedDropper.rotation.z = -arc * 0.28;
    } else {
      this.animatedDropper.visible = false;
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
