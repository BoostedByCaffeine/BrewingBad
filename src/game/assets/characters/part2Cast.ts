import * as THREE from 'three/webgpu';
import {
  createBaseHumanoidRig,
  updateRigBlinkingAndBreath,
  type HumanoidRigParts,
} from './characterUtils';
import { disposeObject3D } from '../../core/disposeUtils';
import { createBrushedSteelPBRMaterial, createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';

export interface TioRig {
  group: THREE.Group;
  triggerBellDing: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Tio Salaman-café (Stage 3 Rival): grey knit cardigan, plaid collar, motorized wheelchair
 * with spoked wheels & joystick, and a gleaming brass counter bell on his right armrest.
 */
export function createTioSalamancafeRig(): TioRig {
  const group = new THREE.Group();
  group.name = 'TioSalamancafe';

  const chromeMat = createBrushedSteelPBRMaterial({ color: 0xdce2e8, roughness: 0.2, metalness: 0.92 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.48, metalness: 0.72 });
  const leatherMat = createFabricPBRMaterial({ color: 0x262220, pattern: 'leather', roughness: 0.65 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe5b842,
    emissive: 0x6b4f08,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.92,
  });

  // Motorized Wheelchair Frame
  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.52), leatherMat);
  seat.position.set(0, 0.52, 0);
  seat.castShadow = true;
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.58, 0.07), leatherMat);
  backrest.position.set(0, 0.84, -0.24);
  backrest.castShadow = true;

  // Armrests + joystick console + brass service bell tray
  for (const side of [-1, 1]) {
    const armRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.48), leatherMat);
    armRail.position.set(side * 0.3, 0.74, 0.02);
    const armPostF = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8), chromeMat);
    armPostF.position.set(side * 0.3, 0.62, 0.2);
    const armPostB = armPostF.clone();
    armPostB.position.z = -0.18;
    chair.add(armRail, armPostF, armPostB);
  }

  // Spoked rear drive wheels + front casters + footrest
  const wheelRimGeo = new THREE.TorusGeometry(0.32, 0.032, 10, 22);
  const wheelRimInnerGeo = new THREE.TorusGeometry(0.24, 0.014, 6, 18);
  for (const side of [-1, 1]) {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(side * 0.35, 0.34, -0.06);
    wheelGroup.rotation.y = Math.PI / 2;
    const tire = new THREE.Mesh(wheelRimGeo, darkMetal);
    const pushRim = new THREE.Mesh(wheelRimInnerGeo, chromeMat);
    pushRim.position.z = side * 0.028;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10), chromeMat);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(tire, pushRim, hub);
    for (let sp = 0; sp < 6; sp++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 6), chromeMat);
      spoke.rotation.z = (sp / 6) * Math.PI;
      wheelGroup.add(spoke);
    }
    chair.add(wheelGroup);

    // Front swivel caster
    const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.035, 12), darkMetal);
    caster.rotation.z = Math.PI / 2;
    caster.position.set(side * 0.25, 0.1, 0.34);
    chair.add(caster);
  }

  const footrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.16), darkMetal);
  footrest.position.set(0, 0.16, 0.38);
  chair.add(seat, backrest, footrest);

  // Gleaming Brass Counter Bell mounted on right armrest
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.018, 16), darkMetal);
  bellBase.position.set(0.3, 0.77, 0.22);
  const bellDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    brassMat
  );
  bellDome.position.set(0.3, 0.775, 0.22);
  const bellButton = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 10), chromeMat);
  bellButton.position.set(0.3, 0.828, 0.22);
  chair.add(bellBase, bellDome, bellButton);
  group.add(chair);

  // Tio Seated Humanoid Rig
  const rig = createBaseHumanoidRig({
    skinHex: '#CFA080',
    skinColor: 0xcfa080,
    shirtColor: 0x6b7075, // Grey grandpa cardigan
    shirtAccentColor: 0x3b4046,
    shirtPattern: 'fleece',
    pantsColor: 0x3a3632,
    pantsPattern: 'cotton',
    shoeColor: 0x261f1a,
    beltColor: 0x241b15,
    eyeHex: '#3B2C22',
    browHex: '#9E9A94',
    mustacheHex: '#A6A29B',
    frown: true,
    cheekLines: true,
    heightScale: 0.94,
    torsoBulk: 0.96,
  });

  // Silver combed-back hair + plaid shirt collar V-neck
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xb0aca4, roughness: 0.78 });
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  hairCap.position.set(0, 0.018, -0.008);
  rig.head.add(hairCap);

  // Seated posture in wheelchair
  rig.hips.position.set(0, 0.62, -0.02);
  rig.legL.rotation.x = -1.48;
  rig.legR.rotation.x = -1.48;
  rig.shinL.rotation.x = 1.42;
  rig.shinR.rotation.x = 1.42;
  rig.armL.rotation.set(-0.45, 0, 0.14);
  rig.forearmL.rotation.set(-0.92, 0, 0);
  rig.armR.rotation.set(-0.62, -0.08, -0.14);
  rig.forearmR.rotation.set(-0.78, 0, 0);
  group.add(rig.root);

  let bellTimer = 0;

  return {
    group,
    triggerBellDing() {
      bellTimer = 1.8;
    },
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(rig, dt, elapsed);
      if (bellTimer > 0) {
        bellTimer = Math.max(0, bellTimer - dt);
        // Rapid rhythmic finger-taps on the brass bell!
        const tap = Math.sin(elapsed * 26);
        rig.forearmR.rotation.x = -0.78 + Math.max(0, tap) * 0.28;
        bellButton.position.y = 0.828 - Math.max(0, tap) * 0.009;
        brassMat.emissiveIntensity = 0.45 + Math.max(0, tap) * 1.9;
        rig.head.rotation.y = Math.sin(elapsed * 14) * 0.08;
      } else {
        rig.forearmR.rotation.x = -0.78;
        bellButton.position.y = 0.828;
        brassMat.emissiveIntensity = 0.35;
        rig.head.rotation.y = Math.sin(elapsed * 0.9) * 0.12;
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}

export interface JaneRig {
  group: THREE.Group;
  setActive: (active: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Jane Margo-latte (Stage 3 Visit): black leather moto jacket, jet-black bob cut, silver choker,
 * arriving outside the RV serving window on a matte-black desert cruiser motorcycle.
 */
export function createJaneMargolatteRig(): JaneRig {
  const group = new THREE.Group();
  group.name = 'JaneMargolatte';

  const matteBlack = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.42, metalness: 0.55 });
  const chromeMat = createBrushedSteelPBRMaterial({ color: 0xdce2e8, roughness: 0.18, metalness: 0.92 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x131517, roughness: 0.92 });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffd27d,
    emissiveIntensity: 1.8,
  });

  // Compact Matte-Black Desert Cruiser Motorcycle
  const bike = new THREE.Group();
  bike.position.set(0.32, 0, -0.35);
  bike.rotation.y = 0.28;

  const wheelGeo = new THREE.TorusGeometry(0.28, 0.075, 10, 20);
  const wheelF = new THREE.Mesh(wheelGeo, rubberMat);
  wheelF.position.set(0, 0.34, 0.68);
  wheelF.rotation.y = Math.PI / 2;
  const wheelR = wheelF.clone();
  wheelR.position.z = -0.66;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 1.15), matteBlack);
  frame.position.set(0, 0.52, 0.0);
  frame.castShadow = true;
  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.32, 6, 12), matteBlack);
  tank.rotation.x = Math.PI / 2;
  tank.position.set(0, 0.78, 0.2);
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 8), chromeMat);
  fork.position.set(0, 0.68, 0.56);
  fork.rotation.x = -0.35;
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 8), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.96, 0.44);
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.09, 12), headLightMat);
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 0.86, 0.62);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.95, 10), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.18, 0.36, -0.22);
  bike.add(wheelF, wheelR, frame, tank, fork, handlebar, headlight, exhaust);
  group.add(bike);

  // Jane Standing Beside Her Bike at the Serving Window
  const rig = createBaseHumanoidRig({
    skinHex: '#F3DFD6', // Pale porcelain complexion
    skinColor: 0xf3dfd6,
    shirtColor: 0x1a1c21, // Black leather moto jacket
    shirtPattern: 'leather',
    pantsColor: 0x181a20,
    pantsPattern: 'denim',
    shoeColor: 0x161414,
    isBoot: true,
    eyeHex: '#2C4257',
    browHex: '#151214',
    smirk: true,
    heightScale: 0.94,
    torsoBulk: 0.88,
  });

  // Jet-black bob haircut + bangs + silver choker
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x111014, roughness: 0.54 });
  const bobTop = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), hairMat);
  bobTop.position.set(0, 0.025, -0.015);
  bobTop.scale.set(1.04, 1.05, 1.05);
  const bobBack = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.132, 0.21, 16), hairMat);
  bobBack.position.set(0, -0.055, -0.028);
  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.048, 0.04), hairMat);
  bangs.position.set(0, 0.068, 0.095);
  rig.head.add(bobTop, bobBack, bangs);

  const choker = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 6, 16), chromeMat);
  choker.rotation.x = Math.PI / 2;
  choker.position.set(0, 0.54, 0.006);
  rig.torso.add(choker);

  // Casual leaning wave pose
  rig.armL.rotation.set(0.08, 0, 0.16);
  rig.armR.rotation.set(-0.32, 0, -0.18);
  rig.forearmR.rotation.set(-0.55, 0, 0);
  rig.root.position.set(-0.22, 0, 0.18);
  group.add(rig.root);

  group.visible = false;

  return {
    group,
    setActive(active) {
      group.visible = active;
    },
    update(dt, elapsed) {
      if (!group.visible) return;
      updateRigBlinkingAndBreath(rig, dt, elapsed);
      rig.head.rotation.y = Math.sin(elapsed * 1.4) * 0.18;
      rig.forearmR.rotation.x = -0.55 + Math.sin(elapsed * 2.6) * 0.12;
      // Subtle motorcycle idle vibration
      bike.position.y = Math.sin(elapsed * 32) * 0.0025;
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}

export interface SalamancafeTwinsRig {
  group: THREE.Group;
  leftHeadPos: (out: THREE.Vector3) => THREE.Vector3;
  rightHeadPos: (out: THREE.Vector3) => THREE.Vector3;
  setFormationState: (state: 'hidden' | 'approaching' | 'waiting' | 'axe_slam' | 'departing', progress?: number) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Leonel & Marco Salamancafe (Stage 4 Boss Encounter):
 * Locked parallel formation (0.65 units apart), identical metallic-silver tailored suits,
 * black dress shirts, bald heads, dark shades, chrome skull-tip boots, zero idle fidgeting,
 * and a gleaming Silver Tamper-Axe that slams onto the serving sill on sync failure.
 */
export function createSalamancafeTwinsRig(): SalamancafeTwinsRig {
  const group = new THREE.Group();
  group.name = 'SalamancafeTwins';

  const chromeMat = createBrushedSteelPBRMaterial({ color: 0xe6ecf2, roughness: 0.14, metalness: 0.96 });
  const darkShadesMat = new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.1, metalness: 0.82 });

  const buildTwin = (zOffset: number, carriesAxe: boolean): { rig: HumanoidRigParts; axe?: THREE.Group } => {
    const rig = createBaseHumanoidRig({
      skinHex: '#C5906E',
      skinColor: 0xc5906e,
      shirtColor: 0x9aa4b0, // Metallic-silver tailored suit jacket
      shirtAccentColor: 0x16191f,
      shirtPattern: 'cotton',
      pantsColor: 0x8c96a2,
      pantsPattern: 'cotton',
      shoeColor: 0x1a1c20,
      isBoot: true,
      beltColor: 0x141618,
      eyeHex: '#1D1815',
      browHex: '#191412',
      goateeHex: '#1C1613',
      frown: true,
      cheekLines: true,
      heightScale: 1.05,
      torsoBulk: 1.06,
    });

    // Black collared dress shirt V-insert + metallic silver suit lapels
    const blackV = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.24, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.65 })
    );
    blackV.position.set(0, 0.39, 0.128);
    const lapelMat = new THREE.MeshStandardMaterial({ color: 0xb2bcc7, roughness: 0.34, metalness: 0.42 });
    const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.26, 0.025), lapelMat);
    lapelL.position.set(-0.072, 0.37, 0.135);
    lapelL.rotation.z = -0.18;
    const lapelR = lapelL.clone();
    lapelR.position.x = 0.072;
    lapelR.rotation.z = 0.18;
    rig.torso.add(blackV, lapelL, lapelR);

    // Chrome skull-tip emblems on both boots
    for (const shin of [rig.shinL, rig.shinR]) {
      const skullCap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), chromeMat);
      skullCap.scale.set(0.95, 0.72, 1.15);
      skullCap.position.set(0, -0.43, 0.125);
      shin.add(skullCap);
    }

    // Wraparound obsidian shades
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.03, 0.022), darkShadesMat);
    shades.position.set(0, 0.018, 0.112);
    rig.head.add(shades);

    let axe: THREE.Group | undefined;
    if (carriesAxe) {
      // Gleaming Silver Tamper-Axe gripped in right hand
      axe = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.74, 10), chromeMat);
      handle.position.set(0, -0.18, 0.04);
      handle.rotation.x = Math.PI / 2;
      const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.19, 0.16), chromeMat);
      axeBlade.position.set(0, -0.24, 0.34);
      const tamperButt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12), chromeMat);
      tamperButt.position.set(0, -0.12, 0.34);
      axe.add(handle, axeBlade, tamperButt);
      axe.visible = false;
      rig.handR.add(axe);
    }

    rig.root.position.set(0, 0, zOffset);
    group.add(rig.root);
    return { rig, axe };
  };

  // Locked 0.65-unit parallel spacing (-0.325 and +0.325)
  const twinL = buildTwin(-0.325, false);
  const twinR = buildTwin(0.325, true);

  const startPos = new THREE.Vector3(7.6, 0, -0.22);
  const windowPos = new THREE.Vector3(2.05, 0, -0.22);

  let mode: 'hidden' | 'approaching' | 'waiting' | 'axe_slam' | 'departing' = 'hidden';
  let animT = 0;
  let axeSlamElapsed = 0;

  group.position.copy(startPos);
  group.rotation.y = -Math.PI / 2;
  group.visible = false;

  const setStoicPose = (rig: HumanoidRigParts, walkPhase: number, walking: boolean) => {
    if (walking) {
      const s = Math.sin(walkPhase);
      rig.legL.rotation.x = s * 0.36;
      rig.legR.rotation.x = -s * 0.36;
      rig.armL.rotation.x = -s * 0.22;
      rig.armR.rotation.x = s * 0.22;
    } else {
      // Zero idle fidgeting — eerie statue-like stillness
      rig.legL.rotation.x = 0;
      rig.legR.rotation.x = 0;
      rig.armL.rotation.set(0, 0, 0.04);
      rig.armR.rotation.set(0, 0, -0.04);
      rig.forearmL.rotation.set(0, 0, 0);
      rig.forearmR.rotation.set(0, 0, 0);
      rig.head.rotation.set(0, 0, 0);
    }
  };

  return {
    group,
    leftHeadPos(out) {
      twinL.rig.root.getWorldPosition(out);
      out.y += 2.02;
      return out;
    },
    rightHeadPos(out) {
      twinR.rig.root.getWorldPosition(out);
      out.y += 2.02;
      return out;
    },
    setFormationState(state, progress = 0) {
      mode = state;
      animT = Math.max(0, Math.min(1, progress));
      group.visible = state !== 'hidden';
      if (state === 'axe_slam') {
        axeSlamElapsed = 0;
        if (twinR.axe) twinR.axe.visible = true;
      } else if (state !== 'departing') {
        if (twinR.axe) twinR.axe.visible = false;
      }
    },
    update(dt, elapsed) {
      if (mode === 'hidden') return;

      if (mode === 'approaching') {
        group.position.lerpVectors(startPos, windowPos, animT);
        group.rotation.y = -Math.PI / 2;
        // Identical synchronized lockstep stride
        const phase = elapsed * 5.2;
        setStoicPose(twinL.rig, phase, true);
        setStoicPose(twinR.rig, phase, true);
      } else if (mode === 'waiting') {
        group.position.copy(windowPos);
        group.rotation.y = -Math.PI / 2;
        setStoicPose(twinL.rig, 0, false);
        setStoicPose(twinR.rig, 0, false);
      } else if (mode === 'axe_slam') {
        axeSlamElapsed += dt;
        group.position.copy(windowPos);
        group.rotation.y = -Math.PI / 2;
        setStoicPose(twinL.rig, 0, false);
        // Marco raises and slams the Silver Tamper-Axe onto the window sill!
        const slamT = Math.min(1, axeSlamElapsed / 0.42);
        const swing = slamT < 0.45 ? -2.2 * (slamT / 0.45) : -2.2 + 2.9 * ((slamT - 0.45) / 0.55);
        twinR.rig.armR.rotation.set(swing, 0, -0.06);
        twinR.rig.forearmR.rotation.set(-0.35, 0, 0);
      } else if (mode === 'departing') {
        group.position.lerpVectors(windowPos, startPos, animT);
        group.rotation.y = Math.PI / 2;
        const phase = elapsed * 5.2;
        setStoicPose(twinL.rig, phase, true);
        setStoicPose(twinR.rig, phase, true);
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
