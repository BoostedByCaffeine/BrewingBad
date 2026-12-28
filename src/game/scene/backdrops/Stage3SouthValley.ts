import * as THREE from 'three/webgpu';
import {
  createAdobeStuccoPBRMaterial,
  createAsphaltPBRMaterial,
  createBrushedSteelPBRMaterial,
  createConcretePBRMaterial,
  createTerracottaRoofPBRMaterial,
  createWoodPBRMaterial,
} from '../../core/ProceduralPBRFactory';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import { createStageLotDecals } from '../DecalOverlayFactory';
import { createWindSwayFloraMaterial } from '../../core/TSLMaterialEnhancers';
import {
  createSeededRng,
  getEnvDetailTier,
  isLiveAmbientFxEnabled,
  mergeStaticGeometries,
  placeGeo,
} from './kit/GeometryMergeUtils';
import {
  createCatenaryWireMesh,
  createConcreteWheelStopGeometry,
  createDumpsterGroup,
  createRooftopHVACGroup,
  createStreetLampGroup,
  createUtilityPoleGroup,
} from './kit/SculptedStreetProps';
import { createYuccaRosetteGeometry } from './kit/SculptedTerrainFlora';
import { createSculptedSedanGeometryBundle } from './kit/SculptedVehicles';

interface DuskHighwayCar {
  group: THREE.Group;
  speed: number;
  dir: number;
}

export class Stage3SouthValley extends BaseBackdrop {
  readonly stageId = 3;
  readonly palette: HorizonPalette = {
    skyTop: '#26213F',
    skyMid: '#7E4152',
    skyBottom: '#E38A54',
    fogHex: 0x99584f,
    fogDensity: 0.0092,
    horizonSilhouetteHex: '#352236',
    horizonGlowHex: 'rgba(236, 138, 86, 0.72)',
    skirtHex: 0x4b3337,
    sunColor: 0xffa663,
    sunIntensity: 2.0,
    hemiSky: 0x7b5678,
    hemiGround: 0x52372c,
    hemiIntensity: 0.84,
  };

  private neonTubeMat: THREE.MeshStandardMaterial | null = null;
  private duskTraffic: DuskHighwayCar[] = [];
  private swayWires: THREE.Mesh[] = [];
  private liveFxEnabled = true;

  build(clutterScale: number): void {
    this.neonTubeMat = null;
    this.duskTraffic = [];
    this.swayWires = [];

    const detail = getEnvDetailTier();
    this.liveFxEnabled = isLiveAmbientFxEnabled();
    const rand = createSeededRng(303);

    // =========================================================================
    // LAYER 0: Cracked South Valley Dusk Asphalt Lot & Parking Markings
    // =========================================================================
    const asphaltMat = createAsphaltPBRMaterial({ baseHex: '#36353B', cracked: true, repeat: 22 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(68, 48), asphaltMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Painted weathered parking stripes + chamfered concrete wheel stops positioned cleanly in front of SalamanCafé patio (curb at x=12.29)
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xd6b55b });
    const concreteMat = createConcretePBRMaterial({ baseHex: '#9C968E', panels: false, repeatX: 1, repeatY: 1 });
    const stripeGeo = new THREE.PlaneGeometry(4.4, 0.14);
    stripeGeo.rotateX(-Math.PI / 2);

    const dividerZs = [-11.5, -8.3, -5.1, -1.9, 4.4, 7.6, 10.8];
    const stopZs = [-9.9, -6.7, -3.5, 6.0, 9.2];
    const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, dividerZs.length);
    const wheelStopGeo = createConcreteWheelStopGeometry();
    const stops = new THREE.InstancedMesh(wheelStopGeo, concreteMat, stopZs.length);
    stops.name = 'Stage3WheelStops';
    stops.receiveShadow = true;

    const dummy = new THREE.Object3D();
    dividerZs.forEach((sz, idx) => {
      dummy.position.set(9.8, 0.015, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stripes.setMatrixAt(idx, dummy.matrix);
    });
    stopZs.forEach((sz, idx) => {
      dummy.position.set(11.45, 0.0, sz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stops.setMatrixAt(idx, dummy.matrix);
    });
    stripes.instanceMatrix.needsUpdate = true;
    stops.instanceMatrix.needsUpdate = true;
    this.group.add(stripes, stops);
    this.group.add(createStageLotDecals(3));

    // =========================================================================
    // LAYER 1: Architectural SalamanCafé Arched Adobe Strip Mall + Dusk Street Furniture
    // (Set back at x=17.4 so patio deck sits cleanly at x=12.4..17.0, y=0.16 for Tio at (13.65, 0.16, -0.35),
    //  leaving a true collision-free patron parking apron at x=7.4..12.0!)
    // =========================================================================
    this.buildSalamanCafeStripMall(detail);

    // Gooseneck warm sodium streetlamps illuminating the dusk boulevard (clear of patio & stalls)
    const lampCoords: [number, number, number][] = [
      [12.0, -12.8, Math.PI * 0.85],
      [12.0, 11.6, -Math.PI * 0.85],
      [26.5, -16.5, Math.PI],
      [26.5, 16.5, Math.PI],
    ];
    for (let i = 0; i < lampCoords.length; i++) {
      if (detail === 'low' && i >= 2) break;
      const [lx, lz, ry] = lampCoords[i];
      const lamp = createStreetLampGroup('sodium_gooseneck', detail);
      lamp.group.position.set(lx, 0, lz);
      lamp.group.rotation.y = ry;
      this.group.add(lamp.group);
    }

    // Utility poles with pole-mounted transformer + sagging catenary power lines behind strip mall (x=24.4)
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x18151d });
    const poles: [number, number][] = [
      [24.4, -26],
      [24.4, -6],
      [24.4, 14],
      [24.4, 34],
    ];
    for (let i = 0; i < poles.length; i++) {
      const [px, pz] = poles[i];
      const pole = createUtilityPoleGroup(i === 1, detail);
      pole.position.set(px, 0, pz);
      pole.rotation.y = Math.PI / 2;
      this.group.add(pole);

      if (i < poles.length - 1) {
        const [nx, nz] = poles[i + 1];
        for (const ox of [-0.85, 0.85]) {
          const pA = new THREE.Vector3(px + ox * 0.6, 8.92, pz);
          const pB = new THREE.Vector3(nx + ox * 0.6, 8.92, nz);
          const wire = createCatenaryWireMesh(pA, pB, 1.15, wireMat, detail);
          this.group.add(wire);
          this.swayWires.push(wire);
        }
      }
    }

    // =========================================================================
    // LAYER 2: Sculpted Parked Dusk Sedans, Adobe Neighborhood & Bypass Traffic
    // =========================================================================
    this.buildParkedDuskSedans(detail, clutterScale, rand);
    this.buildAdobeNeighborhood(detail, clutterScale, rand);
    this.buildBypassHighwayTraffic(detail);
  }

  private buildSalamanCafeStripMall(detail: 'low' | 'medium' | 'high'): void {
    const mall = new THREE.Group();
    mall.name = 'SalamanCafeAdobeStripMall';
    mall.position.set(17.4, 0, -0.8);

    const adobeWallMat = createAdobeStuccoPBRMaterial({ baseHex: '#C68C64', repeatX: 5, repeatY: 2 });
    const trimAdobeMat = createAdobeStuccoPBRMaterial({ baseHex: '#A66342', repeatX: 3, repeatY: 1 });
    const terracottaMat = createTerracottaRoofPBRMaterial({ baseHex: '#A84428', repeatX: 8, repeatY: 2 });
    const patioTileMat = createTerracottaRoofPBRMaterial({ baseHex: '#944D36', repeatX: 4, repeatY: 6 });
    const vigaWoodMat = createWoodPBRMaterial({ baseHex: '#4E3220', grainHex: '#28170D', weathered: true });
    const ironMat = createBrushedSteelPBRMaterial({ color: 0x222024, roughness: 0.55, metalness: 0.78 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a44a, roughness: 0.28, metalness: 0.88 });

    // 1. Raised Terracotta Patio Porch Deck (top precisely at y=0.16 for Tio's wheelchair!)
    const patioDeck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 17.6), patioTileMat);
    patioDeck.name = 'SalamanCafePatio';
    patioDeck.position.set(-2.7, 0.08, 0);
    patioDeck.receiveShadow = true;
    mall.add(patioDeck);

    // Concrete curb lip around patio perimeter
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(4.78, 0.14, 17.8),
      createConcretePBRMaterial({ baseHex: '#8E8880', panels: false, repeatX: 2, repeatY: 2 })
    );
    curb.position.set(-2.72, 0.07, 0);
    curb.receiveShadow = true;
    mall.add(curb);

    // 2. Stepped Pueblo-Revival Main Adobe Building Massing + Center Bell-Tower Parapet
    const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.2, 17.2), adobeWallMat);
    mainBlock.position.set(1.8, 2.6, 0);
    mainBlock.castShadow = true;
    mainBlock.receiveShadow = true;
    mall.add(mainBlock);

    // Elevated center pueblo parapet crown + terracotta coping cap
    const centerCrown = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.35, 7.2), adobeWallMat);
    centerCrown.position.set(1.75, 5.75, 0);
    centerCrown.castShadow = true;
    mall.add(centerCrown);

    const copingCap = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.22, 17.5), trimAdobeMat);
    copingCap.position.set(1.8, 5.25, 0);
    mall.add(copingCap);

    // Protruding round pine Viga roof beams piercing upper adobe facade
    const vigaParts: THREE.BufferGeometry[] = [];
    for (let vz = -7.6; vz <= 7.61; vz += 1.38) {
      vigaParts.push(placeGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.72, 8), -1.15, 4.78, vz, 0, 0, Math.PI / 2));
    }
    const vigas = new THREE.Mesh(mergeStaticGeometries(vigaParts), vigaWoodMat);
    vigas.castShadow = true;
    mall.add(vigas);

    // 3. Sculpted Arched Adobe Colonnade Portales along Patio Edge (x = -4.55 in local space)
    const archSpan = 3.2;
    const archCount = 5;
    const totalColLen = archSpan * archCount;
    const colonnadeShape = new THREE.Shape();
    colonnadeShape.moveTo(-totalColLen * 0.5, 0);
    colonnadeShape.lineTo(totalColLen * 0.5, 0);
    colonnadeShape.lineTo(totalColLen * 0.5, 3.65);
    colonnadeShape.lineTo(-totalColLen * 0.5, 3.65);
    colonnadeShape.closePath();

    // Carve 5 real arched openings out of the colonnade wall!
    for (let i = 0; i < archCount; i++) {
      const cx = -totalColLen * 0.5 + (i + 0.5) * archSpan;
      const hw = 1.15;
      const springY = 2.05;
      const hole = new THREE.Path();
      hole.moveTo(cx - hw, 0);
      hole.lineTo(cx - hw, springY);
      hole.absarc(cx, springY, hw, Math.PI, 0, true);
      hole.lineTo(cx + hw, 0);
      hole.closePath();
      colonnadeShape.holes.push(hole);
    }

    const colonnadeGeo = new THREE.ExtrudeGeometry(colonnadeShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: detail === 'low' ? 1 : 2,
      curveSegments: detail === 'low' ? 8 : 14,
    });
    colonnadeGeo.translate(0, 0, -0.21);
    colonnadeGeo.rotateY(Math.PI / 2); // Align along Z axis facing -X toward RV
    colonnadeGeo.computeVertexNormals();
    const colonnade = new THREE.Mesh(colonnadeGeo, adobeWallMat);
    colonnade.name = 'SalamanCafeColonnade';
    colonnade.position.set(-4.55, 0.16, 0);
    colonnade.castShadow = true;
    colonnade.receiveShadow = true;
    mall.add(colonnade);

    // Sloped Spanish Terracotta Clay Barrel-Tile Portico Roof bridging colonnade to main wall
    const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.2, 17.6), terracottaMat);
    porticoRoof.position.set(-2.95, 4.02, 0);
    porticoRoof.rotation.z = 0.14;
    porticoRoof.castShadow = true;
    porticoRoof.receiveShadow = true;
    mall.add(porticoRoof);

    // 4. Warm Lit Recessed Cafe Storefront Windows, Mullions & Brass-Trimmed Entry Door
    const warmWindowMat = new THREE.MeshStandardMaterial({
      color: 0xffd28a,
      emissive: 0xe68432,
      emissiveIntensity: 1.55,
      roughness: 0.15,
      metalness: 0.2,
    });
    const doorGlassMat = new THREE.MeshStandardMaterial({
      color: 0xffbe6b,
      emissive: 0xd96b27,
      emissiveIntensity: 1.25,
      roughness: 0.12,
    });

    for (const wz of [-5.2, 5.2]) {
      // Recessed dark steel mullion window bay
      const bayFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.35, 3.85), ironMat);
      bayFrame.position.set(-1.02, 1.85, wz);
      const bayGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 3.6), warmWindowMat);
      bayGlass.position.set(-1.11, 1.85, wz);
      mall.add(bayFrame, bayGlass);

      if (detail !== 'low') {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.15, 0.06), ironMat);
        mullion.position.set(-1.14, 1.85, wz);
        mall.add(mullion);
      }
    }

    // Center recessed double glass cafe doors + brass kickplates & handles
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.65, 2.45), ironMat);
    doorFrame.position.set(-1.02, 1.48, 0);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 2.18), doorGlassMat);
    doorGlass.position.set(-1.12, 1.58, 0);
    const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 2.16), brassMat);
    kickPlate.position.set(-1.14, 0.38, 0);
    const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), brassMat);
    handleL.position.set(-1.18, 1.28, -0.14);
    const handleR = handleL.clone();
    handleR.position.z = 0.14;
    mall.add(doorFrame, doorGlass, kickPlate, handleL, handleR);

    // Wrought-iron patio balustrade railings flanking the center entrance (keeps Tio's bay wide open!)
    if (detail !== 'low') {
      const railParts: THREE.BufferGeometry[] = [];
      for (const rz of [-6.4, -3.2, 3.2, 6.4]) {
        railParts.push(placeGeo(new THREE.BoxGeometry(0.05, 0.05, 2.3), -4.55, 1.05, rz));
        railParts.push(placeGeo(new THREE.BoxGeometry(0.05, 0.05, 2.3), -4.55, 0.32, rz));
        for (let bal = -1.0; bal <= 1.01; bal += 0.25) {
          railParts.push(placeGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.74, 5), -4.55, 0.68, rz + bal));
        }
      }
      mall.add(new THREE.Mesh(mergeStaticGeometries(railParts), ironMat));
    }

    // 5. Dimensional Sculpted Neon Roof Sign ("SALAMANCAFÉ") — Feeds MRT Selective Bloom
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext('2d')!;
    sctx.fillStyle = '#251419';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#FF7B29';
    sctx.lineWidth = 8;
    sctx.strokeRect(8, 8, 496, 112);
    sctx.fillStyle = '#FFE4A3';
    sctx.font = 'bold 54px sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText('SALAMANCAFÉ', 256, 72);
    sctx.fillStyle = '#FF9C47';
    sctx.font = 'bold 22px sans-serif';
    sctx.fillText('ESPRESSO  •  ROASTERS  •  SOUTH VALLEY', 256, 106);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;

    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xff8c42,
      emissiveIntensity: 1.85,
      roughness: 0.35,
    });
    const signCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.38, 6.4), [
      ironMat,
      signMat,
      ironMat,
      ironMat,
      ironMat,
      ironMat,
    ]);
    signCabinet.position.set(-1.2, 5.85, 0);
    mall.add(signCabinet);

    // Glowing tubular neon trim frame around SalamanCafé marquee
    this.neonTubeMat = new THREE.MeshStandardMaterial({
      color: 0xffb366,
      emissive: 0xff5a1f,
      emissiveIntensity: 3.1,
    });
    const neonParts: THREE.BufferGeometry[] = [
      placeGeo(new THREE.CylinderGeometry(0.032, 0.032, 6.55, 8), -1.39, 6.56, 0, Math.PI / 2),
      placeGeo(new THREE.CylinderGeometry(0.032, 0.032, 6.55, 8), -1.39, 5.14, 0, Math.PI / 2),
      placeGeo(new THREE.CylinderGeometry(0.032, 0.032, 1.44, 8), -1.39, 5.85, -3.26),
      placeGeo(new THREE.CylinderGeometry(0.032, 0.032, 1.44, 8), -1.39, 5.85, 3.26),
    ];
    mall.add(new THREE.Mesh(mergeStaticGeometries(neonParts), this.neonTubeMat));

    // 6. Rooftop Commercial HVAC Units, Terracotta Agave Planters & Side Alley Dumpster
    const hvac1 = createRooftopHVACGroup(0.95);
    hvac1.position.set(1.8, 5.2, -5.2);
    const hvac2 = createRooftopHVACGroup(0.85);
    hvac2.position.set(1.9, 5.2, 5.5);
    hvac2.rotation.y = Math.PI / 2;
    mall.add(hvac1, hvac2);

    // Terracotta clay pots with sculpted yucca rosettes flanking patio ends
    const potMat = new THREE.MeshStandardMaterial({ color: 0xb05334, roughness: 0.85 });
    const yuccaMat = new THREE.MeshStandardMaterial({ color: 0x4b6e3e, roughness: 0.82 });
    const potGeo = new THREE.CylinderGeometry(0.36, 0.24, 0.56, 10);
    const yuccaGeo = createYuccaRosetteGeometry(detail);
    for (const pz of [-8.1, 8.1]) {
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.set(-4.55, 0.44, pz);
      pot.castShadow = true;
      const plant = new THREE.Mesh(yuccaGeo, yuccaMat);
      plant.position.set(-4.55, 0.65, pz);
      plant.scale.setScalar(0.68);
      mall.add(pot, plant);
    }

    const dumpster = createDumpsterGroup(0x28473b);
    dumpster.position.set(1.4, 0, 10.6);
    dumpster.rotation.y = Math.PI;
    mall.add(dumpster);

    this.group.add(mall);
  }

  private buildParkedDuskSedans(
    detail: 'low' | 'medium' | 'high',
    clutterScale: number,
    rand: () => number
  ): void {
    const bundle = createSculptedSedanGeometryBundle(detail === 'high' ? 'medium' : 'low');
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.52,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
    });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x101822, roughness: 0.14, metalness: 0.65 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x151719, roughness: 0.92 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xdc2626,
      emissiveIntensity: 0.5,
    });

    const carSpots: [number, number, number][] = [
      [9.65, -9.9, Math.PI / 2],
      [9.65, -6.7, Math.PI / 2 + 0.03],
      [9.65, 6.0, -Math.PI / 2],
      [9.65, 9.2, Math.PI / 2 - 0.04],
      [19.2, -15.6, 0.18],
      [19.6, 15.6, -0.22],
      [-10.5, -13.2, 1.35],
      [-11.8, 12.6, -1.2],
    ];
    const active = carSpots.slice(0, Math.max(4, Math.round(carSpots.length * clutterScale)));
    const paints = [
      new THREE.Color(0x7c362c),
      new THREE.Color(0x2f4354),
      new THREE.Color(0xc4b59d),
      new THREE.Color(0x3a473c),
      new THREE.Color(0x4b4c54),
      new THREE.Color(0x8e6b3e),
    ];

    const bodies = new THREE.InstancedMesh(bundle.bodyGeo, bodyMat, active.length);
    bodies.name = 'Stage3DuskSedans';
    const glasses = new THREE.InstancedMesh(bundle.glassGeo, glassMat, active.length);
    const tires = new THREE.InstancedMesh(bundle.tireGeo, tireMat, active.length);
    const trims = new THREE.InstancedMesh(bundle.trimGeo, chromeMat, active.length);
    const tails = new THREE.InstancedMesh(bundle.taillightGeo, tailMat, active.length);
    bodies.castShadow = detail !== 'low';
    bodies.receiveShadow = true;

    const dummy = new THREE.Object3D();
    active.forEach(([cx, cz, ry], i) => {
      dummy.position.set(cx, 0, cz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(0.96 + rand() * 0.08);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      bodies.setColorAt(i, paints[i % paints.length]);
      glasses.setMatrixAt(i, dummy.matrix);
      tires.setMatrixAt(i, dummy.matrix);
      trims.setMatrixAt(i, dummy.matrix);
      tails.setMatrixAt(i, dummy.matrix);
    });
    bodies.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    glasses.instanceMatrix.needsUpdate = true;
    tires.instanceMatrix.needsUpdate = true;
    trims.instanceMatrix.needsUpdate = true;
    tails.instanceMatrix.needsUpdate = true;
    this.group.add(bodies, glasses, tires, trims, tails);
    bundle.headlightGeo.dispose();
  }

  private buildAdobeNeighborhood(
    detail: 'low' | 'medium' | 'high',
    clutterScale: number,
    rand: () => number
  ): void {
    // Sculpted stepped Pueblo-Revival neighborhood bungalow geometry (parapet + porch + recessed windows)
    const houseParts: THREE.BufferGeometry[] = [
      placeGeo(new THREE.BoxGeometry(7.2, 3.6, 6.2), 0, 1.8, 0),
      placeGeo(new THREE.BoxGeometry(7.45, 0.35, 6.45), 0, 3.65, 0), // Parapet cornice rim
      placeGeo(new THREE.BoxGeometry(3.4, 2.4, 2.6), -3.8, 1.2, 0.8), // Attached casita wing
      placeGeo(new THREE.BoxGeometry(2.6, 0.16, 1.8), 0, 2.65, 3.6),  // Entry porch awning
      placeGeo(new THREE.BoxGeometry(0.18, 2.6, 0.18), -1.1, 1.3, 4.35), // Porch post L
      placeGeo(new THREE.BoxGeometry(0.18, 2.6, 0.18), 1.1, 1.3, 4.35),  // Porch post R
    ];
    const houseGeo = mergeStaticGeometries(houseParts);

    // Warm lit dusk bungalow windows merged separately
    const winParts: THREE.BufferGeometry[] = [
      placeGeo(new THREE.BoxGeometry(1.4, 0.95, 0.08), -2.0, 1.9, 3.12),
      placeGeo(new THREE.BoxGeometry(1.4, 0.95, 0.08), 2.0, 1.9, 3.12),
      placeGeo(new THREE.BoxGeometry(0.08, 0.95, 1.5), -3.62, 1.9, -1.2),
    ];
    const winGeo = mergeStaticGeometries(winParts);

    const stuccoMat = createAdobeStuccoPBRMaterial({ baseHex: '#B98C6E', repeatX: 2, repeatY: 1 });
    const duskWinMat = new THREE.MeshStandardMaterial({
      color: 0xffd08a,
      emissive: 0xd97d36,
      emissiveIntensity: 1.15,
    });

    const sites: [number, number, number][] = [
      [31.5, -28, -Math.PI / 2],
      [32.5, 26, -Math.PI / 2 + 0.12],
      [8, -32, 0.25],
      [6, 30, Math.PI - 0.2],
      [-24, -28, 0.8],
      [-28, 12, 1.65],
      [-22, 32, 2.4],
      [34.5, -14, -Math.PI / 2],
      [35.5, 10, -Math.PI / 2],
    ];
    const active = sites.slice(0, Math.max(5, Math.round(sites.length * clutterScale)));
    const tones = [
      new THREE.Color(0xc29274),
      new THREE.Color(0xb07c62),
      new THREE.Color(0xc9a888),
      new THREE.Color(0x9e715b),
    ];

    const houses = new THREE.InstancedMesh(houseGeo, stuccoMat, active.length);
    const wins = new THREE.InstancedMesh(winGeo, duskWinMat, active.length);
    houses.receiveShadow = true;

    const dummy = new THREE.Object3D();
    active.forEach(([hx, hz, ry], i) => {
      const sc = 0.9 + rand() * 0.32;
      dummy.position.set(hx, 0, hz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(sc, sc * (0.92 + rand() * 0.2), sc);
      dummy.updateMatrix();
      houses.setMatrixAt(i, dummy.matrix);
      houses.setColorAt(i, tones[i % tones.length]);
      wins.setMatrixAt(i, dummy.matrix);
    });
    houses.instanceMatrix.needsUpdate = true;
    if (houses.instanceColor) houses.instanceColor.needsUpdate = true;
    wins.instanceMatrix.needsUpdate = true;
    this.group.add(houses, wins);

    // Silhouetted Southwest courtyard palms against dusk sky (with TSL breeze sway on fronds)
    if (detail !== 'low') {
      const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x453226, roughness: 0.94 });
      const palmFrondMat = createWindSwayFloraMaterial({
        color: 0x2c422c,
        roughness: 0.85,
        swayAmp: 0.09,
        swayFreq: 1.35,
        heightScale: 8.2,
      });
      const palmCoords: [number, number][] = [
        [23.8, -12.4],
        [23.6, 11.8],
        [28.5, -20.5],
        [28.8, 19.5],
      ];
      for (let pi = 0; pi < palmCoords.length; pi++) {
        const [px, pz] = palmCoords[pi];
        const palm = new THREE.Group();
        palm.name = `Stage3Palm_${pi}`;
        palm.position.set(px, 0, pz);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 7.6, 8), palmTrunkMat);
        trunk.position.y = 3.8;
        trunk.rotation.z = (rand() - 0.5) * 0.08;
        palm.add(trunk);
        const frondParts: THREE.BufferGeometry[] = [];
        for (let f = 0; f < 7; f++) {
          const ang = (f / 7) * Math.PI * 2;
          const frond = new THREE.ConeGeometry(0.28, 2.6, 4);
          frond.scale(1.2, 1.0, 0.2);
          frond.translate(0, 1.2, 0);
          frond.rotateX(1.15);
          frond.rotateY(ang);
          frond.translate(0, 7.45, 0);
          frondParts.push(frond);
        }
        palm.add(new THREE.Mesh(mergeStaticGeometries(frondParts), palmFrondMat));
        this.group.add(palm);
      }
    }
  }

  private buildBypassHighwayTraffic(detail: 'low' | 'medium' | 'high'): void {
    const bundle = createSculptedSedanGeometryBundle('low');
    const darkBodyMat = new THREE.MeshStandardMaterial({ color: 0x25242c, roughness: 0.45, metalness: 0.45 });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd27d,
      emissiveIntensity: 3.4,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff2b2b,
      emissive: 0xef4444,
      emissiveIntensity: 3.4,
    });

    const count = this.liveFxEnabled ? 5 : 2;
    for (let i = 0; i < count; i++) {
      const car = new THREE.Group();
      car.add(
        new THREE.Mesh(bundle.bodyGeo, darkBodyMat),
        new THREE.Mesh(bundle.headlightGeo, headMat),
        new THREE.Mesh(bundle.taillightGeo, tailMat)
      );
      const dir = i % 2 === 0 ? 1 : -1;
      car.position.set(dir > 0 ? 45.5 : 41.5, 0.05, -60 + i * 26);
      car.rotation.y = dir > 0 ? 0 : Math.PI;
      if (detail === 'low') car.scale.setScalar(0.95);
      this.group.add(car);
      this.duskTraffic.push({ group: car, speed: 14 + (i % 3) * 3, dir });
    }
    bundle.glassGeo.dispose();
    bundle.tireGeo.dispose();
    bundle.trimGeo.dispose();
  }

  update(dt: number, elapsed: number): void {
    if (!this.liveFxEnabled) return;

    if (this.neonTubeMat) {
      const buzz = Math.sin(elapsed * 33) > 0.95 ? 1.55 : 3.1 + Math.sin(elapsed * 5.2) * 0.18;
      this.neonTubeMat.emissiveIntensity = buzz;
    }
    for (const c of this.duskTraffic) {
      c.group.position.z += c.dir * c.speed * dt;
      if (c.dir > 0 && c.group.position.z > 64) c.group.position.z = -64;
      if (c.dir < 0 && c.group.position.z < -64) c.group.position.z = 64;
    }
    for (let i = 0; i < this.swayWires.length; i++) {
      this.swayWires[i].rotation.z = Math.sin(elapsed * 1.1 + i * 0.7) * 0.008;
    }
  }
}
