import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';
import {
  createBaseHumanoidRig,
  updateHeadLookAt,
  updateRigBlinkingAndBreath,
} from './characterUtils';

export const JESSE_PALETTE = {
  hoodieYellow: 0xdfb424,
  hoodieRib: 0xc59a16,
  teeBlack: 0x181a1e,
  beanieCharcoal: 0x202226,
  denimBlue: 0x37474f,
  skinHex: '#E8C0A2',
  skinColor: 0xe8c0a2,
  eyeHex: '#4FA3D1',
};

export type JesseAnimAction =
  | 'groove'
  | 'walk'
  | 'work_grinder'
  | 'work_milk'
  | 'watch_boil'
  | 'tuco_alert'
  | 'tutorial_point';

export interface JesseDrinkmanRig {
  group: THREE.Group;
  setStereoBPM: (bpm: number, playing: boolean) => void;
  setActionMode: (action: JesseAnimAction) => void;
  setLookTargetYaw: (yawOffset: number) => void;
  setLookTargetWorld: (worldPos: THREE.Vector3 | null) => void;
  triggerFistPump: (onPeak?: () => void) => void;
  setJaneWaiting: (waiting: boolean, side?: number) => void;
  setTutorialCue: (talking: boolean, pointing?: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createJesseDrinkmanRig(): JesseDrinkmanRig {
  const parts = createBaseHumanoidRig({
    skinHex: JESSE_PALETTE.skinHex,
    skinColor: JESSE_PALETTE.skinColor,
    shirtColor: JESSE_PALETTE.hoodieYellow,
    shirtPattern: 'fleece',
    pantsColor: JESSE_PALETTE.denimBlue,
    pantsPattern: 'denim',
    shoeColor: 0x1c1d20,
    shoeSoleColor: 0xf4f4f0,
    eyeHex: JESSE_PALETTE.eyeHex,
    browHex: '#523C2B',
    stubbleAlpha: 0.16,
    smirk: true,
    heightScale: 0.96,
    torsoBulk: 0.98,
  });

  const hoodieMat = createFabricPBRMaterial({
    color: JESSE_PALETTE.hoodieYellow,
    pattern: 'fleece',
    repeatX: 3,
    repeatY: 3,
  });
  const ribMat = createFabricPBRMaterial({
    color: JESSE_PALETTE.hoodieRib,
    pattern: 'ribbed',
    repeatX: 4,
    repeatY: 2,
  });
  const teeMat = createFabricPBRMaterial({
    color: JESSE_PALETTE.teeBlack,
    pattern: 'cotton',
    repeatX: 2,
    repeatY: 2,
  });
  const zipperMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2d9,
    roughness: 0.28,
    metalness: 0.88,
  });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xf4ebd0, roughness: 0.82 });

  // Contoured matte black inner tee arc flush inside open hoodie front
  const teeArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.184, 0.16, 0.45, 16, 1, false, -0.36, 0.72),
    teeMat
  );
  teeArc.scale.set(1.13, 1, 0.71);
  teeArc.position.set(0, 0.25, 0.004);
  parts.torso.add(teeArc);

  // Contoured curved fleece hoodie front panels wrapping organically around torso
  const leftHoodieShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.194, 0.169, 0.44, 16, 1, false, -Math.PI * 0.52, Math.PI * 0.34),
    hoodieMat
  );
  leftHoodieShell.scale.set(1.14, 1, 0.72);
  leftHoodieShell.position.set(0, 0.24, 0.005);
  leftHoodieShell.castShadow = true;

  const rightHoodieShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.194, 0.169, 0.44, 16, 1, false, Math.PI * 0.18, Math.PI * 0.34),
    hoodieMat
  );
  rightHoodieShell.scale.set(1.14, 1, 0.72);
  rightHoodieShell.position.set(0, 0.24, 0.005);
  rightHoodieShell.castShadow = true;
  parts.torso.add(leftHoodieShell, rightHoodieShell);

  // Metallic zipper teeth tracks, kangaroo side pockets & hoodie drawstrings with aglets
  for (const side of [-1, 1]) {
    const zipTrack = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.43, 0.012), zipperMat);
    zipTrack.position.set(side * 0.068, 0.24, 0.132);

    const pocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.186, 0.176, 0.125, 12, 1, false, side < 0 ? -0.95 : 0.25, 0.7),
      hoodieMat
    );
    pocket.scale.set(1.15, 1, 0.74);
    pocket.position.set(0, 0.105, 0.008);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.165, 6), cordMat);
    cord.position.set(side * 0.046, 0.395, 0.138);
    cord.rotation.z = side * 0.06;
    const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.018, 6), zipperMat);
    aglet.position.set(side * 0.04, 0.31, 0.138);

    parts.torso.add(zipTrack, pocket, cord, aglet);
  }

  // Ribbed hoodie hem waistband & draped hood resting behind collar
  const waistHem = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.172, 0.056, 20), ribMat);
  waistHem.scale.set(1.14, 1, 0.72);
  waistHem.position.set(0, 0.028, 0);
  parts.torso.add(waistHem);

  const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 12), hoodieMat);
  hoodBack.scale.set(1.24, 0.58, 0.86);
  hoodBack.position.set(0, 0.46, -0.112);
  const hoodFold = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.026, 8, 18, Math.PI * 1.3), hoodieMat);
  hoodFold.rotation.set(Math.PI / 2 + 0.3, 0, Math.PI * 0.85);
  hoodFold.position.set(0, 0.488, -0.044);
  parts.torso.add(hoodBack, hoodFold);

  // Contoured low-back ribbed charcoal-black slouch beanie with folded ribbed cuff
  const beanieMat = createFabricPBRMaterial({
    color: JESSE_PALETTE.beanieCharcoal,
    pattern: 'ribbed',
    repeatX: 6,
    repeatY: 3,
    roughness: 0.9,
  });
  const beanieCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.64),
    beanieMat
  );
  beanieCrown.position.set(0, 0.036, -0.015);
  beanieCrown.rotation.x = -0.24;
  const beanieSlouch = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), beanieMat);
  beanieSlouch.scale.set(1.06, 0.88, 1.18);
  beanieSlouch.position.set(0, 0.026, -0.11);
  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.023, 10, 22), beanieMat);
  beanieCuff.rotation.x = Math.PI / 2 - 0.22;
  beanieCuff.position.set(0, 0.042, -0.01);
  parts.head.add(beanieCrown, beanieSlouch, beanieCuff);

  // Short sandy-brown fringe hair peeking beneath beanie cuff at temples
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.88 });
  for (const side of [-1, 1]) {
    const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.046, 0.028), hairMat);
    sideburn.position.set(side * 0.097, 0.018, 0.024);
    parts.head.add(sideburn);
  }

  let bpm = 116;
  let stereoPlaying = true;
  let actionMode: JesseAnimAction = 'groove';
  let lookTargetYaw = 0;
  const lookWorldPos = new THREE.Vector3();
  let hasLookWorldPos = false;
  let fistPumpTime = -1;
  let fistPeakCb: (() => void) | null = null;
  let fistPeakFired = false;
  let janeWaiting = false;
  let janeSide = 1;
  let tutorialTalking = false;
  let tutorialPointing = false;

  return {
    group: parts.root,
    setStereoBPM(newBpm, playing) {
      bpm = newBpm;
      stereoPlaying = playing;
    },
    setActionMode(action) {
      actionMode = action;
    },
    setLookTargetYaw(yawOffset) {
      lookTargetYaw = Math.max(-0.75, Math.min(0.75, yawOffset));
    },
    setLookTargetWorld(worldPos) {
      if (worldPos) {
        lookWorldPos.copy(worldPos);
        hasLookWorldPos = true;
      } else {
        hasLookWorldPos = false;
      }
    },
    triggerFistPump(onPeak) {
      fistPumpTime = 0;
      fistPeakFired = false;
      fistPeakCb = onPeak ?? null;
    },
    setJaneWaiting(waiting, side = 1) {
      janeWaiting = waiting;
      janeSide = side;
    },
    setTutorialCue(talking, pointing = false) {
      tutorialTalking = talking;
      tutorialPointing = pointing;
    },
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(parts, dt, elapsed);

      const beatPhase = stereoPlaying ? elapsed * (bpm / 60) * Math.PI : elapsed * 1.4;
      const k = 1 - Math.exp(-10 * dt);

      // Desired joint targets for smooth transitions (no snapping!)
      let hipY = 0.92 * 0.96;
      let torsoX = 0;
      let torsoY = 0;
      let headX = 0;
      let headY = lookTargetYaw;
      let armLX = -0.14;
      let armLZ = 0.06;
      let foreLX = -0.25;
      let armRX = -0.14;
      let armRZ = -0.06;
      let foreRX = -0.25;
      let legLX = 0;
      let legRX = 0;
      let shinLX = 0;
      let shinRX = 0;

      if (actionMode === 'walk') {
        const stride = Math.sin(elapsed * 8.2);
        const bounce = Math.abs(Math.cos(elapsed * 8.2)) * 0.032;
        hipY = 0.92 * 0.96 - bounce;
        torsoX = 0.06;
        torsoY = -stride * 0.08;
        legLX = stride * 0.44;
        legRX = -stride * 0.44;
        shinLX = Math.max(0, -stride) * 0.55;
        shinRX = Math.max(0, stride) * 0.55;
        armLX = -stride * 0.36;
        armRX = stride * 0.36;
        foreLX = -0.32 - Math.max(0, stride) * 0.25;
        foreRX = -0.32 - Math.max(0, -stride) * 0.25;
      } else if (actionMode === 'work_grinder') {
        torsoX = 0.14;
        headX = 0.18;
        armRX = -0.92 + Math.sin(elapsed * 11) * 0.12;
        foreRX = -0.68 + Math.cos(elapsed * 11) * 0.14;
        armLX = -0.65;
        foreLX = -0.58;
      } else if (actionMode === 'work_milk') {
        torsoX = 0.12;
        headX = 0.15;
        armLX = -0.82 + Math.sin(elapsed * 6.5) * 0.08;
        foreLX = -0.78;
        armRX = -0.98 + Math.cos(elapsed * 7.5) * 0.07;
        foreRX = -0.65;
      } else if (actionMode === 'watch_boil') {
        torsoX = 0.16;
        headX = 0.12;
        armLX = -0.45;
        foreLX = -0.75;
        armRX = -0.45;
        foreRX = -0.75;
      } else if (actionMode === 'tuco_alert') {
        // Nervous crouch & watchful glance toward serving window when Tuco pulls up
        hipY = 0.84;
        torsoX = 0.14;
        headY = lookTargetYaw + Math.sin(elapsed * 5.2) * 0.08;
        armLX = -0.48;
        foreLX = -0.88;
        armRX = -0.48;
        foreRX = -0.88;
      } else {
        // Groove to Dashboard Stereo BPM with natural head nod & weight shift
        const bob = stereoPlaying ? Math.abs(Math.sin(beatPhase)) * 0.026 : Math.sin(elapsed * 2) * 0.008;
        hipY = 0.92 * 0.96 - bob;
        torsoY = Math.sin(beatPhase * 0.5) * 0.07;
        headX = stereoPlaying ? Math.sin(beatPhase * 2) * 0.11 : 0;
        headY = janeWaiting
          ? janeSide * 0.55
          : tutorialTalking
            ? lookTargetYaw + Math.sin(elapsed * 3.5) * 0.12
            : lookTargetYaw + Math.sin(elapsed * 0.9) * 0.14;
        armLX = -0.18 + Math.sin(beatPhase) * 0.1;
        foreLX = -0.34 + Math.cos(beatPhase) * 0.08;
        armRX = -0.18 - Math.sin(beatPhase) * 0.1;
        foreRX = -0.34 - Math.cos(beatPhase) * 0.08;
      }

      if (fistPumpTime >= 0) {
        fistPumpTime += dt;
        const p = Math.min(1, fistPumpTime / 0.8);
        const arc = Math.sin(p * Math.PI);
        armRX = -arc * 2.25;
        armRZ = -arc * 0.28;
        foreRX = -0.4 - arc * 0.9;
        torsoX = -arc * 0.12;
        if (p >= 0.45 && !fistPeakFired) {
          fistPeakFired = true;
          fistPeakCb?.();
        }
        if (fistPumpTime >= 0.8) {
          fistPumpTime = -1;
        }
      } else if (tutorialPointing || actionMode === 'tutorial_point') {
        armRX = -1.18 + Math.sin(elapsed * 5) * 0.1;
        armRZ = -0.18;
        foreRX = -0.22;
      }

      parts.hips.position.y += (hipY - parts.hips.position.y) * k;
      parts.torso.rotation.x += (torsoX - parts.torso.rotation.x) * k;
      parts.torso.rotation.y += (torsoY - parts.torso.rotation.y) * k;
      if (hasLookWorldPos && actionMode !== 'walk') {
        updateHeadLookAt(parts, lookWorldPos, dt, 0.62, 0.3);
      } else {
        parts.head.rotation.x += (headX - parts.head.rotation.x) * k;
        parts.head.rotation.y += (headY - parts.head.rotation.y) * k;
      }

      parts.armL.rotation.x += (armLX - parts.armL.rotation.x) * k;
      parts.armL.rotation.z += (armLZ - parts.armL.rotation.z) * k;
      parts.forearmL.rotation.x += (foreLX - parts.forearmL.rotation.x) * k;

      parts.armR.rotation.x += (armRX - parts.armR.rotation.x) * k;
      parts.armR.rotation.z += (armRZ - parts.armR.rotation.z) * k;
      parts.forearmR.rotation.x += (foreRX - parts.forearmR.rotation.x) * k;

      parts.legL.rotation.x += (legLX - parts.legL.rotation.x) * k;
      parts.legR.rotation.x += (legRX - parts.legR.rotation.x) * k;
      parts.shinL.rotation.x += (shinLX - parts.shinL.rotation.x) * k;
      parts.shinR.rotation.x += (shinRX - parts.shinR.rotation.x) * k;
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}
