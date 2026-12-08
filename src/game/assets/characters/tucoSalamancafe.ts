import * as THREE from 'three/webgpu';
import { createContactShadowDisc, disposeObject3D } from '../../core/disposeUtils';
import { createBaseHumanoidRig } from './characterUtils';

export const TUCO_PALETTE = {
  shirtOrange: 0xd84315,
  shirtGold: 0xffb300,
  chainGold: 0xffd700,
  lowriderGold: 0xd4af37,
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
    pantsColor: 0x1d1e22,
    shoeColor: 0x261a14,
    browHex: '#181412',
    stubbleAlpha: 0.14,
    silverGrillz: true,
    heightScale: 1.03,
    torsoBulk: 1.15,
  });

  // Baroque gold trim stripes across burnt-orange silk shirt
  const goldMat = new THREE.MeshStandardMaterial({
    color: TUCO_PALETTE.chainGold,
    roughness: 0.22,
    metalness: 0.92,
  });
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.03), goldMat);
  lapelL.position.set(-0.08, 0.28, 0.14);
  const lapelR = lapelL.clone();
  lapelR.position.x = 0.08;
  parts.torso.add(lapelL, lapelR);

  // Heavy gold chain torus around neck
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.017, 10, 22), goldMat);
  chain.rotation.x = Math.PI / 2 + 0.35;
  chain.position.set(0, 0.44, 0.06);
  parts.torso.add(chain);

  // Close-cropped buzz cut cap
  const buzz = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.95 })
  );
  buzz.position.y = 0.032;
  parts.head.add(buzz);

  // Specular 4-point silver grillz glint star (feeds MRT Selective Bloom)
  const glintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f7ff,
    emissiveIntensity: 3.4,
    transparent: true,
    opacity: 0,
  });
  const glintA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.008), glintMat);
  const glintB = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.08, 0.008), glintMat);
  const grillGlint = new THREE.Group();
  grillGlint.add(glintA, glintB);
  grillGlint.position.set(0.018, -0.025, 0.125);
  parts.head.add(grillGlint);

  // Banded $100 cash stack in right hand
  const cashStack = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.04, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x2f6d3c, roughness: 0.72 })
  );
  cashStack.position.set(0, -0.56, 0.06);
  cashStack.visible = false;
  parts.armR.add(cashStack);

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
      grillFlashTimer = 0.85;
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
      cashStack.visible = true;
      grillFlashTimer = 1.2;
      pendingPassCb = onCashSlam ?? null;
    },
    triggerFailReaction(onCounterPound) {
      animMode = 'fail';
      animTimer = 0;
      impactFired = false;
      cashStack.visible = false;
      pendingFailCb = onCounterPound ?? null;
    },
    update(dt, elapsed) {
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
        parts.legL.rotation.x = Math.sin(elapsed * 12) * 0.45;
        parts.legR.rotation.x = -Math.sin(elapsed * 12) * 0.45;
        parts.armL.rotation.x = -Math.sin(elapsed * 12) * 0.4;
        parts.armR.rotation.x = Math.sin(elapsed * 12) * 0.4;
        if (animTimer >= 0.75) {
          animMode = 'idle';
          parts.legL.rotation.x = 0;
          parts.legR.rotation.x = 0;
          pendingArrivedCb?.();
          pendingArrivedCb = null;
        }
      } else if (animMode === 'pass') {
        animTimer += dt;
        // Head thrown back laughing ("TIGHT! TIGHT! TIGHT!") + cash slam
        parts.head.rotation.x = -0.35 + Math.sin(elapsed * 18) * 0.08;
        parts.armR.rotation.x = -1.6 + Math.sin(Math.min(1, animTimer / 0.45) * Math.PI) * 1.1;
        if (animTimer >= 0.32 && !impactFired) {
          impactFired = true;
          pendingPassCb?.();
        }
        if (animTimer >= 1.4) {
          animMode = 'idle';
          cashStack.visible = false;
          parts.head.rotation.x = 0;
          parts.armR.rotation.x = 0;
        }
      } else if (animMode === 'fail') {
        animTimer += dt;
        // Furious double-fist counter slam
        const slam = Math.sin(Math.min(1, animTimer / 0.35) * Math.PI);
        parts.torso.rotation.x = slam * 0.25;
        parts.armL.rotation.x = -1.4 + slam * 0.95;
        parts.armR.rotation.x = -1.4 + slam * 0.95;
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
        // Intense restless bounce
        parts.hips.position.y = 0.95 + Math.abs(Math.sin(elapsed * 4.4)) * 0.022;
        parts.head.rotation.y = Math.sin(elapsed * 2.8) * 0.16;
        parts.armL.rotation.x = -0.22;
        parts.armR.rotation.x = -0.22;
      }
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}

export function createGoldLowriderRig(): GoldLowriderRig {
  const group = new THREE.Group();
  group.add(createContactShadowDisc(2.6, 0.5));

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const goldPaint = new THREE.MeshPhysicalMaterial({
    color: TUCO_PALETTE.lowriderGold,
    roughness: 0.18,
    metalness: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6edf2, roughness: 0.12, metalness: 0.96 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x16222c,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 0.9,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.9 });
  const whitewallMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.55 });

  // Lower classic 1964 Impala-style sleek body
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.56, 4.65), goldPaint);
  lowerHull.position.y = 0.58;
  lowerHull.castShadow = true;

  // Cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.46, 2.05), glassMat);
  cabin.position.set(0, 1.06, -0.15);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 2.1), goldPaint);
  roof.position.set(0, 1.31, -0.15);

  // Chrome bumpers & front grille
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.16, 0.22), chromeMat);
  bumperF.position.set(0, 0.42, 2.38);
  const bumperR = bumperF.clone();
  bumperR.position.z = -2.38;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.08), chromeMat);
  grille.position.set(0, 0.62, 2.34);

  // Emissive quad headlights + ruby taillights (MRT Selective Bloom)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe082,
    emissiveIntensity: 2.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2b2b,
    emissive: 0xff1e1e,
    emissiveIntensity: 2.2,
  });
  for (const sx of [-0.72, -0.54, 0.54, 0.72]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 12), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, 0.64, 2.34);
    bodyPivot.add(hl);
  }
  for (const sx of [-0.66, 0.66]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), tailMat);
    tl.position.set(sx, 0.64, -2.34);
    bodyPivot.add(tl);
  }

  bodyPivot.add(lowerHull, cabin, roof, bumperF, bumperR, grille);

  // 4 Whitewall spoked wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wwGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.23, 16);
  wwGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14);
  rimGeo.rotateZ(Math.PI / 2);

  const coords: [number, number][] = [
    [-0.94, 1.45],
    [0.94, 1.45],
    [-0.94, -1.45],
    [0.94, -1.45],
  ];
  for (const [wx, wz] of coords) {
    const t = new THREE.Mesh(wheelGeo, tireMat);
    t.position.set(wx, 0.32, wz);
    const w = new THREE.Mesh(wwGeo, whitewallMat);
    w.position.set(wx, 0.32, wz);
    const r = new THREE.Mesh(rimGeo, chromeMat);
    r.position.set(wx, 0.32, wz);
    group.add(t, w, r);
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
      if (hopTimer > 0) {
        hopTimer = Math.max(0, hopTimer - dt);
        const bounce = Math.abs(Math.sin(hopTimer * Math.PI * 3.5)) * (hopTimer / 1.1);
        bodyPivot.position.y = bounce * 0.42;
        bodyPivot.rotation.x = -bounce * 0.14;
      } else if (pulseEnabled) {
        const beat = Math.pow(Math.max(0, Math.sin(elapsed * (bpm / 60) * Math.PI)), 4);
        bodyPivot.position.y = beat * 0.1;
        bodyPivot.rotation.x = -beat * 0.045;
      } else {
        bodyPivot.position.y = 0;
        bodyPivot.rotation.x = 0;
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
