import * as THREE from 'three/webgpu';
import type { CompanionId } from '../types';
import { disposeObject3D } from '../core/disposeUtils';

/**
 * Boosted By Caffeine Universe Easter Egg Cats:
 * 1. Pixelilo (Lilo's Garden Nod) - Crisp 2D pixel-art sprite (THREE.Sprite + NearestFilter) on windowsill
 *    + Clickable glowing Desert Sprout pixel flower outside RV window.
 * 2. Lilo 3D (Klasik 3D Final Cat Nod) - Smooth low-poly 3D cat curled beside Dashboard Stereo.
 */
export class SecretCats {
  public readonly group = new THREE.Group();
  public readonly desertSproutGroup = new THREE.Group();
  private pixeliloSprite: THREE.Sprite;
  private lilo3DGroup = new THREE.Group();

  constructor() {
    // 1. Pixelilo crisp 16x16 pixel-art sprite texture with NearestFilter
    const pxCanvas = document.createElement('canvas');
    pxCanvas.width = 16;
    pxCanvas.height = 16;
    const ctx = pxCanvas.getContext('2d')!;
    const grid = [
      '................',
      '..OO........OO..',
      '..OAO......OAO..',
      '..OOOOOOOOOOOO..',
      '..OOWOOOOOOWOO..',
      '..OOBOOOOOOBOO..',
      '..OOOOOPPOOOOO..',
      '...OOOOOOOOOO...',
      '..OOOWWWWWOOOO..',
      '..OOWWWWWWWOOO..',
      '..OOWWWWWWWOO.O.',
      '..OOOOOOOOOOO.O.',
      '...OO..OO..OOO..',
      '...WW..WW.......',
      '................',
      '................',
    ];
    const palette: Record<string, string> = {
      O: '#E5984B',
      A: '#F5C48A',
      W: '#FFF9F0',
      B: '#181A1E',
      P: '#F48FB1',
    };
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const ch = grid[y][x];
        if (palette[ch]) {
          ctx.fillStyle = palette[ch];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    const pxTex = new THREE.CanvasTexture(pxCanvas);
    pxTex.magFilter = THREE.NearestFilter;
    pxTex.minFilter = THREE.NearestFilter;
    pxTex.colorSpace = THREE.SRGBColorSpace;

    const spriteMat = new THREE.SpriteMaterial({ map: pxTex, transparent: true });
    this.pixeliloSprite = new THREE.Sprite(spriteMat);
    this.pixeliloSprite.scale.set(0.26, 0.26, 1);
    this.pixeliloSprite.position.set(1.16, 1.32, 0.48);
    this.pixeliloSprite.visible = false;
    this.group.add(this.pixeliloSprite);

    // 2. Clickable Glowing Desert Sprout (clear of customer Lane 1, Jane Lane 3 & Street Runner Lane 4)
    this.desertSproutGroup.position.set(2.55, 0.0, 0.58);
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.34, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.4 })
    );
    stem.position.y = 0.17;
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.6,
    });
    const blossom = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), petalMat);
    blossom.position.y = 0.4;
    const sproutHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.65, 0.55),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    sproutHit.position.y = 0.32;
    this.desertSproutGroup.add(stem, blossom, sproutHit);
    this.desertSproutGroup.visible = false;
    this.group.add(this.desertSproutGroup);

    // 3. Lilo 3D seated flush on dashPad top (Y=1.41) & shifted cleanly left of Stereo left speaker (X=-0.17)
    this.lilo3DGroup.position.set(-0.36, 1.41, -2.86);
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf0c994, roughness: 0.78 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), creamMat);
    body.scale.set(1.25, 0.72, 1.0);
    body.position.y = 0.06;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), creamMat);
    head.position.set(0.075, 0.11, 0.035);
    const earGeo = new THREE.ConeGeometry(0.02, 0.042, 4);
    const earL = new THREE.Mesh(earGeo, creamMat);
    earL.position.set(0.06, 0.165, 0.055);
    const earR = earL.clone();
    earR.position.z = 0.015;
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.008, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.4 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0.06, 0.08, 0.03);
    this.lilo3DGroup.add(body, head, earL, earR, collar);
    this.lilo3DGroup.visible = false;
    this.group.add(this.lilo3DGroup);
  }

  syncUnlocked(companions: CompanionId[]): void {
    this.pixeliloSprite.visible = companions.includes('pixelilo');
    this.lilo3DGroup.visible = companions.includes('lilo_3d');
  }

  setDesertSproutVisible(visible: boolean): void {
    this.desertSproutGroup.visible = visible;
  }

  update(_dt: number, elapsed: number): void {
    if (this.pixeliloSprite.visible) {
      this.pixeliloSprite.position.y = 1.32 + Math.abs(Math.sin(elapsed * 3.1)) * 0.028;
    }
    if (this.lilo3DGroup.visible) {
      this.lilo3DGroup.scale.y = 1 + Math.sin(elapsed * 2.2) * 0.035;
    }
    if (this.desertSproutGroup.visible) {
      this.desertSproutGroup.rotation.y = elapsed * 1.4;
      const s = 1 + Math.sin(elapsed * 4.5) * 0.1;
      this.desertSproutGroup.scale.set(s, s, s);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
