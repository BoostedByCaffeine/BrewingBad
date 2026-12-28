import * as THREE from 'three/webgpu';
import {
  createBrushedSteelPBRMaterial,
  createChainLinkPBRMaterial,
  createConcretePBRMaterial,
  createCorrugatedMetalPBRMaterial,
  createDesertGroundPBRMaterial,
  createSandstonePBRMaterial,
  createWeatheredAutoPaintPBRMaterial,
} from '../../core/ProceduralPBRFactory';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import { createStageLotDecals } from '../DecalOverlayFactory';
import {
  createSeededRng,
  getEnvDetailTier,
  isLiveAmbientFxEnabled,
  mergeStaticGeometries,
  placeGeo,
} from './kit/GeometryMergeUtils';
import {
  createDumpsterGroup,
  createRubberTireGeometry,
  createStreetLampGroup,
} from './kit/SculptedStreetProps';
import {
  createErodedMesaGeometry,
  createStratifiedBoulderGeometry,
} from './kit/SculptedTerrainFlora';
import { createCrushedCarWreckGeometry } from './kit/SculptedVehicles';

export class Stage2Junkyard extends BaseBackdrop {
  readonly stageId = 2;
  readonly palette: HorizonPalette = {
    skyTop: '#566C84',
    skyMid: '#B98C64',
    skyBottom: '#E0A46C',
    fogHex: 0xc9966b,
    fogDensity: 0.0096,
    horizonSilhouetteHex: '#63483A',
    horizonGlowHex: 'rgba(228, 166, 108, 0.72)',
    skirtHex: 0x846044,
    sunColor: 0xffc88a,
    sunIntensity: 2.28,
    hemiSky: 0x9fa9b5,
    hemiGround: 0x6f4e37,
    hemiIntensity: 0.86,
  };

  private cranePivot: THREE.Group | null = null;
  private magnetRig: THREE.Group | null = null;
  private floodBulbMats: THREE.MeshStandardMaterial[] = [];
  private dustPoints: THREE.Points | null = null;
  private liveFxEnabled = true;

  build(clutterScale: number): void {
    this.cranePivot = null;
    this.magnetRig = null;
    this.floodBulbMats = [];
    this.dustPoints = null;

    const detail = getEnvDetailTier();
    this.liveFxEnabled = isLiveAmbientFxEnabled();
    const rand = createSeededRng(202);

    // =========================================================================
    // LAYER 0: Compacted Salvage Yard Gravel & Oil-Stained Work Apron
    // =========================================================================
    const gravelMat = createDesertGroundPBRMaterial({
      baseHex: '#8E7358',
      grainHex: '#5E4B39',
      pebbleHex: '#B69A7B',
      repeat: 24,
    });
    const yardGround = new THREE.Mesh(new THREE.CircleGeometry(68, 48), gravelMat);
    yardGround.rotation.x = -Math.PI / 2;
    yardGround.receiveShadow = true;
    this.group.add(yardGround);

    // Dark motor-oil stains & compacted mud patches in salvage yard
    const oilMat = new THREE.MeshStandardMaterial({
      color: 0x26211d,
      roughness: 0.45,
      metalness: 0.15,
      transparent: true,
      opacity: 0.52,
    });
    const oilCoords: [number, number, number][] = [
      [5.5, 2.2, 1.8],
      [9.4, -2.5, 2.2],
      [12.8, 3.4, 2.5],
      [8.2, 6.2, 1.9],
    ];
    for (const [ox, oz, rad] of oilCoords) {
      const stain = new THREE.Mesh(new THREE.CircleGeometry(rad, 16), oilMat);
      stain.rotation.x = -Math.PI / 2;
      stain.position.set(ox, 0.015, oz);
      this.group.add(stain);
    }
    this.group.add(createStageLotDecals(2));

    // =========================================================================
    // LAYER 1: Hero Hydraulic Electromagnet Crane + Office Trailer + Perimeter Fence
    // (Leaves (6.2, 0, -3.4) open and spotlighted for Tuco's Gold Lowrider!)
    // =========================================================================
    this.buildSalvageElectromagnetCrane(detail);
    this.buildSalvageOfficeTrailer(detail);
    this.buildChainLinkCompoundFence(detail);

    // Industrial Halogen Floodlight Towers illuminating the yard (clear of Jersey barriers & trailer steps)
    const floodPositions: [number, number, number][] = [
      [14.2, 5.2, -2.35],
      [14.8, -12.0, -0.75],
    ];
    for (let i = 0; i < floodPositions.length; i++) {
      const [fx, fz, rotY] = floodPositions[i];
      const tower = createStreetLampGroup('yard_flood_tower', detail);
      tower.group.name = `Stage2FloodTower_${i}`;
      tower.group.position.set(fx, 0, fz);
      tower.group.rotation.y = rotY;
      this.group.add(tower.group);
      this.floodBulbMats.push(tower.bulbMat);
    }

    // Precast Concrete Jersey Barriers framing the salvage bays
    const concreteMat = createConcretePBRMaterial({ baseHex: '#9A968C', panels: false, repeatX: 2, repeatY: 1 });
    const barrierShape = new THREE.Shape();
    barrierShape.moveTo(-0.34, 0);
    barrierShape.lineTo(0.34, 0);
    barrierShape.lineTo(0.28, 0.28);
    barrierShape.lineTo(0.14, 0.88);
    barrierShape.lineTo(-0.14, 0.88);
    barrierShape.lineTo(-0.28, 0.28);
    barrierShape.closePath();
    const barrierGeo = new THREE.ExtrudeGeometry(barrierShape, {
      depth: 2.6,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 1,
    });
    barrierGeo.translate(0, 0, -1.3);
    barrierGeo.computeVertexNormals();

    const barrierPlacements: [number, number, number][] = [
      [9.8, 5.4, 0.12],
      [9.4, 8.3, 0.2],
      [10.2, -8.8, -0.25],
      [12.6, -10.2, -1.35],
      [16.4, -10.8, -1.52],
    ];
    const barriers = new THREE.InstancedMesh(barrierGeo, concreteMat, barrierPlacements.length);
    barriers.name = 'Stage2Barriers';
    barriers.castShadow = true;
    barriers.receiveShadow = true;
    const dummy = new THREE.Object3D();
    barrierPlacements.forEach(([bx, bz, ry], idx) => {
      dummy.position.set(bx, 0, bz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barriers.setMatrixAt(idx, dummy.matrix);
    });
    barriers.instanceMatrix.needsUpdate = true;
    this.group.add(barriers);

    // =========================================================================
    // LAYER 2: Sculpted Crushed Car Wreck Stacks, Tire Pyramids, Drums & Badlands Rim
    // =========================================================================
    // 1. Deformed Sculpted Crushed Car Stacks (NO stacked box bricks!)
    const wreckGeoA = createCrushedCarWreckGeometry(0, detail);
    const wreckGeoB = createCrushedCarWreckGeometry(1, detail);
    const wreckMat = createWeatheredAutoPaintPBRMaterial({
      baseHex: '#B8A89A',
      rustHex: '#6E3318',
      repeat: 2,
    });

    const carStacks: [number, number, number, number][] = [
      [18.8, -0.4, 2.8, 3],
      [21.4, -7.0, 0.4, 3],
      [16.2, -14.2, 1.1, 2],
      [22.6, 2.8, -0.35, 3],
      [23.2, -11.4, 2.1, 2],
      [25.5, -3.5, 0.85, 3],
      [25.2, 6.8, -0.25, 2],
      [11.5, 12.6, 1.45, 2],
      [6.4, -13.8, 0.72, 2],
      [24.0, -16.8, 1.9, 2],
      [25.2, 1.6, 0.2, 3],
      [-14.5, -14.0, 0.8, 2],
      [-16.2, 12.4, 2.2, 2],
    ];
    const activeStacks = carStacks.slice(0, Math.max(6, Math.round(carStacks.length * clutterScale)));
    const wreckColors = [
      new THREE.Color(0x9c4a35), // Oxidized maroon
      new THREE.Color(0x4c687a), // Faded steel blue
      new THREE.Color(0xb8964c), // Sun-baked mustard
      new THREE.Color(0x556b4d), // Weathered olive
      new THREE.Color(0x8e8378), // Primer gray-beige
    ];

    let totalWrecks = 0;
    for (const s of activeStacks) totalWrecks += s[3];
    const wrecksA = new THREE.InstancedMesh(wreckGeoA, wreckMat, Math.ceil(totalWrecks / 2));
    const wrecksB = new THREE.InstancedMesh(wreckGeoB, wreckMat, Math.floor(totalWrecks / 2));
    wrecksA.name = 'Stage2WrecksA';
    wrecksB.name = 'Stage2WrecksB';
    wrecksA.castShadow = detail !== 'low';
    wrecksA.receiveShadow = true;
    wrecksB.receiveShadow = true;

    let wa = 0;
    let wb = 0;
    let wCount = 0;
    for (const [sx, sz, baseRot, height] of activeStacks) {
      for (let tier = 0; tier < height; tier++) {
        dummy.position.set(
          sx + (rand() - 0.5) * 0.45,
          tier * 0.86,
          sz + (rand() - 0.5) * 0.45
        );
        dummy.rotation.set(
          (rand() - 0.5) * 0.09,
          baseRot + (rand() - 0.5) * 0.26,
          (rand() - 0.5) * 0.1
        );
        dummy.scale.set(1, 0.94 + rand() * 0.12, 0.96 + rand() * 0.1);
        dummy.updateMatrix();
        const tint = wreckColors[Math.floor(rand() * wreckColors.length)];
        if (wCount % 2 === 0 && wa < wrecksA.count) {
          wrecksA.setMatrixAt(wa, dummy.matrix);
          wrecksA.setColorAt(wa, tint);
          wa++;
        } else if (wb < wrecksB.count) {
          wrecksB.setMatrixAt(wb, dummy.matrix);
          wrecksB.setColorAt(wb, tint);
          wb++;
        }
        wCount++;
      }
    }
    wrecksA.instanceMatrix.needsUpdate = true;
    if (wrecksA.instanceColor) wrecksA.instanceColor.needsUpdate = true;
    wrecksB.instanceMatrix.needsUpdate = true;
    if (wrecksB.instanceColor) wrecksB.instanceColor.needsUpdate = true;
    this.group.add(wrecksA, wrecksB);

    // 2. Sculpted Rubber Tire Pyramids (Instanced lathed toroidal tires)
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.93, metalness: 0.04 });
    const tireGeo = createRubberTireGeometry(detail);
    const tirePiles: [number, number][] = [
      [11.4, 2.4],
      [10.0, -4.6],
      [8.2, 10.6],
      [19.4, 9.8],
      [19.4, -10.8],
      [21.5, -2.5],
    ];
    const tiresPerPile = detail === 'low' ? 5 : 9;
    const tireInst = new THREE.InstancedMesh(tireGeo, tireMat, tirePiles.length * tiresPerPile);
    tireInst.name = 'Stage2Tires';
    tireInst.castShadow = detail === 'high';
    let ti = 0;
    for (const [px, pz] of tirePiles) {
      for (let k = 0; k < tiresPerPile; k++) {
        const layer = Math.floor(k / 3);
        const slot = k % 3;
        const ang = (slot / 3) * Math.PI * 2 + layer * 0.7;
        const rad = layer === 0 ? 0.42 : layer === 1 ? 0.24 : 0.06;
        dummy.position.set(
          px + Math.cos(ang) * rad,
          0.11 + layer * 0.2 + (k === tiresPerPile - 1 ? 0.08 : 0),
          pz + Math.sin(ang) * rad
        );
        dummy.rotation.set(
          k === tiresPerPile - 1 ? 0.65 : (rand() - 0.5) * 0.14,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.14
        );
        dummy.scale.setScalar(0.95 + rand() * 0.15);
        dummy.updateMatrix();
        tireInst.setMatrixAt(ti++, dummy.matrix);
      }
    }
    tireInst.instanceMatrix.needsUpdate = true;
    this.group.add(tireInst);

    // 3. Ribbed 55-Gallon Salvage Chemical Drums
    const drumParts: THREE.BufferGeometry[] = [
      placeGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.92, detail === 'low' ? 8 : 14), 0, 0.46, 0),
      placeGeo(new THREE.TorusGeometry(0.305, 0.018, 6, 14), 0, 0.3, 0, Math.PI / 2),
      placeGeo(new THREE.TorusGeometry(0.305, 0.018, 6, 14), 0, 0.62, 0, Math.PI / 2),
      placeGeo(new THREE.TorusGeometry(0.305, 0.02, 6, 14), 0, 0.91, 0, Math.PI / 2),
    ];
    const drumGeo = mergeStaticGeometries(drumParts);
    const drumMat = createCorrugatedMetalPBRMaterial({
      baseHex: '#9A8C7E',
      rustHex: '#6E2E14',
      repeatX: 1,
      repeatY: 1,
    });
    const drumCoords: [number, number, number][] = [
      [10.8, 3.8, 0x2c5c8f],
      [11.5, 4.1, 0x8f3320],
      [10.4, 4.4, 0x3b693c],
      [10.2, -7.2, 0x9c7b2c],
      [10.9, -7.6, 0x2c5c8f],
      [12.2, 7.0, 0x8f3320],
      [12.8, 7.6, 0x5c5750],
      [16.2, 3.2, 0x3b693c],
    ];
    const drums = new THREE.InstancedMesh(drumGeo, drumMat, drumCoords.length);
    drums.name = 'Stage2Drums';
    drums.castShadow = detail !== 'low';
    drumCoords.forEach(([dx, dz, col], i) => {
      dummy.position.set(dx, 0, dz);
      dummy.rotation.set(0, rand() * Math.PI * 2, i === 2 ? 0.08 : 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      drums.setMatrixAt(i, dummy.matrix);
      drums.setColorAt(i, new THREE.Color(col));
    });
    drums.instanceMatrix.needsUpdate = true;
    if (drums.instanceColor) drums.instanceColor.needsUpdate = true;
    this.group.add(drums);

    // 4. Outer Eroded Sandstone Mesas & Industrial Scrap Berms bridging to Layer 3 Horizon
    const sandstoneMat = createSandstonePBRMaterial({ repeatX: 3, repeatY: 2 });
    const mesaGeo = createErodedMesaGeometry(2, detail);
    const outerMesas: [number, number, number, number][] = [
      [54, -26, 14, 15],
      [56, 22, 13, 14],
      [32, -52, 15, 16],
      [-34, -46, 14, 15],
      [-48, 24, 15, 17],
    ];
    for (const [mx, mz, r, h] of outerMesas) {
      const m = new THREE.Mesh(mesaGeo, sandstoneMat);
      m.position.set(mx, -0.4, mz);
      m.scale.set(r, h, r);
      m.rotation.y = rand() * Math.PI * 2;
      this.group.add(m);
    }

    // Perimeter dirt & gravel rubble berms using sculpted rock clusters
    const bermGeo = createStratifiedBoulderGeometry(512, detail);
    const bermCount = detail === 'low' ? 10 : 20;
    const berms = new THREE.InstancedMesh(bermGeo, sandstoneMat, bermCount);
    for (let i = 0; i < bermCount; i++) {
      const ang = (i / bermCount) * Math.PI * 2;
      const dist = 33 + (i % 3) * 4.5;
      dummy.position.set(Math.cos(ang) * dist, -0.25, Math.sin(ang) * dist);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(2.4 + rand() * 1.8, 1.2 + rand() * 0.9, 2.0 + rand() * 1.6);
      dummy.updateMatrix();
      berms.setMatrixAt(i, dummy.matrix);
    }
    berms.instanceMatrix.needsUpdate = true;
    this.group.add(berms);

    // Live dusty yard grit particles (HIGH/ULTRA only)
    if (this.liveFxEnabled) {
      const pCount = 90;
      const pArr = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pArr[i * 3] = 4 + rand() * 26;
        pArr[i * 3 + 1] = 0.5 + rand() * 7.5;
        pArr[i * 3 + 2] = (rand() - 0.5) * 32;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
      this.dustPoints = new THREE.Points(
        dGeo,
        new THREE.PointsMaterial({
          color: 0xe3b98e,
          size: 0.13,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        })
      );
      this.group.add(this.dustPoints);
    }
  }

  private buildSalvageElectromagnetCrane(detail: 'low' | 'medium' | 'high'): void {
    const craneBase = new THREE.Group();
    craneBase.name = 'SalvageElectromagnetCrane';
    craneBase.position.set(14.8, 0, -5.8);
    craneBase.rotation.y = -0.35;

    const yellowCraneMat = createWeatheredAutoPaintPBRMaterial({
      baseHex: '#C98A22',
      rustHex: '#6E3514',
      repeat: 2,
    });
    const rustSteelMat = createCorrugatedMetalPBRMaterial({
      baseHex: '#4E4B48',
      rustHex: '#7A3818',
      repeatX: 2,
      repeatY: 1,
    });
    const darkIronMat = createBrushedSteelPBRMaterial({ color: 0x2a2e33, roughness: 0.55, metalness: 0.78 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x16242c,
      roughness: 0.15,
      metalness: 0.25,
      clearcoat: 0.9,
    });

    // 1. Sculpted Twin Crawler Tracks with Rounded Sprocket Ends & Track Cleats
    const trackShape = new THREE.Shape();
    trackShape.absarc(-1.8, 0.52, 0.52, Math.PI / 2, Math.PI * 1.5, false);
    trackShape.lineTo(1.8, 0);
    trackShape.absarc(1.8, 0.52, 0.52, -Math.PI / 2, Math.PI / 2, false);
    trackShape.closePath();

    const singleTrackGeo = new THREE.ExtrudeGeometry(trackShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    singleTrackGeo.translate(0, 0, -0.36);

    const chassisParts: THREE.BufferGeometry[] = [
      placeGeo(singleTrackGeo.clone(), 0, 0, -1.45),
      placeGeo(singleTrackGeo, 0, 0, 1.45),
      // Heavy steel H-beam carbody cross-frame & slewing ring turntable
      placeGeo(new THREE.BoxGeometry(2.6, 0.45, 2.3), 0, 0.62, 0),
      placeGeo(new THREE.CylinderGeometry(1.18, 1.28, 0.36, 16), 0, 1.02, 0),
    ];
    const undercarriage = new THREE.Mesh(mergeStaticGeometries(chassisParts), darkIronMat);
    undercarriage.castShadow = true;
    undercarriage.receiveShadow = true;
    craneBase.add(undercarriage);

    // 2. Rotating Upper House, Mullioned Operator Cab, Counterweight & Lattice Boom
    this.cranePivot = new THREE.Group();
    this.cranePivot.position.y = 1.18;
    craneBase.add(this.cranePivot);

    // Beveled engine house body
    const houseShape = new THREE.Shape();
    houseShape.moveTo(-2.3, 0);
    houseShape.lineTo(1.5, 0);
    houseShape.lineTo(1.65, 1.55);
    houseShape.lineTo(1.1, 1.95);
    houseShape.lineTo(-2.15, 1.95);
    houseShape.lineTo(-2.35, 1.5);
    houseShape.closePath();
    const houseGeo = new THREE.ExtrudeGeometry(houseShape, {
      depth: 2.35,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 2,
    });
    houseGeo.translate(0, 0, -1.175);
    houseGeo.computeVertexNormals();
    const houseMesh = new THREE.Mesh(houseGeo, yellowCraneMat);
    houseMesh.castShadow = true;
    houseMesh.receiveShadow = true;
    this.cranePivot.add(houseMesh);

    // Forward cantilevered operator cab with angled panoramic windshield
    const cabShape = new THREE.Shape();
    cabShape.moveTo(0.85, 0.12);
    cabShape.lineTo(2.45, 0.12);
    cabShape.lineTo(2.62, 1.25);
    cabShape.lineTo(2.25, 2.12);
    cabShape.lineTo(0.85, 2.12);
    cabShape.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
      depth: 1.05,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    cabGeo.translate(0, 0, 0.45);
    cabGeo.computeVertexNormals();
    const cabMesh = new THREE.Mesh(cabGeo, yellowCraneMat);
    cabMesh.castShadow = true;
    this.cranePivot.add(cabMesh);

    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 1.12), glassMat);
    cabGlass.position.set(2.02, 1.38, 0.98);
    cabGlass.rotation.z = 0.16;
    this.cranePivot.add(cabGlass);

    // Hazard-striped rear counterweight & vertical diesel exhaust stack
    const cwCanvas = document.createElement('canvas');
    cwCanvas.width = 256;
    cwCanvas.height = 128;
    const cctx = cwCanvas.getContext('2d')!;
    cctx.fillStyle = '#D9911E';
    cctx.fillRect(0, 0, 256, 128);
    cctx.fillStyle = '#181818';
    for (let x = -128; x < 384; x += 40) {
      cctx.beginPath();
      cctx.moveTo(x, 128);
      cctx.lineTo(x + 20, 128);
      cctx.lineTo(x + 70, 0);
      cctx.lineTo(x + 50, 0);
      cctx.closePath();
      cctx.fill();
    }
    const cwTex = new THREE.CanvasTexture(cwCanvas);
    cwTex.colorSpace = THREE.SRGBColorSpace;
    const counterweight = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.35, 2.45),
      new THREE.MeshStandardMaterial({ map: cwTex, roughness: 0.65, metalness: 0.35 })
    );
    counterweight.position.set(-2.55, 0.85, 0);
    counterweight.castShadow = true;
    this.cranePivot.add(counterweight);

    // Exhaust pipe, air-intake box, & cab access ladder
    const metalDetailParts: THREE.BufferGeometry[] = [
      placeGeo(new THREE.CylinderGeometry(0.08, 0.09, 1.35, 8), -1.35, 2.55, -0.7),
      placeGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.25, 8), -1.35, 3.22, -0.7),
    ];
    // Side operator ladder rungs
    for (const lz of [-0.25, 0.25]) {
      metalDetailParts.push(placeGeo(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 6), 0.2, 0.95, 1.28 + lz * 0.6));
    }
    for (let ly = 0.25; ly <= 1.75; ly += 0.3) {
      metalDetailParts.push(placeGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6), 0.2, ly, 1.28, Math.PI / 2));
    }
    this.cranePivot.add(new THREE.Mesh(mergeStaticGeometries(metalDetailParts), darkIronMat));

    // 3. Open-Lattice Truss Crane Boom with Diagonal Cross-Braces & Twin Hydraulic Rams
    const boomLen = 11.2;
    const boomPitch = 0.56; // Angled up cleanly over the salvage pile
    const boomGroup = new THREE.Group();
    boomGroup.position.set(1.2, 1.25, -0.35);
    boomGroup.rotation.z = boomPitch;
    this.cranePivot.add(boomGroup);

    const boomParts: THREE.BufferGeometry[] = [];
    // 4 Main longitudinal corner chord rails
    for (const by of [-0.42, 0.42]) {
      for (const bz of [-0.42, 0.42]) {
        boomParts.push(placeGeo(new THREE.CylinderGeometry(0.055, 0.055, boomLen, 6), boomLen * 0.5, by, bz, 0, 0, Math.PI / 2));
      }
    }
    // Cross-bracing bays along lattice boom
    const bays = detail === 'low' ? 6 : 10;
    const bayLen = boomLen / bays;
    for (let i = 0; i <= bays; i++) {
      const bx = i * bayLen;
      boomParts.push(placeGeo(new THREE.BoxGeometry(0.05, 0.88, 0.05), bx, 0, 0.42));
      boomParts.push(placeGeo(new THREE.BoxGeometry(0.05, 0.88, 0.05), bx, 0, -0.42));
      boomParts.push(placeGeo(new THREE.BoxGeometry(0.05, 0.05, 0.88), bx, 0.42, 0));
      boomParts.push(placeGeo(new THREE.BoxGeometry(0.05, 0.05, 0.88), bx, -0.42, 0));
      if (i < bays && detail !== 'low') {
        const mx = bx + bayLen * 0.5;
        const diag = Math.hypot(bayLen, 0.84);
        const ang = Math.atan2(0.84, bayLen) * (i % 2 === 0 ? 1 : -1);
        boomParts.push(placeGeo(new THREE.BoxGeometry(diag, 0.04, 0.04), mx, 0, 0.42, 0, 0, ang));
        boomParts.push(placeGeo(new THREE.BoxGeometry(diag, 0.04, 0.04), mx, 0, -0.42, 0, 0, -ang));
      }
    }
    // Tip sheave pulley wheel
    boomParts.push(placeGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12), boomLen, 0, 0, Math.PI / 2));
    const boomMesh = new THREE.Mesh(mergeStaticGeometries(boomParts), rustSteelMat);
    boomMesh.castShadow = true;
    boomGroup.add(boomMesh);

    // Boom work floodlight glowing warmly
    const boomLightMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffc861,
      emissiveIntensity: 3.2,
    });
    const boomLamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.36), boomLightMat);
    boomLamp.position.set(5.4, -0.52, 0);
    boomGroup.add(boomLamp);
    this.floodBulbMats.push(boomLightMat);

    // 4. Suspended Circular Heavy Electromagnet Disc + 3 Steel Sling Chains
    const tipX = 1.2 + Math.cos(boomPitch) * boomLen;
    const tipY = 1.25 + Math.sin(boomPitch) * boomLen;
    this.magnetRig = new THREE.Group();
    this.magnetRig.position.set(tipX, tipY, -0.35);
    this.cranePivot.add(this.magnetRig);

    const dropH = 3.85;
    const magParts: THREE.BufferGeometry[] = [
      // Main hoist cable
      placeGeo(new THREE.CylinderGeometry(0.03, 0.03, dropH, 6), 0, -dropH * 0.5, 0),
      // Swivel hook block
      placeGeo(new THREE.BoxGeometry(0.32, 0.42, 0.22), 0, -dropH, 0),
      // Heavy ribbed circular scrap electromagnet body
      placeGeo(new THREE.CylinderGeometry(1.18, 1.26, 0.44, 18), 0, -dropH - 1.12, 0),
      placeGeo(new THREE.CylinderGeometry(0.88, 1.12, 0.16, 16), 0, -dropH - 0.84, 0),
    ];
    // 3 Angled steel sling chains holding electromagnet rim
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const sx = Math.cos(ang) * 0.48;
      const sz = Math.sin(ang) * 0.48;
      magParts.push(
        placeGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), sx, -dropH - 0.52, sz, -Math.sin(ang) * 0.48, 0, Math.cos(ang) * 0.48)
      );
    }
    const magnetMesh = new THREE.Mesh(mergeStaticGeometries(magParts), darkIronMat);
    magnetMesh.castShadow = true;
    this.magnetRig.add(magnetMesh);

    this.group.add(craneBase);
  }

  private buildSalvageOfficeTrailer(detail: 'low' | 'medium' | 'high'): void {
    const office = new THREE.Group();
    office.name = 'JoesSalvageOffice';
    office.position.set(16.4, 0, 8.2);
    office.rotation.y = -2.15;

    const sidingMat = createCorrugatedMetalPBRMaterial({
      baseHex: '#7A827E',
      rustHex: '#733B1D',
      repeatX: 4,
      repeatY: 1,
    });
    const darkMetalMat = createBrushedSteelPBRMaterial({ color: 0x353b40, roughness: 0.6, metalness: 0.72 });
    const concreteMat = createConcretePBRMaterial({ baseHex: '#949088', panels: false, repeatX: 1, repeatY: 1 });

    // Cinderblock piers + corrugated trailer body + overhanging sloped metal roof
    const piers: THREE.BufferGeometry[] = [];
    for (const px of [-2.4, 0, 2.4]) {
      for (const pz of [-1.1, 1.1]) {
        piers.push(placeGeo(new THREE.BoxGeometry(0.36, 0.34, 0.36), px, 0.17, pz));
      }
    }
    office.add(new THREE.Mesh(mergeStaticGeometries(piers), concreteMat));

    const body = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.55, 2.8), sidingMat);
    body.position.y = 1.62;
    body.castShadow = true;
    body.receiveShadow = true;
    office.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.14, 3.25), darkMetalMat);
    roof.position.set(0, 2.94, 0.08);
    roof.rotation.x = 0.06;
    roof.castShadow = true;
    office.add(roof);

    // Warm lit barred office window + steel entry door + exterior metal steps
    const litWinMat = new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: 0xe69f3e,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.92, 0.08), litWinMat);
    win.position.set(-1.2, 1.75, 1.42);
    office.add(win);

    if (detail !== 'low') {
      const bars: THREE.BufferGeometry[] = [];
      for (let bx = -1.8; bx <= -0.6; bx += 0.24) {
        bars.push(placeGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.94, 6), bx, 1.75, 1.48));
      }
      office.add(new THREE.Mesh(mergeStaticGeometries(bars), darkMetalMat));
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.02, 0.1), darkMetalMat);
    door.position.set(1.5, 1.38, 1.42);
    office.add(door);

    // Corrugated steel steps + awning over door
    const stepParts: THREE.BufferGeometry[] = [
      placeGeo(new THREE.BoxGeometry(1.18, 0.12, 0.45), 1.5, 0.34, 1.75),
      placeGeo(new THREE.BoxGeometry(1.18, 0.12, 0.45), 1.5, 0.17, 2.08),
      placeGeo(new THREE.BoxGeometry(1.45, 0.08, 0.85), 1.5, 2.52, 1.78, 0.18),
    ];
    office.add(new THREE.Mesh(mergeStaticGeometries(stepParts), darkMetalMat));

    // "JOE'S SALVAGE" roof fascia sign
    const sc = document.createElement('canvas');
    sc.width = 512;
    sc.height = 96;
    const sctx = sc.getContext('2d')!;
    sctx.fillStyle = '#382B22';
    sctx.fillRect(0, 0, 512, 96);
    sctx.strokeStyle = '#C98A22';
    sctx.lineWidth = 6;
    sctx.strokeRect(5, 5, 502, 86);
    sctx.fillStyle = '#F3DFC1';
    sctx.font = 'bold 42px sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText("JOE'S AUTO SALVAGE", 256, 62);
    const sTex = new THREE.CanvasTexture(sc);
    sTex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.8, 0.1),
      new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.72 })
    );
    sign.position.set(0, 3.36, 1.32);
    office.add(sign);

    // Adjacent commercial scrap dumpster
    const dumpster = createDumpsterGroup(0x523b28);
    dumpster.name = 'JoesSalvageDumpster';
    dumpster.position.set(-4.4, 0, 0.2);
    dumpster.rotation.y = 0.2;
    office.add(dumpster);

    this.group.add(office);
  }

  private buildChainLinkCompoundFence(detail: 'low' | 'medium' | 'high'): void {
    const chainMat = createChainLinkPBRMaterial({ repeatX: 4, repeatY: 2 });
    const postMat = createBrushedSteelPBRMaterial({ color: 0x7e878f, roughness: 0.48, metalness: 0.78 });

    const fenceRun: [number, number, number, number][] = [
      [28.5, -22, 28.5, 22],
      [28.5, -22, 4.0, -22],
      [28.5, 22, 4.0, 22],
    ];

    const postParts: THREE.BufferGeometry[] = [];
    const wireSegs = detail === 'low' ? 4 : 6;
    const fenceH = 2.85;

    for (const [x1, z1, x2, z2] of fenceRun) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const ang = Math.atan2(x2 - x1, z2 - z1);

      // Alpha-tested chain-link fence panel
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, fenceH), chainMat);
      panel.position.set(midX, fenceH * 0.5, midZ);
      panel.rotation.y = ang + Math.PI / 2;
      this.group.add(panel);

      // Top rail + vertical fence posts + 45-degree security barbed-wire outrigger arms
      const stepCount = Math.max(3, Math.round(len / 4.5));
      for (let i = 0; i <= stepCount; i++) {
        const t = i / stepCount;
        const px = x1 + (x2 - x1) * t;
        const pz = z1 + (z2 - z1) * t;
        postParts.push(placeGeo(new THREE.CylinderGeometry(0.042, 0.046, fenceH + 0.1, wireSegs), px, fenceH * 0.5, pz));
        // Angled barbed-wire arm
        postParts.push(
          placeGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.58, 5), px, fenceH + 0.2, pz, 0, ang, 0.65)
        );
      }
      // Top horizontal galvanized pipe rail
      postParts.push(
        placeGeo(new THREE.CylinderGeometry(0.032, 0.032, len, wireSegs), midX, fenceH, midZ, Math.PI / 2, ang)
      );
    }

    const postsMesh = new THREE.Mesh(mergeStaticGeometries(postParts), postMat);
    postsMesh.castShadow = detail === 'high';
    this.group.add(postsMesh);
  }

  update(dt: number, elapsed: number): void {
    if (!this.liveFxEnabled) return;

    if (this.cranePivot) {
      this.cranePivot.rotation.y = Math.sin(elapsed * 0.14) * 0.14;
    }
    if (this.magnetRig) {
      this.magnetRig.rotation.z = Math.sin(elapsed * 1.15) * 0.045;
      this.magnetRig.rotation.x = Math.cos(elapsed * 0.85) * 0.03;
    }
    if (this.floodBulbMats.length > 0) {
      const flicker = Math.sin(elapsed * 37) > 0.96 ? 1.8 : 3.45;
      this.floodBulbMats[0].emissiveIntensity = flicker;
    }
    if (this.dustPoints) {
      const posAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let z = posAttr.getZ(i) + dt * 0.85;
        if (z > 16) z = -16;
        posAttr.setZ(i, z);
      }
      posAttr.needsUpdate = true;
    }
  }
}
