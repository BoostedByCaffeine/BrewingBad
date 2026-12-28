import * as THREE from 'three/webgpu';
import { createFabricPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial } from '../core/TSLMaterialEnhancers';
import { mergeStaticGeometries, placeGeo } from './backdrops/kit/GeometryMergeUtils';

export interface RearCabinMaterials {
  woodMat: THREE.Material;
  darkWoodMat: THREE.Material;
  counterTopMat: THREE.Material;
  chromeMat: THREE.Material;
  darkMetalMat: THREE.Material;
  rubberMat: THREE.Material;
}

function createBeanSackTexture(label: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#B89B72';
  ctx.fillRect(0, 0, 256, 256);

  // Woven burlap cross-hatch fibers
  ctx.strokeStyle = 'rgba(78, 56, 34, 0.2)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 256; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  // Printed coffee roaster stencil band
  ctx.fillStyle = accent;
  ctx.fillRect(18, 84, 220, 14);
  ctx.fillRect(18, 162, 220, 14);
  ctx.fillStyle = '#2B1D12';
  ctx.font = '900 32px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 132);
  ctx.font = 'bold 16px Inter, sans-serif';
  ctx.fillText('SINGLE ORIGIN · 25 KG', 128, 154);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLabSafetyPosterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F5EFE2';
  ctx.fillRect(0, 0, 256, 320);

  ctx.fillStyle = '#0B5D34';
  ctx.fillRect(10, 10, 236, 54);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 22px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAB PROTOCOL', 128, 44);

  ctx.strokeStyle = '#1F2937';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 236, 300);

  // Periodic tiles Br / Ba
  ctx.fillStyle = '#0B5D34';
  ctx.fillRect(28, 82, 86, 86);
  ctx.fillRect(142, 82, 86, 86);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 38px Montserrat, sans-serif';
  ctx.fillText('Br', 71, 138);
  ctx.fillText('Ba', 185, 138);
  ctx.font = 'bold 13px Montserrat, sans-serif';
  ctx.fillText('35', 44, 100);
  ctx.fillText('56', 158, 100);

  ctx.fillStyle = '#1A2421';
  ctx.font = '700 14px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. HOLD BUNSEN 92-96°C', 24, 206);
  ctx.fillText('2. DISTILLED H2O = +10%', 24, 232);
  ctx.fillText('3. ZERO CHILI FOR TUCO', 24, 258);
  ctx.fillStyle = '#0B5D34';
  ctx.font = '800 14px Montserrat, sans-serif';
  ctx.fillText('TARGET PURITY: 99.1%', 24, 290);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRunnerRugTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6B3423';
  ctx.fillRect(0, 0, 256, 512);

  // Southwestern desert stripe & diamond weave
  ctx.fillStyle = '#C98A4B';
  ctx.fillRect(16, 0, 14, 512);
  ctx.fillRect(226, 0, 14, 512);
  ctx.fillStyle = '#2B5B4E';
  ctx.fillRect(38, 0, 10, 512);
  ctx.fillRect(208, 0, 10, 512);

  for (let y = 32; y < 512; y += 64) {
    ctx.fillStyle = '#E5D3B3';
    ctx.beginPath();
    ctx.moveTo(128, y - 20);
    ctx.lineTo(164, y);
    ctx.lineTo(128, y + 20);
    ctx.lineTo(92, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1E3A34';
    ctx.beginPath();
    ctx.moveTo(128, y - 9);
    ctx.lineTo(145, y);
    ctx.lineTo(128, y + 9);
    ctx.lineTo(111, y);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the Clandestine RV Rear Lab Cabin (z = 0.65 .. 3.20):
 * - Carpeted wheel-well enclosure benches (completely hiding the rear tires at x=±1.24, z=1.85)
 * - Walnut rear interior paneling, frosted rear window with retro Venetian blinds, ceiling beams
 * - Left-rear 3-tier steel chemistry rack: burlap bean sacks, blue water carboy, amber reagent bottles,
 *   glowing Blue Crema crystal jars, digital lab scale, supply crates, hanging yellow hazmat suit
 * - Right-rear compact lab mini-fridge (with milk & syrup crates on top) + camper bunk bed & pillow
 * - Overhead walnut storage lockers, fire extinguisher, LAB PROTOCOL poster, woven runner rug, rear dome lamp
 */
export function buildRVRearLabCabin(mats: RearCabinMaterials): THREE.Group {
  const rear = new THREE.Group();
  rear.name = 'RVRearLabCabin';

  const { woodMat, darkWoodMat, chromeMat, darkMetalMat, rubberMat } = mats;

  // 1. Rear Interior Walnut Wall + Baseboard + Crown Trim (z = 3.16, inside exterior hull at z = 3.22)
  const rearInnerWall = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.16, 0.04), woodMat);
  rearInnerWall.position.set(0, 1.56, 3.16);
  rearInnerWall.receiveShadow = true;
  rear.add(rearInnerWall);

  // Rear frosted window + merged slatted retro Venetian blinds (8 slats -> 1 draw call)
  const darkWoodParts: THREE.BufferGeometry[] = [];
  darkWoodParts.push(placeGeo(new THREE.BoxGeometry(2.38, 0.14, 0.06), 0, 0.56, 3.14)); // Rear baseboard
  darkWoodParts.push(placeGeo(new THREE.BoxGeometry(1.12, 0.64, 0.06), 0, 1.98, 3.14)); // Window frame

  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde2b8,
    emissive: 0xd98a45,
    emissiveIntensity: 0.42,
    roughness: 0.55,
  });
  const winPane = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.52, 0.04), winGlowMat);
  winPane.position.set(0, 1.98, 3.125);
  rear.add(winPane);

  const blindMat = new THREE.MeshStandardMaterial({ color: 0xe6dac1, roughness: 0.68 });
  const blindSlatParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    blindSlatParts.push(placeGeo(new THREE.BoxGeometry(0.98, 0.036, 0.022), 0, 2.2 - i * 0.062, 3.105, 0.34, 0, 0));
  }
  rear.add(new THREE.Mesh(mergeStaticGeometries(blindSlatParts), blindMat));

  // 2. Carpeted Wheel-Well Enclosure Boxes (batched 2 boxes -> 1 draw call; top stays below shelf deck)
  const carpetMat = createFabricPBRMaterial({ color: 0x4c4036, pattern: 'canvas', roughness: 0.94 });
  const wellCarpetParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    wellCarpetParts.push(placeGeo(new THREE.BoxGeometry(0.58, 0.44, 1.16), side * 0.9, 0.71, 1.85));
    darkWoodParts.push(placeGeo(new THREE.BoxGeometry(0.6, 0.036, 1.18), side * 0.9, 0.947, 1.85));
  }
  const mergedWells = new THREE.Mesh(mergeStaticGeometries(wellCarpetParts), carpetMat);
  mergedWells.castShadow = true;
  mergedWells.receiveShadow = true;
  rear.add(mergedWells);

  // 3. Woven Southwestern Runner Rug along center aisle
  const rugMat = new THREE.MeshStandardMaterial({
    map: createRunnerRugTexture(),
    roughness: 0.95,
  });
  const runnerRug = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.014, 1.92), rugMat);
  runnerRug.position.set(-0.02, 0.506, 1.82);
  runnerRug.receiveShadow = true;
  rear.add(runnerRug);

  // 4. Left-Rear 3-Tier Industrial Steel Chemistry Shelving (x = -0.88, z = 1.10 .. 2.75)
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-0.88, 0.5, 1.92);

  // 4 vertical chrome steel rack posts batched -> 1 draw call
  const rackPostParts: THREE.BufferGeometry[] = [];
  for (const px of [-0.26, 0.26]) {
    for (const pz of [-0.78, 0.78]) {
      rackPostParts.push(placeGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.92, 10), px, 0.96, pz));
    }
  }
  const mergedPosts = new THREE.Mesh(mergeStaticGeometries(rackPostParts), chromeMat);
  mergedPosts.castShadow = true;
  shelfGroup.add(mergedPosts);

  // 3 steel shelf decks batched -> 1 draw call (bottom sits cleanly over left wheel-well box at y = 0.49)
  const shelfDeckParts: THREE.BufferGeometry[] = [];
  for (const sy of [0.49, 1.16, 1.78]) {
    shelfDeckParts.push(placeGeo(new THREE.BoxGeometry(0.56, 0.036, 1.62), 0, sy, 0));
  }
  const mergedDecks = new THREE.Mesh(mergeStaticGeometries(shelfDeckParts), darkMetalMat);
  mergedDecks.castShadow = true;
  mergedDecks.receiveShadow = true;
  shelfGroup.add(mergedDecks);

  // Bottom Deck (y = 0.51): Burlap Coffee Bean Sacks + 5-Gallon Blue Distilled H2O Carboy
  const sackMat1 = new THREE.MeshStandardMaterial({
    map: createBeanSackTexture('COLOMBIA', '#0B5D34'),
    roughness: 0.92,
  });
  const sackMat2 = new THREE.MeshStandardMaterial({
    map: createBeanSackTexture('MADRIGAL', '#B45309'),
    roughness: 0.92,
  });

  const sack1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.54), sackMat1);
  sack1.position.set(0, 0.63, -0.44);
  sack1.rotation.y = 0.06;
  sack1.castShadow = true;

  const sack2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.23, 0.52), sackMat2);
  sack2.position.set(0.02, 0.86, -0.42);
  sack2.rotation.y = -0.08;
  sack2.castShadow = true;

  // Translucent optical blue 5-gallon distilled water carboy jug
  const carboyMat = createLabGlassMaterial({
    tintHex: 0x38bdf8,
    edgeTintHex: 0x0284c7,
    baseOpacity: 0.32,
    fresnelOpacity: 0.82,
    roughness: 0.12,
  });
  const carboyBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 18), carboyMat);
  carboyBody.position.set(0, 0.72, 0.36);
  // Translucent distilled water liquid volume + bright surface meniscus ring inside carboy
  const carboyWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.146, 0.146, 0.29, 16),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.14, transparent: true, opacity: 0.62 })
  );
  carboyWater.position.set(0, 0.66, 0.36);
  const carboyMeniscus = new THREE.Mesh(
    new THREE.TorusGeometry(0.144, 0.005, 6, 18),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.65, roughness: 0.1 })
  );
  carboyMeniscus.rotation.x = Math.PI / 2;
  carboyMeniscus.position.set(0, 0.806, 0.36);
  const carboyShoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.16, 0.11, 18), carboyMat);
  carboyShoulder.position.set(0, 0.985, 0.36);
  const carboyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 14), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
  carboyCap.position.set(0, 1.055, 0.36);
  shelfGroup.add(sack1, sack2, carboyBody, carboyWater, carboyMeniscus, carboyShoulder, carboyCap);

  // Middle Deck (y = 1.18): Amber Glass Reagent Bottles + Meniscus Fills + Glowing Blue Crema Jars + Digital Scale
  const amberGlassMat = createLabGlassMaterial({
    tintHex: 0x9a3412,
    edgeTintHex: 0x7c2d12,
    baseOpacity: 0.38,
    fresnelOpacity: 0.84,
    roughness: 0.12,
  });
  const amberLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x78350f,
    emissiveIntensity: 0.35,
    roughness: 0.18,
  });
  const fillFracs = [0.78, 0.54, 0.86, 0.62];
  for (let i = 0; i < 4; i++) {
    const bz = -0.58 + i * 0.21;
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.22, 14), amberGlassMat);
    bBody.position.set(-0.08 + (i % 2) * 0.14, 1.29, bz);
    const fillH = 0.19 * fillFracs[i];
    const bFluid = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.051, fillH, 12), amberLiquidMat);
    bFluid.position.set(bBody.position.x, 1.185 + fillH * 0.5, bz);
    const bNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.048, 0.07, 12), amberGlassMat);
    bNeck.position.set(bBody.position.x, 1.435, bz);
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.032, 12), rubberMat);
    bCap.position.set(bBody.position.x, 1.485, bz);
    shelfGroup.add(bBody, bFluid, bNeck, bCap);
  }

  // Two glowing Blue Crema reserve jars
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 1.55,
    roughness: 0.2,
  });
  const clearGlassMat = createLabGlassMaterial({
    tintHex: 0xe0f2fe,
    edgeTintHex: 0x93e8f8,
    baseOpacity: 0.22,
    fresnelOpacity: 0.76,
    roughness: 0.08,
  });
  for (const jz of [0.24, 0.44]) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.19, 14), clearGlassMat);
    jar.position.set(0.05, 1.28, jz);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.028, 14), new THREE.MeshStandardMaterial({ color: 0xb8964c, metalness: 0.75, roughness: 0.3 }));
    lid.position.set(0.05, 1.385, jz);
    const shards = new THREE.Mesh(new THREE.DodecahedronGeometry(0.048, 0), crystalMat);
    shards.position.set(0.05, 1.25, jz);
    shelfGroup.add(jar, lid, shards);
  }

  // Digital Precision Scale on middle shelf
  const scaleBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.038, 0.24), darkMetalMat);
  scaleBase.position.set(0.02, 1.2, 0.64);
  const scalePan = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 16), chromeMat);
  scalePan.position.set(0.02, 1.225, 0.61);
  const scaleLCD = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.012, 0.036),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.1 })
  );
  scaleLCD.position.set(0.02, 1.22, 0.72);
  shelfGroup.add(scaleBase, scalePan, scaleLCD);

  // Top Deck (y = 1.80): Filter Paper Cartons + Sealed Stainless Canisters
  const cartonMat = new THREE.MeshStandardMaterial({ color: 0xb68d5c, roughness: 0.88 });
  const carton1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.46), cartonMat);
  carton1.position.set(0, 1.92, -0.45);
  const carton2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.42), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 }));
  carton2.position.set(0, 1.91, 0.06);
  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16), chromeMat);
  canister.position.set(0, 1.94, 0.54);
  shelfGroup.add(carton1, carton2, canister);
  rear.add(shelfGroup);

  // 5. Spare Yellow Hazmat Coverall + Respirator Hanging on Left Wall Hook (x = -1.14, z = 0.88)
  const hookGroup = new THREE.Group();
  hookGroup.position.set(-1.14, 1.82, 0.88);
  const wallHook = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), chromeMat);
  wallHook.rotation.z = Math.PI / 2;
  const suitMat = createFabricPBRMaterial({ color: 0xe6c229, pattern: 'canvas', roughness: 0.65 });
  const suitBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.76, 0.34), suitMat);
  suitBody.position.set(0.06, -0.42, 0);
  const suitHood = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), suitMat);
  suitHood.position.set(0.06, 0.02, 0);
  const suitSleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.48, 10), suitMat);
  suitSleeveL.position.set(0.07, -0.32, -0.2);
  suitSleeveL.rotation.x = 0.16;
  const suitSleeveR = suitSleeveL.clone();
  suitSleeveR.position.z = 0.2;
  suitSleeveR.rotation.x = -0.16;
  // Twin-cartridge respirator hanging beside suit
  const respMask = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), rubberMat);
  respMask.position.set(0.07, -0.06, 0.24);
  const respCart = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.55 })
  );
  respCart.rotation.z = Math.PI / 2;
  respCart.position.set(0.11, -0.07, 0.28);
  hookGroup.add(wallHook, suitBody, suitHood, suitSleeveL, suitSleeveR, respMask, respCart);
  rear.userData.hazmatHookGroup = hookGroup;
  rear.add(hookGroup);

  // 6. Right-Rear Compact Lab Mini-Fridge (x = 0.88, z = 0.96) — cleanly past the serving counter
  const fridgeGroup = new THREE.Group();
  fridgeGroup.position.set(0.86, 0.5, 0.96);
  const fridgeBodyMat = new THREE.MeshStandardMaterial({ color: 0xe7e3d6, roughness: 0.38, metalness: 0.15 });
  const fridgeCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.88, 0.54), fridgeBodyMat);
  fridgeCabinet.position.y = 0.44;
  fridgeCabinet.castShadow = true;
  fridgeCabinet.receiveShadow = true;
  const fridgeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.84, 0.52), fridgeBodyMat);
  fridgeDoor.position.set(-0.29, 0.44, 0);
  const fridgeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 10), chromeMat);
  fridgeHandle.position.set(-0.33, 0.62, 0.18);
  const fridgeBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.035, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0ea5e9, emissiveIntensity: 0.6 })
  );
  fridgeBadge.position.set(-0.315, 0.76, -0.06);
  // Subtle cool internal chiller gasket glow strip along fridge door seam
  const fridgeSealGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.76, 0.014),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.9 })
  );
  fridgeSealGlow.position.set(-0.278, 0.44, 0.262);
  // Cold storage crate + cups stacked on top of mini-fridge
  const crateOnFridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.22, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x0b5d34, roughness: 0.72 })
  );
  crateOnFridge.position.set(0.02, 0.99, 0.04);
  const cupStack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.048, 0.22, 14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  cupStack.position.set(-0.1, 0.99, -0.15);
  fridgeGroup.add(fridgeCabinet, fridgeDoor, fridgeHandle, fridgeBadge, fridgeSealGlow, crateOnFridge, cupStack);
  rear.add(fridgeGroup);

  // 7. Right-Rear Camper Bunk Bed with Mattress, Folded Blanket & Pillow (x = 0.84, z = 1.44 .. 3.04)
  // Built directly over the right wheel-well enclosure box!
  const bunkGroup = new THREE.Group();
  bunkGroup.position.set(0.84, 0.5, 2.24);

  const bunkFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 1.62), darkWoodMat);
  bunkFrame.position.y = 0.49;
  bunkFrame.castShadow = true;

  const mattressMat = createFabricPBRMaterial({ color: 0x5c6b57, pattern: 'canvas', roughness: 0.92 });
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.15, 1.56), mattressMat);
  mattress.position.y = 0.61;
  mattress.receiveShadow = true;

  const blanketMat = createFabricPBRMaterial({ color: 0x7c4a32, pattern: 'fleece', roughness: 0.94 });
  const foldedBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.075, 0.68), blanketMat);
  foldedBlanket.position.set(0, 0.71, -0.34);

  const pillowMat = createFabricPBRMaterial({ color: 0xf1ebd9, pattern: 'cotton', roughness: 0.88 });
  const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), pillowMat);
  pillow.scale.set(1.25, 0.52, 0.92);
  pillow.position.set(0.02, 0.73, 0.56);

  // Overhead walnut storage cabinets above the camper bunk
  const overheadLocker = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 1.64), woodMat);
  overheadLocker.position.set(0.14, 1.94, 0);
  overheadLocker.castShadow = true;
  for (const lz of [-0.42, 0.42]) {
    const lockerDoor = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.72), darkWoodMat);
    lockerDoor.position.set(-0.075, 1.94, lz);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), chromeMat);
    knob.position.set(-0.1, 1.9, lz);
    bunkGroup.add(lockerDoor, knob);
  }

  bunkGroup.add(bunkFrame, mattress, foldedBlanket, pillow, overheadLocker);
  rear.add(bunkGroup);

  // 8. Rear Wall LAB PROTOCOL Poster + Mounted Red Fire Extinguisher
  const posterMat = new THREE.MeshStandardMaterial({
    map: createLabSafetyPosterTexture(),
    roughness: 0.75,
  });
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.6), posterMat);
  poster.position.set(0, 1.24, 3.13);
  poster.rotation.y = Math.PI; // Face forward (-Z) into cabin
  rear.add(poster);

  // Red Steel Fire Extinguisher mounted beside poster
  const extGroup = new THREE.Group();
  extGroup.position.set(-0.42, 1.22, 3.06);
  const extRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.34, metalness: 0.35 });
  const extBody = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.36, 16), extRedMat);
  const extTop = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), extRedMat);
  extTop.position.y = 0.18;
  const extValve = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.07, 10), darkMetalMat);
  extValve.position.y = 0.25;
  const extNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.12, 10), rubberMat);
  extNozzle.rotation.z = -0.7;
  extNozzle.position.set(0.05, 0.26, -0.02);
  extGroup.add(extBody, extTop, extValve, extNozzle);
  rear.add(extGroup);

  // 9. Rear Warm Tungsten Dome Lamp + Exposed Walnut Ceiling Beams
  const domeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.03, 18), chromeMat);
  domeRim.position.set(0, 2.57, 1.88);
  const domeGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffc978,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    })
  );
  domeGlass.rotation.x = Math.PI;
  domeGlass.position.set(0, 2.56, 1.88);
  const rearLight = new THREE.PointLight(0xffd7a1, 1.65, 4.6, 1.7);
  rearLight.position.set(0, 2.38, 1.88);
  rear.add(domeRim, domeGlass, rearLight);

  for (const bz of [1.05, 2.05, 3.0]) {
    darkWoodParts.push(placeGeo(new THREE.BoxGeometry(2.38, 0.055, 0.07), 0, 2.56, bz));
  }
  rear.add(new THREE.Mesh(mergeStaticGeometries(darkWoodParts), darkWoodMat));

  // Warm slatted Venetian-blind desert sunlight bands cast across rear bunk & center rug (batched -> 1 draw call)
  const slatLightMat = new THREE.MeshBasicMaterial({
    color: 0xffd89b,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const bandParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    bandParts.push(placeGeo(new THREE.PlaneGeometry(0.62, 0.055), 0.02, 0.518, 2.24 + i * 0.14, -Math.PI / 2, 0, 0));
  }
  const mergedBands = new THREE.Mesh(mergeStaticGeometries(bandParts), slatLightMat);
  mergedBands.userData.lodTier = 'medium';
  rear.add(mergedBands);

  return rear;
}
