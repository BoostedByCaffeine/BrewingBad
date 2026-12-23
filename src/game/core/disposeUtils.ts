import * as THREE from 'three/webgpu';

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'bumpMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
] as const;

export function disposeMaterialSafe(mat: THREE.Material | THREE.Material[] | null | undefined): void {
  if (!mat) return;
  const list = Array.isArray(mat) ? mat : [mat];
  for (const m of list) {
    const rec = m as unknown as Record<string, unknown>;
    for (const key of TEXTURE_KEYS) {
      const val = rec[key] as
        | { isTexture?: boolean; dispose?: () => void; userData?: { sharedCachedTexture?: boolean } }
        | undefined;
      if (
        val &&
        val.isTexture &&
        typeof val.dispose === 'function' &&
        !val.userData?.sharedCachedTexture
      ) {
        val.dispose();
      }
    }
    if (typeof m.dispose === 'function') {
      m.dispose();
    }
  }
}

export function disposeObject3D(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!disposedMats.has(m)) {
          disposedMats.add(m);
          disposeMaterialSafe(m);
        }
      }
    }
  });
}

export function createCanvasNoiseTexture(options: {
  size?: number;
  baseHex: string;
  grainHex: string;
  streakAlpha?: number;
  repeatX?: number;
  repeatY?: number;
  isColor?: boolean;
}): THREE.CanvasTexture {
  const size = options.size ?? 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = options.baseHex;
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random speckle & horizontal streaks
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  ctx.fillStyle = options.grainHex;
  const dots = Math.floor(size * 6);
  for (let i = 0; i < dots; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 3;
    const h = 1 + rand() * 2;
    ctx.globalAlpha = 0.08 + rand() * 0.16;
    ctx.fillRect(x, y, w, h);
  }

  if (options.streakAlpha && options.streakAlpha > 0) {
    ctx.globalAlpha = options.streakAlpha;
    for (let i = 0; i < 42; i++) {
      const y = rand() * size;
      ctx.fillRect(0, y, size, 1 + rand() * 2.5);
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  tex.colorSpace = options.isColor === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowDisc(radius = 0.55, opacity = 0.42): THREE.Mesh {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(8, 6, 5, ${opacity})`);
  grad.addColorStop(0.55, `rgba(8, 6, 5, ${opacity * 0.45})`);
  grad.addColorStop(1, 'rgba(8, 6, 5, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  return mesh;
}
