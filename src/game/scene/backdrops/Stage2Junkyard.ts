import * as THREE from 'three/webgpu';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import { createCanvasNoiseTexture } from '../../core/disposeUtils';

export class Stage2Junkyard extends BaseBackdrop {
  readonly stageId = 2;
  readonly palette: HorizonPalette = {
    skyTop: '#23203A',
    skyMid: '#AD5336',
    skyBottom: '#DE9654',
    fogHex: 0xb97548,
    fogDensity: 0.0105,
    horizonSilhouetteHex: '#4E2D24',
    horizonGlowHex: 'rgba(222, 134, 68, 0.45)',
    skirtHex: 0x73523e,
    sunColor: 0xffb86b,
    sunIntensity: 2.35,
    hemiSky: 0x7e8eb8,
    hemiGround: 0x5c3c2a,
    hemiIntensity: 0.85,
  };

  private beaconLight: THREE.Mesh | null = null;

  build(clutterScale: number): void {
    // Layer 0 + Layer 1: Oil-stained gravel salvage yard ground
    const dirtTex = createCanvasNoiseTexture({
      size: 256,
      baseHex: '#7A5B47',
      grainHex: '#473328',
      streakAlpha: 0.22,
      repeatX: 16,
      repeatY: 16,
    });
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(64, 48),
      new THREE.MeshStandardMaterial({
        map: dirtTex,
        color: 0xffffff,
        roughness: 0.95,
        metalness: 0.06,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Concrete oil-stained loading slab beside RV window
    const slab = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 16),
      new THREE.MeshStandardMaterial({ color: 0x5d5650, roughness: 0.92, metalness: 0.05 })
    );
    slab.rotation.x = -Math.PI / 2;
    slab.position.set(4.8, 0.02, -0.4);
    slab.receiveShadow = true;
    this.group.add(slab);

    // Layer 1 & 2: Rusted corrugated metal perimeter fence segments
    this.buildSalvageFence();

    // Layer 2: Instanced crushed salvage car stacks (22-65m)
    this.buildCrushedCarStacks(clutterScale);

    // Landmark silhouette: Tall Salvage Magnet Crane
    this.buildSalvageCrane();
  }

  private buildSalvageFence(): void {
    const rustTex = createCanvasNoiseTexture({
      size: 256,
      baseHex: '#6E4230',
      grainHex: '#3D2218',
      streakAlpha: 0.32,
      repeatX: 3,
      repeatY: 1,
    });
    const fenceMat = new THREE.MeshStandardMaterial({
      map: rustTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.45,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x3a322e,
      roughness: 0.65,
      metalness: 0.7,
    });

    const panelGeo = new THREE.BoxGeometry(0.16, 2.5, 4.4);
    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.8, 6);

    for (let i = -3; i <= 3; i++) {
      const panel = new THREE.Mesh(panelGeo, fenceMat);
      panel.position.set(13.5, 1.25, i * 4.5);
      panel.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.03;
      panel.castShadow = true;
      this.group.add(panel);

      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(13.5, 1.4, i * 4.5 + 2.2);
      this.group.add(post);
    }

    // Salvage Yard Gate Sign
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d')!;
    ctx.fillStyle = '#2A221F';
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
      new THREE.BoxGeometry(0.15, 0.9, 3.6),
      new THREE.MeshStandardMaterial({ map: signTex, color: 0xffffff, roughness: 0.7 })
    );
    sign.position.set(13.3, 3.1, -1.5);
    this.group.add(sign);
  }

  private buildCrushedCarStacks(clutterScale: number): void {
    const stackCount = Math.max(24, Math.round(54 * clutterScale));
    const hullGeo = new THREE.BoxGeometry(3.8, 0.95, 1.85);
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.42,
    });
    const instancedCars = new THREE.InstancedMesh(hullGeo, hullMat, stackCount);

    const palette = [0x6e3b2b, 0x4b5c66, 0x7c6747, 0x51574c, 0x804c32, 0x3f434a];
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
        dummy.position.set(
          cx + (h % 2 === 0 ? 0.15 : -0.18),
          0.48 + h * 0.96,
          cz + (h % 2 === 0 ? -0.1 : 0.14)
        );
        dummy.rotation.set(0, cx * 0.21 + h * 0.16, (h % 2 === 0 ? 1 : -1) * 0.03);
        dummy.scale.set(1 - h * 0.04, 1, 1);
        dummy.updateMatrix();
        instancedCars.setMatrixAt(idx, dummy.matrix);
        col.setHex(palette[idx % palette.length]);
        instancedCars.setColorAt(idx, col);
        idx++;
      }
    }
    instancedCars.count = idx;
    instancedCars.computeBoundingSphere();
    this.group.add(instancedCars);
  }

  private buildSalvageCrane(): void {
    const crane = new THREE.Group();
    crane.position.set(22, 0, -14);
    crane.rotation.y = -0.55;

    const yellowSteel = new THREE.MeshStandardMaterial({
      color: 0xb88626,
      roughness: 0.56,
      metalness: 0.55,
    });
    const darkSteel = new THREE.MeshStandardMaterial({
      color: 0x2e3136,
      roughness: 0.48,
      metalness: 0.78,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.8, 3.8), darkSteel);
    base.position.y = 0.9;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.6), yellowSteel);
    cab.position.set(0, 2.8, 0.2);

    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.65, 14.5, 0.65), yellowSteel);
    boom.position.set(0, 8.8, -3.5);
    boom.rotation.x = 0.48;

    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.2, 6), darkSteel);
    cable.position.set(0, 11.4, -6.7);

    const magnet = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.45, 16), darkSteel);
    magnet.position.set(0, 8.7, -6.7);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff4500,
      emissiveIntensity: 2.2,
    });
    this.beaconLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), beaconMat);
    this.beaconLight.position.set(0, 14.9, -6.7);

    crane.add(base, cab, boom, cable, magnet, this.beaconLight);
    this.group.add(crane);
  }

  override update(_dt: number, elapsed: number): void {
    if (this.beaconLight) {
      const mat = this.beaconLight.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.2 + Math.max(0, Math.sin(elapsed * 4.2)) * 2.2;
    }
  }
}
