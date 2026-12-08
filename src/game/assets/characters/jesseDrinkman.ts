import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createBaseHumanoidRig } from './characterUtils';

export const JESSE_PALETTE = {
  hoodieYellow: 0xdfb424,
  teeBlack: 0x16181a,
  beanieCharcoal: 0x202226,
  denimBlue: 0x37474f,
  skinHex: '#E8C0A2',
  skinColor: 0xe8c0a2,
  eyeHex: '#4FA3D1',
};

export interface JesseDrinkmanRig {
  group: THREE.Group;
  setStereoBPM: (bpm: number, playing: boolean) => void;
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
    pantsColor: JESSE_PALETTE.denimBlue,
    shoeColor: 0x1c1d20,
    eyeHex: JESSE_PALETTE.eyeHex,
    browHex: '#523C2B',
    stubbleAlpha: 0.16,
    smirk: true,
    heightScale: 0.96,
    torsoBulk: 0.95,
  });

  // Open yellow zip-up hoodie front black tee panel + hood resting down on back
  const teePanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.44, 0.04),
    new THREE.MeshStandardMaterial({ color: JESSE_PALETTE.teeBlack, roughness: 0.9 })
  );
  teePanel.position.set(0, 0.24, 0.132);
  parts.torso.add(teePanel);

  const hoodBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 12, 10),
    new THREE.MeshStandardMaterial({ color: JESSE_PALETTE.hoodieYellow, roughness: 0.85 })
  );
  hoodBack.scale.set(1.15, 0.62, 0.82);
  hoodBack.position.set(0, 0.46, -0.12);
  parts.torso.add(hoodBack);

  // Contoured low-back ribbed charcoal slouch beanie
  const beanieMat = new THREE.MeshStandardMaterial({ color: JESSE_PALETTE.beanieCharcoal, roughness: 0.92 });
  const beanieCrown = new THREE.Mesh(new THREE.SphereGeometry(0.123, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), beanieMat);
  beanieCrown.position.set(0, 0.032, -0.015);
  beanieCrown.rotation.x = -0.22;
  const beanieSlouch = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), beanieMat);
  beanieSlouch.position.set(0, 0.025, -0.105);
  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.02, 8, 18), beanieMat);
  beanieCuff.rotation.x = Math.PI / 2 - 0.18;
  beanieCuff.position.set(0, 0.038, -0.01);
  parts.head.add(beanieCrown, beanieSlouch, beanieCuff);

  let bpm = 116;
  let stereoPlaying = true;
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
      const beatPhase = stereoPlaying ? elapsed * (bpm / 60) * Math.PI : elapsed * 1.4;
      const bob = stereoPlaying ? Math.abs(Math.sin(beatPhase)) * 0.028 : Math.sin(elapsed * 2) * 0.008;

      parts.hips.position.y = 0.92 * 0.96 - bob;
      parts.head.rotation.x = stereoPlaying ? Math.sin(beatPhase * 2) * 0.11 : 0;
      parts.head.rotation.y = janeWaiting
        ? janeSide * 0.55
        : tutorialTalking
          ? Math.sin(elapsed * 3.5) * 0.14
          : Math.sin(elapsed * 0.9) * 0.18;

      if (fistPumpTime >= 0) {
        fistPumpTime += dt;
        const p = Math.min(1, fistPumpTime / 0.75);
        const arc = Math.sin(p * Math.PI);
        parts.armR.rotation.x = -arc * 2.35;
        parts.armR.rotation.z = -arc * 0.35;
        if (p >= 0.45 && !fistPeakFired) {
          fistPeakFired = true;
          fistPeakCb?.();
        }
        if (fistPumpTime >= 0.75) {
          fistPumpTime = -1;
          parts.armR.rotation.set(0, 0, 0);
        }
      } else if (tutorialPointing) {
        parts.armR.rotation.x = -1.25 + Math.sin(elapsed * 5) * 0.12;
        parts.armR.rotation.z = -0.22;
      } else {
        parts.armL.rotation.x = Math.sin(beatPhase) * 0.12;
        parts.armR.rotation.x = -Math.sin(beatPhase) * 0.12;
        parts.armR.rotation.z = 0;
      }
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}
