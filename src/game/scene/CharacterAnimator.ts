import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';
import { createFabricPBRMaterial } from '../core/ProceduralPBRFactory';
import {
  createBaseHumanoidRig,
  updateRigBlinkingAndBreath,
  type HumanoidRigParts,
} from '../assets/characters/characterUtils';
import type { WardrobePalette } from '../data/NPCWardrobeConfig';

export interface AnimatedGenericCustomer {
  group: THREE.Group;
  setWalking: (walking: boolean) => void;
  setWithdrawalJitter: (intensity: number) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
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
    // Contoured inner henley/tee arc framed cleanly inside open jacket
    const teeArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.182 * bulk, 0.158 * bulk, 0.44 * s, 14, 1, false, -0.34, 0.68),
      innerTeeMat
    );
    teeArc.scale.set(1.13, 1, 0.71);
    teeArc.position.set(0, 0.245 * s, 0.004);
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

    // Contoured open jacket shells wrapping smoothly around ribcage and sides
    const shellL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.193 * bulk, 0.168 * bulk, 0.44 * s, 16, 1, false, -Math.PI * 0.56, Math.PI * 0.38),
      lapelMat
    );
    shellL.scale.set(1.14, 1, 0.72);
    shellL.position.set(0, 0.24 * s, 0.005);
    shellL.castShadow = true;

    const shellR = new THREE.Mesh(
      new THREE.CylinderGeometry(0.193 * bulk, 0.168 * bulk, 0.44 * s, 16, 1, false, Math.PI * 0.18, Math.PI * 0.38),
      lapelMat
    );
    shellR.scale.set(1.14, 1, 0.72);
    shellR.position.set(0, 0.24 * s, 0.005);
    shellR.castShadow = true;
    parts.torso.add(shellL, shellR);

    for (const side of [-1, 1]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.014), lapelMat);
      pocket.position.set(side * 0.118 * bulk, 0.33 * s, 0.118 * bulk);
      pocket.rotation.y = side * 0.42;

      const button = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.007, 8), metalSnapMat);
      button.rotation.x = Math.PI / 2;
      button.position.set(side * 0.118 * bulk, 0.35 * s, 0.128 * bulk);

      // Folded jacket collar wings
      const collarWing = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.044, 0.024), lapelMat);
      collarWing.position.set(side * 0.066, 0.495 * s, 0.088);
      collarWing.rotation.set(0.28, side * 0.36, side * -0.2);

      parts.torso.add(pocket, button, collarWing);
    }
  } else if (palette.outfitStyle === 'denim_vest') {
    // Contoured sleeveless denim/utility vest wrapping torso seamlessly
    const vestShellL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.194 * bulk, 0.17 * bulk, 0.45 * s, 16, 1, false, -Math.PI * 0.92, Math.PI * 0.76),
      outerMat
    );
    vestShellL.scale.set(1.14, 1, 0.73);
    vestShellL.position.set(0, 0.24 * s, 0.002);
    const vestShellR = new THREE.Mesh(
      new THREE.CylinderGeometry(0.194 * bulk, 0.17 * bulk, 0.45 * s, 16, 1, false, Math.PI * 0.16, Math.PI * 0.76),
      outerMat
    );
    vestShellR.scale.set(1.14, 1, 0.73);
    vestShellR.position.set(0, 0.24 * s, 0.002);
    parts.torso.add(vestShellL, vestShellR);

    for (const side of [-1, 1]) {
      for (let b = 0; b < 3; b++) {
        const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 8), metalSnapMat);
        snap.rotation.x = Math.PI / 2;
        snap.position.set(side * 0.064 * bulk, (0.14 + b * 0.11) * s, 0.135 * bulk);
        parts.torso.add(snap);
      }
    }
  } else if (palette.outfitStyle === 'hoodie') {
    // Draped back hood + contoured front kangaroo pocket + drawstrings
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 10), outerMat);
    hood.scale.set(1.18, 0.56, 0.84);
    hood.position.set(0, 0.46 * s, -0.112);
    const pocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184 * bulk, 0.176 * bulk, 0.125, 14, 1, false, -0.68, 1.36),
      outerMat
    );
    pocket.scale.set(1.14, 1, 0.74);
    pocket.position.set(0, 0.11 * s, 0.008);
    parts.torso.add(hood, pocket);
  } else {
    // Henley button placket + chest patch pocket
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.16, 0.015), outerMat);
    placket.position.set(0, 0.4 * s, 0.142 * bulk);
    parts.torso.add(placket);
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 8), metalSnapMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, (0.35 + b * 0.045) * s, 0.152 * bulk);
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
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.88 });

  // Always add realistic base hair volume around temples & nape so hats never sit on a bald orb
  const napeHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  napeHair.scale.set(0.98, 1.06, 1.02);
  napeHair.position.set(0, 0.032, -0.012);
  parts.head.add(napeHair);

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
    swoop.scale.set(1.02, 0.92, 1.08);
    swoop.position.set(0, 0.042, -0.018);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.14, 6, 10), hairMat);
    tail.position.set(0, -0.03, -0.145);
    tail.rotation.x = 0.25;
    parts.head.add(swoop, tail);
  } else {
    // Layered swept-back haircut with front quiff
    const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), hairMat);
    quiff.scale.set(1.35, 0.58, 1.12);
    quiff.position.set(0.01, 0.105, 0.036);
    parts.head.add(quiff);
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
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(parts, dt, elapsed);

      if (walking) {
        const stride = Math.sin(elapsed * 8.4);
        const bounce = Math.abs(Math.cos(elapsed * 8.4)) * 0.03;
        parts.hips.position.y = 0.92 * palette.heightScale - bounce;
        parts.legL.rotation.x = stride * 0.44;
        parts.legR.rotation.x = -stride * 0.44;
        parts.shinL.rotation.x = Math.max(0, -stride) * 0.52;
        parts.shinR.rotation.x = Math.max(0, stride) * 0.52;
        parts.armL.rotation.x = -stride * 0.34;
        parts.armR.rotation.x = stride * 0.34;
        parts.forearmL.rotation.x = -0.28 - Math.max(0, stride) * 0.22;
        parts.forearmR.rotation.x = -0.28 - Math.max(0, -stride) * 0.22;
      } else {
        parts.hips.position.y = 0.92 * palette.heightScale;
        parts.legL.rotation.x = 0;
        parts.legR.rotation.x = 0;
        parts.shinL.rotation.x = 0;
        parts.shinR.rotation.x = 0;

        const tremor = jitter > 0 ? Math.sin(elapsed * 36) * 0.042 * jitter : 0;
        const idleLook = Math.sin(elapsed * 1.15) * 0.14;
        parts.torso.rotation.z = tremor;
        parts.head.rotation.z = -tremor * 1.25;
        parts.head.rotation.y = idleLook;
        parts.armL.rotation.x = -0.24 + tremor * 1.8;
        parts.armR.rotation.x = -0.32 + Math.sin(elapsed * 1.9) * 0.05 - tremor * 1.8;
        parts.forearmL.rotation.x = -0.45 - jitter * 0.35;
        parts.forearmR.rotation.x = -0.52 - jitter * 0.35;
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

  let walking = false;

  return {
    group,
    setWalking(w) {
      walking = w;
    },
    setWithdrawalJitter() {
      // Jolz & Duminiki stay calm and patient
    },
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(jolz, dt, elapsed);
      updateRigBlinkingAndBreath(duminiki, dt, elapsed);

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
      } else {
        jolz.legL.rotation.x = 0;
        jolz.legR.rotation.x = 0;
        jolz.shinL.rotation.x = 0;
        jolz.shinR.rotation.x = 0;
        duminiki.legL.rotation.x = 0;
        duminiki.legR.rotation.x = 0;
        duminiki.shinL.rotation.x = 0;
        duminiki.shinR.rotation.x = 0;
        jolz.head.rotation.y = Math.sin(elapsed * 1.4) * 0.18;
        duminiki.head.rotation.y = -Math.sin(elapsed * 1.4) * 0.18;
        jolz.forearmL.rotation.x = -0.35;
        duminiki.forearmR.rotation.x = -0.35;
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}
