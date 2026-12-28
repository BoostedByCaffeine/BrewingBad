import * as THREE from 'three/webgpu';
import {
  createAsphaltPBRMaterial,
  createBrushedSteelPBRMaterial,
  createConcretePBRMaterial,
  createCorrugatedMetalPBRMaterial,
  createDesertGroundPBRMaterial,
  createSaguaroSkinPBRMaterial,
  createSandstonePBRMaterial,
  createWoodPBRMaterial,
} from '../../core/ProceduralPBRFactory';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import { createStageLotDecals } from '../DecalOverlayFactory';
import { createSubsurfacePhysicalMaterial, createWindSwayFloraMaterial } from '../../core/TSLMaterialEnhancers';
import {
  createSeededRng,
  getEnvDetailTier,
  isLiveAmbientFxEnabled,
  mergeStaticGeometries,
  placeGeo,
} from './kit/GeometryMergeUtils';
import {
  createCatenaryWireMesh,
  createPropaneTankGroup,
  createUtilityPoleGroup,
} from './kit/SculptedStreetProps';
import {
  createErodedMesaGeometry,
  createPricklyPearGeometry,
  createSculptedSaguaroGeometry,
  createStratifiedBoulderGeometry,
  createTumbleweedMesh,
  createUndulatingDesertApronGeometry,
  createYuccaRosetteGeometry,
} from './kit/SculptedTerrainFlora';
import { createSculptedSedanGeometryBundle } from './kit/SculptedVehicles';

interface HighwayCruiser {
  group: THREE.Group;
  speed: number;
  dir: number;
  zStart: number;
  zEnd: number;
}

interface RollingTumbleweed {
  mesh: THREE.Mesh;
  baseX: number;
  speed: number;
  phase: number;
}

export class Stage1Desert extends BaseBackdrop {
  readonly stageId = 1;
  readonly palette: HorizonPalette = {
    skyTop: '#2473B5',
    skyMid: '#7BBCE0',
    skyBottom: '#F5C487',
    fogHex: 0xe6bb85,
    fogDensity: 0.0085,
    horizonSilhouetteHex: '#A66A46',
    horizonGlowHex: 'rgba(248, 200, 138, 0.72)',
    skirtHex: 0xc2854d,
    sunColor: 0xffe0b2,
    sunIntensity: 2.55,
    hemiSky: 0x8dc5eb,
    hemiGround: 0x9b643b,
    hemiIntensity: 0.92,
  };

  private cruisers: HighwayCruiser[] = [];
  private tumbleweeds: RollingTumbleweed[] = [];
  private dustPoints: THREE.Points | null = null;
  private heatShimmerMesh: THREE.Mesh | null = null;
  private neonSignMat: THREE.MeshStandardMaterial | null = null;
  private swayWires: THREE.Mesh[] = [];
  private liveFxEnabled = true;

  build(clutterScale: number): void {
    this.cruisers = [];
    this.tumbleweeds = [];
    this.dustPoints = null;
    this.heatShimmerMesh = null;
    this.neonSignMat = null;
    this.swayWires = [];

    const detail = getEnvDetailTier();
    this.liveFxEnabled = isLiveAmbientFxEnabled();
    const rand = createSeededRng(101);

    // =========================================================================
    // LAYER 0: Level Tactile Desert Lot (0-18m) + Undulating Outer Desert Dunes
    // =========================================================================
    const groundMat = createDesertGroundPBRMaterial({
      baseHex: '#C6884F',
      grainHex: '#9C5F30',
      pebbleHex: '#DFB07D',
      repeat: 20,
    });
    const innerLot = new THREE.Mesh(new THREE.CircleGeometry(18, 40), groundMat);
    innerLot.rotation.x = -Math.PI / 2;
    innerLot.receiveShadow = true;
    this.group.add(innerLot);

    // Sculpted undulating outer desert terrain ring seamlessly bridging to Layer 3 skirt
    const outerTerrainGeo = createUndulatingDesertApronGeometry(17.5, 68, 17, detail);
    const outerTerrain = new THREE.Mesh(outerTerrainGeo, groundMat);
    outerTerrain.receiveShadow = true;
    this.group.add(outerTerrain);

    // Worn sandy tire tracks & gravel pull-off pad in front of RV & Krazy Cake
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x9a6438,
      roughness: 0.97,
      transparent: true,
      opacity: 0.52,
    });
    for (const tz of [-1.2, 0.35]) {
      const rut = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.55), trackMat);
      rut.rotation.x = -Math.PI / 2;
      rut.position.set(14, 0.015, tz);
      this.group.add(rut);
    }

    // Two-lane cracked New Mexico desert highway (x = 34)
    const hwyMat = createAsphaltPBRMaterial({ baseHex: '#3A3B3D', cracked: true, repeat: 18 });
    const highway = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 150), hwyMat);
    highway.rotation.x = -Math.PI / 2;
    highway.position.set(34, 0.03, 0);
    highway.receiveShadow = true;
    this.group.add(highway);

    // Dusty gravel highway shoulders
    const shoulderMat = new THREE.MeshStandardMaterial({ color: 0xa67448, roughness: 0.96 });
    for (const sx of [29.1, 38.9]) {
      const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 150), shoulderMat);
      shoulder.rotation.x = -Math.PI / 2;
      shoulder.position.set(sx, 0.02, 0);
      this.group.add(shoulder);
    }

    // Solid white fog lines + dashed amber center stripes
    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xdfd8c8 });
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xe6ad35 });
    for (const lx of [30.1, 37.9]) {
      const fogLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 148), whiteLineMat);
      fogLine.rotation.x = -Math.PI / 2;
      fogLine.position.set(lx, 0.04, 0);
      this.group.add(fogLine);
    }
    const dashGeo = new THREE.PlaneGeometry(0.16, 2.8);
    dashGeo.rotateX(-Math.PI / 2);
    const dashCount = 24;
    const dashes = new THREE.InstancedMesh(dashGeo, yellowLineMat, dashCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dashCount; i++) {
      dummy.position.set(34, 0.042, -68 + i * 5.8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashes.setMatrixAt(i, dummy.matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    this.group.add(dashes);

    // =========================================================================
    // LAYER 1: Architectural Krazy Cake Roadside Stand + Roadside Props
    // (Positioned at (7.6, 0, -2.8) so Krazy-Bake at (5.95, 0, -0.95) stands clear in front)
    // =========================================================================
    this.buildKrazyCakeStand(detail);

    // Weathered Route 66 / ABQ Mileage Signpost along pull-off edge
    this.buildRoadsideMileageSign(detail);

    // Utility poles + sagging catenary power lines paralleling the desert highway
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x1b1e21 });
    const poleCoords: [number, number][] = [
      [28.2, -32],
      [28.2, -10],
      [28.2, 12],
      [28.2, 34],
    ];
    for (let i = 0; i < poleCoords.length; i++) {
      const [px, pz] = poleCoords[i];
      const pole = createUtilityPoleGroup(i === 1, detail);
      pole.position.set(px, 0, pz);
      pole.rotation.y = Math.PI / 2;
      this.group.add(pole);

      if (i < poleCoords.length - 1) {
        const [nx, nz] = poleCoords[i + 1];
        for (const offset of [-0.95, 0.95]) {
          const pA = new THREE.Vector3(px, 8.92, pz + offset * 0.05);
          const pB = new THREE.Vector3(nx, 8.92, nz + offset * 0.05);
          pA.x += offset * 0.65;
          pB.x += offset * 0.65;
          const wire = createCatenaryWireMesh(pA, pB, 1.05, wireMat, detail);
          this.group.add(wire);
          this.swayWires.push(wire);
        }
      }
    }

    // Wooden highway guardrail posts along near edge of blacktop
    const postWoodMat = createWoodPBRMaterial({
      baseHex: '#7A5B40',
      grainHex: '#422B1B',
      weathered: true,
      plankCount: 3,
    });
    const postGeo = new THREE.CylinderGeometry(0.085, 0.095, 1.05, 7);
    const guardPostCount = detail === 'low' ? 10 : 18;
    const guardPosts = new THREE.InstancedMesh(postGeo, postWoodMat, guardPostCount);
    for (let i = 0; i < guardPostCount; i++) {
      dummy.position.set(27.6, 0.5, -42 + i * (84 / guardPostCount));
      dummy.rotation.set(0, rand() * 0.4, (rand() - 0.5) * 0.08);
      dummy.scale.set(1, 0.9 + rand() * 0.2, 1);
      dummy.updateMatrix();
      guardPosts.setMatrixAt(i, dummy.matrix);
    }
    guardPosts.instanceMatrix.needsUpdate = true;
    guardPosts.castShadow = detail === 'high';
    this.group.add(guardPosts);

    // =========================================================================
    // LAYER 2: Eroded Canyon Mesas, Stratified Boulders & Sculpted Desert Flora
    // =========================================================================
    const sandstoneMat = createSandstonePBRMaterial({ repeatX: 3, repeatY: 2 });

    // 1. Vertex-Sculpted Eroded New Mexico Mesas & Buttes (3 distinct organic variants)
    const mesaVariants = [
      createErodedMesaGeometry(0, detail),
      createErodedMesaGeometry(1, detail),
      createErodedMesaGeometry(2, detail),
    ];
    const mesaPlacements: [number, number, number, number, number, number][] = [
      [54, -22, 13.5, 17.5, 0.3, 0],
      [60, 14, 15.0, 21.0, 1.7, 1],
      [48, -46, 11.5, 14.0, 2.4, 2],
      [46, 38, 12.2, 15.5, 0.9, 0],
      [18, -54, 14.0, 16.5, 1.1, 1],
      [22, 52, 13.0, 14.8, 2.8, 2],
      [-26, -48, 12.5, 15.0, 0.5, 1],
      [-32, 44, 14.5, 16.2, 1.9, 0],
      [-48, -10, 15.5, 19.0, 2.2, 2],
    ];
    for (const [mx, mz, rad, h, rotY, variant] of mesaPlacements) {
      const mesa = new THREE.Mesh(mesaVariants[variant], sandstoneMat);
      mesa.position.set(mx, -0.35, mz);
      mesa.rotation.y = rotY;
      mesa.scale.set(rad, h, rad);
      mesa.receiveShadow = true;
      this.group.add(mesa);
    }

    // 2. Hero & Instanced Stratified Desert Boulders (NO Dodecahedron blobs)
    const boulderGeoA = createStratifiedBoulderGeometry(211, detail);
    const boulderGeoB = createStratifiedBoulderGeometry(389, detail);
    const boulderCount = Math.max(18, Math.round(52 * clutterScale));
    const bouldersA = new THREE.InstancedMesh(boulderGeoA, sandstoneMat, Math.ceil(boulderCount / 2));
    const bouldersB = new THREE.InstancedMesh(boulderGeoB, sandstoneMat, Math.floor(boulderCount / 2));
    bouldersA.receiveShadow = true;
    bouldersB.receiveShadow = true;
    if (detail === 'high') {
      bouldersA.castShadow = true;
    }

    let idxA = 0;
    let idxB = 0;
    for (let i = 0; i < boulderCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 11.5 + rand() * 44;
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * dist;
      // Keep highway, mileage sign & RV/Krazy Cake apron unobstructed
      if (Math.abs(bx - 34) < 6.2 || (bx > -5.5 && bx < 15.5 && bz > -7.5 && bz < 8.0)) {
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.position.set(0, -10, 0);
      } else {
        const s = 0.55 + rand() * 1.95;
        dummy.position.set(bx, -0.05, bz);
        dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
        dummy.scale.set(s, s * (0.65 + rand() * 0.5), s);
      }
      dummy.updateMatrix();
      if (i % 2 === 0 && idxA < bouldersA.count) {
        bouldersA.setMatrixAt(idxA++, dummy.matrix);
      } else if (idxB < bouldersB.count) {
        bouldersB.setMatrixAt(idxB++, dummy.matrix);
      }
    }
    bouldersA.instanceMatrix.needsUpdate = true;
    bouldersB.instanceMatrix.needsUpdate = true;
    this.group.add(bouldersA, bouldersB);

    // 3. Sculpted Ribbed Multi-Arm Saguaros (with subtle organic backlit SSS on HIGH/ULTRA)
    const baseSaguaroMat = createSaguaroSkinPBRMaterial();
    const saguaroMat = createSubsurfacePhysicalMaterial({
      map: baseSaguaroMat.map,
      normalMap: baseSaguaroMat.normalMap,
      normalScale: baseSaguaroMat.normalScale,
      roughnessMap: baseSaguaroMat.roughnessMap,
      aoMap: baseSaguaroMat.aoMap,
      aoMapIntensity: 0.84,
      roughness: 0.78,
      sssTintHex: 0x6ea84f,
      sssStrength: 0.18,
    });
    baseSaguaroMat.dispose();
    const sagGeoA = createSculptedSaguaroGeometry(0, detail);
    const sagGeoB = createSculptedSaguaroGeometry(1, detail);
    const sagCount = Math.max(12, Math.round(34 * clutterScale));
    const sagA = new THREE.InstancedMesh(sagGeoA, saguaroMat, Math.ceil(sagCount / 2));
    const sagB = new THREE.InstancedMesh(sagGeoB, saguaroMat, Math.floor(sagCount / 2));
    sagA.castShadow = detail !== 'low';
    sagB.castShadow = detail !== 'low';

    // Curated hero Saguaros framing the RV serving window sightline!
    const curatedSaguaros: [number, number, number, number][] = [
      [13.5, 5.4, 1.05, 0.4],
      [19.2, -9.2, 1.18, 1.8],
      [21.5, 8.6, 0.96, -0.7],
      [11.2, -9.8, 0.88, 2.3],
      [24.5, -1.5, 1.12, 1.1],
      [25.2, 14.5, 1.24, 2.7],
    ];
    let sIdxA = 0;
    let sIdxB = 0;
    for (let i = 0; i < sagCount; i++) {
      let sx: number;
      let sz: number;
      let sc: number;
      let ry: number;
      if (i < curatedSaguaros.length) {
        [sx, sz, sc, ry] = curatedSaguaros[i];
      } else {
        const ang = rand() * Math.PI * 2;
        const dist = 14 + rand() * 42;
        sx = Math.cos(ang) * dist;
        sz = Math.sin(ang) * dist;
        sc = 0.72 + rand() * 0.58;
        ry = rand() * Math.PI * 2;
        if (Math.abs(sx - 34) < 6.4 || (sx > -5.5 && sx < 15.5 && sz > -7.5 && sz < 8.0)) {
          sc = 0.001;
          sx = 0;
          sz = -80;
        }
      }
      dummy.position.set(sx, 0, sz);
      dummy.rotation.set(0, ry, (rand() - 0.5) * 0.05);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      if (i % 2 === 0 && sIdxA < sagA.count) {
        sagA.setMatrixAt(sIdxA++, dummy.matrix);
      } else if (sIdxB < sagB.count) {
        sagB.setMatrixAt(sIdxB++, dummy.matrix);
      }
    }
    sagA.instanceMatrix.needsUpdate = true;
    sagB.instanceMatrix.needsUpdate = true;
    this.group.add(sagA, sagB);

    // 4. Spiky Yucca/Agave Rosettes (with TSL desert wind sway) & Prickly Pear Clusters
    const yuccaMat = createWindSwayFloraMaterial({ color: 0x5c7a47, roughness: 0.84, swayAmp: 0.04, swayFreq: 1.75, heightScale: 0.9 });
    const pearMat = createSubsurfacePhysicalMaterial({
      color: 0x4b743e,
      roughness: 0.82,
      sssTintHex: 0x6ea84f,
      sssStrength: 0.16,
    });
    const yuccaCount = Math.max(16, Math.round(44 * clutterScale));
    const pearCount = Math.max(12, Math.round(32 * clutterScale));

    const yuccaMesh = new THREE.InstancedMesh(createYuccaRosetteGeometry(detail), yuccaMat, yuccaCount);
    for (let i = 0; i < yuccaCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 9.5 + rand() * 44;
      const fx = Math.cos(ang) * dist;
      const fz = Math.sin(ang) * dist;
      if (Math.abs(fx - 34) < 5.8 || (fx > -5.5 && fx < 15.5 && fz > -7.5 && fz < 8.0)) {
        dummy.scale.setScalar(0.001);
        dummy.position.set(0, -10, 0);
      } else {
        const s = 0.75 + rand() * 0.95;
        dummy.position.set(fx, 0, fz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
      }
      dummy.updateMatrix();
      yuccaMesh.setMatrixAt(i, dummy.matrix);
    }
    yuccaMesh.instanceMatrix.needsUpdate = true;
    this.group.add(yuccaMesh);

    const pearMesh = new THREE.InstancedMesh(createPricklyPearGeometry(detail), pearMat, pearCount);
    for (let i = 0; i < pearCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 10 + rand() * 40;
      const fx = Math.cos(ang) * dist;
      const fz = Math.sin(ang) * dist;
      if (Math.abs(fx - 34) < 5.8 || (fx > -5.5 && fx < 15.5 && fz > -7.5 && fz < 8.0)) {
        dummy.scale.setScalar(0.001);
        dummy.position.set(0, -10, 0);
      } else {
        const s = 0.7 + rand() * 0.95;
        dummy.position.set(fx, 0, fz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
      }
      dummy.updateMatrix();
      pearMesh.setMatrixAt(i, dummy.matrix);
    }
    pearMesh.instanceMatrix.needsUpdate = true;
    this.group.add(pearMesh);
    this.group.add(createStageLotDecals(1));

    // =========================================================================
    // LIVE DESERT ATMOSPHERE (HIGH/ULTRA ONLY — STATIC ON MEDIUM/LOW FOR MAX FPS)
    // =========================================================================
    this.buildHighwayCruisers(detail);
    if (this.liveFxEnabled) {
      this.buildDesertAtmosphereFX(rand);
    }
  }

  private buildKrazyCakeStand(detail: 'low' | 'medium' | 'high'): void {
    const shack = new THREE.Group();
    shack.name = 'KrazyCakeRoadsideStand';
    shack.position.set(7.6, 0, -2.8);
    shack.rotation.y = -1.12;

    const woodWallMat = createWoodPBRMaterial({
      baseHex: '#9C6D46',
      grainHex: '#4E311B',
      plankCount: 7,
      repeatX: 2,
      repeatY: 2,
      weathered: true,
    });
    const darkTimberMat = createWoodPBRMaterial({
      baseHex: '#5D3C24',
      grainHex: '#2E1B0E',
      plankCount: 4,
      repeatX: 1,
      repeatY: 2,
      weathered: true,
    });
    const tinRoofMat = createCorrugatedMetalPBRMaterial({
      baseHex: '#7F8A90',
      rustHex: '#7A3E1D',
      repeatX: 4,
      repeatY: 2,
    });
    const concreteMat = createConcretePBRMaterial({ baseHex: '#A29D92', panels: false, repeatX: 1, repeatY: 1 });
    const steelMat = createBrushedSteelPBRMaterial({ color: 0xcbd5dc, roughness: 0.3, metalness: 0.84 });

    // Concrete cinderblock foundation piers + timber sill floor deck
    const foundParts: THREE.BufferGeometry[] = [];
    for (const fx of [-1.85, 0, 1.85]) {
      for (const fz of [-1.25, 1.25]) {
        foundParts.push(placeGeo(new THREE.BoxGeometry(0.42, 0.24, 0.42), fx, 0.12, fz));
      }
    }
    const foundation = new THREE.Mesh(mergeStaticGeometries(foundParts), concreteMat);
    foundation.receiveShadow = true;
    foundation.castShadow = true;
    shack.add(foundation);

    const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.14, 3.1), darkTimberMat);
    floorDeck.position.set(0, 0.29, 0.1);
    floorDeck.receiveShadow = true;
    floorDeck.castShadow = true;
    shack.add(floorDeck);

    // Timber walls leaving recessed serving window open on +Z face
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.96, 2.65, 0.16), woodWallMat);
    backWall.position.set(0, 1.66, -1.28);
    backWall.castShadow = true;
    backWall.receiveShadow = true;

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.65, 2.68), woodWallMat);
    leftWall.position.set(-1.92, 1.66, 0);
    leftWall.castShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.65, 2.68), woodWallMat);
    rightWall.position.set(1.92, 1.66, 0);
    rightWall.castShadow = true;

    const lowerFront = new THREE.Mesh(new THREE.BoxGeometry(3.96, 1.06, 0.16), woodWallMat);
    lowerFront.position.set(0, 0.87, 1.28);
    lowerFront.castShadow = true;

    const upperFront = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.56, 0.16), woodWallMat);
    upperFront.position.set(0, 2.72, 1.28);
    upperFront.castShadow = true;

    for (const sx of [-1.62, 1.62]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.1, 0.18), woodWallMat);
      jamb.position.set(sx, 1.93, 1.28);
      shack.add(jamb);
    }
    shack.add(backWall, leftWall, rightWall, lowerFront, upperFront);

    // Beveled vertical corner timbers, porch pergola columns & diagonal knee braces
    const frameParts: THREE.BufferGeometry[] = [];
    for (const sx of [-1.96, 1.96]) {
      frameParts.push(placeGeo(new THREE.BoxGeometry(0.16, 2.75, 0.16), sx, 1.68, -1.3));
      frameParts.push(placeGeo(new THREE.BoxGeometry(0.16, 2.75, 0.16), sx, 1.68, 1.3));
      // Front shaded porch awning support posts
      frameParts.push(placeGeo(new THREE.BoxGeometry(0.12, 2.55, 0.12), sx * 0.94, 1.54, 2.15));
      // Diagonal carpentry knee braces
      frameParts.push(placeGeo(new THREE.BoxGeometry(0.09, 0.65, 0.09), sx * 0.94, 2.52, 1.88, 0.72));
    }
    // Exposed roof rafters protruding out front
    for (let rx = -1.9; rx <= 1.91; rx += 0.63) {
      frameParts.push(placeGeo(new THREE.BoxGeometry(0.09, 0.13, 3.95), rx, 3.04, 0.32, 0.14));
    }
    const timberFrame = new THREE.Mesh(mergeStaticGeometries(frameParts), darkTimberMat);
    timberFrame.castShadow = true;
    shack.add(timberFrame);

    // Corrugated sloped metal roof + folded ridge flashing
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.12, 4.15), tinRoofMat);
    roof.position.set(0, 3.16, 0.32);
    roof.rotation.x = 0.14;
    roof.castShadow = true;
    roof.receiveShadow = true;
    shack.add(roof);

    // Stainless serving counter ledge + glass donut display case & colorful glazed donuts
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.08, 0.68), steelMat);
    counter.position.set(0, 1.42, 1.38);
    counter.castShadow = true;
    shack.add(counter);

    const interiorBack = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.92 })
    );
    interiorBack.position.set(0, 1.65, -1.16);
    shack.add(interiorBack);

    // Warm interior tungsten ceiling lantern & pink-frosted donut tray
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfff1c9,
      emissive: 0xffb347,
      emissiveIntensity: 3.0,
    });
    const lanternBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lanternMat);
    lanternBulb.position.set(0, 2.38, 0.35);
    const lanternShade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 12), tinRoofMat);
    lanternShade.position.set(0, 2.48, 0.35);
    shack.add(lanternBulb, lanternShade);

    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.42), steelMat);
    tray.position.set(-0.68, 1.48, 1.35);
    shack.add(tray);

    const icingColors = [0xf472b6, 0x92400e, 0xfef3c7, 0x38bdf8];
    const donutGeo = new THREE.TorusGeometry(0.068, 0.032, 8, 12);
    donutGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const d = new THREE.Mesh(
        donutGeo,
        new THREE.MeshStandardMaterial({ color: icingColors[i], roughness: 0.42 })
      );
      d.position.set(-1.0 + i * 0.21, 1.53, 1.35);
      shack.add(d);
    }

    // Sculpted Roof Signboard: "KRAZY CAKE — HOT DONUTS & BREW"
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 160;
    const sctx = signCanvas.getContext('2d')!;
    sctx.fillStyle = '#3B1E14';
    sctx.fillRect(0, 0, 512, 160);
    sctx.strokeStyle = '#F59E0B';
    sctx.lineWidth = 10;
    sctx.strokeRect(8, 8, 496, 144);
    sctx.fillStyle = '#FDE68A';
    sctx.font = 'bold 62px sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText('KRAZY CAKE', 256, 82);
    sctx.fillStyle = '#F472B6';
    sctx.font = 'bold 28px sans-serif';
    sctx.fillText('HOT DONUTS  •  ROADSIDE BREW', 256, 128);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;

    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.85, 1.15, 0.14),
      [
        darkTimberMat,
        darkTimberMat,
        darkTimberMat,
        darkTimberMat,
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 }),
        darkTimberMat,
      ]
    );
    signBoard.position.set(0, 3.85, 1.22);
    signBoard.castShadow = true;
    shack.add(signBoard);

    // Warm neon accent bar under signboard (feeds MRT Selective Bloom)
    this.neonSignMat = new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.5,
    });
    const neonBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.7, 8), this.neonSignMat);
    neonBar.rotation.z = Math.PI / 2;
    neonBar.position.set(0, 3.24, 1.32);
    shack.add(neonBar);

    // Roadside propane tank + slatted delivery crate + leaning rusty gas can beside shack
    const propane = createPropaneTankGroup();
    propane.position.set(2.85, 0, -0.45);
    propane.rotation.y = Math.PI / 2;
    propane.scale.setScalar(0.85);
    shack.add(propane);

    if (detail !== 'low') {
      const crateParts: THREE.BufferGeometry[] = [];
      for (const cy of [0.1, 0.34, 0.58]) {
        crateParts.push(placeGeo(new THREE.BoxGeometry(0.76, 0.14, 0.04), 0, cy, 0.36));
        crateParts.push(placeGeo(new THREE.BoxGeometry(0.76, 0.14, 0.04), 0, cy, -0.36));
        crateParts.push(placeGeo(new THREE.BoxGeometry(0.04, 0.14, 0.72), 0.36, cy, 0));
        crateParts.push(placeGeo(new THREE.BoxGeometry(0.04, 0.14, 0.72), -0.36, cy, 0));
      }
      const crateMesh = new THREE.Mesh(mergeStaticGeometries(crateParts), woodWallMat);
      crateMesh.position.set(-2.55, 0, 0.5);
      crateMesh.rotation.y = 0.25;
      crateMesh.castShadow = true;
      shack.add(crateMesh);
    }

    this.group.add(shack);
  }

  private buildRoadsideMileageSign(detail: 'low' | 'medium' | 'high'): void {
    const signGroup = new THREE.Group();
    signGroup.position.set(17.5, 0, 4.6);
    signGroup.rotation.y = -0.35;

    const postMat = createWoodPBRMaterial({ baseHex: '#6E5038', grainHex: '#3A2618', weathered: true });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 3.1, detail === 'low' ? 6 : 10), postMat);
    post.position.y = 1.55;
    post.castShadow = true;
    signGroup.add(post);

    const makeArrowPlank = (text: string, y: number, rotY: number) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#D9C5A0';
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#3B2818';
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, 250, 58);
      ctx.fillStyle = '#2B1D12';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(text, 128, 42);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.32, 0.05),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 })
      );
      plank.position.set(0.2, y, 0.08);
      plank.rotation.y = rotY;
      plank.castShadow = true;
      signGroup.add(plank);
    };

    makeArrowPlank('ABQ  14 MI ->', 2.68, 0.14);
    makeArrowPlank('<- TOHAJIILEE', 2.24, -0.18);
    this.group.add(signGroup);
  }

  private buildHighwayCruisers(detail: 'low' | 'medium' | 'high'): void {
    const bundle = createSculptedSedanGeometryBundle(detail === 'high' ? 'medium' : 'low');
    const paints = [0xb84a39, 0x3b5c76, 0xc9b58f, 0x3d4849];
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x16222c, roughness: 0.18, metalness: 0.5 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.92 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd4, roughness: 0.3, metalness: 0.85 });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe49e,
      emissiveIntensity: 2.2,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 2.4,
    });

    const carCount = this.liveFxEnabled ? 4 : 2;
    for (let i = 0; i < carCount; i++) {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: paints[i % paints.length],
        roughness: 0.42,
        metalness: 0.45,
      });
      car.add(
        new THREE.Mesh(bundle.bodyGeo, bodyMat),
        new THREE.Mesh(bundle.glassGeo, glassMat),
        new THREE.Mesh(bundle.tireGeo, tireMat),
        new THREE.Mesh(bundle.trimGeo, chromeMat),
        new THREE.Mesh(bundle.headlightGeo, headMat),
        new THREE.Mesh(bundle.taillightGeo, tailMat)
      );
      const dir = i % 2 === 0 ? 1 : -1;
      const laneX = dir > 0 ? 35.8 : 32.2;
      car.position.set(laneX, 0.03, -55 + i * 32);
      car.rotation.y = dir > 0 ? 0 : Math.PI;
      this.group.add(car);
      this.cruisers.push({
        group: car,
        speed: 13 + (i % 3) * 3.5,
        dir,
        zStart: -68,
        zEnd: 68,
      });
    }
  }

  private buildDesertAtmosphereFX(rand: () => number): void {
    // 1. Rolling wireframe desert tumbleweeds confined cleanly between mileage sign (x=17.5) and guardrails (x=27.6)
    const twigMat = new THREE.MeshStandardMaterial({ color: 0x8f6b43, roughness: 0.94 });
    for (let i = 0; i < 3; i++) {
      const tw = createTumbleweedMesh(twigMat);
      const baseX = 20.4 + i * 1.9;
      tw.position.set(baseX, 0.46, -28 + i * 24);
      tw.scale.setScalar(0.75 + rand() * 0.45);
      this.group.add(tw);
      this.tumbleweeds.push({
        mesh: tw,
        baseX,
        speed: 2.4 + rand() * 1.4,
        phase: rand() * Math.PI * 2,
      });
    }

    // 2. Sunlit drifting desert dust motes (Points cloud)
    const count = 110;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = 5 + rand() * 34;
      pos[i * 3 + 1] = 0.4 + rand() * 6.5;
      pos[i * 3 + 2] = (rand() - 0.5) * 44;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xf7d7a6,
      size: 0.14,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.group.add(this.dustPoints);

    // 3. Subtle translucent desert heat shimmer ribbon hovering over hot highway blacktop
    const shimmerMat = new THREE.MeshBasicMaterial({
      color: 0xffe4b5,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.heatShimmerMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 80, 2, 16), shimmerMat);
    this.heatShimmerMesh.rotation.x = -Math.PI / 2;
    this.heatShimmerMesh.position.set(34, 0.35, 0);
    this.group.add(this.heatShimmerMesh);
  }

  update(dt: number, elapsed: number): void {
    if (!this.liveFxEnabled) return;

    // Sculpted highway traffic flow
    for (const c of this.cruisers) {
      c.group.position.z += c.dir * c.speed * dt;
      if (c.dir > 0 && c.group.position.z > c.zEnd) {
        c.group.position.z = c.zStart;
      } else if (c.dir < 0 && c.group.position.z < c.zStart) {
        c.group.position.z = c.zEnd;
      }
    }

    // Rolling tumbleweeds bouncing gently across the desert verge
    for (const tw of this.tumbleweeds) {
      tw.mesh.position.z += tw.speed * dt;
      if (tw.mesh.position.z > 36) tw.mesh.position.z = -36;
      tw.mesh.rotation.x += tw.speed * dt * 1.9;
      tw.mesh.rotation.z += dt * 0.8;
      tw.mesh.position.y = 0.44 + Math.abs(Math.sin(elapsed * 3.1 + tw.phase)) * 0.24;
      tw.mesh.position.x = tw.baseX + Math.sin(elapsed * 0.7 + tw.phase) * 1.2;
    }

    // Subtle drifting desert dust motes
    if (this.dustPoints) {
      const posAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let z = posAttr.getZ(i) + dt * 1.25;
        if (z > 22) z = -22;
        const y = posAttr.getY(i) + Math.sin(elapsed * 1.4 + i) * dt * 0.14;
        posAttr.setZ(i, z);
        posAttr.setY(i, Math.max(0.3, Math.min(7.2, y)));
      }
      posAttr.needsUpdate = true;
    }

    // Subtle heat shimmer & Krazy Cake warm neon pulse
    if (this.heatShimmerMesh) {
      const mat = this.heatShimmerMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.055 + Math.sin(elapsed * 4.2) * 0.025;
      this.heatShimmerMesh.position.y = 0.34 + Math.sin(elapsed * 3.6) * 0.04;
    }
    if (this.neonSignMat) {
      const buzz = Math.sin(elapsed * 29) > 0.94 ? 1.4 : 2.55;
      this.neonSignMat.emissiveIntensity = buzz;
    }
    // Gentle desert breeze sway on power lines
    for (let i = 0; i < this.swayWires.length; i++) {
      this.swayWires[i].rotation.z = Math.sin(elapsed * 1.15 + i * 0.8) * 0.008;
    }
  }
}
