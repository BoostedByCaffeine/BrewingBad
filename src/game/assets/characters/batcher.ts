import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';
import { createBaseHumanoidRig, poseTwoBoneLimb, updateRigBlinkingAndBreath } from './characterUtils';
import type { RunnerRideState, RunnerRig } from './skinnyLatte';

export type StreetRunnerRig = RunnerRig;

function buildMopedWheel(
  radius: number,
  tube: number,
  tireMat: THREE.Material,
  alloyMat: THREE.Material,
  darkMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 12, 24), tireMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - tube * 0.72, tube * 0.45, 8, 22), alloyMat);
  rim.rotation.y = Math.PI / 2;

  const drumHub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.105, 16), darkMat);
  drumHub.rotation.z = Math.PI / 2;
  wheel.add(tire, rim, drumHub);

  // 5-spoke cast alloy stars
  const spokeGeo = new THREE.BoxGeometry(0.024, (radius - tube * 0.65) * 2, 0.024);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, alloyMat);
    spoke.rotation.x = (i / 5) * Math.PI;
    wheel.add(spoke);
  }
  return wheel;
}

export function createBatcherRig(): StreetRunnerRig {
  const group = new THREE.Group();
  group.name = 'BatcherRig';

  const heightScale = 1.04;
  const parts = createBaseHumanoidRig({
    skinColor: 0xe6bf9f,
    skinHex: '#e6bf9f',
    shirtColor: 0x6b2f21,
    pantsColor: 0x354252,
    shoeColor: 0x3b2c20,
    eyeHex: '#4f3a2a',
    browHex: '#422c1d',
    stubbleAlpha: 0.32,
    goateeHex: '#422c1d',
    smirk: true,
    heightScale,
    torsoBulk: 1.08,
    shirtPattern: 'flannel',
    pantsPattern: 'denim',
  });

  // Signature bulky knit beanie with ear-flaps & shaggy side locks
  const beanieMat = createFabricPBRMaterial({ color: 0x4b5344, pattern: 'ribbed', roughness: 0.92 });
  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    beanieMat
  );
  beanie.position.set(0, 0.06, -0.01);
  const beanieBand = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.026, 8, 20), beanieMat);
  beanieBand.rotation.x = Math.PI / 2 - 0.12;
  beanieBand.position.set(0, 0.062, -0.008);
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3d281a, roughness: 0.85 });
  const hairL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.085, 0.075), hairMat);
  hairL.position.set(-0.125, -0.015, -0.02);
  const hairR = hairL.clone();
  hairR.position.x = 0.125;
  parts.head.add(beanie, beanieBand, hairL, hairR);

  // Open utility puffer vest over his flannel shirt
  const vestMat = createFabricPBRMaterial({ color: 0x2f353b, pattern: 'canvas', roughness: 0.82 });
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.44 * heightScale, 0.24), vestMat);
    panel.position.set(side * 0.105, 0.29 * heightScale, 0.012);
    parts.torso.add(panel);
  }

  // === VINTAGE STEP-THROUGH DESERT MOPED ===
  const moped = new THREE.Group();
  const bodyPaintMat = new THREE.MeshStandardMaterial({ color: 0xd96b27, metalness: 0.42, roughness: 0.32 });
  const creamAccentMat = new THREE.MeshStandardMaterial({ color: 0xf2e8cf, roughness: 0.48 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdde5ee, metalness: 0.9, roughness: 0.2 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x262b30, metalness: 0.65, roughness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.85 });

  const wheelR = 0.26;
  const wheelTube = 0.062;
  const frontWheel = buildMopedWheel(wheelR, wheelTube, tireMat, chromeMat, darkMetalMat);
  frontWheel.position.set(0, wheelR, 0.62);
  const rearWheel = buildMopedWheel(wheelR, wheelTube, tireMat, chromeMat, darkMetalMat);
  rearWheel.position.set(0, wheelR, -0.56);
  moped.add(frontWheel, rearWheel);

  // Front mudguard + dual telescopic fork stanchions
  const frontFender = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelR + 0.065, wheelR + 0.065, 0.15, 16, 1, true, -0.8, 1.8),
    bodyPaintMat
  );
  frontFender.rotation.z = Math.PI / 2;
  frontFender.position.set(0, wheelR + 0.02, 0.62);
  moped.add(frontFender);

  for (const side of [-1, 1]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.68, 10), chromeMat);
    fork.position.set(side * 0.088, 0.56, 0.53);
    fork.rotation.x = -0.27;
    moped.add(fork);
  }

  // Sculpted front leg shield fairing + floorboard deck with rubber tread mat
  const legShield = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.085), bodyPaintMat);
  legShield.position.set(0, 0.64, 0.44);
  legShield.rotation.x = -0.22;
  legShield.castShadow = true;

  const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.025), creamAccentMat);
  shieldTrim.position.set(0, 0.65, 0.488);
  shieldTrim.rotation.x = -0.22;

  const footboard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.52), bodyPaintMat);
  footboard.position.set(0, 0.31, 0.14);
  footboard.castShadow = true;
  const rubberDeck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.46), gripMat);
  rubberDeck.position.set(0, 0.345, 0.14);
  moped.add(legShield, shieldTrim, footboard, rubberDeck);

  // Rear scooter body fairing + side cowls + stepped vinyl saddle
  const rearFairing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.72), bodyPaintMat);
  rearFairing.position.set(0, 0.56, -0.36);
  rearFairing.castShadow = true;

  for (const side of [-1, 1]) {
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.28, 0.62), creamAccentMat);
    cowl.position.set(side * 0.21, 0.55, -0.38);
    // Twin rear shock absorbers
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 10), chromeMat);
    shock.position.set(side * 0.15, 0.39, -0.5);
    shock.rotation.x = 0.25;
    moped.add(cowl, shock);
  }

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.56), gripMat);
  saddle.position.set(0, 0.81, -0.28);
  saddle.castShadow = true;
  moped.add(rearFairing, saddle);

  // Chrome Exhaust Pipe + Muffler on right side
  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), darkMetalMat);
  exhaustPipe.rotation.x = Math.PI / 2 - 0.12;
  exhaustPipe.position.set(0.24, 0.28, -0.28);
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.38, 14), chromeMat);
  muffler.rotation.x = Math.PI / 2 - 0.14;
  muffler.position.set(0.25, 0.32, -0.58);
  moped.add(exhaustPipe, muffler);

  // Tail Lamp + Rear Chrome Cargo Rack + Strapped Bulk Thermos Delivery Crate
  const tailLamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.075, 0.045),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 1.4 })
  );
  tailLamp.position.set(0, 0.62, -0.735);
  const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.024, 0.36), chromeMat);
  rackFrame.position.set(0, 0.76, -0.76);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.34), darkMetalMat);
  crate.position.set(0, 0.89, -0.76);
  const thermosMeshes: THREE.Group[] = [];
  for (const [tx, tz] of [
    [-0.09, -0.71],
    [0.09, -0.71],
    [0.0, -0.82],
  ] as const) {
    const tGrp = new THREE.Group();
    const tBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.72, roughness: 0.25 })
    );
    const tCap = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.045, 14), gripMat);
    tCap.position.y = 0.14;
    tGrp.add(tBody, tCap);
    tGrp.position.set(tx, 0.99, tz);
    tGrp.visible = false;
    moped.add(tGrp);
    thermosMeshes.push(tGrp);
  }
  moped.add(tailLamp, rackFrame, crate);

  // Steering Nacelle, Warm Round Headlamp, Speedometer, Chrome Mirrors & Exact Handlebar Grips
  const barY = 1.03;
  const barZ = 0.37;
  const gripCenterX = 0.31;

  const nacelle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.16), bodyPaintMat);
  nacelle.position.set(0, barY, barZ + 0.04);
  const headlampBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.07, 18), chromeMat);
  headlampBezel.rotation.x = Math.PI / 2;
  headlampBezel.position.set(0, barY + 0.01, barZ + 0.13);
  const headlampGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.076, 18),
    new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffd578, emissiveIntensity: 2.0 })
  );
  headlampGlass.position.set(0, barY + 0.01, barZ + 0.168);
  const speedoDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.045, 14),
    new THREE.MeshStandardMaterial({ color: 0xe6f9f0, emissive: 0x34d399, emissiveIntensity: 0.65 })
  );
  speedoDial.rotation.x = -Math.PI / 2 + 0.35;
  speedoDial.position.set(0, barY + 0.075, barZ + 0.04);
  moped.add(nacelle, headlampBezel, headlampGlass, speedoDial);

  const handlebarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 12), chromeMat);
  handlebarShaft.rotation.z = Math.PI / 2;
  handlebarShaft.position.set(0, barY, barZ);
  moped.add(handlebarShaft);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 12), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * gripCenterX, barY, barZ);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.012, 0.02), chromeMat);
    lever.position.set(side * (gripCenterX - 0.04), barY - 0.016, barZ + 0.04);
    lever.rotation.y = side * -0.18;

    // Vintage round chrome rearview mirrors on angled stalks
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 6), chromeMat);
    stalk.position.set(side * 0.21, barY + 0.11, barZ + 0.02);
    stalk.rotation.z = -side * 0.32;
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 14), chromeMat);
    mirror.rotation.x = Math.PI / 2;
    mirror.position.set(side * 0.24, barY + 0.19, barZ + 0.02);
    moped.add(grip, lever, stalk, mirror);
  }

  // === SEAT BATCHER ON SCOOTER SADDLE & LOCK HANDS + BOOTS VIA EXACT 2-BONE IK ===
  parts.hips.position.set(0, 0.87, -0.22);
  parts.torso.rotation.x = 0.15; // Upright relaxed scooter posture
  parts.head.rotation.x = -0.1;

  const gripTargetL = new THREE.Vector3(-gripCenterX, barY + 0.008, barZ);
  const gripTargetR = new THREE.Vector3(gripCenterX, barY + 0.008, barZ);
  const armPoleL = new THREE.Vector3(-0.36, -0.88, -0.18);
  const armPoleR = new THREE.Vector3(0.36, -0.88, -0.18);
  const footTargetL = new THREE.Vector3(-0.145, 0.355, 0.19);
  const footTargetR = new THREE.Vector3(0.145, 0.355, 0.19);
  const legPoleL = new THREE.Vector3(-0.22, 0.22, 1.0);
  const legPoleR = new THREE.Vector3(0.22, 0.22, 1.0);

  const upperArmLen = 0.258 * heightScale;
  const lowerArmLen = 0.292 * heightScale;
  const upperLegLen = 0.42 * heightScale;
  const lowerLegLen = 0.458 * heightScale;

  parts.handL.rotation.set(0.38, 0, 0);
  parts.handR.rotation.set(0.38, 0, 0);

  const solveRiderIK = () => {
    poseTwoBoneLimb({
      root: parts.root,
      upperJoint: parts.armL,
      lowerJoint: parts.forearmL,
      upperLen: upperArmLen,
      lowerLen: lowerArmLen,
      targetInRoot: gripTargetL,
      poleInParent: armPoleL,
      bendSign: -1,
    });
    poseTwoBoneLimb({
      root: parts.root,
      upperJoint: parts.armR,
      lowerJoint: parts.forearmR,
      upperLen: upperArmLen,
      lowerLen: lowerArmLen,
      targetInRoot: gripTargetR,
      poleInParent: armPoleR,
      bendSign: -1,
    });
    poseTwoBoneLimb({
      root: parts.root,
      upperJoint: parts.legL,
      lowerJoint: parts.shinL,
      upperLen: upperLegLen,
      lowerLen: lowerLegLen,
      targetInRoot: footTargetL,
      poleInParent: legPoleL,
      bendSign: 1,
    });
    poseTwoBoneLimb({
      root: parts.root,
      upperJoint: parts.legR,
      lowerJoint: parts.shinR,
      upperLen: upperLegLen,
      lowerLen: lowerLegLen,
      targetInRoot: footTargetR,
      poleInParent: legPoleR,
      bendSign: 1,
    });
  };

  group.add(moped, parts.root);
  solveRiderIK();

  let speed = 0;
  let rideState: RunnerRideState = 'window_idle';
  let handoffTimer = 0;

  return {
    group,
    setRidingSpeed(s) {
      speed = s;
    },
    setRideState(state) {
      rideState = state;
      speed = state === 'arriving' ? 1.65 : state === 'departing' ? 2.5 : 0;
    },
    setThermosCount(count) {
      thermosMeshes.forEach((m, i) => {
        m.visible = i < count;
      });
    },
    triggerOrderHandOff() {
      handoffTimer = 0.52;
    },
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(parts, dt, elapsed);
      const wheelSpin = speed * dt * 5.0;
      frontWheel.rotation.x += wheelSpin;
      rearWheel.rotation.x += wheelSpin;

      if (handoffTimer > 0) {
        handoffTimer = Math.max(0, handoffTimer - dt);
      }
      const nod = handoffTimer > 0 ? Math.sin((handoffTimer / 0.52) * Math.PI) * 0.24 : 0;

      // Subtle 2-stroke engine vibration idle + road bounce
      const vibe = Math.sin(elapsed * 22) * 0.004;
      moped.position.y = vibe;
      parts.hips.position.y = 0.87 + vibe + Math.sin(elapsed * 4.2) * 0.006;
      parts.torso.rotation.x = 0.15 + Math.sin(elapsed * 2.4) * 0.018 + nod * 0.3;
      parts.head.rotation.x = -0.1 + nod;
      parts.head.rotation.y = rideState === 'window_idle' ? Math.sin(elapsed * 1.6) * 0.14 : 0;
      solveRiderIK();
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
