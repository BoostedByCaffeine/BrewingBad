import * as THREE from 'three/webgpu';
import { createContactShadowDisc } from '../../../core/disposeUtils';
import { createBrushedSteelPBRMaterial } from '../../../core/ProceduralPBRFactory';
import { type DetailTier, mergeStaticGeometries, placeGeo } from './GeometryMergeUtils';

export interface SculptedVehicleGeometryBundle {
  bodyGeo: THREE.BufferGeometry;
  glassGeo: THREE.BufferGeometry;
  tireGeo: THREE.BufferGeometry;
  trimGeo: THREE.BufferGeometry;
  headlightGeo: THREE.BufferGeometry;
  taillightGeo: THREE.BufferGeometry;
}

function buildExtrudedSideProfile(
  pts: [number, number][],
  width: number,
  bevelSize: number,
  bevelSegs: number
): THREE.BufferGeometry {
  // Profile drawn in (Z = x2d, Y = y2d), extruded along X, then centered & oriented so +Z is front
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.2, width - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevelSegs > 0,
    bevelThickness: bevelSize,
    bevelSize: bevelSize * 0.85,
    bevelSegments: Math.max(1, bevelSegs),
    curveSegments: 8,
  });
  // ExtrudeGeometry extrudes along +Z, with shape in XY. Rotate +Y 90deg so shape X -> -Z, shape Y -> +Y, depth -> +X
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  // After rotateY(-PI/2): original X -> +Z (front!), original Z -> -X (width!)
  geo.computeVertexNormals();
  return geo;
}

function buildWheelSetGeometries(
  halfTrack: number,
  frontZ: number,
  rearZ: number,
  wheelRadius: number,
  tireWidth: number,
  radialSegs: number
): { tireGeo: THREE.BufferGeometry; rimGeo: THREE.BufferGeometry } {
  const tires: THREE.BufferGeometry[] = [];
  const rims: THREE.BufferGeometry[] = [];

  for (const sx of [-1, 1]) {
    for (const wz of [frontZ, rearZ]) {
      // Main rounded tire barrel
      const tire = new THREE.CylinderGeometry(wheelRadius, wheelRadius, tireWidth, radialSegs);
      placeGeo(tire, sx * halfTrack, wheelRadius, wz, 0, 0, Math.PI / 2);
      tires.push(tire);

      // Slight rubber sidewall lip on outer face
      const sidewall = new THREE.CylinderGeometry(
        wheelRadius * 0.86,
        wheelRadius * 0.94,
        tireWidth * 1.06,
        radialSegs
      );
      placeGeo(sidewall, sx * halfTrack, wheelRadius, wz, 0, 0, Math.PI / 2);
      tires.push(sidewall);

      // Alloy hub rim
      const rim = new THREE.CylinderGeometry(
        wheelRadius * 0.62,
        wheelRadius * 0.62,
        tireWidth * 1.08,
        Math.max(8, Math.floor(radialSegs * 0.75))
      );
      placeGeo(rim, sx * halfTrack, wheelRadius, wz, 0, 0, Math.PI / 2);
      rims.push(rim);

      // Center hubcap boss
      const cap = new THREE.CylinderGeometry(wheelRadius * 0.2, wheelRadius * 0.24, tireWidth * 1.14, 8);
      placeGeo(cap, sx * halfTrack, wheelRadius, wz, 0, 0, Math.PI / 2);
      rims.push(cap);
    }
  }

  return {
    tireGeo: mergeStaticGeometries(tires),
    rimGeo: mergeStaticGeometries(rims),
  };
}

/**
 * Builds a sleek sculpted 4-door sedan geometry bundle (sloped hood, angled windshield,
 * tapered roofline, rear trunk deck, recessed wheel arches, bumpers, mirrors, and 4 grounded wheels).
 * Oriented with +Z as front, Y=0 resting cleanly on ground.
 */
export function createSculptedSedanGeometryBundle(detail: DetailTier): SculptedVehicleGeometryBundle {
  const bevelSegs = detail === 'high' ? 3 : detail === 'medium' ? 2 : 1;
  const wheelSegs = detail === 'high' ? 16 : detail === 'medium' ? 12 : 10;

  // Lower body with front & rear wheel arch cutouts (+X in shape becomes +Z front)
  const lowerPts: [number, number][] = [
    [-2.24, 0.34],
    [-2.28, 0.54],
    [-2.22, 0.88], // Rear trunk lip
    [-1.42, 0.95], // Base of rear glass
    [1.06, 0.96],  // Base of windshield
    [2.16, 0.84],  // Hood nose slope
    [2.30, 0.66],  // Front fascia top
    [2.28, 0.34],  // Front bumper chin
    [1.82, 0.32],  // Front arch start
    [1.70, 0.64],  // Front arch top-front
    [1.24, 0.64],  // Front arch top-rear
    [1.12, 0.30],  // Front arch end
    [-1.08, 0.30], // Rocker sill
    [-1.20, 0.64], // Rear arch top-front
    [-1.66, 0.64], // Rear arch top-rear
    [-1.78, 0.32], // Rear arch end
  ];
  const lowerBody = buildExtrudedSideProfile(lowerPts, 1.84, 0.08, bevelSegs);

  // Sculpted upper cabin roof & pillars (narrower than lower hull for realistic shoulder tumblehome)
  const cabinPts: [number, number][] = [
    [-1.44, 0.92],
    [-0.92, 1.44], // Rear roof edge
    [0.44, 1.46],  // Front roof header
    [1.08, 0.94],  // Windshield cowl
  ];
  const cabinBody = buildExtrudedSideProfile(cabinPts, 1.48, 0.07, bevelSegs);

  // Subtle hood power bulge & side mirrors on medium/high
  const bodyParts: THREE.BufferGeometry[] = [lowerBody, cabinBody];
  if (detail !== 'low') {
    const hoodCrease = placeGeo(new THREE.BoxGeometry(1.18, 0.07, 1.1), 0, 0.94, 1.56, 0.09);
    bodyParts.push(hoodCrease);
    for (const sx of [-1, 1]) {
      const mirror = placeGeo(new THREE.BoxGeometry(0.16, 0.09, 0.12), sx * 0.94, 1.04, 0.66, 0, sx * -0.15);
      bodyParts.push(mirror);
    }
  }

  // Tinted greenhouse wrap (slightly inset windshield, rear glass, side windows)
  const glassPts: [number, number][] = [
    [-1.36, 0.96],
    [-0.88, 1.38],
    [0.40, 1.40],
    [1.00, 0.96],
  ];
  const glassWrap = buildExtrudedSideProfile(glassPts, 1.54, 0.03, 1);

  // Wheels + rims
  const { tireGeo, rimGeo } = buildWheelSetGeometries(0.84, 1.47, -1.43, 0.33, 0.23, wheelSegs);

  // Bumpers, chrome grille, door trim & dual exhaust tips
  const trimParts: THREE.BufferGeometry[] = [rimGeo];
  trimParts.push(placeGeo(new THREE.BoxGeometry(1.88, 0.14, 0.16), 0, 0.39, 2.31)); // Front bumper
  trimParts.push(placeGeo(new THREE.BoxGeometry(1.88, 0.14, 0.16), 0, 0.41, -2.29)); // Rear bumper
  trimParts.push(placeGeo(new THREE.BoxGeometry(0.92, 0.22, 0.06), 0, 0.62, 2.31)); // Grille surround
  if (detail !== 'low') {
    for (const sx of [-0.52, 0.52]) {
      trimParts.push(placeGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.2, 8), sx, 0.28, -2.35, Math.PI / 2));
    }
    for (const sx of [-0.94, 0.94]) {
      trimParts.push(placeGeo(new THREE.BoxGeometry(0.03, 0.035, 2.1), sx, 0.68, 0.02));
    }
  }

  // Headlights & Taillights
  const headParts: THREE.BufferGeometry[] = [];
  const tailParts: THREE.BufferGeometry[] = [];
  for (const sx of [-0.68, 0.68]) {
    headParts.push(placeGeo(new THREE.BoxGeometry(0.32, 0.12, 0.07), sx, 0.68, 2.29));
    tailParts.push(placeGeo(new THREE.BoxGeometry(0.38, 0.13, 0.06), sx, 0.72, -2.26));
  }

  return {
    bodyGeo: mergeStaticGeometries(bodyParts),
    glassGeo: glassWrap,
    tireGeo,
    trimGeo: mergeStaticGeometries(trimParts),
    headlightGeo: mergeStaticGeometries(headParts),
    taillightGeo: mergeStaticGeometries(tailParts),
  };
}

/**
 * Builds a sculpted full-size SUV / crossover geometry bundle (tall hood, raked windshield,
 * long roof with cargo rails, angled D-pillar tailgate, deep wheel arches, and 4 grounded tires).
 */
export function createSculptedSUVGeometryBundle(detail: DetailTier): SculptedVehicleGeometryBundle {
  const bevelSegs = detail === 'high' ? 3 : detail === 'medium' ? 2 : 1;
  const wheelSegs = detail === 'high' ? 16 : detail === 'medium' ? 12 : 10;

  const lowerPts: [number, number][] = [
    [-2.28, 0.44],
    [-2.34, 1.06], // Rear tailgate beltline
    [1.12, 1.12],  // Cowl
    [2.24, 1.02],  // Tall SUV hood edge
    [2.36, 0.78],  // Front grille upper
    [2.34, 0.42],  // Front lower skid
    [1.86, 0.40],
    [1.72, 0.78],  // Front wheel arch
    [1.18, 0.78],
    [1.04, 0.38],
    [-1.08, 0.38],
    [-1.22, 0.78], // Rear wheel arch
    [-1.76, 0.78],
    [-1.90, 0.42],
  ];
  const lowerBody = buildExtrudedSideProfile(lowerPts, 2.04, 0.09, bevelSegs);

  const cabinPts: [number, number][] = [
    [-2.22, 1.06],
    [-1.96, 1.84], // Rear roof spoiler edge
    [0.64, 1.86],  // Front windshield header
    [1.16, 1.08],  // Base of windshield
  ];
  const cabinBody = buildExtrudedSideProfile(cabinPts, 1.76, 0.08, bevelSegs);

  const bodyParts: THREE.BufferGeometry[] = [lowerBody, cabinBody];
  if (detail !== 'low') {
    for (const sx of [-1, 1]) {
      // Side mirrors + wheel flare eyebrows
      bodyParts.push(placeGeo(new THREE.BoxGeometry(0.18, 0.12, 0.13), sx * 1.04, 1.24, 0.74));
    }
  }

  const glassPts: [number, number][] = [
    [-2.14, 1.14],
    [-1.92, 1.76],
    [0.60, 1.78],
    [1.08, 1.14],
  ];
  const glassWrap = buildExtrudedSideProfile(glassPts, 1.82, 0.03, 1);

  const { tireGeo, rimGeo } = buildWheelSetGeometries(0.95, 1.45, -1.49, 0.41, 0.28, wheelSegs);

  const trimParts: THREE.BufferGeometry[] = [rimGeo];
  trimParts.push(placeGeo(new THREE.BoxGeometry(2.08, 0.18, 0.2), 0, 0.46, 2.38)); // Front bumper
  trimParts.push(placeGeo(new THREE.BoxGeometry(2.08, 0.18, 0.18), 0, 0.48, -2.35)); // Rear bumper
  trimParts.push(placeGeo(new THREE.BoxGeometry(1.18, 0.34, 0.08), 0, 0.80, 2.36)); // Grille
  // Running boards & roof luggage rails
  for (const sx of [-1, 1]) {
    trimParts.push(placeGeo(new THREE.BoxGeometry(0.16, 0.05, 1.92), sx * 1.02, 0.38, -0.02));
    if (detail !== 'low') {
      trimParts.push(placeGeo(new THREE.BoxGeometry(0.05, 0.07, 2.2), sx * 0.72, 1.91, -0.66));
    }
  }

  const headParts: THREE.BufferGeometry[] = [];
  const tailParts: THREE.BufferGeometry[] = [];
  for (const sx of [-0.76, 0.76]) {
    headParts.push(placeGeo(new THREE.BoxGeometry(0.36, 0.16, 0.08), sx, 0.86, 2.36));
    tailParts.push(placeGeo(new THREE.BoxGeometry(0.24, 0.34, 0.08), sx * 1.06, 1.04, -2.31));
  }

  return {
    bodyGeo: mergeStaticGeometries(bodyParts),
    glassGeo: glassWrap,
    tireGeo,
    trimGeo: mergeStaticGeometries(trimParts),
    headlightGeo: mergeStaticGeometries(headParts),
    taillightGeo: mergeStaticGeometries(tailParts),
  };
}

/**
 * Builds a high-detail hero Twins Matte-Black Luxury Sedan with clearcoat satin black paint,
 * chrome vertical-slat grille, quad LED headlamps, dual exhaust, alloy rims, and contact shadow.
 */
export function createTwinsHeroSedan(detail: DetailTier): {
  group: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.name = 'TwinsHeroMatteBlackSedan';
  const twinsShadow = createContactShadowDisc(2.75, 0.56);
  twinsShadow.scale.set(0.52, 0.96, 1);
  group.add(twinsShadow);

  const bundle = createSculptedSedanGeometryBundle(detail);

  const matteBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x101317,
    roughness: 0.42,
    metalness: 0.58,
    clearcoat: 0.25,
    clearcoatRoughness: 0.52,
  });
  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x05090e,
    roughness: 0.08,
    metalness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.9 });
  const chromeMat = createBrushedSteelPBRMaterial({ color: 0xdce4ec, roughness: 0.16, metalness: 0.94 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe6f8ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 3.1,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
  });

  const body = new THREE.Mesh(bundle.bodyGeo, matteBlackMat);
  body.castShadow = true;
  body.receiveShadow = true;
  const glass = new THREE.Mesh(bundle.glassGeo, tintedGlassMat);
  const tires = new THREE.Mesh(bundle.tireGeo, tireMat);
  tires.castShadow = true;
  const trim = new THREE.Mesh(bundle.trimGeo, chromeMat);
  const headlights = new THREE.Mesh(bundle.headlightGeo, headlightMat);
  const taillights = new THREE.Mesh(bundle.taillightGeo, taillightMat);

  group.add(body, glass, tires, trim, headlights, taillights);

  // Slatted sinister vertical chrome grille bars + license plate
  if (detail !== 'low') {
    for (let gx = -0.38; gx <= 0.38; gx += 0.11) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.2, 0.03), chromeMat);
      slat.position.set(gx, 0.62, 2.345);
      group.add(slat);
    }
  }

  return { group, headlightMat };
}

/**
 * Builds the unmarked Federal DEA Tactical SUV with bull-bar push bumper, radio whip antenna,
 * tinted federal glass, and interior windshield red/blue LED strobe bars.
 */
export function createFederalDEASUV(detail: DetailTier): {
  group: THREE.Group;
  redStrobeMat: THREE.MeshStandardMaterial;
  blueStrobeMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.name = 'FederalDEASUV';
  const suvShadow = createContactShadowDisc(2.95, 0.56);
  suvShadow.scale.set(0.54, 0.96, 1);
  group.add(suvShadow);

  const bundle = createSculptedSUVGeometryBundle(detail);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x101419,
    roughness: 0.26,
    metalness: 0.65,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x070c11,
    roughness: 0.1,
    metalness: 0.25,
    clearcoat: 0.95,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 });
  const steelMat = createBrushedSteelPBRMaterial({ color: 0x2a2f36, roughness: 0.38, metalness: 0.84 });
  const rimChromeMat = createBrushedSteelPBRMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.92 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde68a,
    emissiveIntensity: 1.4,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xdc2626,
    emissiveIntensity: 0.8,
  });

  const body = new THREE.Mesh(bundle.bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  const glass = new THREE.Mesh(bundle.glassGeo, glassMat);
  const tires = new THREE.Mesh(bundle.tireGeo, tireMat);
  tires.castShadow = true;
  const trim = new THREE.Mesh(bundle.trimGeo, rimChromeMat);
  const headlights = new THREE.Mesh(bundle.headlightGeo, headMat);
  const taillights = new THREE.Mesh(bundle.taillightGeo, tailMat);
  group.add(body, glass, tires, trim, headlights, taillights);

  // Heavy-duty steel push-bumper bull bar on front fascia
  const bullBarParts: THREE.BufferGeometry[] = [];
  for (const sx of [-0.46, 0.46]) {
    bullBarParts.push(placeGeo(new THREE.BoxGeometry(0.08, 0.56, 0.14), sx, 0.72, 2.5));
  }
  bullBarParts.push(placeGeo(new THREE.CylinderGeometry(0.032, 0.032, 1.0, 8), 0, 0.92, 2.53, 0, 0, Math.PI / 2));
  bullBarParts.push(placeGeo(new THREE.CylinderGeometry(0.032, 0.032, 1.0, 8), 0, 0.66, 2.53, 0, 0, Math.PI / 2));
  const bullBar = new THREE.Mesh(mergeStaticGeometries(bullBarParts), steelMat);
  group.add(bullBar);

  // Interior windshield visor police strobes
  const redStrobeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0,
  });
  const blueStrobeMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 0,
  });
  const redStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), redStrobeMat);
  redStrobe.position.set(-0.34, 1.66, 0.86);
  const blueStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), blueStrobeMat);
  blueStrobe.position.set(0.34, 1.66, 0.86);
  group.add(redStrobe, blueStrobe);

  // Federal VHF whip radio antenna on rear roof
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 1.05, 6), rimChromeMat);
  antenna.position.set(0.56, 2.38, -1.42);
  antenna.userData.lodTier = 'medium';
  group.add(antenna);

  return { group, redStrobeMat, blueStrobeMat };
}

/**
 * Builds a deformed, crushed junkyard car hull (caved roof, bent hood, rusted wheel wells,
 * exposed bumpers) for realistic salvage yard car stacks.
 */
export function createCrushedCarWreckGeometry(variant: number, detail: DetailTier): THREE.BufferGeometry {
  const bevelSegs = detail === 'high' ? 2 : 1;
  const crush = variant % 2 === 0 ? 0.0 : 0.14;
  const pts: [number, number][] = [
    [-2.05, 0.05],
    [-2.12, 0.42 - crush * 0.4],
    [-1.48, 0.56],
    [-0.96, 0.88 - crush], // Caved rear roof
    [0.32, 0.84 - crush * 0.6], // Buckled front roof
    [0.98, 0.54],
    [1.82, 0.52 + (variant % 2 === 0 ? 0.1 : -0.05)], // Bent hood buckle
    [2.16, 0.34],
    [2.12, 0.05],
    [1.56, 0.05],
    [1.42, 0.24],
    [1.04, 0.24],
    [0.92, 0.04],
    [-0.98, 0.04],
    [-1.12, 0.24],
    [-1.48, 0.24],
    [-1.62, 0.05],
  ];
  const hull = buildExtrudedSideProfile(pts, 1.72, 0.07, bevelSegs);

  // Slightly warp vertices for crushed-metal irregularity
  const pos = hull.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dent = Math.sin(z * 2.1 + variant * 1.9) * Math.cos(x * 2.7 + variant) * 0.06;
    pos.setXYZ(i, x + dent * 0.5, y + dent * (y > 0.4 ? 0.9 : 0.2), z);
  }
  hull.computeVertexNormals();

  // Add bent steel bumper bars & exposed axle bar
  const parts: THREE.BufferGeometry[] = [hull];
  parts.push(placeGeo(new THREE.BoxGeometry(1.76, 0.1, 0.12), 0, 0.14, 2.18, 0, 0, (variant - 0.5) * 0.08));
  parts.push(placeGeo(new THREE.BoxGeometry(1.74, 0.1, 0.12), 0, 0.16, -2.14, 0, 0, -(variant - 0.5) * 0.06));
  return mergeStaticGeometries(parts);
}
