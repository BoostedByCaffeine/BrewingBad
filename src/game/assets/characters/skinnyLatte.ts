import * as THREE from 'three/webgpu';
import { createContactShadowDisc, disposeObject3D } from '../../core/disposeUtils';
import { createBaseHumanoidRig } from './characterUtils';
import type { StreetRunnerRig } from './batcher';

export const SKINNY_LATTE_PALETTE = {
  hoodieCharcoal: 0x2b2e34,
  sherpaTrim: 0x4b3527,
  beanieBlack: 0x141518,
  bmxCrimson: 0xb71c1c,
  skinHex: '#E5C3A8',
  skinColor: 0xe5c3a8,
};

export function createSkinnyLatteRig(): StreetRunnerRig {
  const group = new THREE.Group();
  group.add(createContactShadowDisc(0.85, 0.38));

  // 20" Street BMX Bike with matte-black/crimson frame & front wire thermos basket
  const bike = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.42, metalness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: SKINNY_LATTE_PALETTE.bmxCrimson, roughness: 0.35, metalness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.92 });

  const wheelGeo = new THREE.TorusGeometry(0.24, 0.042, 10, 18);
  const wheelF = new THREE.Mesh(wheelGeo, tireMat);
  wheelF.position.set(0, 0.28, 0.56);
  wheelF.rotation.y = Math.PI / 2;
  const wheelR = wheelF.clone();
  wheelR.position.z = -0.52;

  const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.88, 8), accentMat);
  topTube.rotation.x = Math.PI / 2;
  topTube.position.set(0, 0.62, 0.02);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.82, 8), frameMat);
  downTube.rotation.x = Math.PI / 3;
  downTube.position.set(0, 0.44, 0.14);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), accentMat);
  fork.position.set(0, 0.6, 0.5);
  fork.rotation.x = -0.2;

  const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 8), frameMat);
  bars.rotation.z = Math.PI / 2;
  bars.position.set(0, 0.96, 0.44);

  // Front handlebar basket carrying 3 bulk thermoses
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.2, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x363a40, roughness: 0.52, metalness: 0.74 })
  );
  basket.position.set(0, 0.82, 0.62);

  const thermoses: THREE.Mesh[] = [];
  const thermosMat = new THREE.MeshStandardMaterial({ color: 0x00a8cc, roughness: 0.3, metalness: 0.68 });
  for (let i = 0; i < 3; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 10), thermosMat);
    t.position.set(-0.085 + i * 0.085, 0.95, 0.62);
    thermoses.push(t);
    bike.add(t);
  }

  bike.add(wheelF, wheelR, topTube, downTube, fork, bars, basket);
  group.add(bike);

  // Rider: Skinny Latte (lean silhouette, sherpa hoodie, ribbed black skull beanie with white front-left patch)
  const rider = createBaseHumanoidRig({
    skinHex: SKINNY_LATTE_PALETTE.skinHex,
    skinColor: SKINNY_LATTE_PALETTE.skinColor,
    shirtColor: SKINNY_LATTE_PALETTE.hoodieCharcoal,
    pantsColor: 0x22272e,
    shoeColor: 0x16171a,
    browHex: '#25211D',
    stubbleAlpha: 0.12,
    heightScale: 0.98,
    torsoBulk: 0.84,
  });
  rider.root.position.set(0, 0.08, -0.08);

  const sherpaCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.032, 8, 14),
    new THREE.MeshStandardMaterial({ color: SKINNY_LATTE_PALETTE.sherpaTrim, roughness: 0.95 })
  );
  sherpaCollar.rotation.x = Math.PI / 2;
  sherpaCollar.position.set(0, 0.46, 0.01);
  rider.torso.add(sherpaCollar);

  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ color: SKINNY_LATTE_PALETTE.beanieBlack, roughness: 0.92 })
  );
  beanie.position.set(0, 0.035, -0.005);
  const patch = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.024, 0.008),
    new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.8 })
  );
  patch.position.set(-0.042, 0.06, 0.104);
  patch.rotation.y = -0.35;
  rider.head.add(beanie, patch);

  rider.armL.rotation.x = -1.0;
  rider.armR.rotation.x = -1.0;
  group.add(rider.root);

  let rideState: 'window_idle' | 'arriving' | 'departing' | 'standing' = 'window_idle';
  let talking = false;
  let handoffTime = -1;

  return {
    group,
    setRideState(state) {
      rideState = state;
    },
    setThermosCount(count) {
      thermoses.forEach((t, idx) => {
        t.visible = idx < count;
      });
    },
    triggerOrderHandOff(onPass) {
      handoffTime = 0;
      onPass?.();
    },
    setTalking(t) {
      talking = t;
    },
    update(dt, elapsed) {
      const moving = rideState === 'arriving' || rideState === 'departing';
      if (moving) {
        wheelF.rotation.x += dt * 13;
        wheelR.rotation.x += dt * 13;
        rider.legL.rotation.x = -0.7 + Math.sin(elapsed * 9) * 0.42;
        rider.legR.rotation.x = -0.7 - Math.sin(elapsed * 9) * 0.42;
      } else {
        rider.legL.rotation.x = -0.45;
        rider.legR.rotation.x = -0.82;
      }

      if (handoffTime >= 0) {
        handoffTime += dt;
        const arc = Math.sin(Math.min(1, handoffTime / 0.55) * Math.PI);
        rider.armR.rotation.x = -1.0 - arc * 0.6;
        if (handoffTime >= 0.55) handoffTime = -1;
      }

      rider.head.rotation.y = talking ? Math.sin(elapsed * 6.5) * 0.16 : Math.sin(elapsed * 1.8) * 0.12;
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
