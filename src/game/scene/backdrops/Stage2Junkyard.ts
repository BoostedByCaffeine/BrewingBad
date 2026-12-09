import * as THREE from 'three/webgpu';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import {
  createCorrugatedMetalPBRMaterial,
  createDesertGroundPBRMaterial,
} from '../../core/ProceduralPBRFactory';

export class Stage2Junkyard extends BaseBackdrop {
  readonly stageId = 2;
  readonly palette: HorizonPalette = {
    skyTop: '#23203A',
    skyMid: '#AD5336',
    skyBottom: '#DE9654',
    fogHex: 0xb97548,
    fogDensity: 0.0098,
    horizonSilhouetteHex: '#4E2D24',
    horizonGlowHex: 'rgba(222, 134, 68, 0.48)',
    skirtHex: 0x73523e,
    sunColor: 0xffb86b,
    sunIntensity: 2.45,
    hemiSky: 0x7e8eb8,
    hemiGround: 0x5c3c2a,
    hemiIntensity: 0.88,
  };

  private beaconLight: THREE.Mesh | null = null;
  private magnetGroup: THREE.Group | null = null;

  build(clutterScale: number): void {
    // Layer 0 + Layer 1: Oil-stained gravel salvage yard ground with normal map
    const groundMat = createDesertGroundPBRMaterial({
      baseHex: '#7B5C47',
      grainHex: '#463327',
      pebbleHex: '#35271F',
      repeat: 18,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(66, 54), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Cracked concrete oil-stained loading slab with yellow safety curb stripe
    const slabCanvas = document.createElement('canvas');
    slabCanvas.width = 512;
    slabCanvas.height = 512;
    const sCtx = slabCanvas.getContext('2d')!;
    sCtx.fillStyle = '#5F5852';
    sCtx.fillRect(0, 0, 512, 512);
    // Concrete expansion joint grid
    sCtx.strokeStyle = 'rgba(25,22,20,0.42)';
    sCtx.lineWidth = 4;
    for (let i = 0; i <= 512; i += 128) {
      sCtx.beginPath();
      sCtx.moveTo(i, 0);
      sCtx.lineTo(i, 512);
      sCtx.stroke();
      sCtx.beginPath();
      sCtx.moveTo(0, i);
      sCtx.lineTo(512, i);
      sCtx.stroke();
    }
    // Dark oil spill blotches
    sCtx.fillStyle = 'rgba(18, 16, 15, 0.42)';
    sCtx.beginPath();
    sCtx.ellipse(290, 210, 74, 46, 0.4, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.beginPath();
    sCtx.ellipse(160, 340, 52, 32, -0.3, 0, Math.PI * 2);
    sCtx.fill();
    // Yellow hazard border along right edge
    sCtx.fillStyle = '#D99B26';
    sCtx.fillRect(486, 0, 18, 512);

    const slabTex = new THREE.CanvasTexture(slabCanvas);
    slabTex.colorSpace = THREE.SRGBColorSpace;
    const slab = new THREE.Mesh(
      new THREE.PlaneGeometry(15, 17),
      new THREE.MeshStandardMaterial({ map: slabTex, color: 0xffffff, roughness: 0.88, metalness: 0.08 })
    );
    slab.rotation.x = -Math.PI / 2;
    slab.position.set(5.2, 0.02, -0.4);
    slab.receiveShadow = true;
    this.group.add(slab);

    // Layer 1 & 2: Corrugated rusted salvage fence + floodlit OLD JOE SALVAGE sign + barrels & tires
    this.buildSalvageFenceAndProps();

    // Layer 2: Multi-part crushed salvage car stacks (chassis + flattened cab + wheel hubs)
    this.buildCrushedCarStacks(clutterScale);

    // Landmark silhouette: Flagship Lattice-Boom Salvage Electromagnet Crane
    this.buildSalvageCrane();
  }

  private buildSalvageFenceAndProps(): void {
    const fenceMat = createCorrugatedMetalPBRMaterial({
      baseHex: '#704431',
      rustHex: '#462216',
      repeatX: 3,
      repeatY: 1,
      metalness: 0.55,
      roughness: 0.72,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x322b28, roughness: 0.62, metalness: 0.74 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.94 });

    const panelGeo = new THREE.BoxGeometry(0.14, 2.55, 4.4);
    const postGeo = new THREE.CylinderGeometry(0.075, 0.088, 2.95, 8);
    const railGeo = new THREE.BoxGeometry(0.08, 0.08, 4.45);

    for (let i = -3; i <= 3; i++) {
      const z = i * 4.5;
      const panel = new THREE.Mesh(panelGeo, fenceMat);
      panel.position.set(13.5, 1.28, z);
      panel.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.025;
      panel.castShadow = true;
      panel.receiveShadow = true;

      const topBar = new THREE.Mesh(railGeo, postMat);
      topBar.position.set(13.4, 2.68, z);
      const midBar = new THREE.Mesh(railGeo, postMat);
      midBar.position.set(13.4, 1.35, z);

      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(13.5, 1.48, z + 2.2);
      this.group.add(panel, topBar, midBar, post);
    }

    // Weathered Floodlit OLD JOE SALVAGE Sign
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d')!;
    ctx.fillStyle = '#261F1C';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#F5B82E';
    ctx.font = '900 48px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OLD JOE SALVAGE', 256, 70);
    ctx.fillStyle = '#D6D3D1';
    ctx.font = '700 20px Inter, sans-serif';
    ctx.fillText('NO RECEIPTS  -  CASH ONLY', 256, 104);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.94, 3.7),
      new THREE.MeshStandardMaterial({ map: signTex, color: 0xffffff, roughness: 0.66 })
    );
    sign.position.set(13.25, 3.16, -1.5);
    this.group.add(sign);

    // Twin warm floodlight hoods mounted above the sign
    const floodBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff2cc,
      emissive: 0xffc864,
      emissiveIntensity: 2.2,
    });
    for (const fz of [-2.6, -0.4]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.05), postMat);
      arm.position.set(13.0, 3.72, fz);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 10), postMat);
      hood.position.set(12.78, 3.66, fz);
      hood.rotation.z = -0.35;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), floodBulbMat);
      bulb.position.set(12.82, 3.6, fz);
      this.group.add(arm, hood, bulb);
    }

    // Foreground Salvage Props: Stacked rubber tires + ribbed oil drums near fence
    const tireGeo = new THREE.TorusGeometry(0.34, 0.13, 10, 18);
    tireGeo.rotateX(Math.PI / 2);
    const tireStacks: [number, number, number][] = [
      [11.4, 3.6, 4],
      [10.8, 4.4, 3],
      [11.6, -6.4, 3],
      [9.8, 5.2, 2],
    ];
    for (const [tx, tz, count] of tireStacks) {
      for (let t = 0; t < count; t++) {
        const tire = new THREE.Mesh(tireGeo, rubberMat);
        tire.position.set(tx + (t % 2) * 0.04, 0.14 + t * 0.24, tz - (t % 2) * 0.03);
        tire.castShadow = true;
        this.group.add(tire);
      }
    }

    const drumColors = [0x29527a, 0x8c3a23, 0xb88626, 0x3c4d3e];
    const drumCoords: [number, number][] = [
      [11.8, -4.6],
      [11.1, -5.2],
      [12.0, 1.8],
      [11.4, 2.4],
    ];
    drumCoords.forEach(([dx, dz], idx) => {
      const drumMat = new THREE.MeshStandardMaterial({
        color: drumColors[idx % drumColors.length],
        roughness: 0.58,
        metalness: 0.52,
      });
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.9, 14), drumMat);
      drum.position.set(dx, 0.45, dz);
      drum.castShadow = true;
      const rib1 = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.016, 6, 16), drumMat);
      rib1.rotation.x = Math.PI / 2;
      rib1.position.set(dx, 0.3, dz);
      const rib2 = rib1.clone();
      rib2.position.y = 0.6;
      this.group.add(drum, rib1, rib2);
    });
  }

  private buildCrushedCarStacks(clutterScale: number): void {
    const stackCount = Math.max(24, Math.round(54 * clutterScale));
    const rustHullMat = createCorrugatedMetalPBRMaterial({
      baseHex: '#9C8A7A',
      rustHex: '#592E1C',
      repeatX: 2,
      repeatY: 1,
      metalness: 0.46,
      roughness: 0.72,
    });
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.55, metalness: 0.55 });

    const hullGeo = new THREE.BoxGeometry(3.85, 0.64, 1.85);
    const cabGeo = new THREE.BoxGeometry(1.95, 0.34, 1.56);

    const instancedHulls = new THREE.InstancedMesh(hullGeo, rustHullMat, stackCount);
    const instancedCabs = new THREE.InstancedMesh(cabGeo, cabMat, stackCount);

    const palette = [0x8b4a34, 0x5c7280, 0x997f56, 0x626b5c, 0x9c5a38, 0x525760];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    let idx = 0;
    const clusters: [number, number, number][] = [
      [18, -11, 4],
      [20, -2, 3],
      [19, 8, 4],
      [25, -18, 4],
      [27, 15, 4],
      [-16, -15, 3],
      [-20, 12, 3],
      [8, -22, 3],
      [10, 20, 3],
      [32, -6, 4],
      [34, 4, 4],
      [-24, -2, 3],
      [15, 16, 3],
      [22, -26, 3],
    ];

    for (const [cx, cz, height] of clusters) {
      for (let h = 0; h < height && idx < stackCount; h++) {
        const px = cx + (h % 2 === 0 ? 0.16 : -0.18);
        const py = 0.34 + h * 0.96;
        const pz = cz + (h % 2 === 0 ? -0.1 : 0.14);
        const ry = cx * 0.21 + h * 0.16;
        const rz = (h % 2 === 0 ? 1 : -1) * 0.03;
        const sc = 1 - h * 0.04;

        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, ry, rz);
        dummy.scale.set(sc, 1, 1);
        dummy.updateMatrix();
        instancedHulls.setMatrixAt(idx, dummy.matrix);
        col.setHex(palette[idx % palette.length]);
        instancedHulls.setColorAt(idx, col);

        dummy.position.set(px, py + 0.44, pz);
        dummy.rotation.set(0, ry, rz);
        dummy.scale.set(sc, 1, 1);
        dummy.updateMatrix();
        instancedCabs.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    instancedHulls.count = idx;
    instancedCabs.count = idx;
    instancedHulls.computeBoundingSphere();
    instancedCabs.computeBoundingSphere();
    this.group.add(instancedHulls, instancedCabs);
  }

  private buildSalvageCrane(): void {
    const crane = new THREE.Group();
    crane.position.set(22, 0, -14);
    crane.rotation.y = -0.55;

    const yellowSteel = createCorrugatedMetalPBRMaterial({
      baseHex: '#C48F28',
      rustHex: '#6E421B',
      repeatX: 2,
      repeatY: 2,
      metalness: 0.56,
      roughness: 0.54,
    });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.46, metalness: 0.8 });
    const copperCoilMat = new THREE.MeshStandardMaterial({ color: 0xb8653c, roughness: 0.36, metalness: 0.82 });
    const cabGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b262c,
      roughness: 0.12,
      metalness: 0.4,
      transparent: true,
      opacity: 0.72,
    });

    // Twin crawler tracks + turntable undercarriage
    for (const tx of [-1.45, 1.45]) {
      const track = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.92, 4.5), darkSteel);
      track.position.set(tx, 0.46, 0);
      crane.add(track);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 3.4), darkSteel);
    base.position.y = 1.1;
    const turntable = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.35, 16), darkSteel);
    turntable.position.y = 1.62;

    // Machinery house + counterweight + glazed operator cab
    const house = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.05, 3.1), yellowSteel);
    house.position.set(0, 2.8, 0.35);
    const counterweight = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.25, 0.85), darkSteel);
    counterweight.position.set(0, 2.55, 2.15);
    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 1.25), cabGlassMat);
    cabWin.position.set(-0.95, 2.95, -0.85);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.8, 8), darkSteel);
    exhaust.position.set(0.9, 4.4, 1.2);
    crane.add(base, turntable, house, counterweight, cabWin, exhaust);

    // Open 4-chord Steel Lattice Truss Boom with diagonal cross-bracing
    const boomGroup = new THREE.Group();
    boomGroup.position.set(0, 3.1, -1.1);
    boomGroup.rotation.x = 0.48;
    const chordGeo = new THREE.CylinderGeometry(0.065, 0.065, 14.5, 6);
    for (const bx of [-0.42, 0.42]) {
      for (const bz of [-0.42, 0.42]) {
        const chord = new THREE.Mesh(chordGeo, yellowSteel);
        chord.position.set(bx, 7.25, bz);
        boomGroup.add(chord);
      }
    }
    const strutGeo = new THREE.BoxGeometry(0.88, 0.08, 0.08);
    for (let s = 1; s <= 11; s++) {
      const y = s * 1.25;
      const strutF = new THREE.Mesh(strutGeo, yellowSteel);
      strutF.position.set(0, y, 0.42);
      const strutB = strutF.clone();
      strutB.position.z = -0.42;
      const diag = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.07), yellowSteel);
      diag.position.set(0, y - 0.62, 0.42);
      diag.rotation.z = s % 2 === 0 ? 0.72 : -0.72;
      boomGroup.add(strutF, strutB, diag);
    }
    crane.add(boomGroup);

    // Dual hoist cables + hanging Coiled Electromagnet Disc
    this.magnetGroup = new THREE.Group();
    this.magnetGroup.position.set(0, 15.1, -7.2);
    for (const cx of [-0.14, 0.14]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 5.4, 6), darkSteel);
      cable.position.set(cx, -2.7, 0);
      this.magnetGroup.add(cable);
    }
    const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.35), yellowSteel);
    hookBlock.position.y = -5.5;
    const magnetDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.42, 20), darkSteel);
    magnetDisc.position.y = -6.15;
    const magnetCoil = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.12, 8, 22), copperCoilMat);
    magnetCoil.rotation.x = Math.PI / 2;
    magnetCoil.position.y = -6.28;
    this.magnetGroup.add(hookBlock, magnetDisc, magnetCoil);
    crane.add(this.magnetGroup);

    // Pulsing aircraft warning beacon at boom peak
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff4500,
      emissiveIntensity: 2.3,
    });
    this.beaconLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), beaconMat);
    this.beaconLight.position.set(0, 15.45, -7.2);
    crane.add(this.beaconLight);

    this.group.add(crane);
  }

  override update(_dt: number, elapsed: number): void {
    if (this.beaconLight) {
      const mat = this.beaconLight.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.2 + Math.max(0, Math.sin(elapsed * 4.2)) * 2.4;
    }
    if (this.magnetGroup) {
      // Subtle pendulum sway on the suspended electromagnet
      this.magnetGroup.rotation.z = Math.sin(elapsed * 0.85) * 0.035;
      this.magnetGroup.rotation.x = Math.cos(elapsed * 0.65) * 0.02;
    }
  }
}
