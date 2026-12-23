import * as THREE from 'three/webgpu';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import {
  createAdobeStuccoPBRMaterial,
  createAsphaltPBRMaterial,
  createBrushedSteelPBRMaterial,
} from '../../core/ProceduralPBRFactory';

interface HighwayCarStreak {
  group: THREE.Group;
  speed: number;
  dir: 1 | -1;
}

/**
 * Stage 3: The South Valley — Dusk strip-mall lot, terracotta adobe storefronts,
 * buzzing emissive neon "SalamanCafé" sign, Tio's patio awning, utility poles,
 * distant parked dusk sedans, and full 4-Layer Anti-Void horizon.
 */
export class Stage3SouthValley extends BaseBackdrop {
  readonly stageId = 3;
  readonly palette: HorizonPalette = {
    skyTop: '#26142B',
    skyMid: '#4A2545',
    skyBottom: '#FF7043',
    fogHex: 0x3e273b,
    fogDensity: 0.0086,
    horizonSilhouetteHex: '#251526',
    horizonGlowHex: 'rgba(255, 112, 67, 0.55)',
    skirtHex: 0x3b2633,
    sunColor: 0xff8a5b,
    sunIntensity: 1.95,
    hemiSky: 0x6f4b78,
    hemiGround: 0x3c2529,
    hemiIntensity: 0.92,
  };

  private neonMat: THREE.MeshStandardMaterial | null = null;
  private neonTubeMat: THREE.MeshStandardMaterial | null = null;
  private highwayStreaks: HighwayCarStreak[] = [];

  build(clutterScale: number): void {
    // Layer 0 + Layer 1: Cracked Dusk Strip-Mall Asphalt Lot
    const asphaltMat = createAsphaltPBRMaterial({ baseHex: '#333136', repeat: 18 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(66, 54), asphaltMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Faded yellow strip-mall parking stripes & concrete curb island
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xc29e4a, roughness: 0.9 });
    for (let i = -3; i <= 3; i++) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.11), stripeMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(7.4, 0.015, i * 2.8);
      this.group.add(line);
    }

    // Layer 1 Focal Rival Architecture: SalamanCafé Adobe Strip-Mall + Tio's Patio + Buzzing Neon Sign
    this.buildSalamancafeStripMall();

    // Layer 2 Instanced Midground: Adobe storefronts, drooping wooden utility poles, umbrellas, dusk sedans
    this.buildInstancedMidground(clutterScale);

    // Ambient Kinetic Life: Distant dusk highway headlight/taillight streaks along outer ridge
    this.buildHighwayLights();
  }

  private buildSalamancafeStripMall(): void {
    const adobeMat = createAdobeStuccoPBRMaterial({ baseHex: '#B66F4D', repeatX: 4, repeatY: 2 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x3c231c, roughness: 0.78 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x7b726c, roughness: 0.88 });
    const steelMat = createBrushedSteelPBRMaterial({ color: 0x565c64, roughness: 0.45, metalness: 0.7 });

    // Main strip-mall building positioned cleanly across the lot (x = 12.6)
    const mall = new THREE.Group();
    mall.position.set(12.6, 0, -0.8);

    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 17.5), concreteMat);
    sidewalk.position.set(-1.9, 0.08, 0);
    sidewalk.receiveShadow = true;

    const wall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.1, 16.5), adobeMat);
    wall.position.set(1.6, 2.05, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;

    // Stepped southwest adobe parapet roofline & vigas (exposed wooden roof beams)
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.65, 9.2), adobeMat);
    parapet.position.set(1.6, 4.42, -0.4);
    mall.add(sidewalk, wall, parapet);

    for (let z = -6.8; z <= 6.8; z += 1.7) {
      const viga = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 8), trimMat);
      viga.rotation.z = Math.PI / 2;
      viga.position.set(-0.75, 3.65, z);
      viga.userData.lodTier = 'medium';
      mall.add(viga);
    }

    // Warm interior glowing storefront windows
    const warmWindowMat = new THREE.MeshStandardMaterial({
      color: 0xffd599,
      emissive: 0xff9f45,
      emissiveIntensity: 1.15,
      roughness: 0.25,
    });
    for (const wz of [-4.6, 0.2, 4.8]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 3.1), trimMat);
      frame.position.set(-0.62, 1.45, wz);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.75, 2.86), warmWindowMat);
      pane.position.set(-0.63, 1.45, wz);
      mall.add(frame, pane);
    }

    // Patio Awning & Cafe Tables where Tio sits overlooking the lot
    const patioAwning = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.08, 6.2),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 })
    );
    patioAwning.position.set(-1.75, 2.85, -0.3);
    patioAwning.rotation.z = -0.14;
    patioAwning.castShadow = true;
    mall.add(patioAwning);

    for (const pz of [-3.1, 2.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.7, 8), steelMat);
      post.position.set(-2.95, 1.4, pz);
      mall.add(post);
    }

    // Buzzing Neon "SALAMANCAFÉ" Rooftop Signboard
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d')!;
    ctx.fillStyle = '#1B111C';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#FF5722';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#FF7A45';
    ctx.font = '900 48px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SALAMANCAFÉ', 256, 68);
    ctx.fillStyle = '#FCD34D';
    ctx.font = '700 20px Inter, sans-serif';
    ctx.fillText('ESPRESSO  -  CORTADOS  -  SOUTH VALLEY', 256, 102);

    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    this.neonMat = new THREE.MeshStandardMaterial({
      map: signTex,
      color: 0xffffff,
      emissive: 0xff6e40,
      emissiveMap: signTex,
      emissiveIntensity: 1.75,
      roughness: 0.35,
    });
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 5.4), this.neonMat);
    signBox.position.set(-0.72, 4.35, -0.4);
    mall.add(signBox);

    // Emissive coral neon border tube around sign
    this.neonTubeMat = new THREE.MeshStandardMaterial({
      color: 0xff7043,
      emissive: 0xff5722,
      emissiveIntensity: 2.6,
    });
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 5.5, 8), this.neonTubeMat);
    topTube.rotation.x = Math.PI / 2;
    topTube.position.set(-0.86, 4.94, -0.4);
    const botTube = topTube.clone();
    botTube.position.y = 3.76;
    mall.add(topTube, botTube);

    this.group.add(mall);
  }

  private buildInstancedMidground(clutterScale: number): void {
    const adobeMidMat = createAdobeStuccoPBRMaterial({ baseHex: '#8E5847', repeatX: 2, repeatY: 1 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b2c25, roughness: 0.88 });
    const sedanMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.35 });

    // Instanced surrounding South Valley adobe strip-shops & walls
    const buildingCount = Math.max(8, Math.round(14 * clutterScale));
    const bldgGeo = new THREE.BoxGeometry(6.5, 4.2, 9.5);
    const bldgs = new THREE.InstancedMesh(bldgGeo, adobeMidMat, buildingCount);
    const dummy = new THREE.Object3D();
    const coords: [number, number, number][] = [
      [21, -18, 0.15],
      [23, 16, -0.2],
      [14, -22, 1.3],
      [12, 21, -1.4],
      [-18, -16, 0.4],
      [-20, 14, -0.3],
      [-16, -2, 0.05],
      [28, -4, 0.1],
      [28, 7, -0.1],
      [-24, -24, 0.6],
      [-24, 24, -0.5],
      [4, -28, 1.55],
      [5, 27, 1.5],
      [32, -16, 0.3],
    ];
    let count = 0;
    for (let i = 0; i < Math.min(buildingCount, coords.length); i++) {
      const [bx, bz, ry] = coords[i];
      const hScale = 0.78 + (i % 3) * 0.24;
      dummy.position.set(bx, 2.1 * hScale, bz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, hScale, 1);
      dummy.updateMatrix();
      bldgs.setMatrixAt(count++, dummy.matrix);
    }
    bldgs.count = count;
    bldgs.computeBoundingSphere();
    this.group.add(bldgs);

    // Drooping wooden utility poles with crossbars along the avenue
    const poleCount = Math.max(6, Math.round(10 * clutterScale));
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8);
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
    const crossGeo = new THREE.BoxGeometry(0.14, 0.14, 2.2);
    const crosses = new THREE.InstancedMesh(crossGeo, poleMat, poleCount);
    for (let i = 0; i < poleCount; i++) {
      const z = -22 + i * 5.2;
      const x = i % 2 === 0 ? 18.5 : -13.5;
      dummy.position.set(x, 3.8, z);
      dummy.rotation.set(0, 0, (i % 2 === 0 ? 1 : -1) * 0.03);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 7.1, z);
      dummy.updateMatrix();
      crosses.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(poles, crosses);

    // Instanced parked dusk sedans across the lot perimeter
    const carCount = Math.max(4, Math.round(9 * clutterScale));
    const carGeo = new THREE.BoxGeometry(1.9, 1.18, 4.3);
    const cars = new THREE.InstancedMesh(carGeo, sedanMat, carCount);
    const carPalette = [0x4b3545, 0x2f3b4a, 0x6b4536, 0x3b4248, 0x5c2e2e];
    const col = new THREE.Color();
    const carSpots: [number, number, number][] = [
      [8.2, -9.5, 0.08],
      [8.4, 8.8, -0.1],
      [-7.5, -11.5, 0.45],
      [-8.2, 10.2, -0.35],
      [16.5, 11.4, 1.5],
      [15.8, -12.6, 1.48],
      [-11.5, -4.5, 0.12],
      [-11.8, 5.2, -0.15],
      [4.2, 14.5, 1.55],
    ];
    for (let i = 0; i < Math.min(carCount, carSpots.length); i++) {
      const [cx, cz, ry] = carSpots[i];
      dummy.position.set(cx, 0.65, cz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cars.setMatrixAt(i, dummy.matrix);
      col.setHex(carPalette[i % carPalette.length]);
      cars.setColorAt(i, col);
    }
    cars.count = Math.min(carCount, carSpots.length);
    cars.computeBoundingSphere();
    this.group.add(cars);
  }

  private buildHighwayLights(): void {
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffe4a0,
      emissiveIntensity: 2.6,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xef4444,
      emissiveIntensity: 2.6,
    });
    for (let i = 0; i < 4; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const g = new THREE.Group();
      const lampA = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), dir === 1 ? headMat : tailMat);
      lampA.position.x = -0.55;
      const lampB = lampA.clone();
      lampB.position.x = 0.55;
      g.add(lampA, lampB);
      g.position.set(34 + (i % 2) * 2.5, 0.9, -28 + i * 16);
      this.group.add(g);
      this.highwayStreaks.push({ group: g, speed: 9.5 + i * 1.4, dir });
    }
  }

  override update(dt: number, elapsed: number): void {
    // Subtle authentic neon buzz flicker
    if (this.neonMat && this.neonTubeMat) {
      const flicker = Math.sin(elapsed * 29) > 0.94 ? 0.58 : 1.0;
      const hum = 1.65 + Math.sin(elapsed * 3.8) * 0.2;
      this.neonMat.emissiveIntensity = hum * flicker;
      this.neonTubeMat.emissiveIntensity = (2.4 + Math.sin(elapsed * 4.5) * 0.35) * flicker;
    }

    for (const streak of this.highwayStreaks) {
      streak.group.position.z += streak.dir * streak.speed * dt;
      if (streak.group.position.z > 34) streak.group.position.z = -34;
      if (streak.group.position.z < -34) streak.group.position.z = 34;
    }
  }
}
