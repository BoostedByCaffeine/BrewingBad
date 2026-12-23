import * as THREE from 'three/webgpu';
import { createContactShadowDisc, disposeObject3D } from '../../core/disposeUtils';
import { createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';
import { createBaseHumanoidRig, updateRigBlinkingAndBreath } from './characterUtils';

export const TUCO_PALETTE = {
  shirtOrange: 0xd84315,
  shirtGold: 0xffb300,
  chainGold: 0xffd700,
  lowriderGold: 0xf4c430,
  skinHex: '#C78E64',
  skinColor: 0xc78e64,
};

export interface TucoRig {
  group: THREE.Group;
  triggerGrillFlash: () => void;
  triggerCutInLine: (onArrived?: () => void) => void;
  triggerPassReaction: (onCashSlam?: () => void) => void;
  triggerFailReaction: (onCounterPound?: (evt: { shakeDuration: number; intensity: number }) => void) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export interface GoldLowriderRig {
  group: THREE.Group;
  setHydraulicPulse: (enabled: boolean, bpm: number) => void;
  triggerHop: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createTucoSalamancafeRig(): TucoRig {
  const parts = createBaseHumanoidRig({
    skinHex: TUCO_PALETTE.skinHex,
    skinColor: TUCO_PALETTE.skinColor,
    shirtColor: TUCO_PALETTE.shirtOrange,
    shirtAccentColor: TUCO_PALETTE.shirtGold,
    shirtPattern: 'baroque_silk',
    pantsColor: 0x1a1c20,
    pantsPattern: 'denim',
    shoeColor: 0x261710,
    isBoot: true,
    beltColor: 0x1f140d,
    browHex: '#181412',
    stubbleAlpha: 0.18,
    silverGrillz: true,
    cheekLines: true,
    heightScale: 1.03,
    torsoBulk: 1.16,
  });

  // Open silk V-collar chest skin wedge + ornate shirt lapels
  const skinMat = new THREE.MeshPhysicalMaterial({ color: TUCO_PALETTE.skinColor, roughness: 0.56 });
  const silkMat = createFabricPBRMaterial({
    color: TUCO_PALETTE.shirtOrange,
    accentColor: TUCO_PALETTE.shirtGold,
    pattern: 'baroque_silk',
    repeatX: 2,
    repeatY: 2,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: TUCO_PALETTE.chainGold,
    roughness: 0.18,
    metalness: 0.94,
    clearcoat: 0.4,
  });

  const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.17, 10), skinMat);
  chestV.rotation.x = Math.PI;
  chestV.scale.set(1, 1, 0.35);
  chestV.position.set(0, 0.445, 0.128);
  parts.torso.add(chestV);

  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.024), silkMat);
    lapel.position.set(side * 0.088, 0.42, 0.145);
    lapel.rotation.z = side * 0.24;
    lapel.rotation.y = side * 0.28;
    parts.torso.add(lapel);
  }

  // Heavy braided Cuban-link gold chain + octagonal medallion
  const chainMain = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.015, 10, 26), goldMat);
  chainMain.rotation.x = Math.PI / 2 + 0.42;
  chainMain.position.set(0, 0.455, 0.068);
  const chainDrop = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 22, Math.PI), goldMat);
  chainDrop.rotation.z = Math.PI;
  chainDrop.position.set(0, 0.43, 0.154);
  const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 8), goldMat);
  medallion.rotation.x = Math.PI / 2;
  medallion.position.set(0, 0.335, 0.158);
  parts.torso.add(chainMain, chainDrop, medallion);

  // Heavy gold pinky/boxing rings & Rolex-style gold watch on left wrist
  const watch = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.01, 8, 16), goldMat);
  watch.rotation.x = Math.PI / 2;
  watch.position.y = -0.235;
  parts.forearmL.add(watch);

  // Close-cropped military buzz cut with tapered side fade
  const buzzMat = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.94 });
  const buzz = new THREE.Mesh(
    new THREE.SphereGeometry(0.119, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    buzzMat
  );
  buzz.scale.set(0.97, 1.08, 0.96);
  buzz.position.y = 0.036;
  parts.head.add(buzz);

  // Specular 4-point silver grillz glint star (feeds MRT Selective Bloom)
  const glintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f7ff,
    emissiveIntensity: 3.6,
    transparent: true,
    opacity: 0,
  });
  const glintA = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.012, 0.008), glintMat);
  const glintB = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.082, 0.008), glintMat);
  const grillGlint = new THREE.Group();
  grillGlint.add(glintA, glintB);
  grillGlint.position.set(0.018, -0.026, 0.13);
  parts.head.add(grillGlint);

  // Banded $100 cash stack held in right hand
  const cashGroup = new THREE.Group();
  const billBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.038, 0.145),
    new THREE.MeshStandardMaterial({ color: 0x2f6d3c, roughness: 0.72 })
  );
  const cashBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.078, 0.04, 0.028),
    new THREE.MeshStandardMaterial({ color: 0xe6c875, roughness: 0.65 })
  );
  cashGroup.add(billBlock, cashBand);
  cashGroup.position.set(0, -0.04, 0.055);
  cashGroup.visible = false;
  parts.handR.add(cashGroup);

  let grillFlashTimer = 0;
  let animMode: 'idle' | 'pass' | 'fail' | 'cut_in' = 'idle';
  let animTimer = 0;
  let impactFired = false;
  let pendingPassCb: (() => void) | null = null;
  let pendingFailCb: ((evt: { shakeDuration: number; intensity: number }) => void) | null = null;
  let pendingArrivedCb: (() => void) | null = null;

  return {
    group: parts.root,
    triggerGrillFlash() {
      grillFlashTimer = 0.9;
    },
    triggerCutInLine(onArrived) {
      animMode = 'cut_in';
      animTimer = 0;
      pendingArrivedCb = onArrived ?? null;
    },
    triggerPassReaction(onCashSlam) {
      animMode = 'pass';
      animTimer = 0;
      impactFired = false;
      cashGroup.visible = true;
      grillFlashTimer = 1.25;
      pendingPassCb = onCashSlam ?? null;
    },
    triggerFailReaction(onCounterPound) {
      animMode = 'fail';
      animTimer = 0;
      impactFired = false;
      cashGroup.visible = false;
      pendingFailCb = onCounterPound ?? null;
    },
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(parts, dt, elapsed);

      if (grillFlashTimer > 0) {
        grillFlashTimer = Math.max(0, grillFlashTimer - dt);
        const pulse = Math.sin(grillFlashTimer * Math.PI * 2.2);
        glintMat.opacity = Math.max(0, pulse);
        grillGlint.rotation.z = elapsed * 4.5;
        const s = 0.7 + Math.max(0, pulse) * 0.9;
        grillGlint.scale.set(s, s, 1);
      } else {
        glintMat.opacity = 0;
      }

      if (animMode === 'cut_in') {
        animTimer += dt;
        const stride = Math.sin(elapsed * 12);
        parts.legL.rotation.x = stride * 0.45;
        parts.legR.rotation.x = -stride * 0.45;
        parts.shinL.rotation.x = Math.max(0, -stride) * 0.5;
        parts.shinR.rotation.x = Math.max(0, stride) * 0.5;
        parts.armL.rotation.x = -stride * 0.4;
        parts.armR.rotation.x = stride * 0.4;
        parts.forearmL.rotation.x = -0.35;
        parts.forearmR.rotation.x = -0.35;
        if (animTimer >= 0.75) {
          animMode = 'idle';
          parts.legL.rotation.x = 0;
          parts.legR.rotation.x = 0;
          parts.shinL.rotation.x = 0;
          parts.shinR.rotation.x = 0;
          pendingArrivedCb?.();
          pendingArrivedCb = null;
        }
      } else if (animMode === 'pass') {
        animTimer += dt;
        parts.head.rotation.x = -0.36 + Math.sin(elapsed * 18) * 0.08;
        parts.armR.rotation.x = -1.45 + Math.sin(Math.min(1, animTimer / 0.45) * Math.PI) * 1.1;
        parts.forearmR.rotation.x = -0.65;
        if (animTimer >= 0.32 && !impactFired) {
          impactFired = true;
          pendingPassCb?.();
        }
        if (animTimer >= 1.4) {
          animMode = 'idle';
          cashGroup.visible = false;
          parts.head.rotation.x = 0;
          parts.armR.rotation.x = 0;
          parts.forearmR.rotation.x = -0.25;
        }
      } else if (animMode === 'fail') {
        animTimer += dt;
        const slam = Math.sin(Math.min(1, animTimer / 0.35) * Math.PI);
        parts.torso.rotation.x = slam * 0.25;
        parts.armL.rotation.x = -1.3 + slam * 0.95;
        parts.armR.rotation.x = -1.3 + slam * 0.95;
        parts.forearmL.rotation.x = -0.55;
        parts.forearmR.rotation.x = -0.55;
        if (animTimer >= 0.2 && !impactFired) {
          impactFired = true;
          pendingFailCb?.({ shakeDuration: 0.3, intensity: 1.0 });
        }
        if (animTimer >= 1.1) {
          animMode = 'idle';
          parts.torso.rotation.x = 0;
          parts.armL.rotation.x = 0;
          parts.armR.rotation.x = 0;
        }
      } else {
        parts.hips.position.y = 0.95 + Math.abs(Math.sin(elapsed * 4.4)) * 0.022;
        parts.head.rotation.y = Math.sin(elapsed * 2.8) * 0.16;
        parts.armL.rotation.x = -0.26;
        parts.armR.rotation.x = -0.26;
        parts.forearmL.rotation.x = -0.42;
        parts.forearmR.rotation.x = -0.42;
      }
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}

/**
 * Flagship multi-part 1964 Impala-style Pulsing Gold Lowrider with sloped hood,
 * chrome egg-crate grille, quad bezel headlights, tinted cabin pillars, wire-spoke whitewall wheels,
 * and dual chrome exhausts.
 */
export function createGoldLowriderRig(): GoldLowriderRig {
  const group = new THREE.Group();
  group.add(createContactShadowDisc(2.85, 0.54));

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const goldPaint = new THREE.MeshPhysicalMaterial({
    color: TUCO_PALETTE.lowriderGold,
    roughness: 0.24,
    metalness: 0.56,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    emissive: 0x422d04,
    emissiveIntensity: 0.24,
  });
  const darkGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xb58d22,
    roughness: 0.32,
    metalness: 0.52,
    clearcoat: 0.75,
    emissive: 0x261a02,
    emissiveIntensity: 0.16,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xecf2f7, roughness: 0.09, metalness: 0.94 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.55, metalness: 0.72 });
  const underbodyMat = new THREE.MeshStandardMaterial({ color: 0x131519, roughness: 0.72, metalness: 0.58 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x14222c,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 0.95,
    transparent: true,
    opacity: 0.86,
  });
  const leatherMat = createFabricPBRMaterial({ color: 0x5c361c, pattern: 'leather', roughness: 0.62 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.92 });
  const whitewallMat = new THREE.MeshStandardMaterial({ color: 0xf7f6f1, roughness: 0.48 });

  // Sculpted 1964 Impala beveled lower hull with curved front/rear deck sweep & recessed wheel arches
  const impalaShape = new THREE.Shape();
  impalaShape.moveTo(-2.36, 0.30);
  impalaShape.lineTo(-2.38, 0.68); // Crisp Impala rear fin tail
  impalaShape.lineTo(-2.22, 0.78); // Long flat trunk deck
  impalaShape.lineTo(-1.12, 0.82); // Rear glass cowl
  impalaShape.lineTo(0.84, 0.82);  // Front cowl
  impalaShape.lineTo(2.26, 0.76);  // Long swept hood
  impalaShape.lineTo(2.38, 0.66);  // Front brow overhang
  impalaShape.lineTo(2.36, 0.30);  // Chin valance
  impalaShape.lineTo(1.86, 0.28);
  impalaShape.lineTo(1.74, 0.54);  // Front wheel arch cutout
  impalaShape.lineTo(1.18, 0.54);
  impalaShape.lineTo(1.06, 0.26);
  impalaShape.lineTo(-1.06, 0.26);
  impalaShape.lineTo(-1.18, 0.50); // Rear skirted arch
  impalaShape.lineTo(-1.74, 0.50);
  impalaShape.lineTo(-1.86, 0.28);
  impalaShape.closePath();

  const lowerHullGeo = new THREE.ExtrudeGeometry(impalaShape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  lowerHullGeo.translate(0, 0, -0.89);
  lowerHullGeo.rotateY(-Math.PI / 2);
  lowerHullGeo.computeVertexNormals();
  const lowerHull = new THREE.Mesh(lowerHullGeo, goldPaint);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;

  // Raised center hood cowl & chrome spear
  const hoodDeck = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 1.56), goldPaint);
  hoodDeck.position.set(0, 0.82, 1.48);
  hoodDeck.rotation.x = 0.035;

  const hoodSpear = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 1.48), chromeMat);
  hoodSpear.position.set(0, 0.865, 1.45);

  const trunkDeck = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 1.2), goldPaint);
  trunkDeck.position.set(0, 0.81, -1.68);
  trunkDeck.rotation.x = -0.02;

  // Side chrome trim spears, fender skirts, mirrors & door handles
  for (const side of [-1, 1]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 4.58), chromeMat);
    trim.position.set(side * 0.975, 0.61, 0);
    const lowerRocker = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 2.2), chromeMat);
    lowerRocker.position.set(side * 0.97, 0.3, 0);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.09), chromeMat);
    mirror.position.set(side * 1.02, 0.87, 0.65);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 0.14), chromeMat);
    handle.position.set(side * 0.985, 0.68, -0.2);
    // Dark recessed wheel-well arch moldings
    for (const wz of [1.46, -1.46]) {
      const wellLiner = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 16, 1, false, 0, Math.PI), underbodyMat);
      wellLiner.rotation.z = Math.PI / 2;
      wellLiner.rotation.x = Math.PI / 2;
      wellLiner.position.set(side * 0.91, 0.34, wz);
      bodyPivot.add(wellLiner);
    }
    bodyPivot.add(trim, lowerRocker, mirror, handle);
  }

  // Tinted greenhouse with angled A/C pillars, leather cabin tub & beveled fastback Impala roof crown
  const interiorTub = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.36, 1.8), leatherMat);
  interiorTub.position.set(0, 0.86, -0.15);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.44, 0.06), glassMat);
  windshield.position.set(0, 1.02, 0.76);
  windshield.rotation.x = -0.44;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.42, 0.06), glassMat);
  rearGlass.position.set(0, 1.02, -1.04);
  rearGlass.rotation.x = 0.46;
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.38, 1.56), glassMat);
  sideGlass.position.set(0, 1.0, -0.15);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.04, 1.18);
  roofShape.lineTo(-0.84, 1.29);
  roofShape.lineTo(0.56, 1.30);
  roofShape.lineTo(0.74, 1.20);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -0.78);
  roofGeo.rotateY(-Math.PI / 2);
  roofGeo.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeo, goldPaint);
  roof.castShadow = true;

  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.06), goldPaint);
    aPillar.position.set(side * 0.79, 1.02, 0.72);
    aPillar.rotation.x = -0.44;
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.16), goldPaint);
    cPillar.position.set(side * 0.79, 1.02, -0.96);
    cPillar.rotation.x = 0.44;
    bodyPivot.add(aPillar, cPillar);
  }

  // Front chrome egg-crate grille + recessed dark backing + wrap-around bumpers + dual exhausts
  const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.24, 0.08), darkMetalMat);
  grilleRecess.position.set(0, 0.58, 2.34);
  for (let gx = -0.78; gx <= 0.78; gx += 0.13) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.22, 0.03), chromeMat);
    bar.position.set(gx, 0.58, 2.37);
    bodyPivot.add(bar);
  }
  const grilleHoriz = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.026, 0.035), chromeMat);
  grilleHoriz.position.set(0, 0.58, 2.38);

  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.16, 0.22), chromeMat);
  bumperF.position.set(0, 0.36, 2.42);
  const bumperR = bumperF.clone();
  bumperR.position.z = -2.42;

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.15, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf4d35e, roughness: 0.45 })
  );
  plate.position.set(0, 0.4, 2.53);
  for (const sx of [-0.55, 0.55]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.35, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(sx, 0.24, -2.48);
    bodyPivot.add(exhaust);
  }

  // Quad chrome-bezel headlights + 6 iconic round Impala taillights (MRT Selective Bloom)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe082,
    emissiveIntensity: 2.4,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2b2b,
    emissive: 0xff1e1e,
    emissiveIntensity: 2.4,
  });
  for (const sx of [-0.75, -0.57, 0.57, 0.75]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.014, 8, 16), chromeMat);
    bezel.position.set(sx, 0.59, 2.39);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.04, 14), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, 0.59, 2.37);
    bodyPivot.add(bezel, hl);
  }
  for (const sx of [-0.74, -0.58, -0.42, 0.42, 0.58, 0.74]) {
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 12), tailMat);
    tl.rotation.x = Math.PI / 2;
    tl.position.set(sx, 0.58, -2.37);
    bodyPivot.add(tl);
  }

  // Undercarriage pan & deep frame rails (bridges smoothly to axles)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 4.18), underbodyMat);
  chassis.position.set(0, 0.26, 0);
  const goldSkirtLip = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 4.24), darkGoldMat);
  goldSkirtLip.position.set(0, 0.25, 0);

  bodyPivot.add(
    lowerHull,
    hoodDeck,
    hoodSpear,
    trunkDeck,
    interiorTub,
    windshield,
    rearGlass,
    sideGlass,
    roof,
    grilleRecess,
    grilleHoriz,
    bumperF,
    bumperR,
    plate,
    chassis,
    goldSkirtLip
  );

  // Stationary steel axles, central differential & driveshaft connecting the 4 wheels
  const axleGeo = new THREE.CylinderGeometry(0.048, 0.048, 1.84, 10);
  axleGeo.rotateZ(Math.PI / 2);
  for (const az of [1.46, -1.46]) {
    const axle = new THREE.Mesh(axleGeo, underbodyMat);
    axle.position.set(0, 0.32, az);
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), underbodyMat);
    diff.position.set(0, 0.32, az);
    group.add(axle, diff);
  }
  const driveShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.92, 8), darkMetalMat);
  driveShaft.rotation.x = Math.PI / 2;
  driveShaft.position.set(0, 0.32, 0);
  group.add(driveShaft);

  // 4 Telescoping chrome hydraulic suspension cylinders anchored on axles & stretching into body
  const hydraulicStruts: { mesh: THREE.Mesh; z: number }[] = [];
  const strutGeo = new THREE.CylinderGeometry(0.038, 0.044, 1.0, 10);
  strutGeo.translate(0, 0.5, 0);
  const coords: [number, number][] = [
    [-0.95, 1.46],
    [0.95, 1.46],
    [-0.95, -1.46],
    [0.95, -1.46],
  ];

  // 4 Detailed Wire-Spoke Whitewall Lowrider Wheels with Knock-off Spinners
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 22);
  wheelGeo.rotateZ(Math.PI / 2);
  const wwGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.23, 22);
  wwGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.24, 18);
  rimGeo.rotateZ(Math.PI / 2);

  for (const [wx, wz] of coords) {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, 0.32, wz);
    const t = new THREE.Mesh(wheelGeo, tireMat);
    t.castShadow = true;
    const w = new THREE.Mesh(wwGeo, whitewallMat);
    const r = new THREE.Mesh(rimGeo, chromeMat);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 6), goldPaint);
    spinner.rotation.z = wx < 0 ? Math.PI / 2 : -Math.PI / 2;
    spinner.position.x = wx < 0 ? -0.13 : 0.13;
    wheelGroup.add(t, w, r, spinner);
    group.add(wheelGroup);

    const strut = new THREE.Mesh(strutGeo, chromeMat);
    strut.position.set(wx * 0.72, 0.32, wz);
    strut.scale.y = 0.22;
    group.add(strut);
    hydraulicStruts.push({ mesh: strut, z: wz });
  }

  let pulseEnabled = true;
  let bpm = 116;
  let hopTimer = 0;

  return {
    group,
    setHydraulicPulse(enabled, newBpm) {
      pulseEnabled = enabled;
      bpm = newBpm;
    },
    triggerHop() {
      hopTimer = 1.1;
    },
    update(dt, elapsed) {
      let liftY = 0;
      let pitchX = 0;
      if (hopTimer > 0) {
        hopTimer = Math.max(0, hopTimer - dt);
        const bounce = Math.abs(Math.sin(hopTimer * Math.PI * 3.5)) * (hopTimer / 1.1);
        liftY = bounce * 0.18;
        pitchX = -bounce * 0.085;
      } else if (pulseEnabled) {
        const beat = Math.pow(Math.max(0, Math.sin(elapsed * (bpm / 60) * Math.PI)), 4);
        liftY = beat * 0.06;
        pitchX = -beat * 0.032;
      }
      bodyPivot.position.y = liftY;
      bodyPivot.rotation.x = pitchX;

      // Dynamically telescope each hydraulic piston from axle up into body chassis
      for (const s of hydraulicStruts) {
        const localBodyY = 0.42 + liftY - Math.sin(pitchX) * s.z;
        s.mesh.scale.y = Math.max(0.14, localBodyY - 0.26);
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
