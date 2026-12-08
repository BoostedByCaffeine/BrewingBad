import * as THREE from 'three/webgpu';
import { createContactShadowDisc, disposeObject3D } from '../../core/disposeUtils';
import { createBaseHumanoidRig } from './characterUtils';

export const BATCHER_PALETTE = {
  parkaOlive: 0x4c543e,
  camoAccent: 0x3b4230,
  pantsCharcoal: 0x2c3035,
  mopedTerracotta: 0xb85233,
  skinHex: '#DEB696',
  skinColor: 0xdeb696,
};

export interface StreetRunnerRig {
  group: THREE.Group;
  setRideState: (state: 'window_idle' | 'arriving' | 'departing' | 'standing') => void;
  setThermosCount: (count: number) => void;
  triggerOrderHandOff: (onPass?: () => void) => void;
  setSunglassesVisible?: (v: boolean) => void;
  setTalking: (talking: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createBatcherRig(): StreetRunnerRig {
  const group = new THREE.Group();
  group.add(createContactShadowDisc(0.95, 0.42));

  // Vintage Terracotta Step-Through Moped (composite 10-part build)
  const moped = new THREE.Group();
  const terraMat = new THREE.MeshStandardMaterial({
    color: BATCHER_PALETTE.mopedTerracotta,
    roughness: 0.36,
    metalness: 0.38,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcfd6db, roughness: 0.22, metalness: 0.88 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.92 });

  const wheelGeo = new THREE.TorusGeometry(0.24, 0.06, 10, 18);
  const wheelF = new THREE.Mesh(wheelGeo, tireMat);
  wheelF.position.set(0, 0.3, 0.62);
  wheelF.rotation.y = Math.PI / 2;
  const wheelR = wheelF.clone();
  wheelR.position.z = -0.58;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 1.05), terraMat);
  frame.position.set(0, 0.48, 0.0);
  frame.castShadow = true;

  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.14), terraMat);
  shield.position.set(0, 0.66, 0.46);
  shield.rotation.x = -0.22;

  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.1, 0.46),
    new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.86 })
  );
  seat.position.set(0, 0.68, -0.14);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 8), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.94, 0.44);

  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd570, emissiveIntensity: 1.6 })
  );
  headlight.position.set(0, 0.88, 0.55);

  // Rear wire crate carrying 3 bulk thermoses
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.24, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.5, metalness: 0.72, wireframe: false })
  );
  crate.position.set(0, 0.74, -0.64);

  const thermoses: THREE.Mesh[] = [];
  const thermosMat = new THREE.MeshStandardMaterial({ color: 0x0b5d34, roughness: 0.34, metalness: 0.65 });
  for (let i = 0; i < 3; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.24, 10), thermosMat);
    t.position.set(-0.095 + i * 0.095, 0.88, -0.64);
    thermoses.push(t);
    moped.add(t);
  }

  moped.add(wheelF, wheelR, frame, shield, seat, handlebar, headlight, crate);
  group.add(moped);

  // Rider: Batcher (Olive field parka + shades + swept-back dark hair)
  const rider = createBaseHumanoidRig({
    skinHex: BATCHER_PALETTE.skinHex,
    skinColor: BATCHER_PALETTE.skinColor,
    shirtColor: BATCHER_PALETTE.parkaOlive,
    pantsColor: BATCHER_PALETTE.pantsCharcoal,
    shoeColor: 0x3e2d20,
    browHex: '#3A2618',
    stubbleAlpha: 0.14,
    smirk: true,
    heightScale: 1.02,
    torsoBulk: 1.12,
  });
  rider.root.position.set(0, 0.06, -0.1);

  // Swept-back dark brown hair
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x322218, roughness: 0.88 })
  );
  hair.scale.set(1.04, 0.92, 1.14);
  hair.position.set(0, 0.045, -0.025);
  rider.head.add(hair);

  // Tortoiseshell sunglasses
  const shades = new THREE.Group();
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.15, metalness: 0.5 });
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.026, 0.01), lensMat);
  lensL.position.set(-0.036, 0.012, 0.112);
  const lensR = lensL.clone();
  lensR.position.x = 0.036;
  shades.add(lensL, lensR);
  rider.head.add(shades);

  // Seated riding posture
  rider.legL.rotation.x = -0.85;
  rider.legR.rotation.x = -0.85;
  rider.armL.rotation.x = -0.95;
  rider.armR.rotation.x = -0.95;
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
    setSunglassesVisible(v) {
      shades.visible = v;
    },
    setTalking(t) {
      talking = t;
    },
    update(dt, elapsed) {
      const moving = rideState === 'arriving' || rideState === 'departing';
      if (moving) {
        wheelF.rotation.x += dt * 12;
        wheelR.rotation.x += dt * 12;
        moped.position.y = Math.sin(elapsed * 26) * 0.012;
      } else {
        moped.position.y = Math.sin(elapsed * 18) * 0.004; // Engine idle rumble
      }

      if (handoffTime >= 0) {
        handoffTime += dt;
        const arc = Math.sin(Math.min(1, handoffTime / 0.6) * Math.PI);
        rider.armR.rotation.x = -0.95 - arc * 0.65;
        if (handoffTime >= 0.6) handoffTime = -1;
      }

      rider.head.rotation.y = talking ? Math.sin(elapsed * 6) * 0.14 : Math.sin(elapsed * 1.6) * 0.1;
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
