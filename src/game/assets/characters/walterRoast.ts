import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createProceduralFaceTexture, createSculptedHead } from './characterUtils';

export const WALTER_PALETTE = {
  hazmatYellow: 0xd4af37,
  oliveTwill: 0x4a5d23,
  nitrileBlue: 0x29b6f6,
  skinHex: '#E0B490',
  skinColor: 0xe0b490,
  goateeHex: '#5A3E2B',
  porkpieBlack: 0x141414,
};

export interface WalterFirstPersonRig {
  group: THREE.Group;
  setOutfit: (mode: 'hazmat' | 'olive') => void;
  setHoveredStation: (ndcX: number, ndcY: number, active: boolean) => void;
  triggerGloveSnap: (onImpact?: () => void) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createWalterFirstPersonRig(): WalterFirstPersonRig {
  const group = new THREE.Group();
  group.name = 'WalterFirstPersonArms';

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: WALTER_PALETTE.hazmatYellow,
    roughness: 0.68,
    metalness: 0.05,
  });
  const gloveMat = new THREE.MeshPhysicalMaterial({
    color: WALTER_PALETTE.nitrileBlue,
    roughness: 0.22,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.34, 14), sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.z = 0.16;

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 8, 16), gloveMat);
    cuff.position.z = -0.01;

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.036, 0.095), gloveMat);
    palm.position.set(0, 0, -0.06);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8), gloveMat);
    thumb.position.set(-side * 0.042, 0.004, -0.068);
    thumb.rotation.z = side * 0.5;
    thumb.rotation.x = Math.PI / 2.2;

    arm.add(sleeve, cuff, palm, thumb);
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.044, 4, 8), gloveMat);
      finger.rotation.x = Math.PI / 2.1;
      finger.position.set(-0.025 + f * 0.017, -0.004, -0.125);
      arm.add(finger);
    }

    arm.position.set(side * 0.31, -0.27, -0.44);
    arm.rotation.set(0.14, -side * 0.24, side * 0.08);
    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  group.add(leftArm, rightArm);

  let targetX = 0;
  let targetY = 0;
  let hoverActive = false;
  let snapTimer = -1;
  let snapCallback: (() => void) | null = null;
  let snapImpactFired = false;

  return {
    group,
    setOutfit(mode) {
      sleeveMat.color.setHex(mode === 'hazmat' ? WALTER_PALETTE.hazmatYellow : WALTER_PALETTE.oliveTwill);
    },
    setHoveredStation(ndcX, ndcY, active) {
      targetX = Math.max(-1, Math.min(1, ndcX));
      targetY = Math.max(-1, Math.min(1, ndcY));
      hoverActive = active;
    },
    triggerGloveSnap(onImpact) {
      snapTimer = 0;
      snapImpactFired = false;
      snapCallback = onImpact ?? null;
    },
    update(dt, elapsed) {
      const breath = Math.sin(elapsed * 2.1) * 0.006;
      const aimX = hoverActive ? targetX * 0.06 : 0;
      const aimY = hoverActive ? targetY * 0.04 : 0;

      if (snapTimer >= 0) {
        snapTimer += dt;
        // 4-phase 99.1% purity glove cuff-stretch & spring snap
        if (snapTimer < 0.22) {
          const p = snapTimer / 0.22;
          leftArm.position.x = THREE.MathUtils.lerp(-0.31, -0.1, p);
          rightArm.position.x = THREE.MathUtils.lerp(0.31, 0.14, p);
          rightArm.position.y = -0.22 + p * 0.06;
        } else if (snapTimer < 0.36) {
          if (!snapImpactFired) {
            snapImpactFired = true;
            snapCallback?.();
          }
          rightArm.position.x = 0.22;
          rightArm.position.y = -0.2;
        } else if (snapTimer < 0.62) {
          const p = (snapTimer - 0.36) / 0.26;
          leftArm.position.x = THREE.MathUtils.lerp(-0.1, -0.31, p);
          rightArm.position.x = THREE.MathUtils.lerp(0.22, 0.31, p);
          rightArm.position.y = THREE.MathUtils.lerp(-0.2, -0.27, p);
        } else {
          snapTimer = -1;
        }
      } else {
        const k = 1 - Math.exp(-8 * dt);
        leftArm.position.x += (-0.31 + aimX * 0.4 - leftArm.position.x) * k;
        leftArm.position.y += (-0.27 + breath + aimY * 0.35 - leftArm.position.y) * k;
        rightArm.position.x += (0.31 + aimX * 0.7 - rightArm.position.x) * k;
        rightArm.position.y += (-0.27 - breath * 0.8 + aimY * 0.55 - rightArm.position.y) * k;
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}

export function createWalterPortraitBust(): { group: THREE.Group; setHatVisible: (v: boolean) => void; dispose: () => void } {
  const group = new THREE.Group();
  const faceTex = createProceduralFaceTexture({
    skinHex: WALTER_PALETTE.skinHex,
    eyeHex: '#4E6B53',
    browHex: '#4E3726',
    goateeHex: WALTER_PALETTE.goateeHex,
  });
  const head = createSculptedHead(faceTex, WALTER_PALETTE.skinColor);
  head.position.y = 0.24;

  // Wireframe glasses
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.25, metalness: 0.9 });
  const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.003, 6, 16), wireMat);
  rimL.position.set(-0.036, 0.012, 0.105);
  const rimR = rimL.clone();
  rimR.position.x = 0.036;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.004), wireMat);
  bridge.position.set(0, 0.015, 0.106);
  head.add(rimL, rimR, bridge);

  // Toggleable Part 2 black porkpie hat
  const hatGroup = new THREE.Group();
  const hatMat = new THREE.MeshStandardMaterial({ color: WALTER_PALETTE.porkpieBlack, roughness: 0.85 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.014, 20), hatMat);
  brim.position.y = 0.095;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.122, 0.08, 20), hatMat);
  crown.position.y = 0.135;
  hatGroup.add(brim, crown);
  hatGroup.visible = false;
  head.add(hatGroup);

  const shoulders = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.18, 0.18, 14),
    new THREE.MeshStandardMaterial({ color: WALTER_PALETTE.oliveTwill, roughness: 0.82 })
  );
  shoulders.position.y = 0.06;

  group.add(shoulders, head);
  return {
    group,
    setHatVisible(v) {
      hatGroup.visible = v;
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
