import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';
import { createBaseHumanoidRig, type HumanoidRigParts } from '../assets/characters/characterUtils';
import type { WardrobePalette } from '../data/NPCWardrobeConfig';

export interface AnimatedGenericCustomer {
  group: THREE.Group;
  setWalking: (walking: boolean) => void;
  setWithdrawalJitter: (intensity: number) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createGenericCustomerRig(palette: WardrobePalette): AnimatedGenericCustomer {
  const skinHex = `#${palette.skin.toString(16).padStart(6, '0')}`;
  const parts: HumanoidRigParts = createBaseHumanoidRig({
    skinHex,
    skinColor: palette.skin,
    shirtColor: palette.shirt,
    pantsColor: palette.pants,
    shoeColor: 0x242629,
    browHex: `#${palette.hair.toString(16).padStart(6, '0')}`,
    stubbleAlpha: 0.1,
    heightScale: palette.heightScale,
  });

  if (palette.hatColor !== null) {
    const hatMat = new THREE.MeshStandardMaterial({ color: palette.hatColor, roughness: 0.85 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.118, 0.08, 14), hatMat);
    crown.position.y = 0.095;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 16), hatMat);
    brim.position.y = 0.055;
    parts.head.add(crown, brim);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.9 })
    );
    hair.position.y = 0.032;
    parts.head.add(hair);
  }

  let walking = false;
  let jitter = 0;

  return {
    group: parts.root,
    setWalking(w) {
      walking = w;
    },
    setWithdrawalJitter(intensity) {
      jitter = Math.max(0, Math.min(1, intensity));
    },
    update(_dt, elapsed) {
      if (walking) {
        const stride = Math.sin(elapsed * 8.5);
        parts.legL.rotation.x = stride * 0.45;
        parts.legR.rotation.x = -stride * 0.45;
        parts.armL.rotation.x = -stride * 0.35;
        parts.armR.rotation.x = stride * 0.35;
      } else {
        parts.legL.rotation.x = 0;
        parts.legR.rotation.x = 0;
        const tremor = jitter > 0 ? Math.sin(elapsed * 38) * 0.045 * jitter : 0;
        parts.torso.rotation.z = tremor;
        parts.head.rotation.z = -tremor * 1.3;
        parts.armL.rotation.x = -0.25 + tremor * 2.5;
        parts.armR.rotation.x = -0.25 - tremor * 2.5;
      }
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}

/**
 * Rare Klasik 3D Easter Egg Couple: Jolz & Duminiki
 */
export function createJolzAndDuminikiRig(): AnimatedGenericCustomer {
  const group = new THREE.Group();

  const jolz = createBaseHumanoidRig({
    skinHex: '#E6BD9C',
    skinColor: 0xe6bd9c,
    shirtColor: 0x1d4d4f,
    pantsColor: 0x263238,
    shoeColor: 0x1a1c1e,
    smirk: true,
    heightScale: 1.0,
  });
  jolz.root.position.x = -0.32;

  const duminiki = createBaseHumanoidRig({
    skinHex: '#ECC7AA',
    skinColor: 0xecc7aa,
    shirtColor: 0xc26d53,
    pantsColor: 0x3b4252,
    shoeColor: 0x2e2824,
    smirk: true,
    heightScale: 0.93,
    torsoBulk: 0.88,
  });
  duminiki.root.position.x = 0.32;

  // Hair for Jolz & Duminiki
  const jolzHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.88 })
  );
  jolzHair.position.y = 0.032;
  jolz.head.add(jolzHair);

  const dumiHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.85 })
  );
  dumiHair.scale.set(1.05, 1.12, 1.1);
  dumiHair.position.set(0, 0.015, -0.03);
  duminiki.head.add(dumiHair);

  group.add(jolz.root, duminiki.root);

  let walking = false;

  return {
    group,
    setWalking(w) {
      walking = w;
    },
    setWithdrawalJitter() {
      // Jolz & Duminiki stay calm and patient
    },
    update(_dt, elapsed) {
      if (walking) {
        const s = Math.sin(elapsed * 7.5);
        jolz.legL.rotation.x = s * 0.4;
        jolz.legR.rotation.x = -s * 0.4;
        duminiki.legL.rotation.x = -s * 0.4;
        duminiki.legR.rotation.x = s * 0.4;
      } else {
        jolz.legL.rotation.x = 0;
        jolz.legR.rotation.x = 0;
        duminiki.legL.rotation.x = 0;
        duminiki.legR.rotation.x = 0;
        jolz.head.rotation.y = Math.sin(elapsed * 1.4) * 0.15;
        duminiki.head.rotation.y = -Math.sin(elapsed * 1.4) * 0.15;
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
