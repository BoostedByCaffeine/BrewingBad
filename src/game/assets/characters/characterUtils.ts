import * as THREE from 'three/webgpu';
import { createContactShadowDisc } from '../../core/disposeUtils';
import {
  createFabricPBRMaterial,
  getProceduralDetailBudget,
  type FabricPattern,
} from '../../core/ProceduralPBRFactory';
import { createSubsurfacePhysicalMaterial } from '../../core/TSLMaterialEnhancers';

export interface FaceTextureOptions {
  skinHex: string;
  eyeHex?: string;
  browHex?: string;
  stubbleAlpha?: number;
  goateeHex?: string | null;
  mustacheHex?: string | null;
  silverGrillz?: boolean;
  smirk?: boolean;
  frown?: boolean;
  tiredEyes?: boolean;
  cheekLines?: boolean;
}

export type FacialExpression = 'neutral' | 'eager' | 'impatient' | 'delighted' | 'disgusted';

/**
 * Averages vertex normals across seam edges on lathe/tube meshes for smooth silhouette shading.
 */
export function weldTubeSeamNormals(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  if (!pos || !norm) return geo;

  const buckets = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)}_${Math.round(pos.getY(i) * 1000)}_${Math.round(pos.getZ(i) * 1000)}`;
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  }
  const tmp = new THREE.Vector3();
  for (const indices of buckets.values()) {
    if (indices.length < 2) continue;
    tmp.set(0, 0, 0);
    for (const idx of indices) {
      tmp.x += norm.getX(idx);
      tmp.y += norm.getY(idx);
      tmp.z += norm.getZ(idx);
    }
    tmp.normalize();
    for (const idx of indices) {
      norm.setXYZ(idx, tmp.x, tmp.y, tmp.z);
    }
  }
  norm.needsUpdate = true;
  return geo;
}

/**
 * Generates a high-resolution (512x512 on HIGH/ULTRA, 256x256 on MEDIUM) UV-aligned
 * anatomical face texture with orbital shading, iris catchlights, stubble stippling, and expressions.
 */
export function createProceduralFaceTexture(opts: FaceTextureOptions): THREE.CanvasTexture {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const s = size / 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = opts.skinHex;
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const eyeY = size * 0.455;
  const eyeOffset = 44 * s;

  // Subsurface forehead/cheek warmth & jawline shadow contour
  const contour = ctx.createRadialGradient(cx, size * 0.44, 28 * s, cx, size * 0.5, 235 * s);
  contour.addColorStop(0, 'rgba(255, 240, 224, 0.14)');
  contour.addColorStop(0.55, 'rgba(220, 145, 110, 0.06)');
  contour.addColorStop(1, 'rgba(58, 26, 14, 0.28)');
  ctx.fillStyle = contour;
  ctx.fillRect(0, 0, size, size);

  // Subtle rosy cheekbone planes
  for (const dir of [-1, 1]) {
    const blush = ctx.createRadialGradient(
      cx + dir * 64 * s,
      eyeY + 34 * s,
      4 * s,
      cx + dir * 64 * s,
      eyeY + 34 * s,
      42 * s
    );
    blush.addColorStop(0, 'rgba(210, 92, 72, 0.16)');
    blush.addColorStop(1, 'rgba(210, 92, 72, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(0, 0, size, size);
  }

  // Orbital eye socket depth + optional tired bags
  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffset;
    const orb = ctx.createRadialGradient(ex, eyeY, 6 * s, ex, eyeY, 28 * s);
    orb.addColorStop(0, opts.tiredEyes ? 'rgba(65, 36, 38, 0.34)' : 'rgba(85, 48, 32, 0.22)');
    orb.addColorStop(1, 'rgba(85, 48, 32, 0)');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(ex, eyeY + 3 * s, 28 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted eyebrows with crisp contrast
  ctx.strokeStyle = opts.browHex ?? '#201610';
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffset;
    const innerLift = opts.frown ? 5 * s : -2 * s;
    ctx.lineWidth = 9.2 * s;
    ctx.beginPath();
    ctx.moveTo(ex - dir * 21 * s, eyeY - 22 * s + innerLift);
    ctx.quadraticCurveTo(ex, eyeY - 29 * s, ex + dir * 23 * s, eyeY - 20 * s);
    ctx.stroke();

    // Fine brow hair fibers
    ctx.lineWidth = 1.6 * s;
    for (let k = -16; k <= 16; k += 5) {
      ctx.beginPath();
      ctx.moveTo(ex + k * s, eyeY - 20 * s);
      ctx.lineTo(ex + (k + dir * 3) * s, eyeY - 26 * s);
      ctx.stroke();
    }
  }

  // Eyes: sclera, upper lid shadow, radial iris, limbal ring, pupil, dual catchlights
  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffset;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 18 * s, 10.5 * s, 0, 0, Math.PI * 2);
    ctx.clip();

    // Sclera with subtle corner tint
    const scGrad = ctx.createLinearGradient(ex, eyeY - 10 * s, ex, eyeY + 10 * s);
    scGrad.addColorStop(0, '#D4CFC8');
    scGrad.addColorStop(0.35, '#FAF8F4');
    scGrad.addColorStop(1, '#EFEBE4');
    ctx.fillStyle = scGrad;
    ctx.fillRect(ex - 20 * s, eyeY - 12 * s, 40 * s, 24 * s);

    // Iris + limbal ring
    ctx.fillStyle = '#181E24';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 9.2 * s, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createRadialGradient(ex, eyeY + 2 * s, 1.5 * s, ex, eyeY, 8.4 * s);
    irisGrad.addColorStop(0, '#FFFFFF');
    irisGrad.addColorStop(0.28, opts.eyeHex ?? '#4B6F8A');
    irisGrad.addColorStop(1, '#1D2933');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, eyeY, 8.2 * s, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0D0E11';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 4.3 * s, 0, Math.PI * 2);
    ctx.fill();

    // Dual specular catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 3.2 * s, eyeY - 3.0 * s, 2.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 3.0 * s, eyeY + 2.4 * s, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Upper eyelid lash crease & subtle lower lid line
    ctx.strokeStyle = '#18100C';
    ctx.lineWidth = 4.6 * s;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 18.8 * s, 10.8 * s, 0, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(65, 32, 20, 0.58)';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - 5 * s, 19 * s, 12 * s, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Sculpted nose bridge highlight, side shadows & nostrils
  ctx.fillStyle = 'rgba(255, 245, 232, 0.16)';
  ctx.beginPath();
  ctx.roundRect(cx - 5 * s, eyeY + 2 * s, 10 * s, 38 * s, 5 * s);
  ctx.fill();

  ctx.strokeStyle = 'rgba(72, 36, 20, 0.34)';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 11 * s, eyeY + 42 * s);
  ctx.quadraticCurveTo(cx, eyeY + 50 * s, cx + 11 * s, eyeY + 42 * s);
  ctx.stroke();

  ctx.fillStyle = 'rgba(54, 24, 14, 0.46)';
  ctx.beginPath();
  ctx.ellipse(cx - 8 * s, eyeY + 43 * s, 4.2 * s, 2.4 * s, 0.25, 0, Math.PI * 2);
  ctx.ellipse(cx + 8 * s, eyeY + 43 * s, 4.2 * s, 2.4 * s, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Nasolabial cheek creases for seasoned characters
  if (opts.cheekLines) {
    ctx.strokeStyle = 'rgba(70, 36, 22, 0.22)';
    ctx.lineWidth = 2.2 * s;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 18 * s, eyeY + 44 * s);
      ctx.quadraticCurveTo(cx + dir * 32 * s, eyeY + 62 * s, cx + dir * 28 * s, eyeY + 84 * s);
      ctx.stroke();
    }
  }

  // Stippled 5-o'clock stubble
  if (opts.stubbleAlpha && opts.stubbleAlpha > 0) {
    ctx.fillStyle = `rgba(38, 28, 22, ${opts.stubbleAlpha * 0.65})`;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 86 * s, 68 * s, 46 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fine individual stubble stipples
    ctx.fillStyle = `rgba(28, 20, 16, ${Math.min(0.65, opts.stubbleAlpha * 2.2)})`;
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 420; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = Math.sqrt(rnd());
      const px = cx + Math.cos(ang) * rad * 64 * s;
      const py = eyeY + 88 * s + Math.sin(ang) * rad * 40 * s;
      ctx.fillRect(px, py, 1.5 * s, 1.5 * s);
    }
  }

  // Goatee / Mustache
  if (opts.goateeHex) {
    ctx.fillStyle = opts.goateeHex;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 82 * s, 34 * s, 28 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opts.skinHex;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 75 * s, 21 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.mustacheHex) {
    ctx.fillStyle = opts.mustacheHex;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 62 * s, 26 * s, 7.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth & Lips / Silver Grillz
  const mouthY = eyeY + 74 * s;
  if (opts.silverGrillz) {
    ctx.fillStyle = '#1B110F';
    ctx.beginPath();
    ctx.roundRect(cx - 28 * s, mouthY - 10 * s, 56 * s, 22 * s, 8 * s);
    ctx.fill();

    const metalGrad = ctx.createLinearGradient(cx - 24 * s, mouthY - 6 * s, cx + 24 * s, mouthY + 6 * s);
    metalGrad.addColorStop(0, '#B9C7D4');
    metalGrad.addColorStop(0.4, '#FFFFFF');
    metalGrad.addColorStop(0.65, '#C8D6E4');
    metalGrad.addColorStop(1, '#8FA0B2');
    ctx.fillStyle = metalGrad;
    ctx.fillRect(cx - 24 * s, mouthY - 6 * s, 48 * s, 12 * s);

    ctx.strokeStyle = '#4C5B6B';
    ctx.lineWidth = 1.8 * s;
    for (let i = -18; i <= 18; i += 7.2) {
      ctx.beginPath();
      ctx.moveTo(cx + i * s, mouthY - 6 * s);
      ctx.lineTo(cx + i * s, mouthY + 6 * s);
      ctx.stroke();
    }
  } else {
    // Upper + lower lip shading
    const curveOffset = opts.smirk ? 6 * s : opts.frown ? -5 * s : 2 * s;
    ctx.fillStyle = 'rgba(130, 58, 48, 0.72)';
    ctx.beginPath();
    ctx.moveTo(cx - 25 * s, mouthY);
    ctx.quadraticCurveTo(cx, mouthY - 6 * s, cx + 25 * s, mouthY - (opts.smirk ? 3 * s : 0));
    ctx.quadraticCurveTo(cx, mouthY + 11 * s + curveOffset * 0.4, cx - 25 * s, mouthY);
    ctx.fill();

    ctx.strokeStyle = '#52241D';
    ctx.lineWidth = 4.0 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 24 * s, mouthY);
    ctx.quadraticCurveTo(cx, mouthY + curveOffset, cx + 24 * s, mouthY - (opts.smirk ? 4 * s : 0));
    ctx.stroke();

    // Subtle lower-lip catchlight
    ctx.fillStyle = 'rgba(255, 225, 210, 0.2)';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 5 * s, 10 * s, 2.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = budget.anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface SculptedHeadResult {
  group: THREE.Group;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
}

/**
 * Vertex-sculpted anatomical adult cranium with brow ridge, cheekbones, nasal bridge,
 * chin taper, sculpted ears, and animated blinking eyelids.
 */
export function createSculptedHead(
  faceTex: THREE.CanvasTexture,
  skinColor: number,
  browHex = '#201610'
): THREE.Group & {
  userData: {
    eyelidL?: THREE.Mesh;
    eyelidR?: THREE.Mesh;
    browL?: THREE.Mesh;
    browR?: THREE.Mesh;
    mouthSmile?: THREE.Mesh;
    mouthFrown?: THREE.Mesh;
    exprState?: {
      browY: number;
      browRot: number;
      smileScale: number;
      frownScale: number;
    };
  };
} {
  const budget = getProceduralDetailBudget();
  const headGroup = new THREE.Group();

  // Sphere rotated -PI/2 around Y so UV u=0.5 aligns cleanly with +Z face front
  const geo = new THREE.SphereGeometry(0.114, budget.headSegmentsW, budget.headSegmentsH);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    // Original sphere coordinates before -PI/2 rotation: +X is face front, +Z is right side
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);

    const len = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
    const nx = ox / len; // +1 at front of face
    const ny = oy / len; // +1 at crown, -1 at chin
    const nz = oz / len; // +-1 at ears

    let sx = ox * 0.98;
    let sy = oy * 1.15;
    let sz = oz * 0.91;

    // Jaw taper below cheek level
    if (ny < -0.08) {
      const t = Math.min(1, (-ny - 0.08) / 0.92);
      sz *= 1 - t * 0.26;
      // Defined chin prominence
      if (nx > 0.35 && ny < -0.45 && Math.abs(nz) < 0.35) {
        sx += 0.011 * (1 - Math.abs(nz) / 0.35);
      }
    }

    // Subtle brow ridge & recessed eye sockets
    if (nx > 0.55) {
      const browBand = Math.exp(-Math.pow((ny - 0.22) / 0.1, 2));
      sx += 0.008 * browBand * Math.max(0, 1 - Math.abs(nz) * 1.2);

      // Eye socket recess
      const socketY = Math.exp(-Math.pow((ny - 0.09) / 0.085, 2));
      const socketZ = Math.exp(-Math.pow((Math.abs(nz) - 0.26) / 0.11, 2));
      sx -= 0.007 * socketY * socketZ;

      // Cheekbone planes
      const cheekY = Math.exp(-Math.pow((ny + 0.07) / 0.12, 2));
      const cheekZ = Math.exp(-Math.pow((Math.abs(nz) - 0.44) / 0.16, 2));
      sx += 0.008 * cheekY * cheekZ;
      sz += Math.sign(nz) * 0.006 * cheekY * cheekZ;

      // Sculpted nasal bridge & tip
      const noseZ = Math.exp(-Math.pow(nz / 0.095, 2));
      const noseY = Math.exp(-Math.pow((ny + 0.06) / 0.14, 2));
      sx += 0.019 * noseZ * noseY;
    }

    // Flatten back of skull slightly at base
    if (nx < -0.5 && ny < -0.1) {
      sx *= 0.93;
    }

    pos.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();

  const headMat = createSubsurfacePhysicalMaterial({
    map: faceTex,
    color: 0xf7efe8,
    roughness: 0.68,
    metalness: 0.01,
    sheen: 0.14,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xe8b89e),
    sssTintHex: 0xff8a5b,
    sssStrength: 0.22,
  });
  const cranium = new THREE.Mesh(geo, headMat);
  cranium.rotation.y = -Math.PI / 2;
  cranium.castShadow = true;
  cranium.receiveShadow = true;

  // Sculpted ears with warm backlit subsurface translucency
  const earMat = createSubsurfacePhysicalMaterial({
    color: skinColor,
    roughness: 0.62,
    sheen: 0.18,
    sheenColor: new THREE.Color(0xffccb2),
    sssTintHex: 0xff7a4d,
    sssStrength: 0.28,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinColor).multiplyScalar(0.76),
    roughness: 0.72,
  });
  for (const side of [-1, 1]) {
    const earGroup = new THREE.Group();
    const helix = new THREE.Mesh(new THREE.SphereGeometry(0.023, 12, 10), earMat);
    helix.scale.set(0.45, 1.32, 0.78);
    const concha = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), earInnerMat);
    concha.scale.set(0.45, 1.05, 0.7);
    concha.position.set(side * 0.004, -0.002, 0.004);
    earGroup.add(helix, concha);
    earGroup.position.set(side * 0.102, 0.002, -0.006);
    earGroup.rotation.y = side * 0.22;
    headGroup.add(earGroup);
  }

  // Animated blinking eyelid shells (sit flush over eye sockets when closed)
  const lidGeo = new THREE.SphereGeometry(0.019, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const eyelidL = new THREE.Mesh(lidGeo, earMat);
  eyelidL.scale.set(1.05, 0.72, 0.65);
  eyelidL.position.set(-0.032, 0.016, 0.095);
  eyelidL.visible = false;

  const eyelidR = eyelidL.clone();
  eyelidR.position.x = 0.032;
  eyelidR.visible = false;

  // Sculpted 3D expressive eyebrows seated flush on the brow ridge for live emotion animation
  const browMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(browHex),
    roughness: 0.85,
  });
  const browGeo = new THREE.CapsuleGeometry(0.0044, 0.028, 4, 8);
  browGeo.rotateZ(Math.PI / 2);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.034, 0.036, 0.104);
  browL.rotation.y = -0.22;

  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.034, 0.036, 0.104);
  browR.rotation.y = 0.22;

  // Expressive 3D mouth accents (subtle bright smile arc / dark grimace arc scaled smoothly by expression)
  const smileGeo = new THREE.TorusGeometry(0.018, 0.0032, 6, 12, Math.PI * 0.78);
  const smileMat = new THREE.MeshStandardMaterial({ color: 0xf4eee8, roughness: 0.35 });
  const mouthSmile = new THREE.Mesh(smileGeo, smileMat);
  mouthSmile.position.set(0, -0.042, 0.104);
  mouthSmile.rotation.z = Math.PI * 1.11;
  mouthSmile.scale.set(0.001, 0.001, 0.001);
  mouthSmile.visible = false;

  const frownGeo = new THREE.TorusGeometry(0.017, 0.003, 6, 12, Math.PI * 0.72);
  const frownMat = new THREE.MeshStandardMaterial({ color: 0x3b1a16, roughness: 0.72 });
  const mouthFrown = new THREE.Mesh(frownGeo, frownMat);
  mouthFrown.position.set(0, -0.058, 0.103);
  mouthFrown.rotation.z = Math.PI * 0.14;
  mouthFrown.scale.set(0.001, 0.001, 0.001);
  mouthFrown.visible = false;

  headGroup.add(cranium, eyelidL, eyelidR, browL, browR, mouthSmile, mouthFrown);
  headGroup.userData.eyelidL = eyelidL;
  headGroup.userData.eyelidR = eyelidR;
  headGroup.userData.browL = browL;
  headGroup.userData.browR = browR;
  headGroup.userData.mouthSmile = mouthSmile;
  headGroup.userData.mouthFrown = mouthFrown;
  headGroup.userData.exprState = { browY: 0.036, browRot: 0, smileScale: 0, frownScale: 0 };
  return headGroup;
}

/**
 * Builds a realistic multi-part sneaker or work boot (outsole, midsole, upper, toe cap, tongue, laces).
 */
export function createDetailedFootwear(opts: {
  upperColor: number;
  soleColor?: number;
  accentColor?: number;
  isBoot?: boolean;
}): THREE.Group {
  const shoe = new THREE.Group();
  const upperMat = createFabricPBRMaterial({
    color: opts.upperColor,
    pattern: opts.isBoot ? 'leather' : 'canvas',
    repeatX: 2,
    repeatY: 2,
    roughness: opts.isBoot ? 0.56 : 0.78,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: opts.soleColor ?? (opts.isBoot ? 0x1b1714 : 0xebe8e0),
    roughness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentColor ?? 0xf3f4f6,
    roughness: 0.75,
  });

  // Outsole + rubber tread
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.024, 0.235), soleMat);
  sole.position.set(0, 0.012, 0.035);
  sole.castShadow = true;

  // Main contoured upper vamp
  const vamp = new THREE.Mesh(new THREE.BoxGeometry(0.092, opts.isBoot ? 0.088 : 0.056, 0.16), upperMat);
  vamp.position.set(0, opts.isBoot ? 0.064 : 0.05, 0.005);
  vamp.castShadow = true;

  // Rounded toe box
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 10), upperMat);
  toe.scale.set(0.98, 0.62, 1.32);
  toe.position.set(0, 0.044, 0.092);

  // Tongue + collar cuff
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.056, opts.isBoot ? 0.075 : 0.045, 0.03), accentMat);
  tongue.position.set(0, opts.isBoot ? 0.095 : 0.072, 0.048);
  tongue.rotation.x = -0.35;

  shoe.add(sole, vamp, toe, tongue);

  // Crisscross lace bars
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.006, 0.009), accentMat);
    lace.position.set(0, 0.066 - i * 0.008, 0.052 + i * 0.022);
    shoe.add(lace);
  }

  return shoe;
}

/**
 * Builds an articulated hand with sculpted palm, thumb, and 4 curved fingers.
 */
export function createDetailedHand(skinMat: THREE.Material, side: -1 | 1): THREE.Group {
  const hand = new THREE.Group();
  // Tapered wrist bridge + rounded palm block (eliminates sharp box edges)
  const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 8), skinMat);
  wrist.scale.set(1.05, 0.72, 0.78);
  wrist.position.set(0, -0.006, 0);

  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.032, 6, 10), skinMat);
  palm.scale.set(1.12, 1.0, 0.56);
  palm.position.set(0, -0.036, 0);
  palm.castShadow = true;

  // Subtle sculpted knuckle bar
  const knuckles = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.044, 5, 8), skinMat);
  knuckles.rotation.z = Math.PI / 2;
  knuckles.position.set(0, -0.068, 0.004);
  hand.add(wrist, palm, knuckles);

  // Articulated thumb (base + tip)
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.031, 4, 8), skinMat);
  thumb.position.set(-side * 0.033, -0.038, 0.013);
  thumb.rotation.z = side * 0.52;
  thumb.rotation.x = 0.28;
  hand.add(thumb);

  // 4 gently curved tapered fingers with natural arc
  const fingerLens = [0.031, 0.037, 0.034, 0.025];
  const fingerAngles = [-0.06, -0.01, 0.03, 0.08];
  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, fingerLens[f], 4, 8), skinMat);
    finger.position.set(-0.021 + f * 0.014, -0.085 - (f === 1 ? 0.004 : 0), 0.009);
    finger.rotation.x = 0.24;
    finger.rotation.z = fingerAngles[f];
    hand.add(finger);
  }
  return hand;
}

export interface HumanoidRigParts {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  forearmL: THREE.Group;
  forearmR: THREE.Group;
  handL: THREE.Group;
  handR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  blinkTimer: number;
  nextBlinkAt: number;
  doubleBlinkPending?: boolean;
}

export function createBaseHumanoidRig(opts: {
  skinHex: string;
  skinColor: number;
  shirtColor: number;
  shirtAccentColor?: number;
  shirtPattern?: FabricPattern;
  pantsColor: number;
  pantsPattern?: FabricPattern;
  shoeColor: number;
  shoeSoleColor?: number;
  isBoot?: boolean;
  shortSleeves?: boolean;
  rolledSleeves?: boolean;
  beltColor?: number;
  eyeHex?: string;
  browHex?: string;
  stubbleAlpha?: number;
  goateeHex?: string | null;
  mustacheHex?: string | null;
  silverGrillz?: boolean;
  smirk?: boolean;
  frown?: boolean;
  tiredEyes?: boolean;
  cheekLines?: boolean;
  heightScale?: number;
  torsoBulk?: number;
}): HumanoidRigParts {
  const budget = getProceduralDetailBudget();
  const root = new THREE.Group();
  const s = opts.heightScale ?? 1.0;
  const bulk = opts.torsoBulk ?? 1.0;

  // Ground contact shadow flush at Y = 0
  root.add(createContactShadowDisc(0.46, 0.42));

  const skinMat = createSubsurfacePhysicalMaterial({
    color: opts.skinColor,
    roughness: 0.58,
    metalness: 0.02,
    sheen: 0.2,
    sheenColor: new THREE.Color(0xffcfb8),
    sssTintHex: 0xff8a5b,
    sssStrength: 0.18,
  });
  const shirtMat = createFabricPBRMaterial({
    color: opts.shirtColor,
    accentColor: opts.shirtAccentColor,
    pattern: opts.shirtPattern ?? 'cotton',
    repeatX: 3,
    repeatY: 3,
  });
  const pantsMat = createFabricPBRMaterial({
    color: opts.pantsColor,
    pattern: opts.pantsPattern ?? 'denim',
    repeatX: 3,
    repeatY: 4,
  });
  const beltMat = createFabricPBRMaterial({
    color: opts.beltColor ?? 0x2a1d15,
    pattern: 'leather',
    repeatX: 2,
    repeatY: 1,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: 0xc2b280,
    roughness: 0.28,
    metalness: 0.88,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.92 * s;
  root.add(hips);

  // Sculpted Pelvis & Waistband
  const pelvisPts = [
    new THREE.Vector2(0.0, -0.1),
    new THREE.Vector2(0.155 * bulk, -0.09),
    new THREE.Vector2(0.175 * bulk, 0.0),
    new THREE.Vector2(0.168 * bulk, 0.085),
    new THREE.Vector2(0.0, 0.09),
  ];
  const pelvisGeo = weldTubeSeamNormals(new THREE.LatheGeometry(pelvisPts, budget.limbSegments));
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.scale.set(1.06, 1.0, 0.72);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Leather belt + metallic buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172 * bulk, 0.174 * bulk, 0.04, budget.limbSegments),
    beltMat
  );
  belt.scale.set(1.07, 1.0, 0.74);
  belt.position.y = 0.072;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.022), buckleMat);
  buckle.position.set(0, 0.072, 0.128 * bulk);
  hips.add(belt, buckle);

  // Articulated 2-Segment Legs (Thigh -> Knee/Shin -> Detailed Footwear)
  const makeLeg = (xSign: number) => {
    const leg = new THREE.Group();
    leg.position.set(xSign * 0.102 * bulk, -0.04, 0);

    const thighGeo = weldTubeSeamNormals(
      new THREE.CylinderGeometry(0.086 * bulk, 0.068 * bulk, 0.43 * s, budget.limbSegments)
    );
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.21 * s;
    thigh.castShadow = true;
    thigh.receiveShadow = true;

    // Knee cap bridge
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.066 * bulk, 12, 10), pantsMat);
    knee.position.y = -0.42 * s;
    leg.add(thigh, knee);

    const shin = new THREE.Group();
    shin.position.y = -0.42 * s;

    const calfGeo = weldTubeSeamNormals(
      new THREE.CylinderGeometry(0.066 * bulk, 0.054 * bulk, 0.39 * s, budget.limbSegments)
    );
    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.position.y = -0.195 * s;
    calf.castShadow = true;
    calf.receiveShadow = true;

    // Rolled denim hem cuff above shoe
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.054 * bulk, 0.012, 8, 14), pantsMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.385 * s;

    const footwear = createDetailedFootwear({
      upperColor: opts.shoeColor,
      soleColor: opts.shoeSoleColor,
      isBoot: opts.isBoot,
    });
    footwear.position.set(0, -0.46 * s, 0);

    shin.add(calf, cuff, footwear);
    leg.add(shin);
    return { leg, shin };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  hips.add(leftLeg.leg, rightLeg.leg);

  // Closed-Shoulder Sculpted Anatomical Torso (Lathe profile with ribcage/pectoral/waist contour)
  const torso = new THREE.Group();
  torso.position.y = 0.085;
  hips.add(torso);

  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.158 * bulk, 0.01),
    new THREE.Vector2(0.154 * bulk, 0.13 * s),
    new THREE.Vector2(0.184 * bulk, 0.31 * s),
    new THREE.Vector2(0.198 * bulk, 0.43 * s),
    new THREE.Vector2(0.174 * bulk, 0.482 * s),
    new THREE.Vector2(0.112 * bulk, 0.515 * s),
    new THREE.Vector2(0.068 * bulk, 0.53 * s),
    new THREE.Vector2(0.0, 0.532 * s),
  ];
  const chestGeo = weldTubeSeamNormals(new THREE.LatheGeometry(torsoPts, budget.limbSegments + 4));
  const chest = new THREE.Mesh(chestGeo, shirtMat);
  chest.scale.set(1.14, 1.0, 0.69);
  chest.castShadow = true;
  chest.receiveShadow = true;

  // Seamless sloped trapezius & shoulder yoke (blends chest cleanly into arms)
  const shoulderBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.056 * bulk, 0.215 * bulk, 8, budget.limbSegments),
    shirtMat
  );
  shoulderBridge.rotation.z = Math.PI / 2;
  shoulderBridge.scale.set(1.0, 0.88, 0.96);
  shoulderBridge.position.set(0, 0.448 * s, 0);
  shoulderBridge.castShadow = true;

  // Crewneck collar rib
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.068 * bulk, 0.014, 8, 18),
    shirtMat
  );
  collar.rotation.x = Math.PI / 2 + 0.14;
  collar.position.set(0, 0.518 * s, 0.01);

  // Anatomical neck with slight forward pitch
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.049, 0.06, 0.118, 14),
    skinMat
  );
  neck.position.set(0, 0.558 * s, 0.008);
  neck.rotation.x = 0.07;
  torso.add(chest, shoulderBridge, collar, neck);

  // Articulated 2-Segment Arms (continuous tapered capsule flow out of shoulder socket)
  const makeArm = (xSign: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(xSign * 0.194 * bulk, 0.436 * s, 0);

    const upperMat = shirtMat;
    const lowerMat = opts.shortSleeves || opts.rolledSleeves ? skinMat : shirtMat;

    // Continuous tapered upper-arm capsule (eliminates segmented ball-cap shoulder look)
    const upperGeo = weldTubeSeamNormals(
      new THREE.CapsuleGeometry(0.052 * bulk, 0.195 * s, 8, budget.limbSegments)
    );
    const upper = new THREE.Mesh(upperGeo, upperMat);
    upper.scale.set(0.96, 1.0, 0.94);
    upper.position.set(xSign * 0.008, -0.118 * s, 0);
    upper.castShadow = true;
    arm.add(upper);

    if (opts.shortSleeves || opts.rolledSleeves) {
      const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.051 * bulk, 0.011, 8, 14), shirtMat);
      sleeveCuff.rotation.x = Math.PI / 2;
      sleeveCuff.position.set(xSign * 0.008, -0.235 * s, 0);
      arm.add(sleeveCuff);
    }

    const forearm = new THREE.Group();
    forearm.position.set(xSign * 0.008, -0.258 * s, 0);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.046 * bulk, 10, 10), lowerMat);
    const lowerGeo = weldTubeSeamNormals(
      new THREE.CylinderGeometry(0.046 * bulk, 0.036, 0.25 * s, budget.limbSegments)
    );
    const lower = new THREE.Mesh(lowerGeo, lowerMat);
    lower.position.y = -0.125 * s;
    lower.castShadow = true;
    forearm.add(elbow, lower);

    if (!opts.shortSleeves && !opts.rolledSleeves) {
      const wristCuff = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0095, 8, 12), shirtMat);
      wristCuff.rotation.x = Math.PI / 2;
      wristCuff.position.y = -0.244 * s;
      forearm.add(wristCuff);
    }

    const hand = createDetailedHand(skinMat, xSign);
    hand.position.y = -0.258 * s;
    forearm.add(hand);

    arm.add(forearm);
    return { arm, forearm, hand };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm.arm, rightArm.arm);

  // Sculpted Anatomical Head + 512px Portrait
  const faceTex = createProceduralFaceTexture({
    skinHex: opts.skinHex,
    eyeHex: opts.eyeHex,
    browHex: opts.browHex,
    stubbleAlpha: opts.stubbleAlpha,
    goateeHex: opts.goateeHex,
    mustacheHex: opts.mustacheHex,
    silverGrillz: opts.silverGrillz,
    smirk: opts.smirk,
    frown: opts.frown,
    tiredEyes: opts.tiredEyes,
    cheekLines: opts.cheekLines,
  });
  const head = createSculptedHead(faceTex, opts.skinColor, opts.browHex ?? '#201610');
  head.position.set(0, 0.675 * s, 0.012);
  torso.add(head);

  return {
    root,
    hips,
    torso,
    head,
    armL: leftArm.arm,
    armR: rightArm.arm,
    forearmL: leftArm.forearm,
    forearmR: rightArm.forearm,
    handL: leftArm.hand,
    handR: rightArm.hand,
    legL: leftLeg.leg,
    legR: rightLeg.leg,
    shinL: leftLeg.shin,
    shinR: rightLeg.shin,
    blinkTimer: 0,
    nextBlinkAt: 2.2 + Math.random() * 2.5,
  };
}

/**
 * Animates subtle breathing chest motion and periodic natural eye blinks (with 18% double-blink) on any flagship rig.
 */
export function updateRigBlinkingAndBreath(parts: HumanoidRigParts, dt: number, elapsed: number): void {
  parts.blinkTimer += dt;
  const lidL = parts.head.userData.eyelidL as THREE.Mesh | undefined;
  const lidR = parts.head.userData.eyelidR as THREE.Mesh | undefined;
  if (lidL && lidR) {
    const blinking = parts.blinkTimer >= parts.nextBlinkAt && parts.blinkTimer <= parts.nextBlinkAt + 0.125;
    lidL.visible = blinking;
    lidR.visible = blinking;
    if (parts.blinkTimer > parts.nextBlinkAt + 0.125) {
      parts.blinkTimer = 0;
      if (parts.doubleBlinkPending) {
        parts.doubleBlinkPending = false;
        parts.nextBlinkAt = 2.6 + Math.random() * 3.4;
      } else if (Math.random() < 0.18) {
        // Natural quick double-blink
        parts.doubleBlinkPending = true;
        parts.nextBlinkAt = 0.11;
      } else {
        parts.nextBlinkAt = 2.6 + Math.random() * 3.4;
      }
    }
  }
  const breath = 1 + Math.sin(elapsed * 2.2) * 0.012;
  parts.torso.scale.set(breath, 1, breath);
}

/**
 * Smoothly interpolates sculpted 3D brow ridges and mouth expression meshes on any humanoid rig.
 */
export function applyFacialExpression(
  parts: HumanoidRigParts,
  expression: FacialExpression,
  dt: number
): void {
  const ud = parts.head.userData as {
    browL?: THREE.Mesh;
    browR?: THREE.Mesh;
    mouthSmile?: THREE.Mesh;
    mouthFrown?: THREE.Mesh;
    exprState?: { browY: number; browRot: number; smileScale: number; frownScale: number };
  };
  if (!ud.browL || !ud.browR || !ud.exprState) return;

  let targetBrowY = 0.036;
  let targetBrowRot = 0.0;
  let targetSmile = 0.0;
  let targetFrown = 0.0;

  if (expression === 'eager') {
    targetBrowY = 0.043;
    targetBrowRot = -0.14;
    targetSmile = 0.45;
  } else if (expression === 'delighted') {
    targetBrowY = 0.045;
    targetBrowRot = -0.18;
    targetSmile = 1.0;
  } else if (expression === 'impatient') {
    targetBrowY = 0.030;
    targetBrowRot = 0.24;
    targetFrown = 0.55;
  } else if (expression === 'disgusted') {
    targetBrowY = 0.027;
    targetBrowRot = 0.36;
    targetFrown = 1.0;
  }

  const k = 1 - Math.exp(-9.5 * dt);
  ud.exprState.browY += (targetBrowY - ud.exprState.browY) * k;
  ud.exprState.browRot += (targetBrowRot - ud.exprState.browRot) * k;
  ud.exprState.smileScale += (targetSmile - ud.exprState.smileScale) * k;
  ud.exprState.frownScale += (targetFrown - ud.exprState.frownScale) * k;

  ud.browL.position.y = ud.exprState.browY;
  ud.browR.position.y = ud.exprState.browY;
  ud.browL.rotation.z = -ud.exprState.browRot;
  ud.browR.rotation.z = ud.exprState.browRot;

  if (ud.mouthSmile) {
    const s = ud.exprState.smileScale;
    ud.mouthSmile.visible = s > 0.06;
    if (ud.mouthSmile.visible) {
      ud.mouthSmile.scale.set(0.65 + s * 0.45, 0.55 + s * 0.55, 1.0);
    }
  }
  if (ud.mouthFrown) {
    const f = ud.exprState.frownScale;
    ud.mouthFrown.visible = f > 0.06;
    if (ud.mouthFrown.visible) {
      ud.mouthFrown.scale.set(0.65 + f * 0.4, 0.55 + f * 0.55, 1.0);
    }
  }
}

// Reusable scratch objects for zero-GC world-space head look-at solver
const _lookMatParentInv = new THREE.Matrix4();
const _lookTargetLocal = new THREE.Vector3();
const _lookDelta = new THREE.Vector3();

/**
 * Zero-GC damped world-space neck/head look-at tracker.
 * Smoothly rotates `parts.head` toward `targetWorldPos` clamped to anatomical neck limits.
 */
export function updateHeadLookAt(
  parts: HumanoidRigParts,
  targetWorldPos: THREE.Vector3,
  dt: number,
  maxYaw = 0.62,
  maxPitch = 0.32
): void {
  const parent = parts.head.parent;
  if (!parent) return;

  parent.updateWorldMatrix(true, false);
  _lookMatParentInv.copy(parent.matrixWorld).invert();
  _lookTargetLocal.copy(targetWorldPos).applyMatrix4(_lookMatParentInv);
  _lookDelta.subVectors(_lookTargetLocal, parts.head.position);

  const horiz = Math.hypot(_lookDelta.x, _lookDelta.z);
  if (horiz < 1e-4 && Math.abs(_lookDelta.y) < 1e-4) return;

  // Front of sculpted head faces +Z in local parent space
  const rawYaw = Math.atan2(_lookDelta.x, _lookDelta.z);
  const rawPitch = -Math.atan2(_lookDelta.y, Math.max(0.05, horiz));
  const clampedYaw = Math.max(-maxYaw, Math.min(maxYaw, rawYaw));
  const clampedPitch = Math.max(-maxPitch, Math.min(maxPitch, rawPitch));

  const k = 1 - Math.exp(-7 * dt);
  parts.head.rotation.y += (clampedYaw - parts.head.rotation.y) * k;
  parts.head.rotation.x += (clampedPitch - parts.head.rotation.x) * k;
}

// Reusable scratch vectors/matrices for zero-GC analytic 2-bone IK
const _ikMatParentInv = new THREE.Matrix4();
const _ikMatRootToParent = new THREE.Matrix4();
const _ikTargetLocal = new THREE.Vector3();
const _ikStart = new THREE.Vector3();
const _ikToTarget = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikPoleDir = new THREE.Vector3();
const _ikSide = new THREE.Vector3();
const _ikBendDir = new THREE.Vector3();
const _ikUpperDir = new THREE.Vector3();
const _ikLowerDir = new THREE.Vector3();
const _ikDown = new THREE.Vector3(0, -1, 0);
const _ikQuatUpper = new THREE.Quaternion();
const _ikQuatLower = new THREE.Quaternion();
const _ikQuatInvUpper = new THREE.Quaternion();

export interface TwoBoneIKParams {
  root: THREE.Object3D;
  upperJoint: THREE.Object3D;
  lowerJoint: THREE.Object3D;
  upperLen: number;
  lowerLen: number;
  targetInRoot: THREE.Vector3;
  poleInParent: THREE.Vector3;
  bendSign: 1 | -1;
}

/**
 * Exact analytic 2-bone IK solver orienting a shoulder/elbow or hip/knee chain (whose rest axis is -Y)
 * so the hand/foot lands directly on `targetInRoot` (e.g. BMX handlebar grips, pedals, moped footboard).
 */
export function poseTwoBoneLimb(params: TwoBoneIKParams): void {
  const { root, upperJoint, lowerJoint, upperLen, lowerLen, targetInRoot, poleInParent, bendSign } = params;
  const parent = upperJoint.parent;
  if (!parent) return;

  root.updateMatrixWorld(true);
  _ikMatParentInv.copy(parent.matrixWorld).invert();
  _ikMatRootToParent.multiplyMatrices(_ikMatParentInv, root.matrixWorld);
  _ikTargetLocal.copy(targetInRoot).applyMatrix4(_ikMatRootToParent);

  _ikStart.copy(upperJoint.position);
  _ikToTarget.subVectors(_ikTargetLocal, _ikStart);
  const rawDist = _ikToTarget.length();
  const minDist = Math.abs(upperLen - lowerLen) + 0.012;
  const maxDist = upperLen + lowerLen - 0.008;
  const dist = Math.max(minDist, Math.min(maxDist, rawDist));

  if (rawDist > 1e-5) {
    _ikDir.copy(_ikToTarget).divideScalar(rawDist);
  } else {
    _ikDir.set(0, -1, 0);
  }

  // Orthogonalize pole hint relative to target ray
  _ikPoleDir.copy(poleInParent);
  const dotPole = _ikPoleDir.dot(_ikDir);
  _ikPoleDir.addScaledVector(_ikDir, -dotPole);
  if (_ikPoleDir.lengthSq() < 1e-6) {
    _ikPoleDir.set(0, 0, bendSign);
    _ikPoleDir.addScaledVector(_ikDir, -_ikPoleDir.dot(_ikDir));
  }
  _ikPoleDir.normalize();

  // Law of cosines for shoulder/hip lift angle
  const cosAlpha = Math.max(-1, Math.min(1, (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist)));
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  // Upper bone direction in parent space
  _ikBendDir.copy(_ikPoleDir).multiplyScalar(sinAlpha);
  _ikUpperDir.copy(_ikDir).multiplyScalar(cosAlpha).add(_ikBendDir).normalize();

  // Elbow world-in-parent position -> lower bone direction in parent space
  _ikSide.copy(_ikStart).addScaledVector(_ikUpperDir, upperLen);
  _ikLowerDir.subVectors(_ikTargetLocal, _ikSide).normalize();

  _ikQuatUpper.setFromUnitVectors(_ikDown, _ikUpperDir);
  upperJoint.quaternion.copy(_ikQuatUpper);

  _ikQuatInvUpper.copy(_ikQuatUpper).invert();
  _ikLowerDir.applyQuaternion(_ikQuatInvUpper).normalize();
  _ikQuatLower.setFromUnitVectors(_ikDown, _ikLowerDir);
  lowerJoint.quaternion.copy(_ikQuatLower);
}

