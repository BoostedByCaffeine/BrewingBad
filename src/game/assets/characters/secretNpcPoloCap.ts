import * as THREE from 'three/webgpu';
import { createSecretNpcRig, type SecretNpcRig } from './secretNpc';

export const SECRET_NPC_CAP_PALETTE = {
  caramelChino: 0xb67843,
  navyPony: 0x1b2c4a,
  brassBuckle: 0xc59b43,
};

export interface SecretNpcPoloCapRig extends SecretNpcRig {
  setCapVisible: (v: boolean) => void;
}

export function createSecretNpcPoloCapRig(): SecretNpcPoloCapRig {
  const base = createSecretNpcRig({ suppressTopHair: true });

  const capGroup = new THREE.Group();
  const chinoMat = new THREE.MeshStandardMaterial({
    color: SECRET_NPC_CAP_PALETTE.caramelChino,
    roughness: 0.86,
  });
  const navyMat = new THREE.MeshStandardMaterial({
    color: SECRET_NPC_CAP_PALETTE.navyPony,
    roughness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: SECRET_NPC_CAP_PALETTE.brassBuckle,
    roughness: 0.28,
    metalness: 0.88,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.124, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), chinoMat);
  dome.position.y = 0.042;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.122, 0.012, 16, 1, false, -0.9, 1.8), chinoMat);
  brim.position.set(0, 0.048, 0.072);
  brim.rotation.x = 0.14;
  const ponyBadge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.008), navyMat);
  ponyBadge.position.set(0, 0.088, 0.114);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.01), brassMat);
  buckle.position.set(0, 0.055, -0.122);

  capGroup.add(dome, brim, ponyBadge, buckle);
  base.parts.head.add(capGroup);

  return {
    ...base,
    setCapVisible(v) {
      capGroup.visible = v;
    },
  };
}
