import * as THREE from 'three/webgpu';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import {
  createAsphaltPBRMaterial,
  createBrushedSteelPBRMaterial,
} from '../../core/ProceduralPBRFactory';

/**
 * Stage 4: Superstore Parking Lot — Blinding midday New Mexico asphalt expanse,
 * crisp white parking bays, concrete light poles, instanced parked SUVs & cart corrals,
 * Twins' matte-black sedan parked dead-center facing the RV, and full 4-Layer Anti-Void horizon.
 */
export class Stage4ParkingLot extends BaseBackdrop {
  readonly stageId = 4;
  readonly palette: HorizonPalette = {
    skyTop: '#2998D8',
    skyMid: '#4FC3F7',
    skyBottom: '#E1F5FE',
    fogHex: 0xb3e5fc,
    fogDensity: 0.0068,
    horizonSilhouetteHex: '#7A8C99',
    horizonGlowHex: 'rgba(225, 245, 254, 0.72)',
    skirtHex: 0x6b727a,
    sunColor: 0xfffaf0,
    sunIntensity: 3.1,
    hemiSky: 0xdbeafe,
    hemiGround: 0x737880,
    hemiIntensity: 1.05,
  };

  private twinsSedan: THREE.Group | null = null;

  build(clutterScale: number): void {
    // Layer 0 + Layer 1: Sun-bleached midday asphalt lot
    const asphaltMat = createAsphaltPBRMaterial({ baseHex: '#4E5258', repeat: 22 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(68, 56), asphaltMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Crisp painted white parking bay lines & yellow crosswalk bars
    const whitePaint = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88 });
    const yellowPaint = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.88 });

    for (let z = -18; z <= 18; z += 3.0) {
      const bayL = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.12), whitePaint);
      bayL.rotation.x = -Math.PI / 2;
      bayL.position.set(7.8, 0.014, z);
      const bayR = bayL.clone();
      bayR.position.x = 16.5;
      this.group.add(bayL, bayR);
    }
    for (let z = -6; z <= 6; z += 1.2) {
      const cross = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.44), yellowPaint);
      cross.rotation.x = -Math.PI / 2;
      cross.position.set(12.2, 0.015, z);
      this.group.add(cross);
    }

    // Twins' Matte-Black Sedan parked ominously dead-center facing the RV serving window
    this.buildTwinsBlackSedan();

    // Big-Box Superstore Facade across the lot + tall concrete light standards
    this.buildSuperstoreBackdrop();

    // Layer 2 Instanced Midground: Rows of parked suburban SUVs + metal cart corrals + stray carts
    this.buildInstancedLotClutter(clutterScale);
  }

  private buildTwinsBlackSedan(): void {
    const sedan = new THREE.Group();
    const matteBlack = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.32, metalness: 0.65 });
    const tintGlass = new THREE.MeshStandardMaterial({ color: 0x090c10, roughness: 0.08, metalness: 0.85 });
    const chromeMat = createBrushedSteelPBRMaterial({ color: 0xdce2e8, roughness: 0.16, metalness: 0.94 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.68, 4.55), matteBlack);
    body.position.y = 0.64;
    body.castShadow = true;
    body.receiveShadow = true;

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.56, 2.35), matteBlack);
    cabin.position.set(0, 1.22, -0.15);
    cabin.castShadow = true;

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.44, 2.15), tintGlass);
    glass.position.set(0, 1.21, -0.15);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 0.08), chromeMat);
    grille.position.set(0, 0.62, 2.28);

    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wx of [-0.94, 0.94]) {
      for (const wz of [-1.35, 1.38]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.34, wz);
        sedan.add(w);
      }
    }

    sedan.add(body, cabin, glass, grille);
    // Parked dead-center facing directly toward the RV serving window
    sedan.position.set(10.6, 0, -0.2);
    sedan.rotation.y = -Math.PI / 2;
    this.twinsSedan = sedan;
    this.group.add(sedan);
  }

  private buildSuperstoreBackdrop(): void {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd6d9de, roughness: 0.82 });
    const trimBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });
    const accentRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const poleMat = createBrushedSteelPBRMaterial({ color: 0x8e96a0, roughness: 0.5, metalness: 0.6 });

    // Sprawling Big-Box Superstore in the midground (x = 27.5)
    const storeWall = new THREE.Mesh(new THREE.BoxGeometry(6.5, 7.6, 46), concreteMat);
    storeWall.position.set(27.5, 3.8, 0);
    storeWall.receiveShadow = true;
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.35, 46.4), trimBlue);
    fascia.position.set(27.3, 6.95, 0);
    const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 12.5), accentRed);
    entryCanopy.position.set(23.6, 4.1, 0);
    this.group.add(storeWall, fascia, entryCanopy);

    // Superstore Signage
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d')!;
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 54px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MEGAMART', 256, 72);
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 20px Inter, sans-serif';
    ctx.fillText('BULK GOODS  -  OPEN 24 HOURS', 256, 108);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.2, 10.5),
      new THREE.MeshStandardMaterial({ map: signTex, color: 0xffffff, roughness: 0.45 })
    );
    sign.position.set(24.0, 6.9, 0);
    this.group.add(sign);

    // Tall concrete-base parking lot light poles
    const poleCoords: [number, number][] = [
      [14.2, -13.5],
      [14.2, 13.5],
      [-9.5, -14.0],
      [-9.5, 14.0],
    ];
    for (const [px, pz] of poleCoords) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.1, 10), concreteMat);
      base.position.set(px, 0.55, pz);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 9.2, 8), poleMat);
      shaft.position.set(px, 5.1, pz);
      const lampBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.45), poleMat);
      lampBar.position.set(px, 9.75, pz);
      this.group.add(base, shaft, lampBar);
    }
  }

  private buildInstancedLotClutter(clutterScale: number): void {
    const suvMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.42 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.6 });
    const cartMat = createBrushedSteelPBRMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 });

    const suvSlots: [number, number, number][] = [
      [16.8, -15.0, Math.PI / 2],
      [16.8, -12.0, Math.PI / 2],
      [16.8, -6.0, Math.PI / 2],
      [16.8, 6.0, Math.PI / 2],
      [16.8, 12.0, Math.PI / 2],
      [16.8, 15.0, Math.PI / 2],
      [7.8, -15.0, -Math.PI / 2],
      [7.8, -12.0, -Math.PI / 2],
      [7.8, 12.0, -Math.PI / 2],
      [7.8, 15.0, -Math.PI / 2],
      [-8.5, -9.0, Math.PI / 2],
      [-8.5, 9.0, Math.PI / 2],
      [-14.5, -15.0, -Math.PI / 2],
      [-14.5, 15.0, -Math.PI / 2],
      [-14.5, -3.0, -Math.PI / 2],
      [-14.5, 3.0, -Math.PI / 2],
    ];

    const suvCount = Math.max(8, Math.round(suvSlots.length * clutterScale));
    const bodyGeo = new THREE.BoxGeometry(2.05, 0.86, 4.45);
    const cabGeo = new THREE.BoxGeometry(1.86, 0.62, 2.75);
    const suvBodies = new THREE.InstancedMesh(bodyGeo, suvMat, suvCount);
    const suvCabs = new THREE.InstancedMesh(cabGeo, glassMat, suvCount);

    const suvColors = [0xe2e8f0, 0x94a3b8, 0x334155, 0x7f1d1d, 0x1e3a5f, 0xd6d3d1, 0x3f5342];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    const actualCount = Math.min(suvCount, suvSlots.length);
    for (let i = 0; i < actualCount; i++) {
      const [sx, sz, ry] = suvSlots[i];
      dummy.position.set(sx, 0.72, sz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      suvBodies.setMatrixAt(i, dummy.matrix);
      col.setHex(suvColors[i % suvColors.length]);
      suvBodies.setColorAt(i, col);

      dummy.position.set(sx, 1.42, sz);
      dummy.updateMatrix();
      suvCabs.setMatrixAt(i, dummy.matrix);
    }
    suvBodies.count = actualCount;
    suvCabs.count = actualCount;
    suvBodies.computeBoundingSphere();
    suvCabs.computeBoundingSphere();
    this.group.add(suvBodies, suvCabs);

    // Metal Cart Corrals & Stray Shopping Carts
    const cartCount = Math.max(4, Math.round(8 * clutterScale));
    const cartGeo = new THREE.BoxGeometry(0.62, 0.78, 0.96);
    const carts = new THREE.InstancedMesh(cartGeo, cartMat, cartCount);
    const cartSpots: [number, number, number][] = [
      [13.4, -8.4, 0.25],
      [13.8, -8.8, 0.3],
      [13.6, 8.6, -0.4],
      [6.2, 6.4, 0.85],
      [6.4, -7.2, -0.6],
      [-5.2, 8.2, 1.1],
      [-6.4, -8.5, -0.9],
      [19.5, 2.2, 0.15],
    ];
    for (let i = 0; i < Math.min(cartCount, cartSpots.length); i++) {
      const [cx, cz, ry] = cartSpots[i];
      dummy.position.set(cx, 0.44, cz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      carts.setMatrixAt(i, dummy.matrix);
    }
    carts.count = Math.min(cartCount, cartSpots.length);
    carts.computeBoundingSphere();
    this.group.add(carts);
  }

  override update(_dt: number, elapsed: number): void {
    // Subtle desert heat-mirage shimmer on the Twins' matte-black sedan engine idle
    if (this.twinsSedan) {
      this.twinsSedan.position.y = Math.sin(elapsed * 26) * 0.002;
    }
  }
}
