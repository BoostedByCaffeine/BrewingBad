import * as THREE from 'three/webgpu';
import { createBrushedSteelPBRMaterial, createConcretePBRMaterial } from '../../../core/ProceduralPBRFactory';
import { type DetailTier, mergeStaticGeometries, placeGeo } from './GeometryMergeUtils';

export interface ShoppingCartGeometryBundle {
  frameGeo: THREE.BufferGeometry;
  accentGeo: THREE.BufferGeometry;
  wheelGeo: THREE.BufferGeometry;
}

/**
 * Realistic open wireframe shopping cart (sloped tubular basket rails, wire grid bars,
 * undercarriage tray, angled push uprights, red plastic handle & child seat flap, and 4 casters).
 */
export function createWireframeShoppingCartBundle(detail: DetailTier): ShoppingCartGeometryBundle {
  const frameParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];
  const wheelParts: THREE.BufferGeometry[] = [];

  const bar = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    placeGeo(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);

  // Lower U-frame chassis & cross tray rails
  frameParts.push(bar(0.028, 0.028, 0.88, -0.26, 0.14, 0.0));
  frameParts.push(bar(0.028, 0.028, 0.88, 0.26, 0.14, 0.0));
  frameParts.push(bar(0.54, 0.026, 0.028, 0, 0.14, 0.43));
  frameParts.push(bar(0.54, 0.026, 0.028, 0, 0.14, -0.43));
  frameParts.push(bar(0.52, 0.018, 0.02, 0, 0.14, 0.12));
  frameParts.push(bar(0.52, 0.018, 0.02, 0, 0.14, -0.15));

  // Angled rear push-handle uprights
  for (const sx of [-0.27, 0.27]) {
    frameParts.push(bar(0.026, 0.86, 0.026, sx, 0.54, -0.36, -0.2));
    // Front angled support struts from base to basket floor
    frameParts.push(bar(0.024, 0.34, 0.024, sx * 0.94, 0.30, 0.34, 0.24));
  }

  // Open sloped wire basket perimeter rim (top + bottom horizontal tubes)
  // Top rim slopes slightly upward toward handle (-Z)
  frameParts.push(bar(0.56, 0.022, 0.022, 0, 0.82, 0.44));  // Front top rail
  frameParts.push(bar(0.58, 0.022, 0.022, 0, 0.90, -0.38)); // Rear top rail
  for (const sx of [-0.28, 0.28]) {
    frameParts.push(bar(0.022, 0.022, 0.85, sx, 0.86, 0.03, 0.095)); // Side top rail
    frameParts.push(bar(0.02, 0.02, 0.80, sx * 0.92, 0.46, 0.04, 0.06)); // Side bottom rail
  }
  frameParts.push(bar(0.52, 0.02, 0.02, 0, 0.44, 0.42));  // Front bottom rail
  frameParts.push(bar(0.54, 0.02, 0.02, 0, 0.49, -0.36)); // Rear bottom rail

  // Wire basket ribs (vertical & horizontal grid bars — denser on medium/high)
  const ribSteps = detail === 'high' ? 5 : detail === 'medium' ? 4 : 2;
  for (let i = 0; i <= ribSteps; i++) {
    const t = i / ribSteps;
    const zPos = -0.32 + t * 0.72;
    const h = 0.41 - t * 0.04;
    const cy = 0.67 - t * 0.03;
    for (const sx of [-0.27, 0.27]) {
      frameParts.push(bar(0.011, h, 0.011, sx, cy, zPos));
    }
    // Basket floor wire slats
    frameParts.push(bar(0.52, 0.01, 0.012, 0, 0.465 - t * 0.025, zPos));
  }
  // Horizontal side & front mid-rails
  for (const sx of [-0.275, 0.275]) {
    frameParts.push(bar(0.011, 0.011, 0.82, sx, 0.66, 0.03, 0.08));
  }
  frameParts.push(bar(0.54, 0.011, 0.011, 0, 0.63, 0.43));
  for (let fx = -0.18; fx <= 0.181; fx += 0.12) {
    frameParts.push(bar(0.011, 0.38, 0.011, fx, 0.63, 0.43));
  }

  // Red plastic ergonomic push handle + corner nose bumpers + child seat bar
  accentParts.push(placeGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), 0, 0.95, -0.45, 0, 0, Math.PI / 2));
  accentParts.push(bar(0.48, 0.032, 0.16, 0, 0.68, -0.25, 0.12)); // Child seat fold flap
  for (const sx of [-0.28, 0.28]) {
    accentParts.push(bar(0.042, 0.045, 0.06, sx, 0.82, 0.44)); // Front red corner bumpers
  }

  // 4 Swivel caster wheels
  const wheelSegs = detail === 'low' ? 6 : 10;
  for (const sx of [-0.25, 0.25]) {
    for (const sz of [-0.36, 0.38]) {
      wheelParts.push(placeGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.03, wheelSegs), sx, 0.055, sz, 0, 0, Math.PI / 2));
      frameParts.push(bar(0.035, 0.08, 0.035, sx, 0.1, sz));
    }
  }

  return {
    frameGeo: mergeStaticGeometries(frameParts),
    accentGeo: mergeStaticGeometries(accentParts),
    wheelGeo: mergeStaticGeometries(wheelParts),
  };
}

/**
 * Tubular steel shopping cart corral with arched pipe rails and overhead "CART RETURN" sign.
 */
export function createCartCorralGroup(detail: DetailTier): THREE.Group {
  const group = new THREE.Group();
  const pipeMat = createBrushedSteelPBRMaterial({ color: 0xbec7cf, roughness: 0.34, metalness: 0.84 });
  const signBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.38,
    metalness: 0.15,
  });

  const parts: THREE.BufferGeometry[] = [];
  const halfW = 1.05;
  const len = 4.6;
  const postSegs = detail === 'low' ? 6 : 10;

  for (const sx of [-halfW, halfW]) {
    // 3 vertical steel pipe stanchions per side
    for (const pz of [-len * 0.48, 0, len * 0.48]) {
      parts.push(placeGeo(new THREE.CylinderGeometry(0.038, 0.038, 1.05, postSegs), sx, 0.525, pz));
      // Anchored steel base flange plate
      parts.push(placeGeo(new THREE.BoxGeometry(0.16, 0.03, 0.16), sx, 0.015, pz));
    }
    // Upper & lower side pipe rails
    parts.push(placeGeo(new THREE.CylinderGeometry(0.032, 0.032, len, postSegs), sx, 0.98, 0, Math.PI / 2));
    parts.push(placeGeo(new THREE.CylinderGeometry(0.032, 0.032, len, postSegs), sx, 0.45, 0, Math.PI / 2));
  }
  // Rear stop rail
  parts.push(placeGeo(new THREE.CylinderGeometry(0.034, 0.034, halfW * 2, postSegs), 0, 0.98, -len * 0.48, 0, 0, Math.PI / 2));
  parts.push(placeGeo(new THREE.CylinderGeometry(0.034, 0.034, halfW * 2, postSegs), 0, 0.45, -len * 0.48, 0, 0, Math.PI / 2));

  // Tall sign mast at rear center
  parts.push(placeGeo(new THREE.CylinderGeometry(0.034, 0.034, 2.55, postSegs), 0, 1.275, -len * 0.48));

  const corralSteel = new THREE.Mesh(mergeStaticGeometries(parts), pipeMat);
  corralSteel.castShadow = true;
  corralSteel.receiveShadow = true;
  group.add(corralSteel);

  // Printed "CART RETURN" sign board
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CART', 128, 56);
  ctx.fillText('RETURN', 128, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.48, 0.04),
    [signBlueMat, signBlueMat, signBlueMat, signBlueMat, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })]
  );
  signBoard.position.set(0, 2.38, -len * 0.48);
  group.add(signBoard);

  return group;
}

/**
 * Chamfered concrete parking wheel-stop curb block.
 */
export function createConcreteWheelStopGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.11, 0);
  shape.lineTo(0.11, 0);
  shape.lineTo(0.075, 0.13);
  shape.lineTo(-0.075, 0.13);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.88);
  geo.rotateY(Math.PI / 2); // Length along X
  geo.computeVertexNormals();
  return geo;
}

/**
 * Weathered wooden utility pole with double cross-arms, diagonal braces, ceramic insulators,
 * and optional pole-mounted cylindrical distribution transformer.
 */
export function createUtilityPoleGroup(withTransformer: boolean, detail: DetailTier): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2e, roughness: 0.92, metalness: 0.03 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x626b73, roughness: 0.52, metalness: 0.72 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e6, roughness: 0.25, metalness: 0.1 });

  const segs = detail === 'low' ? 7 : 10;
  const woodParts: THREE.BufferGeometry[] = [];
  woodParts.push(placeGeo(new THREE.CylinderGeometry(0.11, 0.18, 9.6, segs), 0, 4.8, 0));
  woodParts.push(placeGeo(new THREE.BoxGeometry(2.4, 0.13, 0.13), 0, 8.85, 0));
  woodParts.push(placeGeo(new THREE.BoxGeometry(1.85, 0.11, 0.11), 0, 7.95, 0));

  const poleMesh = new THREE.Mesh(mergeStaticGeometries(woodParts), woodMat);
  poleMesh.castShadow = true;
  group.add(poleMesh);

  // Steel V-braces & transformer cylinder
  const metalParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    metalParts.push(placeGeo(new THREE.BoxGeometry(0.035, 0.92, 0.03), sx * 0.45, 8.5, 0.08, 0, 0, sx * 0.62));
  }
  if (withTransformer) {
    // Cylindrical pole transformer + cooling fins + mounting bracket
    metalParts.push(placeGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.92, segs), 0.36, 7.15, 0));
    metalParts.push(placeGeo(new THREE.BoxGeometry(0.24, 0.65, 0.12), 0.16, 7.15, 0));
    if (detail !== 'low') {
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        metalParts.push(
          placeGeo(new THREE.BoxGeometry(0.08, 0.74, 0.025), 0.36 + Math.cos(ang) * 0.3, 7.15, Math.sin(ang) * 0.3, 0, -ang)
        );
      }
    }
  }
  group.add(new THREE.Mesh(mergeStaticGeometries(metalParts), metalMat));

  // Ceramic pin insulators along top cross-arm
  const insParts: THREE.BufferGeometry[] = [];
  for (const ix of [-1.05, -0.42, 0.42, 1.05]) {
    insParts.push(placeGeo(new THREE.CylinderGeometry(0.036, 0.052, 0.13, 7), ix, 8.98, 0));
  }
  if (withTransformer) {
    insParts.push(placeGeo(new THREE.CylinderGeometry(0.03, 0.042, 0.18, 6), 0.3, 7.7, 0.08));
    insParts.push(placeGeo(new THREE.CylinderGeometry(0.03, 0.042, 0.18, 6), 0.44, 7.7, -0.08));
  }
  group.add(new THREE.Mesh(mergeStaticGeometries(insParts), ceramicMat));

  return group;
}

/**
 * Sagging catenary power-line cable mesh between two world points.
 */
export function createCatenaryWireMesh(
  pA: THREE.Vector3,
  pB: THREE.Vector3,
  sag: number,
  mat: THREE.Material,
  detail: DetailTier
): THREE.Mesh {
  const mid = new THREE.Vector3().lerpVectors(pA, pB, 0.5);
  mid.y -= sag;
  const q1 = new THREE.Vector3().lerpVectors(pA, pB, 0.25);
  q1.y -= sag * 0.75;
  const q3 = new THREE.Vector3().lerpVectors(pA, pB, 0.75);
  q3.y -= sag * 0.75;

  const curve = new THREE.CatmullRomCurve3([pA, q1, mid, q3, pB]);
  const segs = detail === 'high' ? 14 : 8;
  const tube = new THREE.TubeGeometry(curve, segs, 0.018, 4, false);
  return new THREE.Mesh(tube, mat);
}

/**
 * Sculpted streetlamp / parking lot mast / industrial yard floodlight tower with glowing lens.
 */
export function createStreetLampGroup(
  style: 'sodium_gooseneck' | 'led_double_mast' | 'yard_flood_tower',
  detail: DetailTier
): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const poleMat = createBrushedSteelPBRMaterial({
    color: style === 'yard_flood_tower' ? 0x625a52 : 0x5c646c,
    roughness: 0.46,
    metalness: 0.78,
  });
  const concreteMat = createConcretePBRMaterial({ baseHex: '#9A9890', panels: false, repeatX: 1, repeatY: 1 });
  const segs = detail === 'low' ? 6 : 10;

  // Tapered concrete protective pedestal base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.78, segs), concreteMat);
  base.position.y = 0.39;
  base.receiveShadow = true;
  group.add(base);

  if (style === 'sodium_gooseneck') {
    const poleParts: THREE.BufferGeometry[] = [];
    poleParts.push(placeGeo(new THREE.CylinderGeometry(0.075, 0.13, 8.2, segs), 0, 4.7, 0));
    // Curved gooseneck arm via TubeGeometry
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 8.65, 0),
      new THREE.Vector3(0.45, 9.15, 0),
      new THREE.Vector3(1.35, 9.22, 0),
      new THREE.Vector3(1.85, 8.98, 0),
    ]);
    poleParts.push(new THREE.TubeGeometry(armCurve, 10, 0.048, 6, false));
    // Sculpted cobra-head aluminum luminaire hood
    poleParts.push(placeGeo(new THREE.BoxGeometry(0.66, 0.14, 0.32), 2.02, 8.96, 0));
    const poleMesh = new THREE.Mesh(mergeStaticGeometries(poleParts), poleMat);
    poleMesh.castShadow = true;
    group.add(poleMesh);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffd180,
      emissive: 0xff9d3b,
      emissiveIntensity: 3.4,
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.24), bulbMat);
    lens.position.set(2.04, 8.87, 0);
    group.add(lens);
    return { group, bulbMat };
  }

  if (style === 'led_double_mast') {
    const poleParts: THREE.BufferGeometry[] = [];
    poleParts.push(placeGeo(new THREE.CylinderGeometry(0.085, 0.14, 9.8, segs), 0, 5.5, 0));
    poleParts.push(placeGeo(new THREE.BoxGeometry(2.5, 0.09, 0.1), 0, 10.25, 0));
    for (const sx of [-1.25, 1.25]) {
      poleParts.push(placeGeo(new THREE.BoxGeometry(0.76, 0.14, 0.42), sx, 10.24, 0));
    }
    const poleMesh = new THREE.Mesh(mergeStaticGeometries(poleParts), poleMat);
    poleMesh.castShadow = true;
    group.add(poleMesh);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xf0f9ff,
      emissive: 0xbae6fd,
      emissiveIntensity: 3.2,
    });
    for (const sx of [-1.25, 1.25]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.32), bulbMat);
      lens.position.set(sx, 10.16, 0);
      group.add(lens);
    }
    return { group, bulbMat };
  }

  // Industrial Salvage Yard Floodlight Tower
  const poleParts: THREE.BufferGeometry[] = [];
  poleParts.push(placeGeo(new THREE.CylinderGeometry(0.095, 0.16, 9.6, segs), 0, 5.4, 0));
  poleParts.push(placeGeo(new THREE.BoxGeometry(1.85, 0.12, 0.12), 0, 10.1, 0));
  for (const sx of [-0.66, 0, 0.66]) {
    poleParts.push(placeGeo(new THREE.BoxGeometry(0.42, 0.28, 0.22), sx, 10.3, 0.1, 0.28));
  }
  const poleMesh = new THREE.Mesh(mergeStaticGeometries(poleParts), poleMat);
  poleMesh.castShadow = true;
  group.add(poleMesh);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffbe5c,
    emissiveIntensity: 3.5,
  });
  for (const sx of [-0.66, 0, 0.66]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.05), bulbMat);
    lens.position.set(sx, 10.27, 0.21);
    lens.rotation.x = 0.28;
    group.add(lens);
  }
  return { group, bulbMat };
}

/**
 * Rooftop galvanized commercial HVAC air-handler unit with louvered side vents and circular fan shroud.
 */
export function createRooftopHVACGroup(scale = 1.0): THREE.Group {
  const group = new THREE.Group();
  const sheetMat = createBrushedSteelPBRMaterial({ color: 0x9aa2a8, roughness: 0.56, metalness: 0.62 });
  const darkVentMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.85, metalness: 0.3 });

  const bodyParts: THREE.BufferGeometry[] = [];
  bodyParts.push(placeGeo(new THREE.BoxGeometry(2.1, 1.05, 1.5), 0, 0.58, 0));
  bodyParts.push(placeGeo(new THREE.BoxGeometry(2.2, 0.08, 1.58), 0, 1.12, 0)); // Overhang rain cap
  bodyParts.push(placeGeo(new THREE.BoxGeometry(2.24, 0.12, 1.62), 0, 0.06, 0)); // Curb base
  bodyParts.push(placeGeo(new THREE.CylinderGeometry(0.44, 0.46, 0.16, 12), -0.45, 1.22, 0)); // Fan shroud
  // Duct elbow leaving rear
  bodyParts.push(placeGeo(new THREE.BoxGeometry(0.62, 0.55, 0.45), 0.55, 0.44, -0.92));

  const body = new THREE.Mesh(mergeStaticGeometries(bodyParts), sheetMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Recessed intake grille + top fan interior dark disc
  const fanHole = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 12), darkVentMat);
  fanHole.position.set(-0.45, 1.29, 0);
  const sideGrille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 0.04), darkVentMat);
  sideGrille.position.set(0.42, 0.58, 0.75);
  group.add(fanHole, sideGrille);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Industrial sloped-front commercial waste dumpster with ribbed steel sides, forklift pockets,
 * and split hinged black polyethylene lids.
 */
export function createDumpsterGroup(colorHex = 0x264b39): THREE.Group {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.68, metalness: 0.48 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x191c1e, roughness: 0.78, metalness: 0.08 });

  // Sloped trapezoid bin extruded along X
  const shape = new THREE.Shape();
  shape.moveTo(-0.78, 0);
  shape.lineTo(0.78, 0);
  shape.lineTo(0.86, 1.05);
  shape.lineTo(-0.82, 1.48);
  shape.closePath();

  const binGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.96,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  binGeo.translate(0, 0, -0.98);
  binGeo.rotateY(Math.PI / 2);

  const parts: THREE.BufferGeometry[] = [binGeo];
  // Side forklift pockets
  for (const sx of [-1.04, 1.04]) {
    parts.push(placeGeo(new THREE.BoxGeometry(0.14, 0.2, 0.9), sx, 0.56, 0.06));
  }
  const bin = new THREE.Mesh(mergeStaticGeometries(parts), steelMat);
  bin.castShadow = true;
  bin.receiveShadow = true;
  group.add(bin);

  // Two split hinged plastic lids
  for (const sx of [-0.49, 0.49]) {
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 1.72), lidMat);
    lid.position.set(sx, 1.30, 0.02);
    lid.rotation.x = 0.25;
    lid.castShadow = true;
    group.add(lid);
  }

  return group;
}

/**
 * Horizontal cylindrical white roadside propane tank on concrete saddles with valve dome & copper line.
 */
export function createPropaneTankGroup(): THREE.Group {
  const group = new THREE.Group();
  const whitePaintMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.44, metalness: 0.28 });
  const concreteMat = createConcretePBRMaterial({ baseHex: '#9C988E', panels: false, repeatX: 1, repeatY: 1 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb56b3c, roughness: 0.32, metalness: 0.88 });

  const tankGeo = new THREE.CapsuleGeometry(0.42, 1.45, 8, 14);
  tankGeo.rotateZ(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, whitePaintMat);
  tank.position.y = 0.72;
  tank.castShadow = true;
  tank.receiveShadow = true;

  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 0.22, 12),
    whitePaintMat
  );
  dome.position.set(0, 1.18, 0);

  const saddles: THREE.BufferGeometry[] = [];
  for (const sx of [-0.56, 0.56]) {
    saddles.push(placeGeo(new THREE.BoxGeometry(0.22, 0.42, 0.62), sx, 0.21, 0));
  }
  const saddleMesh = new THREE.Mesh(mergeStaticGeometries(saddles), concreteMat);
  saddleMesh.castShadow = true;

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 6), copperMat);
  pipe.position.set(0.24, 0.78, -0.25);

  group.add(tank, dome, saddleMesh, pipe);
  return group;
}

/**
 * Sculpted rubber tire torus with flattened tread face (for junkyard tire stacks).
 */
export function createRubberTireGeometry(detail: DetailTier): THREE.BufferGeometry {
  const radSegs = detail === 'high' ? 14 : 10;
  const tubSegs = detail === 'high' ? 20 : 12;
  const geo = new THREE.TorusGeometry(0.32, 0.125, radSegs, tubSegs);
  geo.rotateX(Math.PI / 2);
  geo.scale(1.0, 0.78, 1.0);
  return geo;
}
