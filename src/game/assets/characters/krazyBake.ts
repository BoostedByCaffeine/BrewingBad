import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createBaseHumanoidRig } from './characterUtils';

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
  setTaunt: (taunt: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createKrazyBakeRig(): KrazyBakeRig {
  const parts = createBaseHumanoidRig({
    skinHex: KRAZY_BAKE_PALETTE.skinHex,
    skinColor: KRAZY_BAKE_PALETTE.skinColor,
    shirtColor: KRAZY_BAKE_PALETTE.jerseyWhite,
    pantsColor: KRAZY_BAKE_PALETTE.khakiShorts,
    shoeColor: 0x263238,
    browHex: '#261D17',
    goateeHex: '#2B2018',
    heightScale: 1.0,
    torsoBulk: 1.08,
  });

  // Flour-dusted canvas apron + jersey "8" chest graphic
  const apronCanvas = document.createElement('canvas');
  apronCanvas.width = 128;
  apronCanvas.height = 128;
  const ctx = apronCanvas.getContext('2d')!;
  ctx.fillStyle = '#ECEFF1';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#455A64';
  ctx.font = '900 72px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('8', 64, 78);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(14, 84, 100, 44);
  const apronTex = new THREE.CanvasTexture(apronCanvas);
  apronTex.colorSpace = THREE.SRGBColorSpace;

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.44, 0.04),
    new THREE.MeshStandardMaterial({ map: apronTex, color: 0xffffff, roughness: 0.9 })
  );
  apron.position.set(0, 0.16, 0.142);
  parts.torso.add(apron);

  // Backwards slate snapback cap
  const capMat = new THREE.MeshStandardMaterial({ color: KRAZY_BAKE_PALETTE.slateTrim, roughness: 0.85 });
  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
  capDome.position.y = 0.04;
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.015, 0.11), capMat);
  capBrim.position.set(0, 0.048, -0.11); // Backwards brim
  parts.head.add(capDome, capBrim);

  // Stale glazed donut prop tossed up and down
  const donut = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.022, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0xc98842, roughness: 0.65 })
  );
  donut.position.set(0.28, 1.05, 0.25);
  parts.root.add(donut);

  let slumped = false;
  let tossEnabled = true;
  let taunt = false;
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
      donut.visible = v && !slumped;
    },
    triggerDonutToss(onRelease, onCatch) {
      tossClock = 0.01;
      onRelease?.();
      setTimeout(() => onCatch?.(), 650);
    },
    setTaunt(v) {
      taunt = v;
    },
    update(dt, elapsed) {
      if (slumped) {
        parts.hips.position.y = 0.64;
        parts.torso.rotation.x = 0.45;
        parts.head.rotation.x = 0.48;
        parts.armL.rotation.x = -0.35;
        parts.armR.rotation.x = -0.35;
        donut.visible = false;
        return;
      }

      parts.hips.position.y = 0.92;
      parts.torso.rotation.x = taunt ? -0.1 : 0;
      parts.head.rotation.y = Math.sin(elapsed * 1.4) * 0.24;
      donut.visible = tossEnabled;

      if (tossEnabled) {
        tossClock = (tossClock + dt * 1.35) % 1;
        const arc = Math.sin(tossClock * Math.PI);
        donut.position.set(0.28, 1.04 + arc * 0.58, 0.25);
        donut.rotation.x = elapsed * 4.2;
        parts.armR.rotation.x = -0.7 - arc * 0.55;
      }
    },
    dispose() {
      disposeObject3D(parts.root);
    },
  };
}
