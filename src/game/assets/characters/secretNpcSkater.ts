import * as THREE from 'three/webgpu';
import { createSecretNpcRig, type SecretNpcRig } from './secretNpc';

export const SECRET_NPC_SKATER_PALETTE = {
  helmetBlack: 0x181a1d,
  epsFoam: 0x2f3237,
  wayfarerFrame: 0x111214,
};

export interface SecretNpcSkaterRig extends SecretNpcRig {
  setHelmetVisible: (v: boolean) => void;
  setShadesVisible: (v: boolean) => void;
}

export function createSecretNpcSkaterRig(): SecretNpcSkaterRig {
  const base = createSecretNpcRig({ suppressTopHair: true });

  // Matte-Black 11-vent ABS Bowl Skater Helmet + EPS rim + Y-split chin straps
  const helmetGroup = new THREE.Group();
  const absMat = new THREE.MeshStandardMaterial({
    color: SECRET_NPC_SKATER_PALETTE.helmetBlack,
    roughness: 0.42,
    metalness: 0.12,
  });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.85 });

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.142, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), absMat);
  shell.position.set(0, 0.032, -0.005);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.012, 8, 22), new THREE.MeshStandardMaterial({ color: SECRET_NPC_SKATER_PALETTE.epsFoam, roughness: 0.9 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0.025, -0.005);

  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.13, 0.018), strapMat);
  strapL.position.set(-0.095, -0.04, 0.02);
  strapL.rotation.z = 0.25;
  const strapR = strapL.clone();
  strapR.position.x = 0.095;
  strapR.rotation.z = -0.25;

  helmetGroup.add(shell, rim, strapL, strapR);
  base.parts.head.add(helmetGroup);

  // Polarized Wayfarer Shades
  const shadesGroup = new THREE.Group();
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x12151a,
    roughness: 0.1,
    metalness: 0.5,
    clearcoat: 1.0,
  });
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.032, 0.01), lensMat);
  lensL.position.set(-0.038, 0.012, 0.114);
  const lensR = lensL.clone();
  lensR.position.x = 0.038;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.009, 0.01), lensMat);
  bridge.position.set(0, 0.018, 0.114);
  shadesGroup.add(lensL, lensR, bridge);
  base.parts.head.add(shadesGroup);

  return {
    ...base,
    setHelmetVisible(v) {
      helmetGroup.visible = v;
    },
    setShadesVisible(v) {
      shadesGroup.visible = v;
    },
  };
}
