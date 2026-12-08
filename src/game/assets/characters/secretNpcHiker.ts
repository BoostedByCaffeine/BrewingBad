import * as THREE from 'three/webgpu';
import { createSecretNpcRig, type SecretNpcRig } from './secretNpc';

export const SECRET_NPC_HIKER_PALETTE = {
  beanieGrey: 0x3b3e42,
  patchAmber: 0xd99b38,
  backpackOlive: 0x5c6352,
  lashLeather: 0x6b4426,
  amPinGreen: 0x10b981,
};

export interface SecretNpcHikerRig extends SecretNpcRig {
  setBeanieVisible: (v: boolean) => void;
  setGlassesVisible: (v: boolean) => void;
  setBackpackVisible: (v: boolean) => void;
}

export function createSecretNpcHikerRig(): SecretNpcHikerRig {
  const base = createSecretNpcRig({ suppressTopHair: true });

  // Carhartt Dark Grey Ribbed Beanie with woven front patch
  const beanieGroup = new THREE.Group();
  const beanieMat = new THREE.MeshStandardMaterial({
    color: SECRET_NPC_HIKER_PALETTE.beanieGrey,
    roughness: 0.94,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), beanieMat);
  dome.position.y = 0.042;
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.022, 8, 18), beanieMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = 0.045;
  const patch = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.026, 0.008),
    new THREE.MeshStandardMaterial({ color: SECRET_NPC_HIKER_PALETTE.patchAmber, roughness: 0.78 })
  );
  patch.position.set(0, 0.048, 0.132);
  beanieGroup.add(dome, cuff, patch);
  base.parts.head.add(beanieGroup);

  // Outdoor Hiking Glasses with perforated side sun-shields
  const glassesGroup = new THREE.Group();
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x1a262b, roughness: 0.14, metalness: 0.45, clearcoat: 0.9 });
  const shieldMat = new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.75 });
  const lensL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 14), lensMat);
  lensL.rotation.x = Math.PI / 2;
  lensL.position.set(-0.036, 0.012, 0.114);
  const lensR = lensL.clone();
  lensR.position.x = 0.036;
  const shieldL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.03, 0.04), shieldMat);
  shieldL.position.set(-0.064, 0.012, 0.095);
  const shieldR = shieldL.clone();
  shieldR.position.x = 0.064;
  glassesGroup.add(lensL, lensR, shieldL, shieldR);
  base.parts.head.add(glassesGroup);

  // Olive-Grey Vans Cordura Backpack + Leather Diamond Lash Tab + Arctic Monkeys AM Soundwave Pin Badge
  const backpackGroup = new THREE.Group();
  const packMat = new THREE.MeshStandardMaterial({ color: SECRET_NPC_HIKER_PALETTE.backpackOlive, roughness: 0.88 });
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.16), packMat);
  packBody.position.set(0, 0.25, -0.2);
  const frontPocket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.05), packMat);
  frontPocket.position.set(0, 0.16, -0.295);
  const lashTab = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.045, 0.01),
    new THREE.MeshStandardMaterial({ color: SECRET_NPC_HIKER_PALETTE.lashLeather, roughness: 0.72 })
  );
  lashTab.rotation.z = Math.PI / 4;
  lashTab.position.set(0, 0.34, -0.285);
  const amPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.008, 12),
    new THREE.MeshStandardMaterial({
      color: SECRET_NPC_HIKER_PALETTE.amPinGreen,
      emissive: 0x0b5d34,
      emissiveIntensity: 0.5,
      roughness: 0.28,
    })
  );
  amPin.rotation.x = Math.PI / 2;
  amPin.position.set(0.08, 0.22, -0.322);

  backpackGroup.add(packBody, frontPocket, lashTab, amPin);
  base.parts.torso.add(backpackGroup);

  return {
    ...base,
    setBeanieVisible(v) {
      beanieGroup.visible = v;
    },
    setGlassesVisible(v) {
      glassesGroup.visible = v;
    },
    setBackpackVisible(v) {
      backpackGroup.visible = v;
    },
  };
}
