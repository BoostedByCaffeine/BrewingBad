import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createBaseHumanoidRig, type HumanoidRigParts } from './characterUtils';

export const SECRET_NPC_PALETTE = {
  windbreakerOffWhite: 0xecebe4,
  windbreakerBlack: 0x1a1c20,
  placketRed: 0xc62828,
  iceBlueDenim: 0x89b4d4,
  hairBlack: 0x17181b,
  skinHex: '#E4BA98',
  skinColor: 0xe4ba98,
};

export interface SecretNpcRig {
  group: THREE.Group;
  parts: HumanoidRigParts;
  setPoseMode: (mode: 'chill_idle' | 'walk' | 'counter_order') => void;
  setHoodUp: (up: boolean) => void;
  triggerNodGreeting: (onPeak?: () => void) => void;
  setTalking: (talking: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createSecretNpcRig(options?: { suppressTopHair?: boolean }): SecretNpcRig {
  const parts = createBaseHumanoidRig({
    skinHex: SECRET_NPC_PALETTE.skinHex,
    skinColor: SECRET_NPC_PALETTE.skinColor,
    shirtColor: SECRET_NPC_PALETTE.windbreakerOffWhite,
    pantsColor: SECRET_NPC_PALETTE.iceBlueDenim,
    shoeColor: 0x16171a,
    eyeHex: '#2F2620',
    browHex: '#18181A',
    smirk: true,
    heightScale: 1.0,
    torsoBulk: 0.98,
  });

  // Color-blocked black lower chest band + flush red half-zip placket
  const blackBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.172, 0.21, 14),
    new THREE.MeshStandardMaterial({ color: SECRET_NPC_PALETTE.windbreakerBlack, roughness: 0.72 })
  );
  blackBand.scale.set(1.13, 1, 0.7);
  blackBand.position.y = 0.12;
  parts.torso.add(blackBand);

  const redPlacket = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.24, 0.02),
    new THREE.MeshStandardMaterial({ color: SECRET_NPC_PALETTE.placketRed, roughness: 0.58 })
  );
  redPlacket.position.set(0, 0.34, 0.145);
  parts.torso.add(redPlacket);

  // Hood resting down on back (toggleable)
  const hoodDown = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshStandardMaterial({ color: SECRET_NPC_PALETTE.windbreakerBlack, roughness: 0.78 })
  );
  hoodDown.scale.set(1.15, 0.58, 0.8);
  hoodDown.position.set(0, 0.45, -0.125);
  parts.torso.add(hoodDown);

  const hoodUpMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.7),
    new THREE.MeshStandardMaterial({ color: SECRET_NPC_PALETTE.windbreakerBlack, roughness: 0.78, side: THREE.DoubleSide })
  );
  hoodUpMesh.position.set(0, 0.015, -0.015);
  hoodUpMesh.visible = false;
  parts.head.add(hoodUpMesh);

  // Layered matte-black hair with wispy bangs
  const hairMat = new THREE.MeshStandardMaterial({ color: SECRET_NPC_PALETTE.hairBlack, roughness: 0.88 });
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.124, 16, 12), hairMat);
  backHair.scale.set(1.02, 1.0, 1.06);
  backHair.position.set(0, 0.03, -0.025);
  parts.head.add(backHair);

  if (!options?.suppressTopHair) {
    for (let i = -2; i <= 2; i++) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 6), hairMat);
      bang.position.set(i * 0.028, 0.068, 0.105 - Math.abs(i) * 0.01);
      bang.rotation.x = Math.PI + 0.25;
      bang.rotation.z = i * 0.08;
      parts.head.add(bang);
    }
  }

  let poseMode: 'chill_idle' | 'walk' | 'counter_order' = 'chill_idle';
  let nodTimer = -1;
  let nodPeakFired = false;
  let nodCb: (() => void) | null = null;
  let talking = false;

  return {
    group: parts.root,
    parts,
    setPoseMode(mode) {
      poseMode = mode;
    },
    setHoodUp(up) {
      hoodUpMesh.visible = up;
      hoodDown.visible = !up;
    },
    triggerNodGreeting(onPeak) {
      nodTimer = 0;
      nodPeakFired = false;
      nodCb = onPeak ?? null;
    },
    setTalking(t) {
      talking = t;
    },
    update(dt, elapsed) {
      if (poseMode === 'walk') {
        parts.legL.rotation.x = Math.sin(elapsed * 7.5) * 0.42;
        parts.legR.rotation.x = -Math.sin(elapsed * 7.5) * 0.42;
        parts.armL.rotation.x = -Math.sin(elapsed * 7.5) * 0.32;
        parts.armR.rotation.x = Math.sin(elapsed * 7.5) * 0.32;
      } else {
        parts.legL.rotation.x = 0;
        parts.legR.rotation.x = 0;
        parts.armL.rotation.x = poseMode === 'counter_order' ? -0.35 : -0.08;
        parts.armR.rotation.x = poseMode === 'counter_order' ? -0.45 : -0.08;
      }

      if (nodTimer >= 0) {
        nodTimer += dt;
        const p = Math.min(1, nodTimer / 0.55);
        // Cool chin-up nod greeting
        parts.head.rotation.x = -Math.sin(p * Math.PI) * 0.26;
        if (p >= 0.45 && !nodPeakFired) {
          nodPeakFired = true;
          nodCb?.();
        }
        if (nodTimer >= 0.55) {
          nodTimer = -1;
          parts.head.rotation.x = 0;
        }
      } else {
        parts.head.rotation.y = talking ? Math.sin(elapsed * 5) * 0.12 : Math.sin(elapsed * 1.1) * 0.1;
      }
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}
