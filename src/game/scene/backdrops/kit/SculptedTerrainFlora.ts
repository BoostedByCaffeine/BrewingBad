import * as THREE from 'three/webgpu';
import {
  type DetailTier,
  createSeededRng,
  mergeStaticGeometries,
  placeGeo,
} from './GeometryMergeUtils';

/**
 * Vertex-sculpted stratified New Mexico sandstone mesa/butte with wide talus apron,
 * fluted vertical cliff ribs, stepped sedimentary ledges, and eroded caprock plateau.
 */
export function createErodedMesaGeometry(variant: number, detail: DetailTier): THREE.BufferGeometry {
  const radSegs = detail === 'high' ? 32 : detail === 'medium' ? 22 : 14;
  const heightSegs = detail === 'high' ? 14 : detail === 'medium' ? 10 : 6;
  const rand = createSeededRng(701 + variant * 131);

  // Build radial height profile from base (y=0) to caprock plateau (y=1)
  const geo = new THREE.CylinderGeometry(0.46, 1.0, 1.0, radSegs, heightSegs, false);
  geo.translate(0, 0.5, 0);

  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;
  const phaseC = rand() * Math.PI * 2;
  const elongX = 1.0 + rand() * 0.42;
  const elongZ = 0.78 + rand() * 0.36;

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);

    // Classic Southwest stepped mesa silhouette: wide talus slope -> sheer cliff -> middle bench -> sheer caprock
    let profileMul = 1.0;
    if (y < 0.28) {
      // Flared sandy rubble talus apron
      const t = y / 0.28;
      profileMul = 1.38 - t * 0.42;
    } else if (y < 0.58) {
      // Lower sheer cliff wall with slight inward step
      const t = (y - 0.28) / 0.3;
      profileMul = 0.96 - t * 0.12;
    } else if (y < 0.72) {
      // Eroded sedimentary bench ledge
      const t = (y - 0.58) / 0.14;
      profileMul = 0.84 - t * 0.16;
    } else {
      // Steep upper sandstone caprock with flat weathered summit
      const t = (y - 0.72) / 0.28;
      profileMul = 0.68 - t * 0.05;
    }

    // Asymmetric cliff buttresses + vertical water-carved erosion gullies
    const lobe =
      1.0 +
      Math.sin(ang * 2 + phaseA) * 0.22 +
      Math.cos(ang * 3 + phaseB) * 0.14 +
      Math.sin(ang * 5 + phaseC) * 0.09;
    const gully = Math.sin(ang * 9 + phaseB * 2) * (y > 0.12 && y < 0.94 ? 0.065 : 0.02);
    // Horizontal sedimentary strata ribs
    const strata = Math.sin(y * Math.PI * 10) * 0.026;

    const finalScale = profileMul * (lobe + gully + strata);
    if (r > 0.001) {
      const dirX = x / r;
      const dirZ = z / r;
      const targetR = r * finalScale;
      x = dirX * targetR * elongX;
      z = dirZ * targetR * elongZ;
    }
    // Slight summit undulation so caprock isn't ruler-flat
    if (y > 0.96) {
      y += Math.sin(ang * 3 + phaseA) * 0.022 * r;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Stratified wind-carved desert sandstone boulder with flat bedding planes and chiseled ledges.
 */
export function createStratifiedBoulderGeometry(seed: number, detail: DetailTier): THREE.BufferGeometry {
  const subdivisions = detail === 'high' ? 2 : 1;
  const geo = new THREE.IcosahedronGeometry(1.0, subdivisions);
  const rand = createSeededRng(seed);
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const sx = 0.95 + rand() * 0.55;
  const sy = 0.55 + rand() * 0.35;
  const sz = 0.85 + rand() * 0.45;

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = Math.atan2(z, x);
    // Horizontal rock fracture ledges + directional facet flattening
    const strataStep = Math.sin(y * 7.5 + p1) * 0.11;
    const ridge = Math.cos(ang * 3 + p2) * 0.16 + Math.sin(ang * 5 - p1) * 0.08;
    const scale = 1.0 + strataStep + ridge;

    x = x * scale * sx;
    y = y * scale * sy;
    z = z * scale * sz;

    // Flatten bottom half slightly so boulders sit heavily embedded in desert dirt
    if (y < -0.15) {
      y = -0.15 + (y + 0.15) * 0.35;
    }
    pos.setXYZ(i, x, y + 0.32, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted ribbed New Mexico Saguaro cactus with tapered lathed trunk and organically curved
 * TubeGeometry elbow arms (2 or 3 arms depending on variant).
 */
export function createSculptedSaguaroGeometry(variant: number, detail: DetailTier): THREE.BufferGeometry {
  const radSegs = detail === 'high' ? 12 : detail === 'medium' ? 9 : 7;
  const parts: THREE.BufferGeometry[] = [];

  // Tapered lathed main trunk with slightly swollen belly and rounded crown
  const trunkPts: THREE.Vector2[] = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.22, 0.65),
    new THREE.Vector2(0.27, 2.0),
    new THREE.Vector2(0.26, 3.6),
    new THREE.Vector2(0.21, 4.35),
    new THREE.Vector2(0.11, 4.58),
    new THREE.Vector2(0.0, 4.66),
  ];
  const trunk = new THREE.LatheGeometry(trunkPts, radSegs);
  parts.push(trunk);

  // Helper for curved elbow cactus arm
  const addArm = (startY: number, dirX: number, dirZ: number, reach: number, rise: number, r: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dirX * 0.16, startY, dirZ * 0.16),
      new THREE.Vector3(dirX * (reach * 0.85), startY - 0.04, dirZ * (reach * 0.85)),
      new THREE.Vector3(dirX * reach, startY + 0.42, dirZ * reach),
      new THREE.Vector3(dirX * (reach * 0.96), startY + rise, dirZ * (reach * 0.96)),
    ]);
    const tubeSegs = detail === 'high' ? 12 : 8;
    const arm = new THREE.TubeGeometry(curve, tubeSegs, r, Math.max(6, radSegs - 2), false);
    parts.push(arm);
    // Rounded hemispherical tip cap
    const cap = new THREE.SphereGeometry(r, Math.max(6, radSegs - 2), 6);
    placeGeo(cap, dirX * (reach * 0.96), startY + rise, dirZ * (reach * 0.96));
    parts.push(cap);
  };

  if (variant % 3 === 0) {
    addArm(1.75, 1, 0.08, 0.78, 1.85, 0.165);
    addArm(2.45, -1, -0.14, 0.72, 1.55, 0.155);
  } else if (variant % 3 === 1) {
    addArm(1.6, 0.92, 0.35, 0.82, 1.95, 0.17);
    addArm(2.2, -0.88, 0.42, 0.7, 1.4, 0.15);
    if (detail !== 'low') {
      addArm(2.75, 0.12, -0.98, 0.65, 1.25, 0.14);
    }
  } else {
    addArm(2.05, -0.96, 0.2, 0.74, 1.65, 0.16);
    addArm(1.48, 0.95, -0.25, 0.66, 1.32, 0.145);
  }

  return mergeStaticGeometries(parts);
}

/**
 * Spiky radiating New Mexico yucca / agave desert rosette (curved sword leaves + woody center).
 */
export function createYuccaRosetteGeometry(detail: DetailTier): THREE.BufferGeometry {
  const leafCount = detail === 'high' ? 16 : detail === 'medium' ? 11 : 7;
  const parts: THREE.BufferGeometry[] = [];

  for (let i = 0; i < leafCount; i++) {
    const ring = i < leafCount * 0.55 ? 0 : 1;
    const ang = (i / leafCount) * Math.PI * 2 + ring * 0.35;
    const len = ring === 0 ? 0.88 : 0.66;
    const tilt = ring === 0 ? 0.92 : 0.48;

    // Tapered sword-blade leaf
    const leaf = new THREE.ConeGeometry(0.075, len, 4);
    leaf.scale(1.3, 1.0, 0.24);
    leaf.translate(0, len * 0.5, 0);
    leaf.rotateX(tilt);
    leaf.rotateY(ang);
    parts.push(leaf);
  }
  return mergeStaticGeometries(parts);
}

/**
 * Organic multi-pad prickly-pear & creosote scrub cluster (replaces spherical/dodecahedron blobs).
 */
export function createPricklyPearGeometry(detail: DetailTier): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pads: [number, number, number, number, number, number, number][] = [
    [0, 0.28, 0, 0.34, 0.42, 0.1, 0.1],
    [0.28, 0.52, 0.08, 0.26, 0.34, 0.09, -0.45],
    [-0.25, 0.56, -0.06, 0.28, 0.36, 0.09, 0.5],
    [0.06, 0.78, 0.12, 0.22, 0.28, 0.08, -0.15],
  ];
  const segs = detail === 'low' ? 6 : 10;
  for (const [px, py, pz, sx, sy, sz, rz] of pads) {
    const pad = new THREE.SphereGeometry(1, segs, 7);
    placeGeo(pad, px, py, pz, 0, rz * 0.8, rz, sx, sy, sz);
    parts.push(pad);
  }
  return mergeStaticGeometries(parts);
}

/**
 * Multi-twig wire-frame desert tumbleweed ball for live highway-verge rolling FX.
 */
export function createTumbleweedMesh(mat: THREE.Material): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const ringCount = 7;
  for (let i = 0; i < ringCount; i++) {
    const t = new THREE.TorusGeometry(0.42 + (i % 3) * 0.06, 0.022, 5, 12);
    placeGeo(t, 0, 0, 0, i * 0.78, i * 1.15, i * 0.44, 1.0, 0.85 + (i % 2) * 0.22, 1.0);
    parts.push(t);
  }
  const mesh = new THREE.Mesh(mergeStaticGeometries(parts), mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Undulating outer desert terrain ring (flat near innerR where the RV & customers stand,
 * transitioning into wind-carved sand dunes, arroyo swales, and rocky rises toward outerR).
 */
export function createUndulatingDesertApronGeometry(
  innerR: number,
  outerR: number,
  seed: number,
  detail: DetailTier
): THREE.BufferGeometry {
  const thetaSegs = detail === 'high' ? 64 : detail === 'medium' ? 44 : 28;
  const phiSegs = detail === 'high' ? 14 : detail === 'medium' ? 10 : 6;
  const geo = new THREE.RingGeometry(innerR, outerR, thetaSegs, phiSegs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const t = Math.max(0, Math.min(1, (r - innerR) / (outerR - innerR)));
    const blend = t * t * (3 - 2 * t);

    // Keep highway corridor (x around 28..42 in desert) relatively flat
    const hwyFlat = Math.abs(x - 35) < 7.5 ? 0.12 : 1.0;

    const dune =
      (Math.sin(x * 0.08 + seed) * Math.cos(z * 0.075 - seed * 0.6) * 1.65 +
        Math.sin((x + z) * 0.14 + seed * 1.4) * 0.65) *
      blend *
      hwyFlat;
    const rise = blend * 1.15;
    pos.setY(i, Math.max(-0.28, dune + rise - 0.08));
  }
  geo.computeVertexNormals();
  return geo;
}
