import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';
import { createProceduralFaceTexture, createSculptedHead, weldTubeSeamNormals } from './characterUtils';

export const WALTER_PALETTE = {
  hazmatYellow: 0xd4af37,
  oliveTwill: 0x4a5d23,
  nitrileBlue: 0x29b6f6,
  skinHex: '#E0B490',
  skinColor: 0xe0b490,
  goateeHex: '#5A3E2B',
  porkpieBlack: 0x141414,
};

export type WalterActionGesture =
  | 'idle'
  | 'grind'
  | 'boil'
  | 'steam'
  | 'pipette'
  | 'edible'
  | 'serve'
  | 'dump';

export interface WalterFirstPersonRig {
  group: THREE.Group;
  setOutfit: (mode: 'hazmat' | 'olive') => void;
  setHoveredStation: (ndcX: number, ndcY: number, active: boolean) => void;
  setWalkMotion: (speedNorm: number, bobPhase: number) => void;
  triggerAction: (gesture: WalterActionGesture) => void;
  triggerGloveSnap: (onImpact?: () => void) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

interface ArmPose {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  curl: number;
}

export function createWalterFirstPersonRig(): WalterFirstPersonRig {
  const group = new THREE.Group();
  group.name = 'WalterFirstPersonArms';

  const hazmatMat = createFabricPBRMaterial({
    color: WALTER_PALETTE.hazmatYellow,
    pattern: 'tyvek',
    repeatX: 2,
    repeatY: 3,
    roughness: 0.62,
  });
  const oliveMat = createFabricPBRMaterial({
    color: WALTER_PALETTE.oliveTwill,
    pattern: 'cotton',
    repeatX: 3,
    repeatY: 3,
    roughness: 0.84,
  });

  const gloveMat = new THREE.MeshPhysicalMaterial({
    color: WALTER_PALETTE.nitrileBlue,
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
    sheen: 0.3,
    sheenColor: new THREE.Color(0x9ce3ff),
  });
  const cuffElasticMat = new THREE.MeshStandardMaterial({
    color: 0x1e88c9,
    roughness: 0.45,
    metalness: 0.08,
  });

  const sleeveMeshes: THREE.Mesh[] = [];

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    const fingerPivots: THREE.Group[] = [];

    // Tapered wrinkled forearm sleeve via LatheGeometry
    const sleevePts = [
      new THREE.Vector2(0.044, 0.0),
      new THREE.Vector2(0.052, 0.04),
      new THREE.Vector2(0.049, 0.09),
      new THREE.Vector2(0.058, 0.16),
      new THREE.Vector2(0.055, 0.23),
      new THREE.Vector2(0.065, 0.34),
    ];
    const sleeveGeo = weldTubeSeamNormals(new THREE.LatheGeometry(sleevePts, 18));
    const sleeve = new THREE.Mesh(sleeveGeo, hazmatMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.z = 0.0;
    sleeveMeshes.push(sleeve);

    // Elastic sleeve gather ring + nitrile glove rolled bead cuff
    const gather = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0085, 8, 18), hazmatMat);
    gather.position.z = 0.006;
    sleeveMeshes.push(gather);

    const cuffBead = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0065, 8, 18), cuffElasticMat);
    cuffBead.position.z = -0.012;

    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.044, 0.042, 14), gloveMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.z = -0.025;

    // Sculpted ergonomic palm with dorsal knuckle ridge
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.034, 0.088), gloveMat);
    palm.position.set(0, 0, -0.072);

    const knuckleBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.058, 6, 12), gloveMat);
    knuckleBar.rotation.z = Math.PI / 2;
    knuckleBar.position.set(0, 0.005, -0.112);

    // Articulated 2-phalanx thumb
    const thumbBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.032, 6, 10), gloveMat);
    thumbBase.position.set(-side * 0.042, 0.002, -0.074);
    thumbBase.rotation.set(Math.PI / 2.2, 0, side * 0.55);

    const thumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.024, 6, 10), gloveMat);
    thumbTip.position.set(-side * 0.056, -0.002, -0.104);
    thumbTip.rotation.set(Math.PI / 2.1, 0, side * 0.22);

    arm.add(sleeve, gather, cuffBead, wrist, palm, knuckleBar, thumbBase, thumbTip);

    // 4 articulated multi-segment curled fingers (proximal + distal inside curl pivot)
    const lengths = [0.034, 0.04, 0.036, 0.028];
    for (let f = 0; f < 4; f++) {
      const fx = -0.026 + f * 0.0175;
      const pivot = new THREE.Group();
      pivot.position.set(fx, 0.003, -0.114);

      const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, lengths[f], 6, 10), gloveMat);
      prox.rotation.x = Math.PI / 2.08;
      prox.position.set(0, -0.001, -0.018);

      const dist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, lengths[f] * 0.72, 6, 10), gloveMat);
      dist.rotation.x = Math.PI / 1.75;
      dist.position.set(0, -0.013, -0.048 - (f === 1 ? 0.004 : 0));

      pivot.add(prox, dist);
      fingerPivots.push(pivot);
      arm.add(pivot);
    }

    arm.position.set(side * 0.31, -0.27, -0.44);
    arm.rotation.set(0.14, -side * 0.24, side * 0.08);
    return { arm, fingerPivots };
  };

  const left = makeArm(-1);
  const right = makeArm(1);
  const leftArm = left.arm;
  const rightArm = right.arm;
  group.add(leftArm, rightArm);

  let targetX = 0;
  let targetY = 0;
  let hoverActive = false;
  let walkSpeed = 0;
  let walkPhase = 0;
  let snapTimer = -1;
  let snapCallback: (() => void) | null = null;
  let snapImpactFired = false;

  let activeGesture: WalterActionGesture = 'idle';
  let gestureTime = 0;
  let gestureDuration = 0;

  const gestureDurations: Record<WalterActionGesture, number> = {
    idle: 0,
    grind: 0.62,
    boil: 0.68,
    steam: 0.74,
    pipette: 0.7,
    edible: 0.56,
    serve: 0.68,
    dump: 0.48,
  };

  const applyArmLerp = (
    rig: { arm: THREE.Group; fingerPivots: THREE.Group[] },
    target: ArmPose,
    k: number
  ) => {
    rig.arm.position.x += (target.x - rig.arm.position.x) * k;
    rig.arm.position.y += (target.y - rig.arm.position.y) * k;
    rig.arm.position.z += (target.z - rig.arm.position.z) * k;
    rig.arm.rotation.x += (target.rx - rig.arm.rotation.x) * k;
    rig.arm.rotation.y += (target.ry - rig.arm.rotation.y) * k;
    rig.arm.rotation.z += (target.rz - rig.arm.rotation.z) * k;
    for (let f = 0; f < rig.fingerPivots.length; f++) {
      const fCurl = target.curl * (1 + f * 0.06);
      rig.fingerPivots[f].rotation.x += (fCurl - rig.fingerPivots[f].rotation.x) * k;
    }
  };

  return {
    group,
    setOutfit(mode) {
      const mat = mode === 'hazmat' ? hazmatMat : oliveMat;
      for (const m of sleeveMeshes) {
        m.material = mat;
      }
    },
    setHoveredStation(ndcX, ndcY, active) {
      targetX = Math.max(-1, Math.min(1, ndcX));
      targetY = Math.max(-1, Math.min(1, ndcY));
      hoverActive = active;
    },
    setWalkMotion(speedNorm, bobPhase) {
      walkSpeed = Math.max(0, Math.min(1, speedNorm));
      walkPhase = bobPhase;
    },
    triggerAction(gesture) {
      if (gesture === 'idle') return;
      activeGesture = gesture;
      gestureTime = 0;
      gestureDuration = gestureDurations[gesture];
    },
    triggerGloveSnap(onImpact) {
      snapTimer = 0;
      snapImpactFired = false;
      snapCallback = onImpact ?? null;
    },
    update(dt, elapsed) {
      const breath = Math.sin(elapsed * 2.1) * 0.006;
      const walkBobY = Math.abs(Math.sin(walkPhase)) * 0.016 * walkSpeed;
      const walkSwayX = Math.cos(walkPhase) * 0.014 * walkSpeed;
      const walkSwingZ = Math.sin(walkPhase) * 0.022 * walkSpeed;

      const aimX = hoverActive ? targetX * 0.075 : 0;
      const aimY = hoverActive ? targetY * 0.048 : 0;
      const reachZ = hoverActive ? -0.045 : 0;

      // Baseline resting/walking pose (framed cleanly above the bottom bench HUD dock)
      const lTarget: ArmPose = {
        x: -0.3 + aimX * 0.42 + walkSwayX,
        y: -0.225 + breath + aimY * 0.35 - walkBobY,
        z: -0.44 + reachZ * 0.45 + walkSwingZ,
        rx: 0.14 + aimY * 0.65,
        ry: 0.24 - aimX * 0.35,
        rz: -0.08 - walkSwayX * 1.4,
        curl: -0.14,
      };
      const rTarget: ArmPose = {
        x: 0.3 + aimX * 0.72 + walkSwayX,
        y: -0.225 - breath * 0.8 + aimY * 0.55 - walkBobY * 0.9,
        z: -0.44 + reachZ - walkSwingZ,
        rx: 0.14 + aimY * 0.85,
        ry: -0.24 - aimX * 0.45,
        rz: 0.08 - walkSwayX * 1.4,
        curl: -0.16,
      };

      if (snapTimer >= 0) {
        snapTimer += dt;
        if (snapTimer < 0.22) {
          const p = snapTimer / 0.22;
          lTarget.x = THREE.MathUtils.lerp(-0.3, -0.09, p);
          lTarget.y = -0.16;
          lTarget.z = -0.42;
          lTarget.rz = -0.38;
          rTarget.x = THREE.MathUtils.lerp(0.3, 0.12, p);
          rTarget.y = -0.15 + p * 0.06;
          rTarget.z = -0.41;
          rTarget.curl = -0.58;
        } else if (snapTimer < 0.36) {
          if (!snapImpactFired) {
            snapImpactFired = true;
            snapCallback?.();
          }
          lTarget.x = -0.11;
          lTarget.y = -0.16;
          rTarget.x = 0.23;
          rTarget.y = -0.11;
          rTarget.rz = 0.34;
          rTarget.curl = -0.05;
        } else if (snapTimer < 0.62) {
          const p = (snapTimer - 0.36) / 0.26;
          lTarget.x = THREE.MathUtils.lerp(-0.11, -0.3, p);
          rTarget.x = THREE.MathUtils.lerp(0.23, 0.3, p);
          rTarget.y = THREE.MathUtils.lerp(-0.11, -0.225, p);
        } else {
          snapTimer = -1;
        }
        applyArmLerp(left, lTarget, 1 - Math.exp(-18 * dt));
        applyArmLerp(right, rTarget, 1 - Math.exp(-18 * dt));
        return;
      }

      if (activeGesture !== 'idle') {
        gestureTime += dt;
        const t = Math.min(1, gestureTime / Math.max(0.01, gestureDuration));
        const arc = Math.sin(t * Math.PI);

        if (activeGesture === 'grind') {
          // Two-hand barista tamp & portafilter twist raised clearly into foreground
          const press = Math.sin(t * Math.PI * 2) * 0.5 + 0.5;
          lTarget.x = -0.18 - arc * 0.05;
          lTarget.y = -0.11 + arc * 0.06 - press * 0.04;
          lTarget.z = -0.52 - arc * 0.06;
          lTarget.rx = 0.28 + press * 0.22;
          lTarget.rz = -0.26;
          lTarget.curl = -0.68;

          rTarget.x = 0.14 - arc * 0.1;
          rTarget.y = -0.09 + arc * 0.07 - press * 0.05;
          rTarget.z = -0.54 - arc * 0.05;
          rTarget.rx = 0.34 + press * 0.18;
          rTarget.ry = -0.45 + Math.sin(t * Math.PI * 3) * 0.25;
          rTarget.curl = -0.74;
        } else if (activeGesture === 'boil') {
          // Left hand dials Bunsen valve smoothly while right hand hovers watchfully over flask
          lTarget.x = -0.16;
          lTarget.y = -0.11 + arc * 0.06;
          lTarget.z = -0.56;
          lTarget.rx = 0.22;
          lTarget.rz = -0.3 + Math.sin(t * Math.PI * 4) * 0.35;
          lTarget.curl = -0.55;

          rTarget.x = 0.16;
          rTarget.y = -0.09 + arc * 0.08;
          rTarget.z = -0.52;
          rTarget.rx = 0.18;
          rTarget.ry = -0.32;
          rTarget.curl = -0.18;
        } else if (activeGesture === 'steam') {
          // Right hand swirls milk pitcher; left hand opens steam wand
          const swirl = t * Math.PI * 4;
          lTarget.x = -0.17;
          lTarget.y = -0.1 + arc * 0.06;
          lTarget.z = -0.52;
          lTarget.rz = -0.42;
          lTarget.curl = -0.58;

          rTarget.x = 0.16 + Math.cos(swirl) * 0.045 * arc;
          rTarget.y = -0.1 + Math.sin(swirl) * 0.035 * arc + arc * 0.05;
          rTarget.z = -0.55;
          rTarget.rx = 0.32;
          rTarget.rz = 0.42 * arc;
          rTarget.curl = -0.66;
        } else if (activeGesture === 'pipette') {
          // Right hand raises precision dropper & pinches 2 crisp drops
          const dropPulse = Math.sin(t * Math.PI * 4) > 0.2 ? 1 : 0;
          lTarget.x = -0.2;
          lTarget.y = -0.15 + arc * 0.04;
          lTarget.z = -0.5;
          lTarget.curl = -0.42;

          rTarget.x = 0.12;
          rTarget.y = -0.05 + arc * 0.1 - dropPulse * 0.018;
          rTarget.z = -0.56;
          rTarget.rx = -0.16 - dropPulse * 0.14;
          rTarget.ry = -0.36;
          rTarget.rz = 0.28;
          rTarget.curl = -0.45 - dropPulse * 0.32;
        } else if (activeGesture === 'edible') {
          // Right hand reaches to pastry case and slides snack onto tray
          rTarget.x = 0.22 - arc * 0.14;
          rTarget.y = -0.12 + arc * 0.06;
          rTarget.z = -0.56 - arc * 0.05;
          rTarget.rx = 0.25;
          rTarget.ry = -0.18;
          rTarget.curl = -0.56;
        } else if (activeGesture === 'serve') {
          // Both hands lift & push the finished cup confidently forward to the serving window
          lTarget.x = -0.14;
          lTarget.y = -0.09 + arc * 0.09;
          lTarget.z = -0.52 - arc * 0.14;
          lTarget.rx = 0.04 + arc * 0.16;
          lTarget.ry = 0.42;
          lTarget.curl = -0.52;

          rTarget.x = 0.14;
          rTarget.y = -0.09 + arc * 0.09;
          rTarget.z = -0.52 - arc * 0.14;
          rTarget.rx = 0.04 + arc * 0.16;
          rTarget.ry = -0.42;
          rTarget.curl = -0.52;
        } else if (activeGesture === 'dump') {
          // Quick flick/pour toss to dump ruined batch
          rTarget.x = 0.24 + arc * 0.08;
          rTarget.y = -0.14 + arc * 0.06;
          rTarget.z = -0.48;
          rTarget.rz = 0.95 * arc;
          rTarget.curl = -0.62;
        }

        if (gestureTime >= gestureDuration) {
          activeGesture = 'idle';
          gestureTime = 0;
        }
        applyArmLerp(left, lTarget, 1 - Math.exp(-15 * dt));
        applyArmLerp(right, rTarget, 1 - Math.exp(-15 * dt));
        return;
      }

      const k = 1 - Math.exp(-9.5 * dt);
      applyArmLerp(left, lTarget, k);
      applyArmLerp(right, rTarget, k);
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
    cheekLines: true,
  });
  const head = createSculptedHead(faceTex, WALTER_PALETTE.skinColor);
  head.position.y = 0.24;

  // Wireframe glasses with lenses and temple arms
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.22, metalness: 0.92 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8f4f8,
    roughness: 0.08,
    transmission: 0.72,
    transparent: true,
    opacity: 0.32,
  });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0028, 8, 18), wireMat);
    rim.position.set(side * 0.036, 0.012, 0.106);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), lensMat);
    lens.position.set(side * 0.036, 0.012, 0.106);
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.003, 0.095), wireMat);
    temple.position.set(side * 0.064, 0.014, 0.056);
    head.add(rim, lens, temple);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.0035, 0.0035), wireMat);
  bridge.position.set(0, 0.015, 0.107);
  head.add(bridge);

  // Toggleable Part 2 black porkpie hat with silk ribbon band
  const hatGroup = new THREE.Group();
  const hatMat = createFabricPBRMaterial({ color: WALTER_PALETTE.porkpieBlack, pattern: 'canvas', roughness: 0.88 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.45 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.013, 24), hatMat);
  brim.position.y = 0.096;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.122, 0.082, 24), hatMat);
  crown.position.y = 0.136;
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.121, 0.123, 0.022, 24), ribbonMat);
  ribbon.position.y = 0.108;
  hatGroup.add(brim, crown, ribbon);
  hatGroup.visible = false;
  head.add(hatGroup);

  const shoulders = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.19, 0.19, 18),
    createFabricPBRMaterial({ color: WALTER_PALETTE.oliveTwill, pattern: 'cotton', repeatX: 2, repeatY: 2 })
  );
  shoulders.scale.set(1.12, 1, 0.72);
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
