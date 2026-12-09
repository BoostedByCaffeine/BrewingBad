import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';
import { createBaseHumanoidRig, updateRigBlinkingAndBreath } from './characterUtils';

export const KRAZY_BAKE_PALETTE = {
  jerseyWhite: 0xeceff1,
  slateTrim: 0x455a64,
  apronCanvas: 0xd7ccc8,
  khakiShorts: 0xa1887f,
  skinHex: '#CFA17C',
  skinColor: 0xcfa17c,
};

export interface KrazyBakeRig {
  group: THREE.Group;
  setTurfPercent: (pct: number) => void;
  setSlumped: (slumped: boolean) => void;
  setDonutTossEnabled: (enabled: boolean) => void;
  triggerDonutToss: (onRelease?: () => void, onCatch?: () => void) => void;
  triggerServeCustomer: () => void;
  setPromoMegaphone: (active: boolean) => void;
  setTaunt: (taunt: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createKrazyBakeRig(): KrazyBakeRig {
  const parts = createBaseHumanoidRig({
    skinHex: KRAZY_BAKE_PALETTE.skinHex,
    skinColor: KRAZY_BAKE_PALETTE.skinColor,
    shirtColor: KRAZY_BAKE_PALETTE.jerseyWhite,
    shirtPattern: 'jersey_mesh',
    pantsColor: KRAZY_BAKE_PALETTE.khakiShorts,
    pantsPattern: 'canvas',
    shoeColor: 0x263238,
    shoeSoleColor: 0xeceff1,
    shortSleeves: true,
    browHex: '#261D17',
    goateeHex: '#2B2018',
    smirk: true,
    heightScale: 1.0,
    torsoBulk: 1.1,
  });

  // Slate athletic jersey shoulder trim stripes + V-neck collar
  const trimMat = createFabricPBRMaterial({ color: KRAZY_BAKE_PALETTE.slateTrim, pattern: 'cotton' });
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.16), trimMat);
    stripe.position.set(side * 0.18, 0.495, 0);
    parts.torso.add(stripe);
  }

  // High-res #8 athletic print + flour-dusted canvas baker's apron
  const apronCanvas = document.createElement('canvas');
  apronCanvas.width = 256;
  apronCanvas.height = 256;
  const ctx = apronCanvas.getContext('2d')!;
  ctx.fillStyle = '#ECEFF1';
  ctx.fillRect(0, 0, 256, 256);
  // Jersey number "8" with slate athletic outline
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 8;
  ctx.font = '900 116px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeText('8', 128, 108);
  ctx.fillStyle = '#455A64';
  ctx.fillText('8', 128, 108);

  // Lower flour-dusted canvas apron + pocket seam
  ctx.fillStyle = '#D7CCC8';
  ctx.fillRect(14, 134, 228, 122);
  ctx.strokeStyle = '#8D7B73';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 138, 220, 114);
  ctx.strokeRect(64, 168, 128, 66);
  // Flour dust smudges
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = 'rgba(255,252,245,0.45)';
    ctx.beginPath();
    ctx.arc(30 + ((i * 53) % 196), 148 + ((i * 29) % 92), 6 + (i % 8), 0, Math.PI * 2);
    ctx.fill();
  }
  const apronTex = new THREE.CanvasTexture(apronCanvas);
  apronTex.colorSpace = THREE.SRGBColorSpace;

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.48, 0.036),
    new THREE.MeshStandardMaterial({ map: apronTex, color: 0xffffff, roughness: 0.9 })
  );
  apron.position.set(0, 0.17, 0.146);
  apron.castShadow = true;

  // Apron waist tie strap + spare stale donut peeking from apron pocket
  const tieMat = createFabricPBRMaterial({ color: 0xc2b5ae, pattern: 'canvas' });
  const waistTie = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.188, 0.028, 18), tieMat);
  waistTie.scale.set(1.12, 1, 0.74);
  waistTie.position.set(0, 0.15, 0);

  const pocketDonut = new THREE.Mesh(
    new THREE.TorusGeometry(0.038, 0.015, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0xc98842, roughness: 0.65 })
  );
  pocketDonut.position.set(0.04, 0.055, 0.175);
  pocketDonut.rotation.z = 0.2;
  parts.torso.add(apron, waistTie, pocketDonut);

  // Detailed backwards slate snapback cap (6-panel dome, button, curved backwards visor, plastic snap)
  const capMat = createFabricPBRMaterial({ color: KRAZY_BAKE_PALETTE.slateTrim, pattern: 'canvas' });
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.123, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capMat
  );
  capDome.position.y = 0.042;
  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), capMat);
  capButton.position.y = 0.165;
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.014, 0.118), capMat);
  capBrim.position.set(0, 0.048, -0.115);
  capBrim.rotation.x = 0.08;
  const frontBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.022, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x1e2529, roughness: 0.65 })
  );
  frontBand.position.set(0, 0.055, 0.112);
  parts.head.add(capDome, capButton, capBrim, frontBand);

  // Glazed stale donut prop (dough base + pink frosting ring + sprinkles)
  const donutGroup = new THREE.Group();
  const dough = new THREE.Mesh(
    new THREE.TorusGeometry(0.056, 0.023, 12, 20),
    new THREE.MeshStandardMaterial({ color: 0xc98842, roughness: 0.68 })
  );
  const glaze = new THREE.Mesh(
    new THREE.TorusGeometry(0.056, 0.018, 10, 20),
    new THREE.MeshPhysicalMaterial({ color: 0xe6849d, roughness: 0.25, clearcoat: 0.7 })
  );
  glaze.position.z = 0.008;
  donutGroup.add(dough, glaze);
  donutGroup.position.set(0.32, 1.05, 0.28);
  parts.root.add(donutGroup);

  // Promo megaphone bullhorn (held up in left hand during $1 Donut Flash Sales)
  const hornGroup = new THREE.Group();
  const hornCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.085, 0.22, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42, side: THREE.DoubleSide })
  );
  hornCone.rotation.x = Math.PI / 2;
  hornCone.position.set(0, -0.02, 0.11);
  const hornRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.01, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  hornRim.position.set(0, -0.02, 0.22);
  const hornGrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.085, 0.032),
    new THREE.MeshStandardMaterial({ color: 0x1e2529, roughness: 0.7 })
  );
  hornGrip.position.set(0, -0.06, 0.02);
  hornGroup.add(hornCone, hornRim, hornGrip);
  hornGroup.visible = false;
  parts.handL.add(hornGroup);

  let slumped = false;
  let tossEnabled = true;
  let taunt = false;
  let promoMegaphone = false;
  let serveAnimTimer = 0;
  let tossClock = 0;

  return {
    group: parts.root,
    setTurfPercent(pct) {
      slumped = pct >= 100;
    },
    setSlumped(v) {
      slumped = v;
    },
    setDonutTossEnabled(v) {
      tossEnabled = v;
      donutGroup.visible = v && !slumped;
    },
    triggerDonutToss(onRelease, onCatch) {
      tossClock = 0.01;
      onRelease?.();
      setTimeout(() => onCatch?.(), 650);
    },
    triggerServeCustomer() {
      serveAnimTimer = 1.25;
    },
    setPromoMegaphone(active) {
      promoMegaphone = active;
      hornGroup.visible = active && !slumped;
    },
    setTaunt(v) {
      taunt = v;
    },
    update(dt, elapsed) {
      updateRigBlinkingAndBreath(parts, dt, elapsed);

      if (slumped) {
        parts.hips.position.y = 0.64;
        parts.torso.rotation.x = 0.45;
        parts.head.rotation.x = 0.48;
        parts.armL.rotation.x = -0.35;
        parts.forearmL.rotation.x = -0.45;
        parts.armR.rotation.x = -0.35;
        parts.forearmR.rotation.x = -0.45;
        donutGroup.visible = false;
        hornGroup.visible = false;
        return;
      }

      parts.hips.position.y = 0.92 + Math.sin(elapsed * 2.4) * 0.012;
      parts.torso.rotation.x = taunt ? -0.1 : 0;
      parts.head.rotation.y = promoMegaphone ? Math.sin(elapsed * 3.6) * 0.42 : Math.sin(elapsed * 1.4) * 0.24;
      hornGroup.visible = promoMegaphone;

      if (serveAnimTimer > 0) {
        serveAnimTimer = Math.max(0, serveAnimTimer - dt);
        const reach = Math.sin((serveAnimTimer / 1.25) * Math.PI);
        parts.torso.rotation.x = reach * 0.18;
        parts.armR.rotation.x = -0.45 - reach * 0.85;
        parts.forearmR.rotation.x = -0.4 - reach * 0.25;
        parts.armL.rotation.x = promoMegaphone ? -1.25 : -0.35 - reach * 0.4;
        parts.forearmL.rotation.x = promoMegaphone ? -0.95 : -0.45;
        donutGroup.visible = true;
        donutGroup.position.set(0.28, 1.18 + reach * 0.14, 0.34 + reach * 0.24);
        donutGroup.rotation.set(0.2, elapsed * 2.0, 0);
        return;
      }

      donutGroup.visible = tossEnabled;
      if (promoMegaphone) {
        parts.armL.rotation.x = -1.28 + Math.sin(elapsed * 5.2) * 0.08;
        parts.forearmL.rotation.x = -0.96;
      } else {
        parts.armL.rotation.x = -0.22;
        parts.forearmL.rotation.x = -0.38;
      }

      if (tossEnabled) {
        tossClock = (tossClock + dt * 1.35) % 1;
        const arc = Math.sin(tossClock * Math.PI);
        donutGroup.position.set(0.3, 1.08 + arc * 0.56, 0.28);
        donutGroup.rotation.x = elapsed * 4.2;
        donutGroup.rotation.y = elapsed * 2.1;
        parts.armR.rotation.x = -0.58 - arc * 0.36;
        parts.forearmR.rotation.x = -0.62 - arc * 0.48;
      }
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}
