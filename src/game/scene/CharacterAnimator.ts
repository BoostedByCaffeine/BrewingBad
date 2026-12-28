import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';
import { createFabricPBRMaterial } from '../core/ProceduralPBRFactory';
import {
  applyFacialExpression,
  createBaseHumanoidRig,
  updateHeadLookAt,
  updateRigBlinkingAndBreath,
  type FacialExpression,
  type HumanoidRigParts,
} from '../assets/characters/characterUtils';
import type { WardrobePalette } from '../data/NPCWardrobeConfig';

export interface AnimatedGenericCustomer {
  group: THREE.Group;
  setWalking: (walking: boolean) => void;
  setWithdrawalJitter: (intensity: number) => void;
  setLookTarget?: (worldPos: THREE.Vector3 | null) => void;
  setCarryingCup?: (carrying: boolean) => void;
  setExpression?: (expression: FacialExpression) => void;
  triggerAngryRecoil?: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function buildTakeawayCoffeeCup(): THREE.Group {
  const cup = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.028, 0.095, 14),
    new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.44 })
  );
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.031, 0.038, 14),
    new THREE.MeshStandardMaterial({ color: 0x0b5d34, roughness: 0.72 })
  );
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.012, 14),
    new THREE.MeshStandardMaterial({ color: 0x1e2428, roughness: 0.48 })
  );
  lid.position.y = 0.052;
  cup.add(body, sleeve, lid);
  cup.position.set(0, -0.04, 0.035);
  cup.rotation.x = Math.PI * 0.48;
  cup.visible = false;
  return cup;
}

function makeContouredTorsoShell(
  s: number,
  bulk: number,
  radialOffset: number,
  phiStart: number,
  phiLength: number,
  mat: THREE.Material
): THREE.Mesh {
  const pts = [
    new THREE.Vector2((0.145 + radialOffset) * bulk, 0.025 * s),
    new THREE.Vector2((0.156 + radialOffset) * bulk, 0.13 * s),
    new THREE.Vector2((0.172 + radialOffset) * bulk, 0.27 * s),
    new THREE.Vector2((0.184 + radialOffset) * bulk, 0.42 * s),
    new THREE.Vector2((0.158 + radialOffset) * bulk, 0.485 * s),
  ];
  const geo = new THREE.LatheGeometry(pts, 16, phiStart, phiLength);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(1.13, 1, 0.72);
  mesh.castShadow = true;
  return mesh;
}

function addLayeredOutfit(parts: HumanoidRigParts, palette: WardrobePalette): void {
  const s = palette.heightScale;
  const bulk = palette.torsoBulk;
  const outerMat = createFabricPBRMaterial({
    color: palette.outerColor,
    pattern: palette.outfitStyle === 'denim_vest' ? 'denim' : palette.outfitStyle === 'work_jacket' ? 'canvas' : 'fleece',
    repeatX: 3,
    repeatY: 3,
  });
  const innerTeeMat = createFabricPBRMaterial({
    color: 0xe6e1d5,
    pattern: 'cotton',
    repeatX: 2,
    repeatY: 2,
  });
  const metalSnapMat = new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.3, metalness: 0.85 });

  if (palette.outfitStyle === 'flannel_open' || palette.outfitStyle === 'work_jacket') {
    // Contoured inner tee layer cleanly offset +0.007m outside base torso (zero z-fighting)
    const teeArc = makeContouredTorsoShell(s, bulk, 0.007, -0.42, 0.84, innerTeeMat);
    parts.torso.add(teeArc);

    const lapelMat = palette.outfitStyle === 'work_jacket'
      ? outerMat
      : createFabricPBRMaterial({
          color: palette.shirt,
          accentColor: palette.shirtAccent,
          pattern: 'flannel',
          repeatX: 3,
          repeatY: 3,
        });

    // Contoured open jacket shell wrapping seamlessly around back & sides (+0.015m clearance)
    const jacketShell = makeContouredTorsoShell(s, bulk, 0.015, 0.34, Math.PI * 2 - 0.68, lapelMat);
    parts.torso.add(jacketShell);

    for (const side of [-1, 1]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.014), lapelMat);
      pocket.position.set(side * 0.125 * bulk, 0.33 * s, 0.132 * bulk);
      pocket.rotation.y = side * 0.42;

      const button = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.007, 8), metalSnapMat);
      button.rotation.x = Math.PI / 2;
      button.position.set(side * 0.125 * bulk, 0.35 * s, 0.142 * bulk);

      const collarWing = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.044, 0.024), lapelMat);
      collarWing.position.set(side * 0.068, 0.495 * s, 0.095);
      collarWing.rotation.set(0.28, side * 0.36, side * -0.2);

      parts.torso.add(pocket, button, collarWing);
    }
  } else if (palette.outfitStyle === 'denim_vest') {
    // Contoured sleeveless denim/utility vest matching exact ribcage profile (+0.014m)
    const vestShell = makeContouredTorsoShell(s, bulk, 0.014, 0.3, Math.PI * 2 - 0.6, outerMat);
    parts.torso.add(vestShell);

    for (const side of [-1, 1]) {
      for (let b = 0; b < 3; b++) {
        const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 8), metalSnapMat);
        snap.rotation.x = Math.PI / 2;
        snap.position.set(side * 0.068 * bulk, (0.14 + b * 0.11) * s, 0.145 * bulk);
        parts.torso.add(snap);
      }
    }
  } else if (palette.outfitStyle === 'hoodie') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 10), outerMat);
    hood.scale.set(1.18, 0.56, 0.84);
    hood.position.set(0, 0.46 * s, -0.112);
    const pocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188 * bulk, 0.178 * bulk, 0.125, 14, 1, false, -0.68, 1.36),
      outerMat
    );
    pocket.scale.set(1.14, 1, 0.74);
    pocket.position.set(0, 0.11 * s, 0.01);
    parts.torso.add(hood, pocket);
  } else {
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.16, 0.015), outerMat);
    placket.position.set(0, 0.4 * s, 0.146 * bulk);
    parts.torso.add(placket);
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 8), metalSnapMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, (0.35 + b * 0.045) * s, 0.156 * bulk);
      parts.torso.add(btn);
    }
  }

  // Optional desert commuter/hiker backpack
  if (palette.hasBackpack) {
    const packMat = createFabricPBRMaterial({ color: 0x4f5644, pattern: 'canvas', repeatX: 2, repeatY: 2 });
    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.14), packMat);
    packBody.position.set(0, 0.28 * s, -0.18 * bulk);
    packBody.castShadow = true;
    const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.06), packMat);
    packPocket.position.set(0, 0.19 * s, -0.26 * bulk);
    parts.torso.add(packBody, packPocket);

    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.42 * s, 0.025), packMat);
      strap.position.set(side * 0.135 * bulk, 0.3 * s, 0.125 * bulk);
      parts.torso.add(strap);
    }
  }
}

function addHeadwearAndEyewear(parts: HumanoidRigParts, palette: WardrobePalette): void {
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.84 });
  const hairHighlightMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.hair).lerp(new THREE.Color(0xffffff), 0.12),
    roughness: 0.78,
  });

  // Realistic base hair cap + sculpted temple sideburns so hats never sit on a bald orb
  const napeHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  napeHair.scale.set(0.98, 1.06, 1.02);
  napeHair.position.set(0, 0.032, -0.012);
  parts.head.add(napeHair);

  for (const side of [-1, 1]) {
    const templeLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.042, 4, 8), hairMat);
    templeLock.position.set(side * 0.095, 0.025, 0.016);
    templeLock.rotation.z = side * 0.16;
    templeLock.rotation.x = 0.14;
    parts.head.add(templeLock);
  }

  if (palette.headwear === 'desert_hat') {
    const feltMat = createFabricPBRMaterial({
      color: palette.hatColor ?? 0x5c4738,
      pattern: 'canvas',
      roughness: 0.9,
    });
    const bandMat = createFabricPBRMaterial({ color: 0x261810, pattern: 'leather' });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.014, 24), feltMat);
    brim.scale.set(0.95, 1, 1.12);
    brim.position.y = 0.072;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.122, 0.098, 20), feltMat);
    crown.position.y = 0.12;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.124, 0.02, 20), bandMat);
    band.position.y = 0.086;
    parts.head.add(brim, crown, band);
  } else if (palette.headwear === 'trucker_cap') {
    const capMat = createFabricPBRMaterial({ color: palette.hatColor ?? 0x8c2f23, pattern: 'canvas' });
    const meshMat = createFabricPBRMaterial({ color: 0xe6e1d5, pattern: 'jersey_mesh' });
    const frontPanel = new THREE.Mesh(
      new THREE.SphereGeometry(0.122, 18, 12, -Math.PI * 0.1, Math.PI * 1.2, 0, Math.PI * 0.54),
      capMat
    );
    frontPanel.rotation.y = -Math.PI * 0.5;
    frontPanel.position.y = 0.044;
    const backMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 18, 12, Math.PI * 0.9, Math.PI * 1.2, 0, Math.PI * 0.54),
      meshMat
    );
    backMesh.rotation.y = -Math.PI * 0.5;
    backMesh.position.y = 0.044;
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.012, 16, 1, false, -0.9, 1.8), capMat);
    visor.position.set(0, 0.052, 0.068);
    visor.rotation.x = 0.08;
    parts.head.add(frontPanel, backMesh, visor);
  } else if (palette.headwear === 'beanie') {
    const knitMat = createFabricPBRMaterial({
      color: palette.hatColor ?? 0x363a40,
      pattern: 'ribbed',
      repeatX: 6,
      repeatY: 3,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.124, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), knitMat);
    dome.position.set(0, 0.036, -0.01);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.022, 8, 20), knitMat);
    cuff.rotation.x = Math.PI / 2 - 0.16;
    cuff.position.set(0, 0.046, -0.008);
    parts.head.add(dome, cuff);
  } else if (palette.headwear === 'bandana') {
    const bandMat = createFabricPBRMaterial({ color: palette.hatColor ?? 0x9e2a2b, pattern: 'cotton' });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.02, 8, 20), bandMat);
    wrap.rotation.x = Math.PI / 2 - 0.1;
    wrap.position.set(0, 0.056, -0.005);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), bandMat);
    knot.position.set(0, 0.042, -0.122);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.075, 6), bandMat);
    tail.rotation.x = Math.PI - 0.2;
    tail.position.set(0.012, 0.005, -0.135);
    parts.head.add(wrap, knot, tail);
  } else if (palette.headwear === 'hair_ponytail') {
    const swoop = new THREE.Mesh(new THREE.SphereGeometry(0.124, 16, 12), hairMat);
    swoop.scale.set(1.03, 0.94, 1.08);
    swoop.position.set(0, 0.042, -0.016);
    // Framing front side-bangs + elastic hair band + tiered cascading ponytail
    for (const side of [-1, 1]) {
      const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.068, 5, 8), hairHighlightMat);
      bang.position.set(side * 0.078, 0.038, 0.056);
      bang.rotation.set(0.24, side * 0.25, side * -0.22);
      parts.head.add(bang);
    }
    const hairTie = new THREE.Mesh(
      new THREE.TorusGeometry(0.034, 0.008, 6, 12),
      new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.65 })
    );
    hairTie.position.set(0, 0.02, -0.125);
    const tailTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.095, 6, 10), hairMat);
    tailTop.position.set(0, -0.025, -0.145);
    tailTop.rotation.x = 0.34;
    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.09, 10), hairHighlightMat);
    tailTip.rotation.x = Math.PI + 0.16;
    tailTip.position.set(0, -0.105, -0.162);
    parts.head.add(swoop, hairTie, tailTop, tailTip);
  } else {
    // Sculpted multi-tuft side-parted haircut with textured front wave & crown volume
    const crownWave = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.085, 6, 10), hairMat);
    crownWave.rotation.z = Math.PI / 2 - 0.18;
    crownWave.position.set(-0.01, 0.106, 0.015);
    const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 10), hairHighlightMat);
    quiff.scale.set(1.28, 0.56, 1.12);
    quiff.position.set(0.018, 0.108, 0.044);
    const sideSweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.065, 5, 8), hairMat);
    sideSweep.position.set(-0.068, 0.084, 0.032);
    sideSweep.rotation.set(0.2, 0.2, 0.55);
    const napeTaper = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 10), hairMat);
    napeTaper.scale.set(0.95, 0.72, 0.75);
    napeTaper.position.set(0, -0.01, -0.062);
    parts.head.add(crownWave, quiff, sideSweep, napeTaper);
  }

  // Eyewear (Aviator shades or eyeglasses)
  if (palette.eyewear === 'aviators') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xc2a355, roughness: 0.2, metalness: 0.92 });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x111820,
      roughness: 0.08,
      metalness: 0.4,
      clearcoat: 0.95,
    });
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.029, 14), lensMat);
      lens.scale.set(1.12, 0.88, 1);
      lens.position.set(side * 0.036, 0.012, 0.112);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0028, 6, 16), frameMat);
      rim.scale.set(1.12, 0.88, 1);
      rim.position.set(side * 0.036, 0.012, 0.112);
      parts.head.add(lens, rim);
    }
    const browBar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.004, 0.004), frameMat);
    browBar.position.set(0, 0.03, 0.113);
    parts.head.add(browBar);
  } else if (palette.eyewear === 'glasses') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.35, metalness: 0.25 });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0035, 6, 16), frameMat);
      rim.position.set(side * 0.035, 0.014, 0.11);
      parts.head.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.004), frameMat);
    bridge.position.set(0, 0.016, 0.11);
    parts.head.add(bridge);
  }
}

export function createGenericCustomerRig(palette: WardrobePalette): AnimatedGenericCustomer {
  const skinHex = `#${palette.skin.toString(16).padStart(6, '0')}`;
  const hairHex = `#${palette.hair.toString(16).padStart(6, '0')}`;

  const parts = createBaseHumanoidRig({
    skinHex,
    skinColor: palette.skin,
    shirtColor: palette.shirt,
    shirtAccentColor: palette.shirtAccent,
    shirtPattern: palette.shirtPattern,
    pantsColor: palette.pants,
    pantsPattern: 'denim',
    shoeColor: palette.shoeColor,
    isBoot: palette.isBoot,
    rolledSleeves: palette.outfitStyle === 'henley' || palette.outfitStyle === 'flannel_open',
    eyeHex: palette.eyeHex,
    browHex: hairHex,
    stubbleAlpha: palette.facialHair === 'stubble' ? 0.16 : 0,
    mustacheHex: palette.facialHair === 'mustache' ? hairHex : null,
    goateeHex: palette.facialHair === 'goatee' ? hairHex : null,
    tiredEyes: palette.id.includes('fiend'),
    heightScale: palette.heightScale,
    torsoBulk: palette.torsoBulk,
  });

  addLayeredOutfit(parts, palette);
  addHeadwearAndEyewear(parts, palette);

  // Periodic-green sleeved takeaway coffee cup attached to right hand (visible once served!)
  const takeawayCup = buildTakeawayCoffeeCup();
  parts.handR.add(takeawayCup);

  let walking = false;
  let jitter = 0;
  let carryingCup = false;
  let expression: FacialExpression = 'neutral';
  let angryRecoilTimer = 0;
  let delightNodTimer = 0;
  const lookTargetPos = new THREE.Vector3();
  let hasLookTarget = false;

  return {
    group: parts.root,
    setWalking(w) {
      walking = w;
    },
    setWithdrawalJitter(intensity) {
      jitter = Math.max(0, Math.min(1, intensity));
    },
    setLookTarget(worldPos) {
      if (worldPos) {
        lookTargetPos.copy(worldPos);
        hasLookTarget = true;
      } else {
        hasLookTarget = false;
      }
    },
    setCarryingCup(carrying) {
      carryingCup = carrying;
      takeawayCup.visible = carrying;
      if (carrying) {
        expression = 'delighted';
        delightNodTimer = 0.72;
      }
    },
    setExpression(next) {
      expression = next;
    },
    triggerAngryRecoil() {
      angryRecoilTimer = 0.65;
      expression = 'disgusted';
    },
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(parts, dt, elapsed);
      applyFacialExpression(parts, expression, dt);

      if (angryRecoilTimer > 0) {
        angryRecoilTimer = Math.max(0, angryRecoilTimer - dt);
      }
      if (delightNodTimer > 0) {
        delightNodTimer = Math.max(0, delightNodTimer - dt);
      }

      if (walking) {
        const stride = Math.sin(elapsed * 8.4);
        const bounce = Math.abs(Math.cos(elapsed * 8.4)) * 0.03;
        parts.hips.position.y = 0.92 * palette.heightScale - bounce;
        parts.legL.rotation.x = stride * 0.44;
        parts.legR.rotation.x = -stride * 0.44;
        parts.shinL.rotation.x = Math.max(0, -stride) * 0.52;
        parts.shinR.rotation.x = Math.max(0, stride) * 0.52;
        parts.armL.rotation.x = -stride * 0.34;
        parts.forearmL.rotation.x = -0.28 - Math.max(0, stride) * 0.22;
        if (carryingCup) {
          // Hold served periodic-green coffee cup up steadily while walking off
          parts.armR.rotation.x = -0.58 + Math.sin(elapsed * 4.2) * 0.03;
          parts.forearmR.rotation.x = -0.96;
        } else {
          parts.armR.rotation.x = stride * 0.34;
          parts.forearmR.rotation.x = -0.28 - Math.max(0, -stride) * 0.22;
        }
        if (angryRecoilTimer > 0) {
          parts.head.rotation.y = Math.sin(angryRecoilTimer * 28) * 0.36;
          parts.head.rotation.x = -0.08;
        } else if (hasLookTarget && !carryingCup) {
          updateHeadLookAt(parts, lookTargetPos, dt, 0.48, 0.22);
        } else {
          parts.head.rotation.y *= 1 - Math.exp(-6 * dt);
          parts.head.rotation.x *= 1 - Math.exp(-6 * dt);
        }
      } else {
        parts.hips.position.y = 0.92 * palette.heightScale;
        parts.legL.rotation.x = 0;
        parts.legR.rotation.x = 0;
        parts.shinL.rotation.x = 0;
        parts.shinR.rotation.x = 0;

        const tremor = jitter > 0 ? Math.sin(elapsed * 36) * 0.042 * jitter : 0;
        const weightShift = Math.sin(elapsed * 0.85) * 0.018;
        parts.torso.rotation.z = tremor + weightShift;
        parts.head.rotation.z = -tremor * 1.25;
        if (angryRecoilTimer > 0) {
          parts.head.rotation.y = Math.sin(angryRecoilTimer * 28) * 0.38;
        } else if (delightNodTimer > 0) {
          parts.head.rotation.x = Math.sin(delightNodTimer * 18) * 0.16;
        } else if (hasLookTarget) {
          updateHeadLookAt(parts, lookTargetPos, dt, 0.62, 0.3);
        } else {
          parts.head.rotation.y = Math.sin(elapsed * 1.15) * 0.14;
        }
        parts.armL.rotation.x = -0.24 + tremor * 1.8;
        parts.armR.rotation.x = carryingCup ? -0.62 : -0.32 + Math.sin(elapsed * 1.9) * 0.05 - tremor * 1.8;
        parts.forearmL.rotation.x = -0.45 - jitter * 0.35;
        parts.forearmR.rotation.x = carryingCup ? -0.96 : -0.52 - jitter * 0.35;
      }
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}

/**
 * Rare Klasik 3D Easter Egg Couple: Jolz & Duminiki (upgraded to flagship PBR anatomy)
 */
export function createJolzAndDuminikiRig(): AnimatedGenericCustomer {
  const group = new THREE.Group();

  const jolz = createBaseHumanoidRig({
    skinHex: '#E6BD9C',
    skinColor: 0xe6bd9c,
    shirtColor: 0x1d4d4f,
    shirtPattern: 'cotton',
    pantsColor: 0x263238,
    pantsPattern: 'denim',
    shoeColor: 0x1a1c1e,
    rolledSleeves: true,
    eyeHex: '#3A5362',
    browHex: '#201A16',
    stubbleAlpha: 0.1,
    smirk: true,
    heightScale: 1.0,
    torsoBulk: 1.02,
  });
  jolz.root.position.x = -0.34;

  // Barista canvas apron accent on Jolz
  const apronMat = createFabricPBRMaterial({ color: 0x2d3a3a, pattern: 'canvas' });
  const jolzApron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.025), apronMat);
  jolzApron.position.set(0, 0.16, 0.142);
  jolz.torso.add(jolzApron);

  const duminiki = createBaseHumanoidRig({
    skinHex: '#ECC7AA',
    skinColor: 0xecc7aa,
    shirtColor: 0xc26d53,
    shirtPattern: 'fleece',
    pantsColor: 0x3b4252,
    pantsPattern: 'denim',
    shoeColor: 0x2e2824,
    eyeHex: '#5B4636',
    browHex: '#3A2618',
    smirk: true,
    heightScale: 0.93,
    torsoBulk: 0.88,
  });
  duminiki.root.position.x = 0.34;

  // Layered hair for Jolz & Duminiki
  const jolzHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.124, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.88 })
  );
  jolzHair.position.y = 0.036;
  const jolzQuiff = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.88 })
  );
  jolzQuiff.scale.set(1.3, 0.55, 1.1);
  jolzQuiff.position.set(0, 0.105, 0.04);
  jolz.head.add(jolzHair, jolzQuiff);

  const dumiHairMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.84 });
  const dumiCrown = new THREE.Mesh(new THREE.SphereGeometry(0.128, 18, 14), dumiHairMat);
  dumiCrown.scale.set(1.06, 1.08, 1.08);
  dumiCrown.position.set(0, 0.03, -0.02);
  const dumiBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.14, 8, 12), dumiHairMat);
  dumiBack.position.set(0, -0.06, -0.08);
  duminiki.head.add(dumiCrown, dumiBack);

  group.add(jolz.root, duminiki.root);

  const cupJ = buildTakeawayCoffeeCup();
  const cupD = buildTakeawayCoffeeCup();
  jolz.handR.add(cupJ);
  duminiki.handR.add(cupD);

  let walking = false;
  let carryingCup = false;
  let expression: FacialExpression = 'neutral';
  const lookTargetPos = new THREE.Vector3();
  let hasLookTarget = false;

  return {
    group,
    setWalking(w) {
      walking = w;
    },
    setWithdrawalJitter() {
      // Jolz & Duminiki stay calm and patient
    },
    setLookTarget(worldPos) {
      if (worldPos) {
        lookTargetPos.copy(worldPos);
        hasLookTarget = true;
      } else {
        hasLookTarget = false;
      }
    },
    setCarryingCup(carrying) {
      carryingCup = carrying;
      cupJ.visible = carrying;
      cupD.visible = carrying;
      if (carrying) expression = 'delighted';
    },
    setExpression(next) {
      expression = next;
    },
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(jolz, dt, elapsed);
      updateRigBlinkingAndBreath(duminiki, dt, elapsed);
      applyFacialExpression(jolz, expression, dt);
      applyFacialExpression(duminiki, expression, dt);

      if (walking) {
        const s = Math.sin(elapsed * 7.5);
        jolz.legL.rotation.x = s * 0.4;
        jolz.legR.rotation.x = -s * 0.4;
        jolz.shinL.rotation.x = Math.max(0, -s) * 0.48;
        jolz.shinR.rotation.x = Math.max(0, s) * 0.48;
        duminiki.legL.rotation.x = -s * 0.4;
        duminiki.legR.rotation.x = s * 0.4;
        duminiki.shinL.rotation.x = Math.max(0, s) * 0.48;
        duminiki.shinR.rotation.x = Math.max(0, -s) * 0.48;
        if (carryingCup) {
          jolz.armR.rotation.x = -0.55;
          jolz.forearmR.rotation.x = -0.92;
          duminiki.armR.rotation.x = -0.55;
          duminiki.forearmR.rotation.x = -0.92;
        }
      } else {
        jolz.legL.rotation.x = 0;
        jolz.legR.rotation.x = 0;
        jolz.shinL.rotation.x = 0;
        jolz.shinR.rotation.x = 0;
        duminiki.legL.rotation.x = 0;
        duminiki.legR.rotation.x = 0;
        duminiki.shinL.rotation.x = 0;
        duminiki.shinR.rotation.x = 0;
        if (hasLookTarget) {
          updateHeadLookAt(jolz, lookTargetPos, dt, 0.56, 0.25);
          updateHeadLookAt(duminiki, lookTargetPos, dt, 0.56, 0.25);
        } else {
          jolz.head.rotation.y = Math.sin(elapsed * 1.4) * 0.18;
          duminiki.head.rotation.y = -Math.sin(elapsed * 1.4) * 0.18;
        }
        jolz.forearmL.rotation.x = -0.35;
        duminiki.forearmR.rotation.x = -0.35;
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
