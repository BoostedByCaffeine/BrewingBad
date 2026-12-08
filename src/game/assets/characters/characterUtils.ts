import * as THREE from 'three/webgpu';
import { createContactShadowDisc } from '../../core/disposeUtils';

export interface FaceTextureOptions {
  skinHex: string;
  eyeHex?: string;
  browHex?: string;
  stubbleAlpha?: number;
  goateeHex?: string | null;
  silverGrillz?: boolean;
  smirk?: boolean;
}

export function createProceduralFaceTexture(opts: FaceTextureOptions): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = opts.skinHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle cheek/orbital shading
  const shade = ctx.createRadialGradient(size * 0.5, size * 0.48, 22, size * 0.5, size * 0.5, 118);
  shade.addColorStop(0, 'rgba(255,255,255,0.08)');
  shade.addColorStop(1, 'rgba(65,30,15,0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, size, size);

  // Center of sphere front UV is around x = 0.5 (or 0.25 depending on SphereGeometry wrap)
  // On Three.js SphereGeometry, +Z faces u=0.25 when rotation.y = -Math.PI/2, so we paint at u=0.5 and orient head
  const cx = size * 0.5;
  const eyeY = size * 0.45;
  const eyeOffset = 22;

  // Eyebrows
  ctx.strokeStyle = opts.browHex ?? '#2B211A';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - eyeOffset - 11, eyeY - 12);
  ctx.lineTo(cx - eyeOffset + 10, eyeY - 14);
  ctx.moveTo(cx + eyeOffset - 10, eyeY - 14);
  ctx.lineTo(cx + eyeOffset + 11, eyeY - 12);
  ctx.stroke();

  // Sclera, iris, pupil, catchlight
  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffset;
    ctx.fillStyle = '#F7F4EF';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 9.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = opts.eyeHex ?? '#3B5F7A';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 4.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111114';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Specular iris catchlight
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 1.5, eyeY - 1.6, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose shadow
  ctx.strokeStyle = 'rgba(70,35,20,0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 4, eyeY + 18);
  ctx.quadraticCurveTo(cx, eyeY + 23, cx + 4, eyeY + 18);
  ctx.stroke();

  // 5-o'clock stubble
  if (opts.stubbleAlpha && opts.stubbleAlpha > 0) {
    ctx.fillStyle = `rgba(38, 28, 22, ${opts.stubbleAlpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 42, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Goatee
  if (opts.goateeHex) {
    ctx.fillStyle = opts.goateeHex;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 40, 17, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opts.skinHex;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 37, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth / Silver Grillz
  const mouthY = eyeY + 36;
  if (opts.silverGrillz) {
    ctx.fillStyle = '#1C1311';
    ctx.beginPath();
    ctx.roundRect(cx - 14, mouthY - 5, 28, 11, 4);
    ctx.fill();
    ctx.fillStyle = '#E8EEF5';
    ctx.fillRect(cx - 12, mouthY - 3, 24, 6);
    ctx.strokeStyle = '#738294';
    ctx.lineWidth = 1.2;
    for (let i = -8; i <= 8; i += 4) {
      ctx.beginPath();
      ctx.moveTo(cx + i, mouthY - 3);
      ctx.lineTo(cx + i, mouthY + 3);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#7D4237';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 11, mouthY);
    ctx.quadraticCurveTo(cx, mouthY + (opts.smirk ? 4 : 1.5), cx + 11, mouthY - (opts.smirk ? 2 : 0));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSculptedHead(faceTex: THREE.CanvasTexture, skinColor: number): THREE.Group {
  const headGroup = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.115, 24, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Taper jaw slightly and elongate cranium vertically for realistic adult proportions
    const jawScale = y < 0 ? 1 + y * 1.4 : 1.0;
    pos.setXYZ(i, x * 0.92 * jawScale, y * 1.12, z * 0.98);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: faceTex,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.02,
  });
  const cranium = new THREE.Mesh(geo, mat);
  // Rotate so UV x=0.5 faces +Z forward
  cranium.rotation.y = -Math.PI / 2;
  cranium.castShadow = true;

  // Sculpted ears
  const earMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
  const earGeo = new THREE.SphereGeometry(0.022, 8, 8);
  earGeo.scale(0.5, 1.2, 0.8);
  const earL = new THREE.Mesh(earGeo, earMat);
  earL.position.set(-0.102, 0.0, 0.0);
  const earR = earL.clone();
  earR.position.x = 0.102;

  headGroup.add(cranium, earL, earR);
  return headGroup;
}

export interface HumanoidRigParts {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
}

export function createBaseHumanoidRig(opts: {
  skinHex: string;
  skinColor: number;
  shirtColor: number;
  pantsColor: number;
  shoeColor: number;
  eyeHex?: string;
  browHex?: string;
  stubbleAlpha?: number;
  goateeHex?: string | null;
  silverGrillz?: boolean;
  smirk?: boolean;
  heightScale?: number;
  torsoBulk?: number;
}): HumanoidRigParts {
  const root = new THREE.Group();
  const s = opts.heightScale ?? 1.0;
  const bulk = opts.torsoBulk ?? 1.0;

  // Ground contact shadow flush at Y = 0
  root.add(createContactShadowDisc(0.42, 0.38));

  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinColor, roughness: 0.62 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: opts.shirtColor, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsColor, roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: opts.shoeColor, roughness: 0.72 });

  const hips = new THREE.Group();
  hips.position.y = 0.92 * s;
  root.add(hips);

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32 * bulk, 0.14, 0.2 * bulk), pantsMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Legs (pivoted at hip)
  const makeLeg = (xSign: number) => {
    const leg = new THREE.Group();
    leg.position.set(xSign * 0.1 * bulk, -0.05, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * bulk, 0.062 * bulk, 0.42 * s, 12), pantsMat);
    thigh.position.y = -0.21 * s;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058 * bulk, 0.048, 0.4 * s, 12), pantsMat);
    shin.position.y = -0.61 * s;
    shin.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.22), shoeMat);
    shoe.position.set(0, -0.835 * s, 0.045);
    shoe.castShadow = true;
    leg.add(thigh, shin, shoe);
    return leg;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  hips.add(legL, legR);

  // Closed-shoulder anatomical Torso
  const torso = new THREE.Group();
  torso.position.y = 0.07;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * bulk, 0.165 * bulk, 0.48 * s, 14), shirtMat);
  chest.scale.set(1.12, 1, 0.68);
  chest.position.y = 0.24 * s;
  chest.castShadow = true;

  const shoulderCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.075 * bulk, 0.3 * bulk, 6, 12), shirtMat);
  shoulderCap.rotation.z = Math.PI / 2;
  shoulderCap.position.y = 0.45 * s;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.09, 10), skinMat);
  neck.position.y = 0.52 * s;
  torso.add(chest, shoulderCap, neck);

  // Arms
  const makeArm = (xSign: number) => {
    const arm = new THREE.Group();
    arm.position.set(xSign * 0.24 * bulk, 0.44 * s, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.056 * bulk, 0.048 * bulk, 0.28 * s, 10), shirtMat);
    upper.position.y = -0.14 * s;
    upper.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.26 * s, 10), shirtMat);
    forearm.position.y = -0.39 * s;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), skinMat);
    hand.position.y = -0.54 * s;
    arm.add(upper, forearm, hand);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torso.add(armL, armR);

  // Head
  const faceTex = createProceduralFaceTexture({
    skinHex: opts.skinHex,
    eyeHex: opts.eyeHex,
    browHex: opts.browHex,
    stubbleAlpha: opts.stubbleAlpha,
    goateeHex: opts.goateeHex,
    silverGrillz: opts.silverGrillz,
    smirk: opts.smirk,
  });
  const head = createSculptedHead(faceTex, opts.skinColor);
  head.position.y = 0.65 * s;
  torso.add(head);

  return { root, hips, torso, head, armL, armR, legL, legR };
}
