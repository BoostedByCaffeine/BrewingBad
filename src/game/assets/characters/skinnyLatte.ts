import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';
import { createBaseHumanoidRig, poseTwoBoneLimb, updateRigBlinkingAndBreath } from './characterUtils';

export type RunnerRideState = 'arriving' | 'window_idle' | 'departing';

export interface RunnerRig {
  group: THREE.Group;
  setRidingSpeed: (speed: number) => void;
  setRideState: (state: RunnerRideState) => void;
  setThermosCount: (count: number) => void;
  triggerOrderHandOff: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function buildSpokedWheel(
  radius: number,
  tube: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  chromeMat: THREE.Material,
  spokeCount = 12
): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 12, 26), tireMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - tube * 0.78, tube * 0.42, 8, 24), rimMat);
  rim.rotation.y = Math.PI / 2;

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.09, 12), chromeMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(tire, rim, hub);

  const spokeLen = (radius - tube * 0.75) * 2;
  const spokeGeo = new THREE.CylinderGeometry(0.0032, 0.0032, spokeLen, 5);
  for (let i = 0; i < spokeCount; i++) {
    const spoke = new THREE.Mesh(spokeGeo, chromeMat);
    spoke.rotation.x = (i / spokeCount) * Math.PI;
    wheel.add(spoke);
  }
  return wheel;
}

function makeTubeSegment(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

export function createSkinnyLatteRig(): RunnerRig {
  const group = new THREE.Group();
  group.name = 'SkinnyLatteRig';

  const heightScale = 0.96;
  const parts = createBaseHumanoidRig({
    skinColor: 0xe3ba99,
    skinHex: '#e3ba99',
    shirtColor: 0x1c1f24,
    pantsColor: 0x262d38,
    shoeColor: 0xdbe2ea,
    eyeHex: '#3e5261',
    browHex: '#2c231c',
    stubbleAlpha: 0.25,
    smirk: true,
    heightScale,
    torsoBulk: 0.86,
    shirtPattern: 'fleece',
    pantsPattern: 'denim',
  });

  // Signature black knit beanie + silver chain + sleeveless hoodie details
  const beanieMat = createFabricPBRMaterial({ color: 0x17191d, pattern: 'ribbed', roughness: 0.9 });
  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.138, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    beanieMat
  );
  beanie.position.set(0, 0.055, -0.012);
  beanie.rotation.x = -0.18;
  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.022, 8, 20), beanieMat);
  beanieCuff.rotation.x = Math.PI / 2 - 0.16;
  beanieCuff.position.set(0, 0.068, -0.008);
  parts.head.add(beanie, beanieCuff);

  const silverMat = new THREE.MeshStandardMaterial({ color: 0xdde5ee, metalness: 0.9, roughness: 0.22 });
  const neckChain = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.006, 6, 18), silverMat);
  neckChain.rotation.x = Math.PI / 2 + 0.35;
  neckChain.position.set(0, 0.52 * heightScale, 0.055);
  parts.torso.add(neckChain);

  // === FULL MECHANICAL SPOKED BMX ===
  const bmx = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, metalness: 0.68, roughness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdde4ec, metalness: 0.88, roughness: 0.22 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x1f242b, metalness: 0.55, roughness: 0.42 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.85 });

  const wheelR = 0.285;
  const wheelTube = 0.042;
  const frontWheel = buildSpokedWheel(wheelR, wheelTube, tireMat, rimMat, chromeMat, 12);
  frontWheel.position.set(0, wheelR, 0.56);
  const rearWheel = buildSpokedWheel(wheelR, wheelTube, tireMat, rimMat, chromeMat, 12);
  rearWheel.position.set(0, wheelR, -0.5);

  // Rear axle stunt pegs
  for (const side of [-1, 1]) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.11, 10), chromeMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(side * 0.095, wheelR, -0.5);
    bmx.add(peg);
  }

  // Exact BMX diamond frame coordinates
  const pRearAxle = new THREE.Vector3(0, wheelR, -0.5);
  const pBB = new THREE.Vector3(0, 0.33, -0.08);
  const pSeatCluster = new THREE.Vector3(0, 0.72, -0.22);
  const pHeadTop = new THREE.Vector3(0, 0.78, 0.38);
  const pHeadBot = new THREE.Vector3(0, 0.64, 0.44);
  const pFrontAxle = new THREE.Vector3(0, wheelR, 0.56);

  bmx.add(
    makeTubeSegment(pSeatCluster, pHeadTop, 0.017, frameMat), // Top tube
    makeTubeSegment(pBB, pHeadBot, 0.019, frameMat), // Down tube
    makeTubeSegment(pBB, pSeatCluster, 0.018, frameMat), // Seat tube
    makeTubeSegment(pHeadBot, pHeadTop, 0.022, frameMat), // Head tube
    // Dual chainstays & seatstays
    makeTubeSegment(new THREE.Vector3(-0.045, wheelR, -0.5), pBB, 0.012, frameMat),
    makeTubeSegment(new THREE.Vector3(0.045, wheelR, -0.5), pBB, 0.012, frameMat),
    makeTubeSegment(new THREE.Vector3(-0.045, wheelR, -0.5), pSeatCluster, 0.011, frameMat),
    makeTubeSegment(new THREE.Vector3(0.045, wheelR, -0.5), pSeatCluster, 0.011, frameMat),
    // Twin fork blades
    makeTubeSegment(new THREE.Vector3(-0.048, wheelR, 0.56), pHeadBot, 0.014, chromeMat),
    makeTubeSegment(new THREE.Vector3(0.048, wheelR, 0.56), pHeadBot, 0.014, chromeMat)
  );

  // Seatpost + padded BMX saddle
  const seatPost = makeTubeSegment(pSeatCluster, new THREE.Vector3(0, 0.86, -0.25), 0.013, chromeMat);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.25), gripMat);
  saddle.position.set(0, 0.88, -0.25);
  saddle.rotation.x = 0.08;
  bmx.add(seatPost, saddle);

  // BMX Stem + High-Rise Crossbar Handlebars + Flanged Rubber Grips + Brake Levers
  const stemTop = new THREE.Vector3(0, 0.89, 0.35);
  const barY = 1.12;
  const barZ = 0.32;
  const gripCenterX = 0.285;

  bmx.add(
    makeTubeSegment(pHeadTop, stemTop, 0.016, chromeMat),
    makeTubeSegment(new THREE.Vector3(-0.14, 0.89, 0.35), new THREE.Vector3(0.14, 0.89, 0.35), 0.012, chromeMat),
    makeTubeSegment(new THREE.Vector3(-0.14, 0.89, 0.35), new THREE.Vector3(-0.18, barY, barZ), 0.012, chromeMat),
    makeTubeSegment(new THREE.Vector3(0.14, 0.89, 0.35), new THREE.Vector3(0.18, barY, barZ), 0.012, chromeMat),
    // BMX crossbar & top handlebar tube
    makeTubeSegment(new THREE.Vector3(-0.16, 1.03, 0.335), new THREE.Vector3(0.16, 1.03, 0.335), 0.009, chromeMat),
    makeTubeSegment(new THREE.Vector3(-0.35, barY, barZ), new THREE.Vector3(0.35, barY, barZ), 0.013, chromeMat)
  );

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.135, 12), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * gripCenterX, barY, barZ);
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.012, 12), gripMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.set(side * (gripCenterX - 0.068), barY, barZ);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.018), chromeMat);
    lever.position.set(side * (gripCenterX - 0.04), barY - 0.018, barZ + 0.036);
    lever.rotation.y = side * -0.18;
    bmx.add(grip, flange, lever);
  }

  // Bottom Bracket + Chainring + Rotating Crank Arms + Platform Pedals
  const crankPivot = new THREE.Group();
  crankPivot.position.copy(pBB);
  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 18), chromeMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.x = 0.045;
  crankPivot.add(chainring);

  const crankLen = 0.165;
  const crankArmL = new THREE.Mesh(new THREE.BoxGeometry(0.018, crankLen, 0.024), chromeMat);
  crankArmL.position.set(-0.072, -crankLen * 0.5, 0);
  const crankArmR = new THREE.Mesh(new THREE.BoxGeometry(0.018, crankLen, 0.024), chromeMat);
  crankArmR.position.set(0.072, crankLen * 0.5, 0);

  const pedalLAnchor = new THREE.Group();
  pedalLAnchor.position.set(-0.13, -crankLen, 0);
  const pedalL = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.02, 0.085), gripMat);
  pedalLAnchor.add(pedalL);

  const pedalRAnchor = new THREE.Group();
  pedalRAnchor.position.set(0.13, crankLen, 0);
  const pedalR = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.02, 0.085), gripMat);
  pedalRAnchor.add(pedalR);

  crankPivot.add(crankArmL, crankArmR, pedalLAnchor, pedalRAnchor);
  bmx.add(crankPivot);

  // Chain lines linking chainring to rear cog
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.45, metalness: 0.8 });
  bmx.add(
    makeTubeSegment(new THREE.Vector3(0.045, pBB.y + 0.072, pBB.z), new THREE.Vector3(0.045, wheelR + 0.036, pRearAxle.z), 0.006, chainMat),
    makeTubeSegment(new THREE.Vector3(0.045, pBB.y - 0.072, pBB.z), new THREE.Vector3(0.045, wheelR - 0.036, pRearAxle.z), 0.006, chainMat)
  );

  // Progressive bulk thermoses strapped neatly to BMX front stem bag
  const bagMat = createFabricPBRMaterial({ color: 0x262a2e, pattern: 'canvas', roughness: 0.85 });
  const stemBag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.14), bagMat);
  stemBag.position.set(0, 0.86, 0.48);
  const thermosMeshes: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const tGrp = new THREE.Group();
    const tBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.2, 14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.72, roughness: 0.26 })
    );
    const tCap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.038, 14), gripMat);
    tCap.position.y = 0.11;
    tGrp.add(tBody, tCap);
    tGrp.position.set((i - 1) * 0.068, 0.94, 0.47);
    tGrp.visible = false;
    bmx.add(tGrp);
    thermosMeshes.push(tGrp);
  }
  bmx.add(stemBag, frontWheel, rearWheel);

  // === SEAT SKINNY LATTE ON BMX SADDLE & LOCK HANDS + FEET VIA EXACT 2-BONE IK ===
  parts.hips.position.set(0, 0.91, -0.25);
  parts.torso.rotation.x = 0.28; // Athletic forward BMX lean toward bars
  parts.head.rotation.x = -0.22; // Keep head level looking straight ahead

  // Exact handlebar grip targets in `parts.root` local space
  const gripTargetL = new THREE.Vector3(-gripCenterX, barY + 0.008, barZ);
  const gripTargetR = new THREE.Vector3(gripCenterX, barY + 0.008, barZ);
  const armPoleL = new THREE.Vector3(-0.35, -0.88, -0.22);
  const armPoleR = new THREE.Vector3(0.35, -0.88, -0.22);
  const legPoleL = new THREE.Vector3(-0.24, 0.28, 1.0);
  const legPoleR = new THREE.Vector3(0.24, 0.28, 1.0);
  const pedalTargetL = new THREE.Vector3();
  const pedalTargetR = new THREE.Vector3();

  const upperArmLen = 0.258 * heightScale;
  const lowerArmLen = 0.29 * heightScale;
  const upperLegLen = 0.42 * heightScale;
  const lowerLegLen = 0.455 * heightScale;

  // Curl fingers tightly around BMX handlebar grips
  parts.handL.rotation.set(0.38, 0, 0);
  parts.handR.rotation.set(0.38, 0, 0);

  const solveRiderIK = (crankAngle: number) => {
    crankPivot.rotation.x = crankAngle;
    pedalLAnchor.rotation.x = -crankAngle;
    pedalRAnchor.rotation.x = -crankAngle;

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

    const sinA = Math.sin(crankAngle);
    const cosA = Math.cos(crankAngle);
    pedalTargetL.set(-0.13, pBB.y - cosA * crankLen + 0.025, pBB.z - sinA * crankLen);
    pedalTargetR.set(0.13, pBB.y + cosA * crankLen + 0.025, pBB.z + sinA * crankLen);

    poseTwoBoneLimb({
      root: parts.root,
      upperJoint: parts.legL,
      lowerJoint: parts.shinL,
      upperLen: upperLegLen,
      lowerLen: lowerLegLen,
      targetInRoot: pedalTargetL,
      poleInParent: legPoleL,
      bendSign: 1,
    });
    poseTwoBoneLimb({
      root: parts.root,
      upperJoint: parts.legR,
      lowerJoint: parts.shinR,
      upperLen: upperLegLen,
      lowerLen: lowerLegLen,
      targetInRoot: pedalTargetR,
      poleInParent: legPoleR,
      bendSign: 1,
    });
  };

  group.add(bmx, parts.root);
  solveRiderIK(0.45);

  let speed = 0;
  let crankAngle = 0.45;
  let rideState: RunnerRideState = 'window_idle';
  let handoffTimer = 0;

  return {
    group,
    setRidingSpeed(s) {
      speed = s;
    },
    setRideState(state) {
      rideState = state;
      speed = state === 'arriving' ? 1.55 : state === 'departing' ? 2.4 : 0;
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
      const wheelSpin = speed * dt * 5.2;
      frontWheel.rotation.x += wheelSpin;
      rearWheel.rotation.x += wheelSpin;

      if (Math.abs(speed) > 0.02) {
        crankAngle += speed * dt * 4.4;
      }

      if (handoffTimer > 0) {
        handoffTimer = Math.max(0, handoffTimer - dt);
      }
      const nod = handoffTimer > 0 ? Math.sin((handoffTimer / 0.52) * Math.PI) * 0.22 : 0;
      const idleLook = rideState === 'window_idle' ? Math.sin(elapsed * 2.1) * 0.14 : 0;

      parts.hips.position.y = 0.91 + Math.sin(elapsed * 4.5) * 0.008;
      parts.torso.rotation.x = 0.28 + Math.sin(elapsed * 2.6) * 0.022 + nod * 0.35;
      parts.head.rotation.x = -0.22 + nod;
      parts.head.rotation.y = idleLook;
      solveRiderIK(crankAngle);
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
