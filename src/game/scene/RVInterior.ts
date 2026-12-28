import * as THREE from 'three/webgpu';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import {
  createBrushedSteelPBRMaterial,
  createLinoleumPBRMaterial,
  createRivetedHullPBRMaterial,
  createWoodPBRMaterial,
} from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial, createSubsurfacePhysicalMaterial } from '../core/TSLMaterialEnhancers';
import { LiquidSloshSolver2D, SpringDamper1D } from '../core/MicroPhysics';
import { createRVStorytellingDecals } from './DecalOverlayFactory';
import { buildRVRearLabCabin } from './RVRearLabCabin';
import { mergeStaticGeometries, placeGeo } from './backdrops/kit/GeometryMergeUtils';
import type { GraphicsPreset } from '../types';

export class RVInterior {
  public readonly group = new THREE.Group();
  public readonly blueJarGroup = new THREE.Group();
  public readonly stereoGroup = new THREE.Group();
  public readonly windowServeGroup = new THREE.Group();
  public readonly cupOnCounter = new THREE.Group();
  public readonly ceilingFanGroup = new THREE.Group();
  public readonly cabInteractGroup = new THREE.Group();
  public readonly benchTowelGroup = new THREE.Group();
  public readonly cupStackGroup = new THREE.Group();
  public readonly canisterShelfGroup = new THREE.Group();
  public readonly taskLampGroup = new THREE.Group();
  public readonly charmPivot = new THREE.Group();
  public readonly valancePivot = new THREE.Group();
  public readonly rearHazmatHookRef: { group: THREE.Group | null } = { group: null };

  private eqBars: THREE.Mesh[] = [];
  private speakerCones: THREE.Mesh[] = [];
  private fanBlades = new THREE.Group();
  private fanSpinning = true;
  private fanSpinVel = 7.8;
  private interiorLight: THREE.PointLight;
  private benchTaskLight: THREE.PointLight;
  private taskLampTubeMat!: THREE.MeshStandardMaterial;
  private taskLampTogglePivot = new THREE.Group();
  private taskLampOn = true;
  private taskLampQualityIntensity = 1.25;
  private blueCremaLight: THREE.PointLight;
  private blueCremaActive = false;
  private practicalLightsHigh = true;
  private blueJarGlow: THREE.MeshStandardMaterial;
  private cupLiquidMat: THREE.MeshStandardMaterial;
  private cupLiquidMesh: THREE.Mesh;
  private cupFoamMesh: THREE.Mesh;
  private cupDropMat: THREE.MeshStandardMaterial;
  private cupDropMesh: THREE.Mesh;
  private cupRippleMat: THREE.MeshStandardMaterial;
  private cupRippleMesh: THREE.Mesh;
  private servingGhostCup = new THREE.Group();
  private servingGhostTimer = 0;
  private cupDropTime = -1;
  private cupRippleTime = -1;
  private cupFillLevel = 0;
  private cupTargetFill = 0;
  private cupFoamLevel = 0;
  private cupTargetFoam = 0;
  private readonly cupTargetColor = new THREE.Color(0x3e2212);
  private readonly cupTargetEmissive = new THREE.Color(0x000000);
  private cupTargetEmissiveIntensity = 0;
  private benchSpillMeshes: THREE.Mesh[] = [];
  private benchSpillMats: THREE.MeshStandardMaterial[] = [];
  private benchSpillLevel = 0.25;
  private towelWipeTimer = 0;
  private cupStackBounceTimer = 0;
  private canisterRestockTimer = 0;
  private stackedCupMeshes: THREE.Mesh[] = [];
  private canisterGroups: THREE.Group[] = [];
  private stereoDetentTimer = 0;
  private windowGlowRing: THREE.Mesh;
  private stereoBpm = 116;

  // Zero-GC tactile micro-physics springs & 2D cup slosh
  private readonly charmSpringX = new SpringDamper1D(26, 2.2, 0.55);
  private readonly charmSpringZ = new SpringDamper1D(24, 2.0, 0.55);
  private readonly valanceSpring = new SpringDamper1D(32, 3.4, 0.35);
  private readonly hazmatSpring = new SpringDamper1D(16, 2.4, 0.28);
  private readonly cupSettleSpring = new SpringDamper1D(165, 13.5, 0.06);
  private readonly cupStackSpring = new SpringDamper1D(140, 11.0, 0.08);
  private readonly canisterSpring = new SpringDamper1D(130, 10.5, 0.08);
  private readonly taskSwitchSpring = new SpringDamper1D(160, 12.0, 0.8);
  private readonly cupSlosh = new LiquidSloshSolver2D(44, 5.2, 0.2);

  constructor() {
    this.group.name = 'Bounder1986RV';

    const woodMat = createWoodPBRMaterial({
      baseHex: '#7A5230',
      grainHex: '#432814',
      plankCount: 8,
      repeatX: 2,
      repeatY: 2,
      roughness: 0.72,
    });
    const darkWoodMat = createWoodPBRMaterial({
      baseHex: '#54361F',
      grainHex: '#2F1C0E',
      plankCount: 6,
      repeatX: 2,
      repeatY: 2,
      roughness: 0.78,
    });
    const creamHullMat = createRivetedHullPBRMaterial({
      creamHex: '#E5DAC2',
      dustHex: 'rgba(168, 114, 68, 0.24)',
      repeatX: 5,
      repeatY: 2,
    });
    const linoMat = createLinoleumPBRMaterial();
    const counterTopMat = createBrushedSteelPBRMaterial({
      color: 0xd0d8de,
      roughness: 0.28,
      metalness: 0.78,
      repeatX: 4,
      repeatY: 2,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8ec,
      roughness: 0.16,
      metalness: 0.94,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x22262b,
      roughness: 0.44,
      metalness: 0.74,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x16181a,
      roughness: 0.92,
      metalness: 0.04,
    });
    const vinylSeatMat = new THREE.MeshPhysicalMaterial({
      color: 0x6b472b,
      roughness: 0.56,
      metalness: 0.04,
      clearcoat: 0.18,
      clearcoatRoughness: 0.5,
    });

    // Authentic 1986 Fleetwood Bounder tri-tone side stripes
    const stripeOrangeMat = new THREE.MeshStandardMaterial({ color: 0xc96a2b, roughness: 0.5, metalness: 0.12 });
    const stripeTanMat = new THREE.MeshStandardMaterial({ color: 0xb68246, roughness: 0.52, metalness: 0.1 });
    const stripeBrownMat = new THREE.MeshStandardMaterial({ color: 0x56321a, roughness: 0.54, metalness: 0.1 });

    // Contact shadow beneath RV chassis
    const rvShadow = createContactShadowDisc(4.2, 0.56);
    rvShadow.scale.set(0.66, 1.48, 1);
    this.group.add(rvShadow);

    // 1. RV Chassis, Undercarriage Frame & Linoleum Floor (Y = 0.48)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 6.82), darkMetalMat);
    chassis.position.set(0, 0.34, -0.1);
    chassis.castShadow = true;
    this.group.add(chassis);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.06, 6.62), linoMat);
    floor.position.set(0, 0.48, -0.1);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Floorboard contraband hatch is mounted interactively via FloorboardStash.ts beneath the Pipette Rack.

    // 4 Detailed Wheels batched by material via mergeStaticGeometries (~32 draw calls -> 3)
    const wheelCoords: [number, number][] = [
      [-1.24, -2.05],
      [1.24, -2.05],
      [-1.24, 1.85],
      [1.24, 1.85],
    ];
    const tireGeos: THREE.BufferGeometry[] = [];
    const rimArchGeos: THREE.BufferGeometry[] = [];
    const hubLugGeos: THREE.BufferGeometry[] = [];

    for (const [wx, wz] of wheelCoords) {
      const side = Math.sign(wx);
      tireGeos.push(placeGeo(new THREE.CylinderGeometry(0.43, 0.43, 0.28, 22), wx, 0.43, wz, 0, 0, Math.PI / 2));
      rimArchGeos.push(placeGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.295, 18), wx, 0.43, wz, 0, 0, Math.PI / 2));
      rimArchGeos.push(placeGeo(new THREE.BoxGeometry(0.16, 0.12, 1.04), wx + side * 0.06, 0.89, wz));
      hubLugGeos.push(placeGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.315, 16), wx, 0.43, wz, 0, 0, Math.PI / 2));

      for (let l = 0; l < 5; l++) {
        const ang = (l / 5) * Math.PI * 2;
        hubLugGeos.push(
          placeGeo(
            new THREE.CylinderGeometry(0.014, 0.014, 0.31, 6),
            wx,
            0.43 + Math.sin(ang) * 0.19,
            wz + Math.cos(ang) * 0.19,
            0,
            0,
            Math.PI / 2
          )
        );
      }
    }
    const mergedTires = new THREE.Mesh(mergeStaticGeometries(tireGeos), rubberMat);
    mergedTires.castShadow = true;
    const mergedRimsArches = new THREE.Mesh(mergeStaticGeometries(rimArchGeos), darkMetalMat);
    const mergedHubsLugs = new THREE.Mesh(mergeStaticGeometries(hubLugGeos), chromeMat);
    this.group.add(mergedTires, mergedRimsArches, mergedHubsLugs);

    // Exterior RV Grounding Kit: 4 Yellow molded rubber wheel chocks merged into 1 draw call
    const chockMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.78, metalness: 0.05 });
    const chockShape = new THREE.Shape();
    chockShape.moveTo(-0.1, 0);
    chockShape.lineTo(0.1, 0);
    chockShape.lineTo(-0.06, 0.13);
    chockShape.closePath();
    const chockPositions: [number, number, number][] = [
      [-1.24, -2.54, 0],
      [1.24, -2.54, 0],
      [-1.24, 2.34, Math.PI],
      [1.24, 2.34, Math.PI],
    ];
    const chockGeos: THREE.BufferGeometry[] = [];
    for (const [cx, cz, ry] of chockPositions) {
      const g = new THREE.ExtrudeGeometry(chockShape, { depth: 0.22, bevelEnabled: false });
      g.translate(0, 0, -0.11);
      g.rotateY(Math.PI / 2 + ry);
      g.translate(cx, 0.005, cz);
      chockGeos.push(g);
    }
    const mergedChocks = new THREE.Mesh(mergeStaticGeometries(chockGeos), chockMat);
    mergedChocks.castShadow = true;
    mergedChocks.receiveShadow = true;
    this.group.add(mergedChocks);

    // Weathered ribbed anti-fatigue rubber mat outside serving window where customers stand
    const matBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.016, 1.44),
      new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.94, metalness: 0.04 })
    );
    matBase.position.set(1.92, 0.008, -0.22);
    matBase.receiveShadow = true;
    const matBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.011, 1.48),
      new THREE.MeshStandardMaterial({ color: 0xc28a2b, roughness: 0.84, metalness: 0.06 })
    );
    matBorder.position.set(1.92, 0.0055, -0.22);
    matBorder.receiveShadow = true;
    this.group.add(matBorder, matBase);

    // 2. Left Solid Wall (riveted hull + tri-tone Bounder stripes + chrome rub-rail + interior walnut wood)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.24, 6.72), creamHullMat);
    leftWall.position.set(-1.26, 1.6, -0.1);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.group.add(leftWall);

    const leftInner = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.14, 6.52), woodMat);
    leftInner.position.set(-1.19, 1.57, -0.1);
    this.group.add(leftInner);

    // Classic 3-tone Bounder side stripes + chrome trim molding
    const stripeL1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 6.74), stripeOrangeMat);
    stripeL1.position.set(-1.32, 1.42, -0.1);
    const stripeL2 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.22, 6.74), stripeTanMat);
    stripeL2.position.set(-1.32, 1.22, -0.1);
    const stripeL3 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 6.74), stripeBrownMat);
    stripeL3.position.set(-1.32, 1.03, -0.1);
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 6.76), chromeMat);
    trimL.position.set(-1.32, 1.52, -0.1);
    this.group.add(stripeL1, stripeL2, stripeL3, trimL);

    // Exterior side storage compartment seams on lower left hull
    for (const cz of [-0.7, 0.55]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.42, 0.95), creamHullMat);
      bay.position.set(-1.32, 0.68, cz);
      const bayFrame = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.45, 0.98), darkMetalMat);
      bayFrame.position.set(-1.315, 0.68, cz);
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.08), chromeMat);
      latch.position.set(-1.33, 0.78, cz);
      this.group.add(bayFrame, bay, latch);
    }

    // 3. Right Wall WITH Wide Open Serving Window (Z in [-0.75, +0.65], Y in [1.14, 2.12])
    const rightLower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 6.72), creamHullMat);
    rightLower.position.set(1.26, 0.82, -0.1);
    rightLower.castShadow = true;
    this.group.add(rightLower);

    const rightUpper = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 6.72), creamHullMat);
    rightUpper.position.set(1.26, 2.43, -0.1);
    this.group.add(rightUpper);

    const rightFrontPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 2.46), creamHullMat);
    rightFrontPillar.position.set(1.26, 1.62, -2.23);
    const rightRearPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 2.62), creamHullMat);
    rightRearPillar.position.set(1.26, 1.62, 1.96);
    this.group.add(rightFrontPillar, rightRearPillar);

    // Interior right wall walnut paneling around front pillar, serving window, and full rear cabin
    const rightInnerFront = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.1, 2.38), woodMat);
    rightInnerFront.position.set(1.19, 1.56, -2.23);
    const rightInnerRear = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.14, 2.56), woodMat);
    rightInnerRear.position.set(1.19, 1.57, 1.94);
    const rightInnerLowerWin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.64, 1.72), woodMat);
    rightInnerLowerWin.position.set(1.19, 0.82, -0.14);
    const rightInnerUpperWin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.52, 1.72), woodMat);
    rightInnerUpperWin.position.set(1.19, 2.4, -0.14);
    this.group.add(rightInnerFront, rightInnerRear, rightInnerLowerWin, rightInnerUpperWin);

    // Mitered Interior Walnut Window Casing Jambs, Rubber Weather Gasket & Rolled Aluminum Shutter Header
    const jambGeo = new THREE.BoxGeometry(0.11, 1.06, 0.055);
    const jambL = new THREE.Mesh(jambGeo, darkWoodMat);
    jambL.position.set(1.22, 1.63, -0.985);
    const jambR = new THREE.Mesh(jambGeo, darkWoodMat);
    jambR.position.set(1.22, 1.63, 0.685);
    const casingTop = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 1.74), darkWoodMat);
    casingTop.position.set(1.21, 2.155, -0.15);
    const gasketL = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.99, 0.018), rubberMat);
    gasketL.position.set(1.24, 1.63, -0.94);
    const gasketR = gasketL.clone();
    gasketR.position.z = 0.64;
    const shutterBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 1.64), counterTopMat);
    shutterBox.position.set(1.14, 2.22, -0.15);
    const shutterRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.6, 12), chromeMat);
    shutterRoll.rotation.x = Math.PI / 2;
    shutterRoll.position.set(1.14, 2.18, -0.15);
    this.group.add(jambL, jambR, casingTop, gasketL, gasketR, shutterBox, shutterRoll);

    // Clandestine RV Rear Lab Cabin (shelves, bean sacks, carboy, mini-fridge, camper bunk, wheel-well boxes)
    const rearLabCabin = buildRVRearLabCabin({
      woodMat,
      darkWoodMat,
      counterTopMat,
      chromeMat,
      darkMetalMat,
      rubberMat,
    });
    this.rearHazmatHookRef.group = (rearLabCabin.userData.hazmatHookGroup as THREE.Group | undefined) ?? null;
    this.group.add(rearLabCabin);

    // Bounder exterior stripes on right hull
    const stripeR1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 6.74), stripeOrangeMat);
    stripeR1.position.set(1.32, 1.02, -0.1);
    const stripeR2 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.18, 6.74), stripeTanMat);
    stripeR2.position.set(1.32, 0.85, -0.1);
    const stripeR3 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.12, 6.74), stripeBrownMat);
    stripeR3.position.set(1.32, 0.69, -0.1);
    this.group.add(stripeR1, stripeR2, stripeR3);

    // Mitered Aluminum Serving Window Frame + Outside Shelf + Striped Awning with Support Arms
    const winFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 1.68), chromeMat);
    winFrameTop.position.set(1.26, 2.13, -0.12);
    const winFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.05), chromeMat);
    winFrameL.position.set(1.26, 1.63, -0.96);
    const winFrameR = winFrameL.clone();
    winFrameR.position.z = 0.66;
    const windowSill = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 1.74), counterTopMat);
    windowSill.position.set(1.32, 1.15, -0.14);
    windowSill.castShadow = true;
    this.group.add(winFrameTop, winFrameL, winFrameR, windowSill);

    // Exterior steel shelf brackets under serving sill
    for (const bz of [-0.72, 0.44]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), darkMetalMat);
      bracket.position.set(1.4, 1.04, bz);
      bracket.rotation.z = 0.65;
      this.group.add(bracket);
    }

    // Striped retro canvas awning + valance + angled chrome arms
    const awningCanvas = document.createElement('canvas');
    awningCanvas.width = 256;
    awningCanvas.height = 128;
    const aCtx = awningCanvas.getContext('2d')!;
    const aCols = ['#C47335', '#F1E6CC', '#754120', '#F1E6CC'];
    for (let i = 0; i < 8; i++) {
      aCtx.fillStyle = aCols[i % aCols.length];
      aCtx.fillRect(i * 32, 0, 32, 128);
    }
    const awningTex = new THREE.CanvasTexture(awningCanvas);
    awningTex.colorSpace = THREE.SRGBColorSpace;
    const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, color: 0xffffff, roughness: 0.86 });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.045, 2.22), awningMat);
    awning.position.set(1.78, 2.28, -0.1);
    awning.rotation.z = -0.26;
    awning.castShadow = true;
    this.valancePivot.position.set(2.28, 2.15, -0.1);
    const valance = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 2.22), awningMat);
    valance.position.set(0, -0.07, 0);
    this.valancePivot.add(valance);
    const awningRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.26, 12), chromeMat);
    awningRoller.rotation.x = Math.PI / 2;
    awningRoller.position.set(2.26, 2.15, -0.1);
    this.group.add(awning, this.valancePivot, awningRoller);

    for (const az of [-1.14, 0.94]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.25, 8), chromeMat);
      arm.position.set(1.78, 1.74, az);
      arm.rotation.z = -0.68;
      this.group.add(arm);
    }

    // Warm under-awning LED strip
    const awningLightBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.025, 1.65),
      new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffd284, emissiveIntensity: 1.6 })
    );
    awningLightBar.position.set(1.36, 2.16, -0.12);
    this.group.add(awningLightBar);

    // Interactive Serving Window Drop Zone
    this.windowServeGroup.position.set(1.18, 1.18, -0.05);
    const servePad = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.025, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x0b5d34, roughness: 0.45, metalness: 0.18 })
    );
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.85, 1.35),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0.08, 0.42, 0);
    this.windowGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.21, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.15,
        side: THREE.DoubleSide,
      })
    );
    this.windowGlowRing.rotation.x = -Math.PI / 2;
    this.windowGlowRing.position.set(0, 0.025, 0);
    this.windowGlowRing.visible = false;
    this.windowServeGroup.add(servePad, hitBox, this.windowGlowRing);
    this.group.add(this.windowServeGroup);

    // 4. Rounded Roof, Fiberglass Corner Moldings, Louvered A/C Unit, Heat-Shielded Exhaust Chimney, Rear Wall & Ladder
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.12, 6.82), creamHullMat);
    roof.position.set(0, 2.74, -0.1);
    roof.castShadow = true;
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.06, 6.66), creamHullMat);
    roofCap.position.set(0, 2.81, -0.1);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.045, 6.9), chromeMat);
    roofTrim.position.set(0, 2.74, -0.1);
    this.group.add(roof, roofCap, roofTrim);

    // Rounded fiberglass corner rails along left, right, front, and rear roofline edges
    const sideRoofRailGeo = new THREE.CylinderGeometry(0.068, 0.068, 6.86, 12);
    sideRoofRailGeo.rotateX(Math.PI / 2);
    for (const sx of [-1.27, 1.27]) {
      const rail = new THREE.Mesh(sideRoofRailGeo, creamHullMat);
      rail.position.set(sx, 2.74, -0.1);
      this.group.add(rail);
    }
    const endRoofRailGeo = new THREE.CylinderGeometry(0.068, 0.068, 2.54, 12);
    endRoofRailGeo.rotateZ(Math.PI / 2);
    for (const sz of [-3.5, 3.3]) {
      const rail = new THREE.Mesh(endRoofRailGeo, creamHullMat);
      rail.position.set(0, 2.74, sz);
      this.group.add(rail);
    }
    // Rounded vertical rear & front hull corner moldings
    const vertCornerGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.24, 10);
    for (const cx of [-1.26, 1.26]) {
      for (const cz of [-3.46, 3.25]) {
        const corner = new THREE.Mesh(vertCornerGeo, creamHullMat);
        corner.position.set(cx, 1.6, cz);
        this.group.add(corner);
      }
    }

    // Rooftop A/C Shroud with Cooling Louver Slats (batched into 1 draw call)
    const acUnit = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.34, 1.22), creamHullMat);
    acUnit.position.set(-0.18, 2.96, 0.68);
    acUnit.castShadow = true;
    const acSlatGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      acSlatGeos.push(placeGeo(new THREE.BoxGeometry(1.0, 0.032, 0.88), -0.18, 2.86 + i * 0.065, 0.68));
    }
    this.group.add(acUnit, new THREE.Mesh(mergeStaticGeometries(acSlatGeos), darkMetalMat));

    // Stainless Lab Exhaust Chimney with Heat Shield & Cone Rain Cap
    const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.82, 16), counterTopMat);
    ventPipe.position.set(-0.68, 3.16, -1.25);
    const ventShield = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.42, 16, 1, true), darkMetalMat);
    ventShield.position.set(-0.68, 3.1, -1.25);
    const ventCap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.12, 16), darkMetalMat);
    ventCap.position.set(-0.68, 3.6, -1.25);
    this.group.add(ventPipe, ventShield, ventCap);

    // Rear wall with tri-tone Bounder stripes, taillights, BRW-BAD plate, covered spare tire, exhaust & chrome ladder
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(2.54, 2.26, 0.12), creamHullMat);
    rearWall.position.set(0, 1.6, 3.25);
    const rearStripe1 = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.14, 0.02), stripeOrangeMat);
    rearStripe1.position.set(0, 1.42, 3.315);
    const rearStripe2 = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.2, 0.02), stripeTanMat);
    rearStripe2.position.set(0, 1.24, 3.315);
    const rearStripe3 = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.12, 0.02), stripeBrownMat);
    rearStripe3.position.set(0, 1.07, 3.315);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.18, 0.22), chromeMat);
    rearBumper.position.set(0, 0.45, 3.38);

    // Rear exhaust tailpipe beneath bumper
    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.56, 12), darkMetalMat);
    exhaustPipe.rotation.x = Math.PI / 2;
    exhaustPipe.position.set(-0.92, 0.27, 3.26);

    // Spare wheel with treaded tire + cream vinyl cover & Bounder emblem
    const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 22), rubberMat);
    spareTire.rotation.x = Math.PI / 2;
    spareTire.position.set(-0.48, 1.08, 3.42);
    const spareCoverCanvas = document.createElement('canvas');
    spareCoverCanvas.width = 256;
    spareCoverCanvas.height = 256;
    const scCtx = spareCoverCanvas.getContext('2d')!;
    scCtx.fillStyle = '#D7C4A3';
    scCtx.fillRect(0, 0, 256, 256);
    scCtx.strokeStyle = '#5C3A21';
    scCtx.lineWidth = 14;
    scCtx.beginPath();
    scCtx.arc(128, 128, 110, 0, Math.PI * 2);
    scCtx.stroke();
    scCtx.fillStyle = '#C96A2B';
    scCtx.fillRect(28, 108, 200, 40);
    scCtx.fillStyle = '#FFF7E8';
    scCtx.font = 'bold 28px Montserrat, sans-serif';
    scCtx.textAlign = 'center';
    scCtx.fillText('BOUNDER', 128, 138);
    const spareCoverTex = new THREE.CanvasTexture(spareCoverCanvas);
    spareCoverTex.colorSpace = THREE.SRGBColorSpace;
    const spareCoverDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.36, 22),
      new THREE.MeshStandardMaterial({ map: spareCoverTex, roughness: 0.72 })
    );
    spareCoverDisc.position.set(-0.48, 1.08, 3.545);

    // Rear recessed brake, turn & reverse taillight housings + upper red clearance markers
    const brakeMat = new THREE.MeshStandardMaterial({
      color: 0xd92626,
      emissive: 0xc81e1e,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const reverseMat = new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      emissive: 0xffeacc,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    const amberTailMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.05), darkMetalMat);
      bezel.position.set(side * 1.08, 0.82, 3.31);
      const brakeLens = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.065), brakeMat);
      brakeLens.position.set(side * 1.08, 0.9, 3.315);
      const turnLens = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.065), amberTailMat);
      turnLens.position.set(side * 1.08, 0.78, 3.315);
      const revLens = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.07, 0.065), reverseMat);
      revLens.position.set(side * 1.08, 0.69, 3.315);
      this.group.add(bezel, brakeLens, turnLens, revLens);
    }
    const rearClearGeos: THREE.BufferGeometry[] = [];
    for (const cx of [-0.92, 0, 0.92]) {
      rearClearGeos.push(placeGeo(new THREE.BoxGeometry(0.11, 0.045, 0.05), cx, 2.64, 3.32));
    }
    this.group.add(new THREE.Mesh(mergeStaticGeometries(rearClearGeos), brakeMat));

    // New Mexico "BRW-BAD" rear license plate
    const nmCanvas = document.createElement('canvas');
    nmCanvas.width = 256;
    nmCanvas.height = 128;
    const nmCtx = nmCanvas.getContext('2d')!;
    nmCtx.fillStyle = '#F6D052';
    nmCtx.fillRect(0, 0, 256, 128);
    nmCtx.strokeStyle = '#B82914';
    nmCtx.lineWidth = 8;
    nmCtx.strokeRect(6, 6, 244, 116);
    nmCtx.fillStyle = '#B82914';
    nmCtx.font = 'bold 20px Inter, sans-serif';
    nmCtx.textAlign = 'center';
    nmCtx.fillText('NEW MEXICO', 128, 32);
    nmCtx.font = '900 48px Montserrat, sans-serif';
    nmCtx.fillText('BRW-BAD', 128, 92);
    nmCtx.font = 'bold 14px Inter, sans-serif';
    nmCtx.fillText('LAND OF ENCHANTMENT', 128, 114);
    const nmTex = new THREE.CanvasTexture(nmCanvas);
    nmTex.colorSpace = THREE.SRGBColorSpace;
    const rearPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.19, 0.024),
      new THREE.MeshStandardMaterial({ map: nmTex, roughness: 0.42 })
    );
    rearPlate.position.set(0.14, 0.68, 3.325);

    this.group.add(
      rearWall,
      rearStripe1,
      rearStripe2,
      rearStripe3,
      rearBumper,
      exhaustPipe,
      spareTire,
      spareCoverDisc,
      rearPlate
    );

    // Rear chrome roof ladder (2 rails + 6 rungs merged into 1 draw call)
    const ladderGeos: THREE.BufferGeometry[] = [];
    for (const lx of [0.58, 0.96]) {
      ladderGeos.push(placeGeo(new THREE.CylinderGeometry(0.018, 0.018, 2.22, 8), lx, 1.68, 3.42));
    }
    for (let r = 0; r < 6; r++) {
      ladderGeos.push(placeGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 8), 0.77, 0.78 + r * 0.36, 3.42, 0, 0, Math.PI / 2));
    }
    this.group.add(new THREE.Mesh(mergeStaticGeometries(ladderGeos), chromeMat));

    // 5. Detailed Front Cab Nose, Panoramic Windshield, Chrome Mirrors, Grille, Wipers & Clearance Lamps
    const frontDashHull = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.94, 0.24), creamHullMat);
    frontDashHull.position.set(0, 0.97, -3.44);
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.38, 0.24), creamHullMat);
    frontHeader.position.set(0, 2.53, -3.44);
    const pillarFL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.26, 0.24), creamHullMat);
    pillarFL.position.set(-1.19, 1.83, -3.44);
    const pillarFR = pillarFL.clone();
    pillarFR.position.x = 1.19;
    const pillarMid = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.24, 0.16), darkMetalMat);
    pillarMid.position.set(0, 1.83, -3.44);

    // Optical Fresnel panoramic windshield glass
    const glassMat = createLabGlassMaterial({
      tintHex: 0xcfe4ee,
      edgeTintHex: 0x9bd2e0,
      baseOpacity: 0.14,
      fresnelOpacity: 0.56,
      roughness: 0.07,
      doubleSided: true,
    });
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 1.18), glassMat);
    windshield.position.set(0, 1.83, -3.55);
    windshield.rotation.y = Math.PI;
    this.group.add(frontDashHull, frontHeader, pillarFL, pillarFR, pillarMid, windshield);

    // Windshield wipers
    for (const wx of [-0.55, 0.45]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.018, 0.02), darkMetalMat);
      wiper.position.set(wx, 1.48, -3.57);
      wiper.rotation.z = 0.24;
      this.group.add(wiper);
    }

    // 5 Amber roof clearance lamps across front cab header (merged into 1 draw call)
    const amberLampMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff9500,
      emissiveIntensity: 1.9,
    });
    const clearanceLampGeos: THREE.BufferGeometry[] = [];
    for (let i = -2; i <= 2; i++) {
      clearanceLampGeos.push(placeGeo(new THREE.BoxGeometry(0.11, 0.045, 0.06), i * 0.44, 2.66, -3.56));
    }
    this.group.add(new THREE.Mesh(mergeStaticGeometries(clearanceLampGeos), amberLampMat));

    // Front radiator grille with horizontal chrome bars (merged into 1 draw call) + chrome bumper + quad headlights
    const grilleBox = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.08), darkMetalMat);
    grilleBox.position.set(0, 0.86, -3.56);
    const grilleSlatGeos: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 4; s++) {
      grilleSlatGeos.push(placeGeo(new THREE.BoxGeometry(1.14, 0.022, 0.095), 0, 0.74 + s * 0.075, -3.57));
    }
    this.group.add(grilleBox, new THREE.Mesh(mergeStaticGeometries(grilleSlatGeos), chromeMat));

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.18, 0.24), chromeMat);
    frontBumper.position.set(0, 0.46, -3.59);
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xf6d55c, roughness: 0.45 })
    );
    plate.position.set(0, 0.46, -3.72);
    this.group.add(frontBumper, plate);

    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d4,
      emissive: 0xffd580,
      emissiveIntensity: 1.9,
    });
    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.08), chromeMat);
      bezel.position.set(side * 0.9, 0.87, -3.56);
      const hlOuter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.095), headMat);
      hlOuter.position.set(side * 0.99, 0.87, -3.57);
      const hlInner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.095), headMat);
      hlInner.position.set(side * 0.8, 0.87, -3.57);
      const turnSig = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.08), amberLampMat);
      turnSig.position.set(side * 0.9, 0.69, -3.57);
      this.group.add(bezel, hlOuter, hlInner, turnSig);

      // Large West-Coast chrome side mirrors
      const mirrorArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 6), chromeMat);
      mirrorArm.rotation.z = Math.PI / 2;
      mirrorArm.position.set(side * 1.42, 1.92, -3.28);
      const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.16), chromeMat);
      mirrorHead.position.set(side * 1.56, 1.82, -3.28);
      this.group.add(mirrorArm, mirrorHead);
    }

    // 6. Front Cockpit Cab Interior (visible behind Jesse: Dashboard, Gauges, Steering Wheel, Captain Seats)
    const dashboard = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.36, 0.66), darkMetalMat);
    dashboard.position.set(0, 1.18, -3.02);
    const dashPad = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.06, 0.68), vinylSeatMat);
    dashPad.name = 'RVDashPad';
    dashPad.position.set(0, 1.38, -3.02);
    this.group.add(dashboard, dashPad);

    // Steering column + 3-spoke wheel on left cab side (wrapped in clickable cabInteractGroup!)
    const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.42, 10), darkMetalMat);
    steerCol.position.set(-0.62, 1.32, -2.68);
    steerCol.rotation.x = 0.65;
    const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 22), rubberMat);
    steerWheel.position.set(-0.62, 1.46, -2.53);
    steerWheel.rotation.x = 0.65;
    const steerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), darkMetalMat);
    steerHub.position.copy(steerWheel.position);
    steerHub.rotation.x = Math.PI / 2 + 0.65;
    const cabHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.96, 0.85),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    cabHit.position.set(-0.66, 1.38, -2.45);
    this.cabInteractGroup.add(steerCol, steerWheel, steerHub, cabHit);

    // Glowing instrument cluster dials
    const dialGlow = new THREE.MeshStandardMaterial({
      color: 0x8ef5c2,
      emissive: 0x10b981,
      emissiveIntensity: 1.1,
    });
    for (let d = 0; d < 3; d++) {
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.052, 14), dialGlow);
      dial.position.set(-0.78 + d * 0.14, 1.32, -2.685);
      this.cabInteractGroup.add(dial);
    }

    // Driver captain seat (kept at X=-0.82, Z=-2.38 so Jesse's aisle X=[-0.36..0.60] is completely clear!)
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.44), vinylSeatMat);
    seatBase.position.set(-0.82, 0.88, -2.38);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.11), vinylSeatMat);
    seatBack.position.set(-0.82, 1.22, -2.18);
    seatBack.rotation.x = -0.1;
    const seatHeadrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.09), vinylSeatMat);
    seatHeadrest.position.set(-0.82, 1.58, -2.15);
    const seatPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.36, 10), darkMetalMat);
    seatPedestal.name = 'RVDriverSeatPedestal';
    seatPedestal.position.set(-0.82, 0.66, -2.38);
    this.cabInteractGroup.add(seatBase, seatBack, seatHeadrest, seatPedestal);

    // Steering-column gear shifter stalk + knob
    const shiftStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.22, 8), chromeMat);
    shiftStalk.position.set(-0.5, 1.4, -2.62);
    shiftStalk.rotation.z = -1.15;
    const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), rubberMat);
    shiftKnob.position.set(-0.4, 1.44, -2.62);
    this.cabInteractGroup.add(shiftStalk, shiftKnob);
    this.group.add(this.cabInteractGroup);

    // Front Cockpit Completion: Matching Right Passenger Captain Seat (clear of Jesse's waypoints!),
    // Cab Rubber Floor Mat, Fold-Down Sun Visors & Rearview Mirror with Swaying Coffee-Bean Charm
    const paxSeat = new THREE.Group();
    paxSeat.name = 'RVPassengerSeat';
    paxSeat.position.set(0.84, 0, -2.44);
    paxSeat.rotation.y = -0.08;
    const paxBase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.42), vinylSeatMat);
    paxBase.position.set(0, 0.88, 0);
    const paxBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.11), vinylSeatMat);
    paxBack.position.set(0, 1.22, 0.18);
    paxBack.rotation.x = -0.1;
    const paxHeadrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.09), vinylSeatMat);
    paxHeadrest.position.set(0, 1.58, 0.21);
    const paxPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.36, 10), darkMetalMat);
    paxPedestal.position.set(0, 0.66, 0);
    paxSeat.add(paxBase, paxBack, paxHeadrest, paxPedestal);
    this.group.add(paxSeat);

    const cabFloorMat = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.012, 1.02), rubberMat);
    cabFloorMat.position.set(0, 0.516, -2.54);
    cabFloorMat.receiveShadow = true;
    this.group.add(cabFloorMat);

    for (const vx of [-0.58, 0.58]) {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.024), vinylSeatMat);
      visor.position.set(vx, 2.38, -3.3);
      visor.rotation.x = 0.24;
      this.group.add(visor);
    }

    // Rearview mirror + dangling coffee-bean air freshener charm
    const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), darkMetalMat);
    mirrorStem.position.set(0, 2.34, -3.38);
    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.068, 0.032), darkMetalMat);
    mirrorHousing.position.set(0, 2.27, -3.36);
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.054), chromeMat);
    mirrorGlass.position.set(0, 2.27, -3.342);
    this.charmPivot.position.set(0, 2.24, -3.35);
    const charmCord = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.12, 6), rubberMat);
    charmCord.position.y = -0.06;
    const beanCharm = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x4b2a16, roughness: 0.62 })
    );
    beanCharm.scale.set(0.82, 1.18, 0.36);
    beanCharm.position.y = -0.14;
    const beanSeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.058, 0.026),
      new THREE.MeshStandardMaterial({ color: 0x1e1008, roughness: 0.8 })
    );
    beanSeam.position.y = -0.14;
    this.charmPivot.add(charmCord, beanCharm, beanSeam);
    this.group.add(mirrorStem, mirrorHousing, mirrorGlass, this.charmPivot);

    // 7. Interior L-Shaped Lab Workbench Counter (Walnut Doors + Chrome Handles + Brushed Steel Top)
    const frontCabinet = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.68, 0.68), woodMat);
    frontCabinet.position.set(-0.02, 0.82, -1.32);
    frontCabinet.receiveShadow = true;
    const frontTop = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.055, 0.76), counterTopMat);
    frontTop.position.set(-0.02, 1.16, -1.32);
    frontTop.receiveShadow = true;
    const backsplash = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.09, 0.025), counterTopMat);
    backsplash.position.set(-0.02, 1.22, -1.69);
    this.group.add(frontCabinet, frontTop, backsplash);

    // Cabinet door trim panels & chrome pulls facing player (batched into 2 draw calls)
    const cabDoorGeos: THREE.BufferGeometry[] = [];
    const cabHandleGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const cx = -0.82 + i * 0.54;
      cabDoorGeos.push(placeGeo(new THREE.BoxGeometry(0.46, 0.52, 0.025), cx, 0.82, -0.975));
      cabHandleGeos.push(placeGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), cx + 0.16, 0.92, -0.955));
    }
    this.group.add(
      new THREE.Mesh(mergeStaticGeometries(cabDoorGeos), darkWoodMat),
      new THREE.Mesh(mergeStaticGeometries(cabHandleGeos), chromeMat)
    );

    // Extended flush right counter joining cleanly to windowServeGroup (Z in [-1.26..+0.52])
    const rightCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 1.72), woodMat);
    rightCabinet.position.set(0.92, 0.82, -0.37);
    const rightTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.055, 1.78), counterTopMat);
    rightTop.name = 'RVRightCounterTop';
    rightTop.position.set(0.92, 1.16, -0.37);
    rightTop.receiveShadow = true;
    this.group.add(rightCabinet, rightTop);

    // Tactile Bench Micro-Props & Optional Phase 2 Interactive RV Activities
    const cupStackMat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.55 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x0b5d34, roughness: 0.78 });
    this.cupStackGroup.name = 'RVCupStack';
    this.cupStackGroup.position.set(0.84, 1.188, 0.34);
    for (let c = 0; c < 4; c++) {
      const stackedCup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.09, 14), cupStackMat);
      stackedCup.position.set(0, 0.045 + c * 0.022, 0);
      if (c >= 2) stackedCup.userData.lodTier = 'high';
      this.stackedCupMeshes.push(stackedCup);
      this.cupStackGroup.add(stackedCup);
    }
    const cupStackHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.24, 0.16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    cupStackHit.position.y = 0.1;
    this.cupStackGroup.add(cupStackHit);
    this.group.add(this.cupStackGroup);

    const tamperBase = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 14), chromeMat);
    tamperBase.position.set(-0.62, 1.195, -1.06);
    tamperBase.userData.lodTier = 'medium';
    const tamperHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.068, 12), darkWoodMat);
    tamperHandle.position.set(-0.62, 1.235, -1.06);
    tamperHandle.userData.lodTier = 'medium';

    // Interactive Bench Microfiber Towel (seated cleanly on right serving bench clear of all stations)
    this.benchTowelGroup.name = 'RVBenchTowel';
    this.benchTowelGroup.position.set(0.84, 1.193, 0.24);
    this.benchTowelGroup.rotation.y = -0.18;
    const towelMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.014, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.9 })
    );
    const towelStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.162, 0.015, 0.022),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.85 })
    );
    towelStripe.position.z = 0.032;
    const towelHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.1, 0.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    towelHit.position.y = 0.03;
    this.benchTowelGroup.add(towelMesh, towelStripe, towelHit);

    // Dynamic glossy coffee/syrup counter spills (accumulate subtly on pours, cleared by wiping towel!)
    const spillSpecs: [number, number, number, number][] = [
      [-0.46, -1.08, 0.048, 0x3b2010],
      [0.14, -1.06, 0.052, 0x452614],
      [0.72, -0.94, 0.044, 0x0ea5e9],
    ];
    for (const [sx, sz, rad, hex] of spillSpecs) {
      const sMat = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const spill = new THREE.Mesh(new THREE.CircleGeometry(rad, 16), sMat);
      spill.rotation.x = -Math.PI / 2;
      spill.position.set(sx, 1.191, sz);
      this.benchSpillMeshes.push(spill);
      this.benchSpillMats.push(sMat);
      this.group.add(spill);
    }

    this.group.add(tamperBase, tamperHandle, this.benchTowelGroup);

    // Left-Wall Corkboard with [Br] [Ba] Formula Card
    const corkCanvas = document.createElement('canvas');
    corkCanvas.width = 256;
    corkCanvas.height = 160;
    const cCtx = corkCanvas.getContext('2d')!;
    cCtx.fillStyle = '#9C7248';
    cCtx.fillRect(0, 0, 256, 160);
    cCtx.strokeStyle = '#52341C';
    cCtx.lineWidth = 10;
    cCtx.strokeRect(5, 5, 246, 150);
    // Periodic green tile note
    cCtx.fillStyle = '#0B5D34';
    cCtx.fillRect(22, 24, 62, 62);
    cCtx.strokeStyle = '#E5F6EB';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(24, 26, 58, 58);
    cCtx.fillStyle = '#FFFFFF';
    cCtx.font = 'bold 28px Montserrat, sans-serif';
    cCtx.fillText('Br', 35, 65);
    // Formula sticky note
    cCtx.fillStyle = '#FDE68A';
    cCtx.fillRect(102, 22, 124, 58);
    cCtx.fillStyle = '#1F2937';
    cCtx.font = 'bold 16px Inter, sans-serif';
    cCtx.fillText('94.0C EXACT', 112, 46);
    cCtx.font = '13px Inter, sans-serif';
    cCtx.fillText('2x Blue = 99.1%', 112, 68);
    // Warning card
    cCtx.fillStyle = '#FEE2E2';
    cCtx.fillRect(102, 92, 124, 42);
    cCtx.fillStyle = '#991B1B';
    cCtx.font = 'bold 14px Inter, sans-serif';
    cCtx.fillText('NO CHILI -> TUCO', 108, 118);

    const corkTex = new THREE.CanvasTexture(corkCanvas);
    corkTex.colorSpace = THREE.SRGBColorSpace;
    const corkBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.44, 0.72),
      new THREE.MeshStandardMaterial({ map: corkTex, color: 0xffffff, roughness: 0.85 })
    );
    corkBoard.position.set(-1.155, 1.72, -1.15);
    this.group.add(corkBoard);

    // Overhead left wooden storage cabinet raised to Y=[2.33..2.63] + open cubby shelf at Y=1.982
    // Leaves 0.33m clear cubby headroom so The Blue Jar and 3 bean canisters never clip solid wood!
    const overCab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 1.78), woodMat);
    overCab.name = 'RVOverCab';
    overCab.position.set(-1.0, 2.48, -1.0);
    const overShelf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.036, 1.78), darkWoodMat);
    overShelf.name = 'RVOverShelf';
    overShelf.position.set(-0.98, 1.982, -1.0);
    for (const sz of [-1.875, -0.125]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.33, 0.03), darkWoodMat);
      cheek.position.set(-1.0, 2.165, sz);
      this.group.add(cheek);
    }
    this.group.add(overCab, overShelf);

    // Interactive Under-Cabinet Warm LED Task Light Bar + Toggle Switch
    this.taskLampGroup.name = 'RVTaskLamp';
    this.taskLampGroup.position.set(-0.9, 1.954, -1.16);
    const taskHousing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 1.22), darkMetalMat);
    this.taskLampTubeMat = new THREE.MeshStandardMaterial({
      color: 0xfff3dc,
      emissive: 0xffe0ad,
      emissiveIntensity: 1.45,
    });
    const taskTube = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 1.16), this.taskLampTubeMat);
    taskTube.position.y = -0.008;
    this.taskLampTogglePivot.position.set(0.032, -0.006, 0.52);
    const switchBat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.004, 0.028, 8),
      new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: 0.28, metalness: 0.88 })
    );
    switchBat.position.y = -0.012;
    this.taskLampTogglePivot.add(switchBat);
    const taskHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 1.26),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    taskHit.position.y = -0.02;
    this.taskLampGroup.add(taskHousing, taskTube, this.taskLampTogglePivot, taskHit);
    this.benchTaskLight = new THREE.PointLight(0xffe7c2, 1.25, 3.2, 1.7);
    this.benchTaskLight.position.set(-0.36, 1.92, -1.16);
    this.group.add(this.taskLampGroup, this.benchTaskLight);

    // Left-wall stainless magnetic tool strip + hanging forceps/spatula & lab clipboard
    const magBar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.038, 0.44), darkMetalMat);
    magBar.position.set(-1.16, 1.44, -1.26);
    const spatula = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.16, 0.018), chromeMat);
    spatula.position.set(-1.148, 1.43, -1.36);
    const forceps = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.14, 0.012), chromeMat);
    forceps.position.set(-1.148, 1.44, -1.24);
    const clipBoard = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.28, 0.21), darkWoodMat);
    clipBoard.position.set(-1.16, 1.66, -0.58);
    const clipPaper = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.23, 0.17),
      new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.86 })
    );
    clipPaper.position.set(-1.152, 1.65, -0.58);
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.72, 1.21, -1.56),
      new THREE.Vector3(-0.52, 1.205, -1.66),
      new THREE.Vector3(0.04, 1.205, -1.66),
      new THREE.Vector3(0.36, 1.21, -1.54),
    ]);
    const powerCord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 18, 0.007, 6, false), rubberMat);
    powerCord.userData.lodTier = 'medium';
    this.group.add(magBar, spatula, forceps, clipBoard, clipPaper, powerCord);

    // Interactive Labeled Stainless Bean Canisters seated cleanly on overShelf top (Y = 2.00)
    this.canisterShelfGroup.name = 'RVBeanCanisters';
    const canisterColors = [0x8b4513, 0x0b5d34, 0x0e7490];
    for (let i = 0; i < 3; i++) {
      const cg = new THREE.Group();
      cg.position.set(-0.92, 2.0, -1.48 + i * 0.18);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.16, 16), counterTopMat);
      can.position.y = 0.08;
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.058, 0.048, 16),
        new THREE.MeshStandardMaterial({ color: canisterColors[i], roughness: 0.48 })
      );
      band.position.y = 0.08;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.059, 0.022, 16), darkMetalMat);
      lid.position.y = 0.171;
      cg.add(can, band, lid);
      this.canisterGroups.push(cg);
      this.canisterShelfGroup.add(cg);
    }
    const canisterHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.24, 0.56),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    canisterHit.position.set(-0.92, 2.1, -1.3);
    this.canisterShelfGroup.add(canisterHit);
    this.group.add(this.canisterShelfGroup);

    const scoopBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.022, 12), chromeMat);
    scoopBowl.position.set(-0.8, 1.2, -1.04);
    const scoopHandle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.006, 0.012), chromeMat);
    scoopHandle.position.set(-0.75, 1.204, -1.04);
    scoopHandle.rotation.y = 0.38;
    this.group.add(scoopBowl, scoopHandle);

    // Interactive Ceiling Exhaust Vent Fan (rotates when active, clickable overhead)
    this.ceilingFanGroup.position.set(0.06, 2.65, 0.22);
    const fanHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.07, 20), darkMetalMat);
    const fanRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 8, 22), chromeMat);
    fanRim.rotation.x = Math.PI / 2;
    fanRim.position.y = -0.032;
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.065, 14), chromeMat);
    fanHub.position.y = -0.035;
    this.fanBlades.position.y = -0.04;
    for (let b = 0; b < 4; b++) {
      const ang = (b / 4) * Math.PI * 2;
      const bladePivot = new THREE.Group();
      bladePivot.rotation.y = ang;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.008, 0.072), counterTopMat);
      blade.position.x = 0.135;
      blade.rotation.x = 0.28;
      bladePivot.add(blade);
      this.fanBlades.add(bladePivot);
    }
    const fanHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    fanHit.position.y = -0.05;
    this.ceilingFanGroup.add(fanHousing, fanRim, fanHub, this.fanBlades, fanHit);
    this.group.add(this.ceilingFanGroup);

    // 8. The Blue Jar (7-click Developer Cheat Drawer Easter Egg seated flush at Y=2.00 inside cubby)
    this.blueJarGroup.name = 'RVBlueJar';
    this.blueJarGroup.position.set(-0.92, 2.11, -0.95);
    const jarGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.22, 18),
      createLabGlassMaterial({
        tintHex: 0xdff8ff,
        edgeTintHex: 0x8ef2ff,
        baseOpacity: 0.22,
        fresnelOpacity: 0.78,
        roughness: 0.07,
        transmissionOnUltra: true,
        thickness: 0.05,
      })
    );
    const jarLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.078, 0.036, 18),
      new THREE.MeshStandardMaterial({ color: 0xb8964c, roughness: 0.34, metalness: 0.78 })
    );
    jarLid.position.y = 0.12;
    this.blueJarGlow = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });
    const crystals = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), this.blueJarGlow);
    crystals.position.y = -0.03;
    const jarHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.32, 0.28),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.blueJarGroup.add(jarGlass, jarLid, crystals, jarHit);
    this.group.add(this.blueJarGroup);

    // 9. Upgraded Retro Dashboard Stereo (Flush on dashPad top Y=1.41, Z=-2.92)
    this.stereoGroup.name = 'RVDashboardStereo';
    this.stereoGroup.position.set(0.14, 1.52, -2.92);
    const stereoBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.26), darkMetalMat);
    const stereoFaceTrim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.02), chromeMat);
    stereoFaceTrim.position.set(0, 0, 0.126);
    const speakerL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.032, 18),
      new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.55 })
    );
    speakerL.rotation.x = Math.PI / 2;
    speakerL.position.set(-0.2, 0, 0.128);
    const speakerRingL = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.008, 6, 18), chromeMat);
    speakerRingL.position.set(-0.2, 0, 0.144);
    const speakerR = speakerL.clone();
    speakerR.position.x = 0.2;
    const speakerRingR = speakerRingL.clone();
    speakerRingR.position.x = 0.2;
    this.speakerCones.push(speakerL, speakerR);
    const stereoHandle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 16, Math.PI), chromeMat);
    stereoHandle.position.set(0, 0.11, 0);
    this.stereoGroup.add(stereoBox, stereoFaceTrim, speakerL, speakerRingL, speakerR, speakerRingR, stereoHandle);

    for (let i = 0; i < 6; i++) {
      const barMat = new THREE.MeshStandardMaterial({
        color: i < 4 ? 0x00e5ff : 0xf59e0b,
        emissive: i < 4 ? 0x00e5ff : 0xf59e0b,
        emissiveIntensity: 1.75,
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.065, 0.015), barMat);
      bar.position.set(-0.075 + i * 0.03, 0, 0.136);
      this.eqBars.push(bar);
      this.stereoGroup.add(bar);
    }
    const stereoHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.36, 0.42),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.stereoGroup.add(stereoHit);
    this.group.add(this.stereoGroup);

    // 10. Active Ceramic/Lab Cup on Counter (Centered cleanly on rightTop X=[0.61..1.23], clear of Pipette & Edibles)
    this.cupOnCounter.name = 'RVCupOnCounter';
    this.cupOnCounter.position.set(0.74, 1.188, -0.74);
    const cupBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.044, 0.145, 20),
      createSubsurfacePhysicalMaterial({
        color: 0xf4f1ea,
        roughness: 0.34,
        metalness: 0.04,
        sssTintHex: 0xffe8c2,
        sssStrength: 0.14,
      })
    );
    cupBody.position.y = 0.072;
    const cupRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.058, 0.005, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xfaf8f2, roughness: 0.3 })
    );
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.y = 0.144;
    const cupSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.0565, 0.0505, 0.06, 20), sleeveMat);
    cupSleeve.position.y = 0.07;

    this.cupLiquidMat = new THREE.MeshStandardMaterial({
      color: 0x3b2314,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.18,
    });
    // Full-depth inner liquid column that rises smoothly from cup bottom to rim during pour/transfer!
    this.cupLiquidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.04, 0.125, 18), this.cupLiquidMat);
    this.cupLiquidMesh.position.y = 0.014;
    this.cupLiquidMesh.scale.set(1, 0.01, 1);
    this.cupLiquidMesh.visible = false;

    this.cupFoamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.053, 0.052, 0.016, 18),
      new THREE.MeshStandardMaterial({ color: 0xf7ebd9, roughness: 0.55 })
    );
    this.cupFoamMesh.position.y = 0.128;
    this.cupFoamMesh.visible = false;

    // Physical falling reagent droplet + expanding surface ripple ring (hidden at rest)
    this.cupDropMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.0,
      roughness: 0.12,
    });
    this.cupDropMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), this.cupDropMat);
    this.cupDropMesh.scale.set(0.85, 1.45, 0.85);
    this.cupDropMesh.position.set(0, 0.28, 0);
    this.cupDropMesh.visible = false;

    this.cupRippleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.85,
      roughness: 0.1,
    });
    this.cupRippleMesh = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0022, 6, 18), this.cupRippleMat);
    this.cupRippleMesh.rotation.x = Math.PI / 2;
    this.cupRippleMesh.position.set(0, 0.143, 0);
    this.cupRippleMesh.visible = false;

    this.cupOnCounter.add(
      cupBody,
      cupRim,
      cupSleeve,
      this.cupLiquidMesh,
      this.cupFoamMesh,
      this.cupDropMesh,
      this.cupRippleMesh
    );
    this.cupOnCounter.visible = false;
    this.group.add(this.cupOnCounter);

    // Arced serve transfer cup gliding smoothly from counter pad to serving window
    const ghostBody = cupBody.clone();
    const ghostSleeve = cupSleeve.clone();
    const ghostLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.059, 0.016, 18),
      darkMetalMat
    );
    ghostLid.position.y = 0.148;
    this.servingGhostCup.add(ghostBody, ghostSleeve, ghostLid);
    this.servingGhostCup.position.set(0.74, 1.188, -0.74);
    this.servingGhostCup.visible = false;
    this.group.add(this.servingGhostCup);

    // Live Blue Crema practical PointLight over serving cup when Blue Crysta-Syrup is active (HIGH/ULTRA)
    this.blueCremaLight = new THREE.PointLight(0x00e5ff, 0, 1.5, 2.0);
    this.blueCremaLight.position.set(0.72, 1.38, -0.73);
    this.group.add(this.blueCremaLight);

    // 11. Warm RV Overhead Work Lamp (balanced so Jesse's face & lab glassware stay crisp)
    this.interiorLight = new THREE.PointLight(0xffe0b2, 2.55, 8.2, 1.45);
    this.interiorLight.position.set(0.12, 2.45, -0.82);
    this.group.add(this.interiorLight);

    const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.2), darkMetalMat);
    lampHousing.position.set(0, 2.66, -1.0);
    const lampFixture = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.03, 0.15),
      new THREE.MeshStandardMaterial({
        color: 0xfff5e0,
        emissive: 0xffdfaa,
        emissiveIntensity: 1.65,
      })
    );
    lampFixture.position.set(0, 2.635, -1.0);
    this.group.add(lampHousing, lampFixture);

    // 12. Storytelling Counter & Linoleum Wear Decals (coffee rings, grounds, scorch, scuffs, hatch wear)
    this.group.add(createRVStorytellingDecals());
  }

  setStereoBpm(bpm: number): void {
    this.stereoBpm = bpm;
    this.stereoDetentTimer = 0.22;
  }

  setFanSpinning(active: boolean): void {
    this.fanSpinning = active;
  }

  isFanSpinning(): boolean {
    return this.fanSpinning;
  }

  toggleTaskLamp(): boolean {
    this.taskLampOn = !this.taskLampOn;
    this.taskSwitchSpring.impulse(this.taskLampOn ? 6.5 : -6.5);
    this.benchTaskLight.intensity = this.taskLampOn ? this.taskLampQualityIntensity : 0.18;
    this.taskLampTubeMat.emissiveIntensity = this.taskLampOn ? 1.45 : 0.12;
    return this.taskLampOn;
  }

  isTaskLampOn(): boolean {
    return this.taskLampOn;
  }

  addBenchSpill(amount = 0.16): void {
    this.benchSpillLevel = Math.min(1, this.benchSpillLevel + amount);
  }

  getBenchSpillLevel(): number {
    return this.benchSpillLevel;
  }

  triggerTowelWipe(): number {
    const cleaned = this.benchSpillLevel;
    this.towelWipeTimer = 0.72;
    this.benchSpillLevel = 0;
    return cleaned;
  }

  triggerCupStackRestock(): void {
    this.cupStackBounceTimer = 0.56;
    this.cupStackSpring.impulse(0.65);
  }

  triggerCanisterRestock(): void {
    this.canisterRestockTimer = 0.56;
    this.canisterSpring.impulse(0.6);
  }

  triggerCupServeTransfer(): void {
    this.servingGhostTimer = 0.44;
    this.servingGhostCup.visible = true;
    this.servingGhostCup.position.set(0.74, 1.188, -0.74);
    this.servingGhostCup.rotation.set(0, 0, 0);
  }

  setQualityPreset(preset: GraphicsPreset): void {
    this.practicalLightsHigh = preset === 'HIGH' || preset === 'ULTRA';
    if (!this.practicalLightsHigh) {
      this.blueCremaLight.intensity = 0;
    }
    this.taskLampQualityIntensity = preset === 'LOW' ? 0.95 : 1.25;
    this.benchTaskLight.intensity = this.taskLampOn ? this.taskLampQualityIntensity : 0.18;
  }

  setWindowHighlight(active: boolean): void {
    this.windowGlowRing.visible = active;
  }

  /**
   * Launches a physical falling reagent droplet into cupOnCounter followed by an expanding surface ripple.
   */
  triggerCupDroplet(reagent: 'chili_p' | 'blue_syrup' | 'ricin_amon'): void {
    const hex = reagent === 'blue_syrup' ? 0x00e5ff : reagent === 'ricin_amon' ? 0xf59e0b : 0xef4444;
    this.cupDropMat.color.setHex(hex);
    this.cupDropMat.emissive.setHex(hex);
    this.cupRippleMat.emissive.setHex(hex);
    this.cupDropTime = 0;
    this.cupRippleTime = -1;
    this.cupDropMesh.visible = true;
    this.cupDropMesh.position.set(0, 0.3, 0);
    this.cupRippleMesh.visible = false;
    this.cupSettleSpring.impulse(-0.26);
  }

  /**
   * Injects a tactile physics shock impulse into hanging RV props & cup liquid
   * (e.g., Tuco counter slam, Twins axe slam, Lowrider hydraulic hop, Hank fine slam).
   */
  applyTraumaImpulse(strength: number): void {
    const s = Math.max(0.1, Math.min(2.0, strength));
    this.charmSpringZ.impulse((Math.random() > 0.5 ? 1 : -1) * 2.6 * s);
    this.charmSpringX.impulse(1.8 * s);
    this.valanceSpring.impulse(1.4 * s);
    this.hazmatSpring.impulse(0.9 * s);
    this.cupSlosh.impulse(1.45 * s, -1.15 * s);
  }

  updateCupVisual(state: {
    hasBean: boolean;
    brewed: boolean;
    burnt: boolean;
    hasMilk: boolean;
    reagent: 'none' | 'chili_p' | 'blue_syrup' | 'ricin_amon';
  }): void {
    const wasVisible = this.cupOnCounter.visible;
    this.cupOnCounter.visible = state.hasBean;
    if (state.hasBean && !wasVisible) {
      this.cupFillLevel = 0;
      this.cupFoamLevel = 0;
      this.cupSettleSpring.impulse(0.45);
    }
    if (!state.hasBean) {
      this.cupFillLevel = 0;
      this.cupFoamLevel = 0;
    }

    // Smooth target fill height synchronized with pour & reagent steps
    this.cupTargetFill = !state.brewed
      ? 0
      : state.reagent !== 'none'
        ? 0.96
        : state.hasMilk
          ? 0.88
          : 0.72;
    this.cupTargetFoam = state.brewed && state.hasMilk && state.reagent !== 'blue_syrup' ? 1 : 0;
    this.blueCremaActive = state.hasBean && state.brewed && !state.burnt && state.reagent === 'blue_syrup';

    if (state.burnt) {
      this.cupTargetColor.setHex(0x1e1610);
      this.cupTargetEmissive.setHex(0x000000);
      this.cupTargetEmissiveIntensity = 0;
    } else if (state.reagent === 'blue_syrup') {
      this.cupTargetColor.setHex(0x00e5ff);
      this.cupTargetEmissive.setHex(0x00e5ff);
      this.cupTargetEmissiveIntensity = 2.4;
    } else if (state.reagent === 'ricin_amon') {
      this.cupTargetColor.setHex(0xd97706);
      this.cupTargetEmissive.setHex(0xb45309);
      this.cupTargetEmissiveIntensity = 1.1;
    } else if (state.reagent === 'chili_p') {
      this.cupTargetColor.setHex(0x8c2711);
      this.cupTargetEmissive.setHex(0x551205);
      this.cupTargetEmissiveIntensity = 0.5;
    } else {
      this.cupTargetColor.setHex(0x3e2212);
      this.cupTargetEmissive.setHex(0x000000);
      this.cupTargetEmissiveIntensity = 0;
    }
  }

  update(dt: number, elapsed: number): void {
    const beatHz = this.stereoBpm / 60;
    const beatPulse = Math.abs(Math.sin(elapsed * beatHz * Math.PI));
    for (let i = 0; i < this.eqBars.length; i++) {
      const h = 0.35 + Math.abs(Math.sin(elapsed * beatHz * Math.PI + i * 0.85)) * 1.15;
      this.eqBars[i].scale.y = h;
    }
    // Physical Z-axis speaker cone bass excursion pulsing to active station BPM
    const coneExcursion = 0.128 + Math.pow(beatPulse, 2.2) * 0.0085;
    for (let i = 0; i < this.speakerCones.length; i++) {
      this.speakerCones[i].position.z = coneExcursion;
    }
    if (this.stereoDetentTimer > 0) {
      this.stereoDetentTimer = Math.max(0, this.stereoDetentTimer - dt);
      const kick = Math.sin((1 - this.stereoDetentTimer / 0.22) * Math.PI) * 0.012;
      this.stereoGroup.position.y = 1.52 + kick;
    } else {
      this.stereoGroup.position.y = 1.52;
    }

    const targetVel = this.fanSpinning ? 7.8 : 0;
    this.fanSpinVel += (targetVel - this.fanSpinVel) * (1 - Math.exp(-4.5 * dt));
    this.fanBlades.rotation.y += this.fanSpinVel * dt;

    // Task lamp brass switch spring rotation
    const switchAngle = this.taskSwitchSpring.step(dt, this.taskLampOn ? 0.42 : -0.42);
    this.taskLampTogglePivot.rotation.z = switchAngle;

    // Interactive bench towel figure-8 wiping pass + dynamic spill opacity
    if (this.towelWipeTimer > 0) {
      this.towelWipeTimer = Math.max(0, this.towelWipeTimer - dt);
      const t = 1 - this.towelWipeTimer / 0.72;
      const env = Math.sin(t * Math.PI);
      const sweepX = Math.cos(t * Math.PI * 3) * 0.06 * env;
      const sweepZ = Math.sin(t * Math.PI * 3) * 0.24 * env;
      this.benchTowelGroup.position.set(0.84 + sweepX, 1.196 + env * 0.008, 0.24 + sweepZ);
      this.benchTowelGroup.rotation.y = -0.18 + sweepZ * 0.9;
    } else {
      const k = 1 - Math.exp(-12 * dt);
      this.benchTowelGroup.position.x += (0.84 - this.benchTowelGroup.position.x) * k;
      this.benchTowelGroup.position.y += (1.193 - this.benchTowelGroup.position.y) * k;
      this.benchTowelGroup.position.z += (0.24 - this.benchTowelGroup.position.z) * k;
      this.benchTowelGroup.rotation.y += (-0.18 - this.benchTowelGroup.rotation.y) * k;
    }
    const targetSpillAlpha = this.benchSpillLevel * 0.58;
    for (let i = 0; i < this.benchSpillMats.length; i++) {
      const m = this.benchSpillMats[i];
      m.opacity += (targetSpillAlpha - m.opacity) * (1 - Math.exp(-8 * dt));
      this.benchSpillMeshes[i].visible = m.opacity > 0.015;
    }

    // Cup stack & overhead canister restock spring settle choreography
    const stackOff = this.cupStackSpring.step(dt, 0);
    if (this.cupStackBounceTimer > 0) {
      this.cupStackBounceTimer = Math.max(0, this.cupStackBounceTimer - dt);
    }
    for (let c = 0; c < this.stackedCupMeshes.length; c++) {
      const hop = Math.max(0, stackOff) * (0.25 + c * 0.24);
      this.stackedCupMeshes[c].position.y = 0.045 + c * 0.022 + hop;
    }

    const canOff = this.canisterSpring.step(dt, 0);
    if (this.canisterRestockTimer > 0) {
      this.canisterRestockTimer = Math.max(0, this.canisterRestockTimer - dt);
    }
    for (let i = 0; i < this.canisterGroups.length; i++) {
      const lift = Math.max(0, canOff) * (0.35 + (i % 2) * 0.18);
      this.canisterGroups[i].position.y = 2.0 + lift;
      this.canisterGroups[i].rotation.z = canOff * (i === 1 ? -0.45 : 0.45);
    }

    // 1. Rearview coffee-bean charm 2-axis spring pendulum (26Hz diesel idle hum + trauma sway)
    const dieselVibe = Math.sin(elapsed * 26.0 * Math.PI * 2) * 0.008;
    const charmTargetZ = Math.sin(elapsed * 1.15) * 0.032 + dieselVibe;
    const charmTargetX = Math.cos(elapsed * 0.88) * 0.022;
    this.charmPivot.rotation.z = this.charmSpringZ.step(dt, charmTargetZ);
    this.charmPivot.rotation.x = this.charmSpringX.step(dt, charmTargetX);

    // 2. Exterior striped awning valance wind-gust flutter
    const gust = Math.sin(elapsed * 2.1) * 0.045 + Math.sin(elapsed * 5.3) * 0.025;
    this.valancePivot.rotation.z = this.valanceSpring.step(dt, gust);

    // 3. Rear cabin hanging yellow hazmat suit gentle sway boosted by spinning ceiling fan
    if (this.rearHazmatHookRef.group) {
      const fanBoost = 1 + (this.fanSpinVel / 7.8) * 2.4;
      const suitTarget = Math.sin(elapsed * (1.3 + (this.fanSpinVel > 0.5 ? 0.9 : 0))) * 0.024 * fanBoost;
      this.rearHazmatHookRef.group.rotation.z = this.hazmatSpring.step(dt, suitTarget);
    }

    // 4. Cup settle bounce + synchronized liquid rise/color lerp + 2D slosh + droplet/ripple
    const cupBounceY = this.cupSettleSpring.step(dt, 0);
    this.cupOnCounter.position.y = 1.188 + Math.max(-0.002, cupBounceY * 0.45);

    const fillRate = this.cupTargetFill > this.cupFillLevel ? 3.8 : 9.0;
    this.cupFillLevel += (this.cupTargetFill - this.cupFillLevel) * (1 - Math.exp(-fillRate * dt));
    this.cupFoamLevel += (this.cupTargetFoam - this.cupFoamLevel) * (1 - Math.exp(-4.6 * dt));

    const liqVisible = this.cupFillLevel > 0.025;
    this.cupLiquidMesh.visible = liqVisible;
    if (liqVisible) {
      const fillH = Math.max(0.02, this.cupFillLevel);
      this.cupLiquidMesh.scale.set(1, fillH, 1);
      this.cupLiquidMesh.position.y = 0.012 + 0.0625 * fillH;
      const colorK = 1 - Math.exp(-7.5 * dt);
      this.cupLiquidMat.color.lerp(this.cupTargetColor, colorK);
      this.cupLiquidMat.emissive.lerp(this.cupTargetEmissive, colorK);
      this.cupLiquidMat.emissiveIntensity += (this.cupTargetEmissiveIntensity - this.cupLiquidMat.emissiveIntensity) * colorK;
    }

    const foamVisible = this.cupFoamLevel > 0.04 && liqVisible;
    this.cupFoamMesh.visible = foamVisible;
    if (foamVisible) {
      this.cupFoamMesh.scale.set(0.85 + 0.15 * this.cupFoamLevel, this.cupFoamLevel, 0.85 + 0.15 * this.cupFoamLevel);
      this.cupFoamMesh.position.y = 0.014 + 0.125 * this.cupFillLevel + 0.006;
    }

    this.cupSlosh.step(dt, this.blueCremaActive ? 0.35 : 0.08, elapsed);
    if (liqVisible) {
      this.cupLiquidMesh.rotation.x = this.cupSlosh.tiltZ;
      this.cupLiquidMesh.rotation.z = -this.cupSlosh.tiltX;
    }
    if (foamVisible) {
      this.cupFoamMesh.rotation.x = this.cupSlosh.tiltZ * 0.75;
      this.cupFoamMesh.rotation.z = -this.cupSlosh.tiltX * 0.75;
    }

    if (this.cupDropTime >= 0) {
      this.cupDropTime += dt;
      const tDrop = Math.min(1, this.cupDropTime / 0.22);
      const surfaceY = 0.016 + 0.125 * Math.max(0.55, this.cupFillLevel);
      this.cupDropMesh.position.y = 0.3 - (0.3 - surfaceY) * tDrop * tDrop;
      if (tDrop >= 1) {
        this.cupDropTime = -1;
        this.cupDropMesh.visible = false;
        this.cupRippleTime = 0;
        this.cupRippleMesh.visible = true;
        this.cupRippleMesh.position.y = surfaceY + 0.004;
        this.cupRippleMesh.scale.set(0.35, 0.35, 1);
        this.cupRippleMat.opacity = 0.9;
        this.cupSlosh.impulse(0.65, 0.45);
      }
    }
    if (this.cupRippleTime >= 0) {
      this.cupRippleTime += dt;
      const tRip = Math.min(1, this.cupRippleTime / 0.45);
      const scale = 0.35 + tRip * 3.1;
      this.cupRippleMesh.scale.set(scale, scale, 1);
      this.cupRippleMat.opacity = (1 - tRip) * 0.85;
      if (tRip >= 1) {
        this.cupRippleTime = -1;
        this.cupRippleMesh.visible = false;
      }
    }

    // Arced serve transfer cup glide from counter pad to window ledge
    if (this.servingGhostTimer > 0) {
      this.servingGhostTimer = Math.max(0, this.servingGhostTimer - dt);
      const t = 1 - this.servingGhostTimer / 0.44;
      const ease = 1 - Math.pow(1 - t, 3);
      const liftY = Math.sin(t * Math.PI) * 0.12;
      this.servingGhostCup.position.set(
        0.74 + (1.16 - 0.74) * ease,
        1.188 + liftY + 0.04 * ease,
        -0.74 + (-0.08 + 0.74) * ease
      );
      this.servingGhostCup.rotation.z = -Math.sin(t * Math.PI) * 0.12;
      this.servingGhostCup.visible = this.servingGhostTimer > 0;
    }

    this.blueJarGlow.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.6) * 0.5;
    const targetBlue = this.practicalLightsHigh && this.blueCremaActive
      ? 0.82 + Math.sin(elapsed * 4.2) * 0.1
      : 0;
    this.blueCremaLight.intensity += (targetBlue - this.blueCremaLight.intensity) * (1 - Math.exp(-8 * dt));
    if (this.windowGlowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5.2) * 0.14;
      this.windowGlowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
