import * as THREE from 'three/webgpu';
import {
  createAsphaltPBRMaterial,
  createBrushedSteelPBRMaterial,
  createConcretePBRMaterial,
} from '../../core/ProceduralPBRFactory';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import {
  createSeededRng,
  getEnvDetailTier,
  isLiveAmbientFxEnabled,
  mergeStaticGeometries,
  placeGeo,
} from './kit/GeometryMergeUtils';
import {
  createCartCorralGroup,
  createConcreteWheelStopGeometry,
  createDumpsterGroup,
  createRooftopHVACGroup,
  createStreetLampGroup,
  createWireframeShoppingCartBundle,
} from './kit/SculptedStreetProps';
import { createYuccaRosetteGeometry } from './kit/SculptedTerrainFlora';
import {
  createSculptedSUVGeometryBundle,
  createSculptedSedanGeometryBundle,
  createTwinsHeroSedan,
} from './kit/SculptedVehicles';

interface NightHighwayCar {
  group: THREE.Group;
  speed: number;
  dir: number;
}

export class Stage4ParkingLot extends BaseBackdrop {
  readonly stageId = 4;
  readonly palette: HorizonPalette = {
    skyTop: '#0E1726',
    skyMid: '#1C2E45',
    skyBottom: '#354A63',
    fogHex: 0x223042,
    fogDensity: 0.009,
    horizonSilhouetteHex: '#152030',
    horizonGlowHex: 'rgba(94, 138, 178, 0.48)',
    skirtHex: 0x1e2835,
    sunColor: 0xbdd7f2,
    sunIntensity: 1.68,
    hemiSky: 0x6280a6,
    hemiGround: 0x28323e,
    hemiIntensity: 0.92,
  };

  private twinsHeadlightMat: THREE.MeshStandardMaterial | null = null;
  private accentStripMat: THREE.MeshStandardMaterial | null = null;
  private lotLampMats: THREE.MeshStandardMaterial[] = [];
  private nightTraffic: NightHighwayCar[] = [];
  private liveFxEnabled = true;

  build(clutterScale: number): void {
    this.twinsHeadlightMat = null;
    this.accentStripMat = null;
    this.lotLampMats = [];
    this.nightTraffic = [];

    const detail = getEnvDetailTier();
    this.liveFxEnabled = isLiveAmbientFxEnabled();
    const rand = createSeededRng(404);

    // =========================================================================
    // LAYER 0: Night Superstore Asphalt, Crisp Stall Striping, Crosswalk & Wheel Stops
    // =========================================================================
    const asphaltMat = createAsphaltPBRMaterial({ baseHex: '#2A2F36', cracked: true, repeat: 24 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(68, 48), asphaltMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    const concreteMat = createConcretePBRMaterial({ baseHex: '#9DA2A8', panels: false, repeatX: 2, repeatY: 1 });
    const paintWhiteMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const paintYellowMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    // Striped parking stalls + chamfered concrete wheel stops across left & right aisles
    const lineGeo = new THREE.PlaneGeometry(4.4, 0.14);
    lineGeo.rotateX(-Math.PI / 2);
    const rowXs = [13.2, 18.4];
    const rowZs = [-16, -12.6, -9.2, -5.8, 4.8, 8.2, 11.6, 15.0];
    const lines = new THREE.InstancedMesh(lineGeo, paintWhiteMat, rowXs.length * rowZs.length);
    const wheelStopGeo = createConcreteWheelStopGeometry();
    const stops = new THREE.InstancedMesh(wheelStopGeo, concreteMat, rowXs.length * rowZs.length);
    stops.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const rx of rowXs) {
      for (const rz of rowZs) {
        dummy.position.set(rx, 0.015, rz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lines.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(rx + 1.55, 0, rz + 1.65);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.updateMatrix();
        stops.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    lines.instanceMatrix.needsUpdate = true;
    stops.instanceMatrix.needsUpdate = true;
    this.group.add(lines, stops);

    // Pedestrian crosswalk zebra stripes leading into MEGAMART automatic doors
    const zebraGeo = new THREE.PlaneGeometry(2.6, 0.45);
    zebraGeo.rotateX(-Math.PI / 2);
    const zebras = new THREE.InstancedMesh(zebraGeo, paintWhiteMat, 7);
    for (let i = 0; i < 7; i++) {
      dummy.position.set(21.4, 0.018, -3.0 + i * 1.0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      zebras.setMatrixAt(i, dummy.matrix);
    }
    zebras.instanceMatrix.needsUpdate = true;
    this.group.add(zebras);

    // Yellow fire-lane curb stripe along the MEGAMART apron
    const fireStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 38), paintYellowMat);
    fireStripe.rotation.x = -Math.PI / 2;
    fireStripe.position.set(22.9, 0.018, 0);
    this.group.add(fireStripe);

    // Concrete landscaped parking island curbs with desert rocks & yucca
    const islandCoords: [number, number][] = [
      [15.8, -17.6],
      [15.8, 17.6],
    ];
    const yuccaMat = new THREE.MeshStandardMaterial({ color: 0x3f633a, roughness: 0.85 });
    const yuccaGeo = createYuccaRosetteGeometry(detail);
    for (const [ix, iz] of islandCoords) {
      const island = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.22, 2.2), concreteMat);
      island.position.set(ix, 0.11, iz);
      island.receiveShadow = true;
      this.group.add(island);
      for (const ox of [-2.4, 2.4]) {
        const yucca = new THREE.Mesh(yuccaGeo, yuccaMat);
        yucca.position.set(ix + ox, 0.2, iz);
        yucca.scale.setScalar(0.85);
        this.group.add(yucca);
      }
    }

    // =========================================================================
    // LAYER 1: Hero Twins' Matte-Black Sedan + Monumental MEGAMART Superstore
    //          + Tubular Cart Corrals, Wireframe Carts & LED Light Masts
    // (Leaves (8.6, 0, -4.4) clear for Hank's Federal DEA SUV!)
    // =========================================================================
    const twinsSedan = createTwinsHeroSedan(detail);
    twinsSedan.group.position.set(10.8, 0, 2.4);
    twinsSedan.group.rotation.y = -2.25;
    this.twinsHeadlightMat = twinsSedan.headlightMat;
    this.group.add(twinsSedan.group);

    this.buildMegaMartSuperstore(detail);
    this.buildWireframeCartsAndCorrals(detail, clutterScale);

    // Double-headed LED Parking Lot Light Masts
    const mastCoords: [number, number][] = [
      [15.8, -17.6],
      [15.8, 17.6],
      [15.8, 0.0],
      [-12.0, -14.0],
      [-12.0, 14.0],
    ];
    for (let i = 0; i < mastCoords.length; i++) {
      if (detail === 'low' && i >= 3) break;
      const [mx, mz] = mastCoords[i];
      const mast = createStreetLampGroup('led_double_mast', detail);
      mast.group.position.set(mx, 0, mz);
      this.group.add(mast.group);
      this.lotLampMats.push(mast.bulbMat);
    }

    // =========================================================================
    // LAYER 2: Sculpted Instanced Parked SUVs & Sedans (WITH REAL WHEELS!)
    //          + Night Suburban Highway Traffic
    // =========================================================================
    this.buildParkedLotVehicles(detail, clutterScale, rand);
    this.buildNightHighwayTraffic();
  }

  private buildMegaMartSuperstore(detail: 'low' | 'medium' | 'high'): void {
    const store = new THREE.Group();
    store.name = 'MegaMartSuperstoreFacade';
    store.position.set(27.8, 0, 0);

    const concreteWallMat = createConcretePBRMaterial({
      baseHex: '#9DA4AC',
      panels: true,
      repeatX: 10,
      repeatY: 3,
    });
    const darkTrimMat = createBrushedSteelPBRMaterial({ color: 0x2c343e, roughness: 0.42, metalness: 0.72 });
    const blueBrandMat = new THREE.MeshStandardMaterial({ color: 0x164e8c, roughness: 0.42, metalness: 0.25 });
    const bollardRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36, metalness: 0.3 });
    const sidewalkMat = createConcretePBRMaterial({ baseHex: '#A8ACB0', panels: false, repeatX: 4, repeatY: 12 });

    // Raised concrete storefront sidewalk apron (extends toward -X parking lot)
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.2, 42), sidewalkMat);
    sidewalk.position.set(-2.4, 0.1, 0);
    sidewalk.receiveShadow = true;
    store.add(sidewalk);

    // Main Precast Concrete Big-Box Superstore Wall + Elevated Center Entry Parapet Tower
    const mainWall = new THREE.Mesh(new THREE.BoxGeometry(6.4, 9.2, 40), concreteWallMat);
    mainWall.position.set(3.2, 4.6, 0);
    mainWall.receiveShadow = true;
    mainWall.castShadow = true;
    store.add(mainWall);

    const centerTower = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.2, 16.5), blueBrandMat);
    centerTower.position.set(3.0, 9.6, 0);
    centerTower.castShadow = true;
    store.add(centerTower);

    // Architectural concrete pilasters & stepped metal roof coping cornice
    const pilasterParts: THREE.BufferGeometry[] = [];
    for (let pz = -18; pz <= 18.1; pz += 6) {
      pilasterParts.push(placeGeo(new THREE.BoxGeometry(0.45, 9.2, 0.65), -0.15, 4.6, pz));
    }
    // Roof coping fascia trim
    pilasterParts.push(placeGeo(new THREE.BoxGeometry(0.5, 0.42, 40.4), -0.1, 9.3, 0));
    const pilasters = new THREE.Mesh(mergeStaticGeometries(pilasterParts), darkTrimMat);
    pilasters.castShadow = true;
    store.add(pilasters);

    // Cantilevered Structural Entrance Canopy + Concrete Columns
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.58, 15.6), blueBrandMat);
    canopy.position.set(-2.1, 4.65, 0);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    store.add(canopy);

    const colParts: THREE.BufferGeometry[] = [];
    for (const cz of [-6.8, -2.8, 2.8, 6.8]) {
      colParts.push(placeGeo(new THREE.CylinderGeometry(0.24, 0.28, 4.4, detail === 'low' ? 8 : 14), -3.85, 2.35, cz));
      colParts.push(placeGeo(new THREE.BoxGeometry(0.68, 0.35, 0.68), -3.85, 0.35, cz));
    }
    const columns = new THREE.Mesh(mergeStaticGeometries(colParts), concreteWallMat);
    columns.castShadow = true;
    store.add(columns);

    // Glowing Recessed Automatic Double Sliding Glass Vestibule Doors + Interior Warm Light
    const vestibuleGlowMat = new THREE.MeshStandardMaterial({
      color: 0xeef9ff,
      emissive: 0xbbe6ff,
      emissiveIntensity: 2.1,
      roughness: 0.14,
      metalness: 0.18,
    });
    const entryRecess = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 8.6), darkTrimMat);
    entryRecess.position.set(-0.08, 1.9, 0);
    const slidingDoors = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 8.1), vestibuleGlowMat);
    slidingDoors.position.set(-0.26, 1.85, 0);
    store.add(entryRecess, slidingDoors);

    // Aluminum door stiles dividing the 4 glass sliding door leaves
    const stileParts: THREE.BufferGeometry[] = [];
    for (const sz of [-3.9, -1.95, 0, 1.95, 3.9]) {
      stileParts.push(placeGeo(new THREE.BoxGeometry(0.16, 3.3, 0.09), -0.28, 1.85, sz));
    }
    stileParts.push(placeGeo(new THREE.BoxGeometry(0.16, 0.1, 8.1), -0.28, 2.65, 0)); // Transom bar
    store.add(new THREE.Mesh(mergeStaticGeometries(stileParts), darkTrimMat));

    // Side glowing storefront display bays (Pharmacy / Garden Center)
    for (const wz of [-13.2, 13.2]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 6.2), vestibuleGlowMat);
      bay.position.set(-0.1, 1.8, wz);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.05, 6.5), darkTrimMat);
      frame.position.set(-0.04, 1.8, wz);
      store.add(frame, bay);
    }

    // Bright Red Safety Bollards with Reflective Collars lining the storefront sidewalk edge
    const bollardParts: THREE.BufferGeometry[] = [];
    for (let bz = -16; bz <= 16.1; bz += 3.2) {
      bollardParts.push(placeGeo(new THREE.CylinderGeometry(0.11, 0.12, 1.02, 10), -4.55, 0.65, bz));
      bollardParts.push(placeGeo(new THREE.SphereGeometry(0.11, 10, 6), -4.55, 1.16, bz));
    }
    const bollards = new THREE.Mesh(mergeStaticGeometries(bollardParts), bollardRedMat);
    bollards.castShadow = detail !== 'low';
    store.add(bollards);

    // Exterior Soda & Ice Vending Kiosks tucked under storefront overhang
    if (detail !== 'low') {
      const sodaMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      });
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.55,
        roughness: 0.35,
      });
      const sodaMachine = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.95, 1.15), sodaMat);
      sodaMachine.position.set(-0.65, 1.18, -6.2);
      const iceChest = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.85, 2.1), iceMat);
      iceChest.position.set(-0.72, 1.12, 6.6);
      store.add(sodaMachine, iceChest);
    }

    // Backlit Channel-Letter Marquee ("MEGAMART • 24 HR SUPERCENTER") + Neon Accent Bar
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 1024;
    signCanvas.height = 192;
    const sctx = signCanvas.getContext('2d')!;
    sctx.fillStyle = '#0F2A4D';
    sctx.fillRect(0, 0, 1024, 192);
    sctx.fillStyle = '#38BDF8';
    sctx.fillRect(0, 168, 1024, 14);
    sctx.fillStyle = '#FFFFFF';
    sctx.font = 'bold 96px sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText('MEGAMART', 512, 108);
    sctx.fillStyle = '#FBBF24';
    sctx.font = 'bold 34px sans-serif';
    sctx.fillText('24 HOUR SUPERCENTER  •  PHARMACY  •  AUTO', 512, 152);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;

    const marqueeMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0x93c5fd,
      emissiveIntensity: 1.65,
      roughness: 0.25,
    });
    const marquee = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.3, 14.8), [
      darkTrimMat,
      marqueeMat,
      darkTrimMat,
      darkTrimMat,
      darkTrimMat,
      darkTrimMat,
    ]);
    marquee.position.set(-0.55, 8.9, 0);
    store.add(marquee);

    // Glowing cyan architectural accent strip along entire canopy front edge
    this.accentStripMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.8,
    });
    const canopyStrip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 15.65), this.accentStripMat);
    canopyStrip.position.set(-4.32, 4.78, 0);
    store.add(canopyStrip);

    // Rooftop Commercial HVAC Air-Handler Units + Side Loading-Bay Dumpster
    for (const hz of [-12.5, -5.5, 6.2, 13.4]) {
      const hvac = createRooftopHVACGroup(1.25);
      hvac.position.set(2.4, 9.2, hz);
      store.add(hvac);
    }

    const dumpster = createDumpsterGroup(0x1f3a52);
    dumpster.position.set(-1.5, 0, -21.8);
    dumpster.rotation.y = Math.PI / 2;
    store.add(dumpster);

    this.group.add(store);
  }

  private buildWireframeCartsAndCorrals(detail: 'low' | 'medium' | 'high', clutterScale: number): void {
    // 1. Two Curved Steel-Pipe Shopping Cart Corrals flanking the main parking aisle
    const corralCoords: [number, number, number][] = [
      [15.8, -7.5, Math.PI / 2],
      [15.8, 9.8, Math.PI / 2],
    ];
    for (const [cx, cz, ry] of corralCoords) {
      const corral = createCartCorralGroup(detail);
      corral.position.set(cx, 0, cz);
      corral.rotation.y = ry;
      this.group.add(corral);
    }

    // 2. Realistic Open Wireframe Shopping Carts (3 clean InstancedMesh batches — ZERO solid boxes!)
    const cartBundle = createWireframeShoppingCartBundle(detail);
    const chromeMat = createBrushedSteelPBRMaterial({ color: 0xd0d8e0, roughness: 0.28, metalness: 0.88 });
    const redHandleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.12 });
    const casterMat = new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.88 });

    const cartSpots: [number, number, number][] = [
      // Nested row inside Corral 1
      [14.2, -7.85, Math.PI / 2],
      [14.62, -7.85, Math.PI / 2],
      [15.04, -7.85, Math.PI / 2],
      [15.46, -7.85, Math.PI / 2],
      [14.5, -7.15, Math.PI / 2],
      [14.92, -7.15, Math.PI / 2],
      // Nested row inside Corral 2
      [14.2, 9.45, Math.PI / 2],
      [14.62, 9.45, Math.PI / 2],
      [15.04, 9.45, Math.PI / 2],
      [14.6, 10.15, Math.PI / 2],
      [15.02, 10.15, Math.PI / 2],
      // Storefront vestibule ready row + 2 stray parking lot carts
      [23.6, -4.8, -Math.PI / 2],
      [23.6, -5.22, -Math.PI / 2],
      [23.6, 4.8, -Math.PI / 2],
      [23.6, 5.22, -Math.PI / 2],
      [12.2, 16.4, 0.65],
      [11.4, -15.6, -1.1],
    ];
    const activeCarts = cartSpots.slice(0, Math.max(8, Math.round(cartSpots.length * clutterScale)));

    const frames = new THREE.InstancedMesh(cartBundle.frameGeo, chromeMat, activeCarts.length);
    const accents = new THREE.InstancedMesh(cartBundle.accentGeo, redHandleMat, activeCarts.length);
    const wheels = new THREE.InstancedMesh(cartBundle.wheelGeo, casterMat, activeCarts.length);
    frames.castShadow = detail === 'high';

    const dummy = new THREE.Object3D();
    activeCarts.forEach(([x, z, ry], i) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      frames.setMatrixAt(i, dummy.matrix);
      accents.setMatrixAt(i, dummy.matrix);
      wheels.setMatrixAt(i, dummy.matrix);
    });
    frames.instanceMatrix.needsUpdate = true;
    accents.instanceMatrix.needsUpdate = true;
    wheels.instanceMatrix.needsUpdate = true;
    this.group.add(frames, accents, wheels);
  }

  private buildParkedLotVehicles(
    detail: 'low' | 'medium' | 'high',
    clutterScale: number,
    rand: () => number
  ): void {
    const suvBundle = createSculptedSUVGeometryBundle(detail === 'high' ? 'medium' : 'low');
    const sedanBundle = createSculptedSedanGeometryBundle(detail === 'high' ? 'medium' : 'low');

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.56,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
    });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b121a, roughness: 0.12, metalness: 0.62 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.92 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 });

    const suvSpots: [number, number, number][] = [
      [13.0, -14.3, Math.PI / 2],
      [13.0, -10.9, -Math.PI / 2],
      [18.6, -14.3, -Math.PI / 2],
      [18.6, -4.1, Math.PI / 2],
      [13.0, 6.5, Math.PI / 2],
      [18.6, 6.5, -Math.PI / 2],
      [18.6, 13.3, Math.PI / 2],
      [-14.5, -10.2, 0.15],
      [-15.2, 8.6, Math.PI - 0.12],
    ];
    const sedanSpots: [number, number, number][] = [
      [18.6, -10.9, Math.PI / 2],
      [13.0, 13.3, -Math.PI / 2],
      [18.6, 16.6, -Math.PI / 2],
      [13.0, -4.1, Math.PI / 2],
      [-12.6, -16.8, -Math.PI / 2],
      [-13.4, 16.4, Math.PI / 2],
    ];

    const suvColors = [
      new THREE.Color(0xcbd2d9), // Silver
      new THREE.Color(0x283a4d), // Navy
      new THREE.Color(0x6e2b2b), // Burgundy
      new THREE.Color(0x3a424a), // Charcoal
      new THREE.Color(0xe2dfd7), // Pearl white
      new THREE.Color(0x344a3c), // Forest green
    ];

    const mountBatch = (
      bundle: ReturnType<typeof createSculptedSUVGeometryBundle>,
      spots: [number, number, number][]
    ) => {
      const active = spots.slice(0, Math.max(3, Math.round(spots.length * clutterScale)));
      const bodies = new THREE.InstancedMesh(bundle.bodyGeo, paintMat, active.length);
      const glasses = new THREE.InstancedMesh(bundle.glassGeo, glassMat, active.length);
      const tires = new THREE.InstancedMesh(bundle.tireGeo, tireMat, active.length);
      const trims = new THREE.InstancedMesh(bundle.trimGeo, chromeMat, active.length);
      bodies.castShadow = detail !== 'low';
      bodies.receiveShadow = true;

      const dummy = new THREE.Object3D();
      active.forEach(([x, z, ry], i) => {
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, ry + (rand() - 0.5) * 0.08, 0);
        dummy.scale.setScalar(0.95 + rand() * 0.08);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        bodies.setColorAt(i, suvColors[Math.floor(rand() * suvColors.length)]);
        glasses.setMatrixAt(i, dummy.matrix);
        tires.setMatrixAt(i, dummy.matrix);
        trims.setMatrixAt(i, dummy.matrix);
      });
      bodies.instanceMatrix.needsUpdate = true;
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      glasses.instanceMatrix.needsUpdate = true;
      tires.instanceMatrix.needsUpdate = true;
      trims.instanceMatrix.needsUpdate = true;
      this.group.add(bodies, glasses, tires, trims);
      bundle.headlightGeo.dispose();
      bundle.taillightGeo.dispose();
    };

    mountBatch(suvBundle, suvSpots);
    mountBatch(sedanBundle, sedanSpots);
  }

  private buildNightHighwayTraffic(): void {
    if (!this.liveFxEnabled) return;
    const bundle = createSculptedSedanGeometryBundle('low');
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.45, metalness: 0.5 });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xe6f8ff,
      emissive: 0xbae6fd,
      emissiveIntensity: 3.5,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff2b2b,
      emissive: 0xef4444,
      emissiveIntensity: 3.5,
    });

    for (let i = 0; i < 4; i++) {
      const car = new THREE.Group();
      car.add(
        new THREE.Mesh(bundle.bodyGeo, darkMat),
        new THREE.Mesh(bundle.headlightGeo, headMat),
        new THREE.Mesh(bundle.taillightGeo, tailMat)
      );
      const dir = i % 2 === 0 ? 1 : -1;
      car.position.set(dir > 0 ? -36 : -32, 0.04, -56 + i * 30);
      car.rotation.y = dir > 0 ? 0 : Math.PI;
      this.group.add(car);
      this.nightTraffic.push({ group: car, speed: 15 + (i % 2) * 4, dir });
    }
    bundle.glassGeo.dispose();
    bundle.tireGeo.dispose();
    bundle.trimGeo.dispose();
  }

  update(dt: number, elapsed: number): void {
    if (!this.liveFxEnabled) return;

    if (this.twinsHeadlightMat) {
      this.twinsHeadlightMat.emissiveIntensity = 2.95 + Math.sin(elapsed * 2.4) * 0.25;
    }
    if (this.accentStripMat) {
      this.accentStripMat.emissiveIntensity = 2.7 + Math.sin(elapsed * 1.8) * 0.15;
    }
    if (this.lotLampMats.length > 1) {
      // Subtle realistic parking lot ballast flicker on one distant mast
      const flick = Math.sin(elapsed * 41) > 0.97 ? 1.6 : 3.2;
      this.lotLampMats[1].emissiveIntensity = flick;
    }
    for (const c of this.nightTraffic) {
      c.group.position.z += c.dir * c.speed * dt;
      if (c.dir > 0 && c.group.position.z > 62) c.group.position.z = -62;
      if (c.dir < 0 && c.group.position.z < -62) c.group.position.z = 62;
    }
  }
}
