import * as THREE from 'three/webgpu';
import type { GraphicsPreset } from '../types';

export interface ProceduralDetailBudget {
  preset: GraphicsPreset;
  texSize: number;
  useNormalMaps: boolean;
  anisotropy: number;
  headSegmentsW: number;
  headSegmentsH: number;
  limbSegments: number;
  microPropDensity: number;
}

let activePreset: GraphicsPreset = 'HIGH';

export function setProceduralDetailPreset(preset: GraphicsPreset): void {
  activePreset = preset;
}

export function getProceduralDetailBudget(): ProceduralDetailBudget {
  if (activePreset === 'LOW') {
    return {
      preset: 'LOW',
      texSize: 128,
      useNormalMaps: false,
      anisotropy: 1,
      headSegmentsW: 20,
      headSegmentsH: 14,
      limbSegments: 8,
      microPropDensity: 0.35,
    };
  }
  if (activePreset === 'ULTRA') {
    return {
      preset: 'ULTRA',
      texSize: 512,
      useNormalMaps: true,
      anisotropy: 12,
      headSegmentsW: 56,
      headSegmentsH: 42,
      limbSegments: 16,
      microPropDensity: 1.0,
    };
  }
  if (activePreset === 'MEDIUM') {
    return {
      preset: 'MEDIUM',
      texSize: 256,
      useNormalMaps: true,
      anisotropy: 4,
      headSegmentsW: 28,
      headSegmentsH: 20,
      limbSegments: 10,
      microPropDensity: 0.65,
    };
  }
  return {
    preset: 'HIGH',
    texSize: 512,
    useNormalMaps: true,
    anisotropy: 8,
    headSegmentsW: 48,
    headSegmentsH: 36,
    limbSegments: 14,
    microPropDensity: 1.0,
  };
}

interface CachedTexPair {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture | null;
}

// Unified shared texture cache across all procedural PBR surfaces to eliminate redundant Canvas/Sobel work
const sharedPbrTexCache = new Map<string, CachedTexPair>();

function markSharedTex(tex: THREE.CanvasTexture | null): THREE.CanvasTexture | null {
  if (tex) {
    tex.userData = { ...(tex.userData ?? {}), sharedCachedTexture: true };
  }
  return tex;
}

function getOrBuildCachedPair(key: string, builder: () => CachedTexPair): CachedTexPair {
  const existing = sharedPbrTexCache.get(key);
  if (existing) return existing;
  const built = builder();
  markSharedTex(built.map);
  markSharedTex(built.normalMap);
  sharedPbrTexCache.set(key, built);
  return built;
}

export function getSharedPbrCacheSize(): number {
  return sharedPbrTexCache.size;
}

function seededRand(seedInit: number): () => number {
  let s = seedInit % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a < 1 ? `rgba(${cr},${cg},${cb},${a})` : `rgb(${cr},${cg},${cb})`;
}

export function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength = 2.2,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = getProceduralDetailBudget().anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export type FabricPattern =
  | 'cotton'
  | 'denim'
  | 'fleece'
  | 'ribbed'
  | 'flannel'
  | 'canvas'
  | 'baroque_silk'
  | 'jersey_mesh'
  | 'leather'
  | 'tyvek';

export interface FabricMaterialOptions {
  color: number;
  accentColor?: number;
  pattern: FabricPattern;
  repeatX?: number;
  repeatY?: number;
  roughness?: number;
  sheen?: number;
  seed?: number;
}

export function createFabricPBRMaterial(opts: FabricMaterialOptions): THREE.MeshPhysicalMaterial {
  const budget = getProceduralDetailBudget();
  const size = Math.min(budget.texSize, 256);
  const rx = opts.repeatX ?? 3;
  const ry = opts.repeatY ?? 3;
  const key = `fabric_${opts.pattern}_${opts.color}_${opts.accentColor ?? 0}_${size}_${rx}_${ry}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const ctx = colorCanvas.getContext('2d')!;

    const heightCanvas = document.createElement('canvas');
    heightCanvas.width = size;
    heightCanvas.height = size;
    const hCtx = heightCanvas.getContext('2d')!;

    const [r, g, b] = hexToRgb(opts.color);
    const [ar, ag, ab] = hexToRgb(opts.accentColor ?? opts.color);
    const rand = seededRand(opts.seed ?? opts.color + 17);

    ctx.fillStyle = rgbStr(r, g, b);
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    if (opts.pattern === 'denim') {
      ctx.lineWidth = 1.5;
      hCtx.lineWidth = 1.5;
      for (let i = -size; i < size * 2; i += 4) {
        ctx.strokeStyle = rgbStr(r + 18, g + 22, b + 28, 0.25);
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();

        hCtx.strokeStyle = 'rgba(220,220,220,0.42)';
        hCtx.beginPath();
        hCtx.moveTo(i, 0);
        hCtx.lineTo(i + size, size);
        hCtx.stroke();
      }
      for (let y = 0; y < size; y += 6) {
        ctx.fillStyle = rgbStr(r - 14, g - 14, b - 10, 0.16);
        ctx.fillRect(0, y, size, 1.5);
      }
    } else if (opts.pattern === 'ribbed') {
      const step = Math.max(4, Math.floor(size / 28));
      for (let x = 0; x < size; x += step) {
        ctx.fillStyle = rgbStr(r + 18, g + 18, b + 20, 0.34);
        ctx.fillRect(x, 0, step * 0.45, size);
        ctx.fillStyle = rgbStr(r - 22, g - 22, b - 22, 0.42);
        ctx.fillRect(x + step * 0.55, 0, step * 0.45, size);

        hCtx.fillStyle = '#DCDCDC';
        hCtx.fillRect(x, 0, step * 0.5, size);
        hCtx.fillStyle = '#383838';
        hCtx.fillRect(x + step * 0.5, 0, step * 0.5, size);
      }
      for (let y = 0; y < size; y += 4) {
        hCtx.fillStyle = 'rgba(0,0,0,0.18)';
        hCtx.fillRect(0, y, size, 1);
      }
    } else if (opts.pattern === 'flannel') {
      const band = size / 4;
      ctx.fillStyle = rgbStr(ar, ag, ab, 0.55);
      ctx.fillRect(0, band * 0.5, size, band * 0.7);
      ctx.fillRect(band * 0.5, 0, band * 0.7, size);
      ctx.fillStyle = rgbStr(r - 45, g - 45, b - 45, 0.48);
      ctx.fillRect(0, band * 2.2, size, band * 0.65);
      ctx.fillRect(band * 2.2, 0, band * 0.65, size);
      ctx.fillStyle = rgbStr(240, 232, 215, 0.28);
      ctx.fillRect(0, band * 0.8, size, 4);
      ctx.fillRect(band * 0.8, 0, 4, size);
      for (let i = 0; i < size; i += 4) {
        hCtx.fillStyle = 'rgba(220,220,220,0.22)';
        hCtx.fillRect(i, 0, 2, size);
        hCtx.fillRect(0, i, size, 2);
      }
    } else if (opts.pattern === 'baroque_silk') {
      const cell = size / 4;
      ctx.strokeStyle = rgbStr(ar, ag, ab, 0.85);
      ctx.lineWidth = 3.2;
      hCtx.strokeStyle = '#E5E5E5';
      hCtx.lineWidth = 3.2;
      for (let gx = 0; gx < 4; gx++) {
        for (let gy = 0; gy < 4; gy++) {
          const cx = gx * cell + cell * 0.5;
          const cy = gy * cell + cell * 0.5;
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - cell * 0.45, cy);
          ctx.lineTo(cx + cell * 0.45, cy);
          ctx.stroke();

          hCtx.beginPath();
          hCtx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
          hCtx.stroke();
        }
      }
      for (let x = 0; x < size; x += 8) {
        ctx.fillStyle = 'rgba(255,240,180,0.08)';
        ctx.fillRect(x, 0, 3, size);
      }
    } else if (opts.pattern === 'jersey_mesh') {
      const step = 8;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const ox = (y / step) % 2 === 0 ? 0 : step * 0.5;
          ctx.fillStyle = rgbStr(r - 24, g - 24, b - 22, 0.45);
          ctx.beginPath();
          ctx.arc(x + ox, y, 1.8, 0, Math.PI * 2);
          ctx.fill();
          hCtx.fillStyle = '#303030';
          hCtx.beginPath();
          hCtx.arc(x + ox, y, 2.0, 0, Math.PI * 2);
          hCtx.fill();
        }
      }
    } else if (opts.pattern === 'leather') {
      for (let i = 0; i < size * 5; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const rad = 1.4 + rand() * 2.4;
        ctx.fillStyle = rand() > 0.5 ? rgbStr(r + 14, g + 12, b + 10, 0.16) : rgbStr(r - 18, g - 16, b - 14, 0.22);
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
        hCtx.fillStyle = rand() > 0.5 ? 'rgba(215,215,215,0.35)' : 'rgba(55,55,55,0.35)';
        hCtx.beginPath();
        hCtx.arc(x, y, rad, 0, Math.PI * 2);
        hCtx.fill();
      }
    } else if (opts.pattern === 'tyvek') {
      for (let i = 0; i < 36; i++) {
        const x1 = rand() * size;
        const y1 = rand() * size;
        const ang = rand() * Math.PI * 2;
        const len = 16 + rand() * 40;
        ctx.strokeStyle = rand() > 0.5 ? rgbStr(r + 22, g + 20, b + 12, 0.24) : rgbStr(r - 24, g - 20, b - 10, 0.22);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
        ctx.stroke();

        hCtx.strokeStyle = rand() > 0.5 ? 'rgba(230,230,230,0.45)' : 'rgba(40,40,40,0.45)';
        hCtx.lineWidth = 2.0;
        hCtx.beginPath();
        hCtx.moveTo(x1, y1);
        hCtx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
        hCtx.stroke();
      }
    } else {
      const step = opts.pattern === 'canvas' ? 5 : 4;
      for (let y = 0; y < size; y += step) {
        ctx.fillStyle = rgbStr(r + 10, g + 10, b + 10, 0.14);
        ctx.fillRect(0, y, size, 1.5);
        hCtx.fillStyle = 'rgba(200,200,200,0.28)';
        hCtx.fillRect(0, y, size, 1.5);
      }
      for (let x = 0; x < size; x += step) {
        ctx.fillStyle = rgbStr(r - 12, g - 12, b - 12, 0.14);
        ctx.fillRect(x, 0, 1.5, size);
        hCtx.fillStyle = 'rgba(85,85,85,0.26)';
        hCtx.fillRect(x, 0, 1.5, size);
      }
      for (let i = 0; i < size * 3; i++) {
        const px = rand() * size;
        const py = rand() * size;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
        ctx.fillRect(px, py, 2, 2);
      }
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.anisotropy = budget.anisotropy;
    map.needsUpdate = true;

    const normalStrength =
      opts.pattern === 'ribbed' ? 2.8 : opts.pattern === 'leather' ? 2.4 : opts.pattern === 'baroque_silk' ? 1.8 : 1.5;
    const normalMap = budget.useNormalMaps
      ? heightCanvasToNormalTexture(heightCanvas, normalStrength, rx, ry)
      : null;

    return { map, normalMap };
  });

  const isGlossy = opts.pattern === 'leather' || opts.pattern === 'baroque_silk' || opts.pattern === 'tyvek';
  return new THREE.MeshPhysicalMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0xffffff,
    roughness: opts.roughness ?? (isGlossy ? 0.52 : 0.86),
    metalness: opts.pattern === 'baroque_silk' ? 0.12 : 0.02,
    sheen: opts.sheen ?? (isGlossy ? 0.25 : 0.55),
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(opts.color).lerp(new THREE.Color(0xffffff), 0.35),
    clearcoat: opts.pattern === 'leather' ? 0.22 : opts.pattern === 'tyvek' ? 0.15 : 0,
    clearcoatRoughness: 0.45,
  });
}

export function createWoodPBRMaterial(opts: {
  baseHex: string;
  grainHex: string;
  plankCount?: number;
  repeatX?: number;
  repeatY?: number;
  roughness?: number;
  weathered?: boolean;
}): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const rx = opts.repeatX ?? 2;
  const ry = opts.repeatY ?? 2;
  const planks = opts.plankCount ?? 6;
  const key = `wood_${opts.baseHex}_${opts.grainHex}_${planks}_${rx}_${ry}_${Boolean(opts.weathered)}_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const rand = seededRand(opts.baseHex.charCodeAt(1) * 97 + planks * 13);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    ctx.fillStyle = opts.baseHex;
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#888888';
    hCtx.fillRect(0, 0, size, size);

    const plankH = size / planks;
    for (let p = 0; p < planks; p++) {
      const py = p * plankH;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(0, py, size, plankH);

      for (let i = 0; i < 32; i++) {
        const gy = py + rand() * plankH;
        ctx.strokeStyle = opts.grainHex;
        ctx.globalAlpha = 0.18 + rand() * 0.22;
        ctx.lineWidth = 1 + rand() * 1.8;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(
          size * 0.33,
          gy + (rand() - 0.5) * 6,
          size * 0.66,
          gy + (rand() - 0.5) * 6,
          size,
          gy
        );
        ctx.stroke();

        hCtx.strokeStyle = rand() > 0.5 ? 'rgba(215,215,215,0.3)' : 'rgba(65,65,65,0.3)';
        hCtx.lineWidth = 1.5;
        hCtx.beginPath();
        hCtx.moveTo(0, gy);
        hCtx.lineTo(size, gy);
        hCtx.stroke();
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = 'rgba(20,10,5,0.58)';
      ctx.fillRect(0, py, size, 2.5);
      hCtx.fillStyle = '#141414';
      hCtx.fillRect(0, py, size, 3);

      if (opts.weathered) {
        for (const nx of [size * 0.08, size * 0.92]) {
          ctx.fillStyle = '#2A221D';
          ctx.beginPath();
          ctx.arc(nx, py + plankH * 0.5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 2.4, rx, ry) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xffffff,
    roughness: opts.roughness ?? (opts.weathered ? 0.88 : 0.72),
    metalness: 0.04,
  });
}

export function createCorrugatedMetalPBRMaterial(opts: {
  baseHex: string;
  rustHex: string;
  repeatX?: number;
  repeatY?: number;
  metalness?: number;
  roughness?: number;
}): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const rx = opts.repeatX ?? 3;
  const ry = opts.repeatY ?? 1;
  const key = `corr_${opts.baseHex}_${opts.rustHex}_${rx}_${ry}_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const rand = seededRand(opts.baseHex.charCodeAt(2) * 31 + 7);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    ctx.fillStyle = opts.baseHex;
    ctx.fillRect(0, 0, size, size);

    const ribs = 16;
    const ribW = size / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = i * ribW;
      const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.28)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.16)');
      grad.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, ribW, size);

      const hGrad = hCtx.createLinearGradient(x, 0, x + ribW, 0);
      hGrad.addColorStop(0, '#222222');
      hGrad.addColorStop(0.5, '#F0F0F0');
      hGrad.addColorStop(1, '#222222');
      hCtx.fillStyle = hGrad;
      hCtx.fillRect(x, 0, ribW, size);
    }

    for (let i = 0; i < 60; i++) {
      const rxPos = rand() * size;
      const ryPos = rand() * size;
      const rw = 8 + rand() * 32;
      const rh = 16 + rand() * 88;
      ctx.fillStyle = opts.rustHex;
      ctx.globalAlpha = 0.22 + rand() * 0.35;
      ctx.fillRect(rxPos, ryPos, rw, rh);
    }
    ctx.globalAlpha = 1;

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 3.4, rx, ry) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(1.0, 1.0),
    color: 0xffffff,
    roughness: opts.roughness ?? 0.68,
    metalness: opts.metalness ?? 0.56,
  });
}

export function createRivetedHullPBRMaterial(opts: {
  creamHex?: string;
  dustHex?: string;
  repeatX?: number;
  repeatY?: number;
}): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const rx = opts.repeatX ?? 4;
  const ry = opts.repeatY ?? 2;
  const creamHex = opts.creamHex ?? '#E4D9C2';
  const dustHex = opts.dustHex ?? 'rgba(170, 118, 72, 0.22)';
  const key = `hull_${creamHex}_${dustHex}_${rx}_${ry}_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    ctx.fillStyle = creamHex;
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    const panels = 4;
    const pSize = size / panels;
    for (let i = 0; i < panels; i++) {
      const pos = i * pSize;
      ctx.fillStyle = 'rgba(70,58,45,0.22)';
      ctx.fillRect(pos, 0, 2, size);
      ctx.fillRect(0, pos, size, 2);
      hCtx.fillStyle = '#303030';
      hCtx.fillRect(pos, 0, 2, size);
      hCtx.fillRect(0, pos, size, 2);

      for (let rY = 12; rY < size; rY += 24) {
        ctx.fillStyle = 'rgba(90,78,66,0.34)';
        ctx.beginPath();
        ctx.arc(pos + 7, rY, 2, 0, Math.PI * 2);
        ctx.fill();
        hCtx.fillStyle = '#EFEFEF';
        hCtx.beginPath();
        hCtx.arc(pos + 7, rY, 2.2, 0, Math.PI * 2);
        hCtx.fill();
      }
    }

    const dustGrad = ctx.createLinearGradient(0, size * 0.65, 0, size);
    dustGrad.addColorStop(0, 'rgba(170, 118, 72, 0)');
    dustGrad.addColorStop(1, dustHex);
    ctx.fillStyle = dustGrad;
    ctx.fillRect(0, size * 0.65, size, size * 0.35);

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 2.0, rx, ry) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.22,
  });
}

export function createLinoleumPBRMaterial(): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const key = `linoleum_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const rand = seededRand(1986);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    ctx.fillStyle = '#6B6254';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#888888';
    hCtx.fillRect(0, 0, size, size);

    const tiles = 4;
    const tileS = size / tiles;
    for (let ty = 0; ty < tiles; ty++) {
      for (let tx = 0; tx < tiles; tx++) {
        const alt = (tx + ty) % 2 === 0;
        ctx.fillStyle = alt ? '#716757' : '#5E5649';
        ctx.fillRect(tx * tileS, ty * tileS, tileS, tileS);
        ctx.strokeStyle = 'rgba(28,24,20,0.52)';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx * tileS, ty * tileS, tileS, tileS);

        hCtx.strokeStyle = '#2A2A2A';
        hCtx.lineWidth = 2.5;
        hCtx.strokeRect(tx * tileS, ty * tileS, tileS, tileS);
      }
    }

    for (let i = 0; i < size * 4; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(235,220,190,0.16)' : 'rgba(35,28,22,0.18)';
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 3);
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 6);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 1.8, 3, 6) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.5, 0.5),
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });
}

export function createSandstonePBRMaterial(opts?: {
  baseHex?: string;
  repeatX?: number;
  repeatY?: number;
}): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const rx = opts?.repeatX ?? 2;
  const ry = opts?.repeatY ?? 2;
  const key = `sandstone_${opts?.baseHex ?? 'std'}_${rx}_${ry}_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const rand = seededRand(505);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    const bands = ['#9E4E2E', '#B5623A', '#883F26', '#C27848', '#7D3B23', '#AB5935'];
    let y = 0;
    while (y < size) {
      const bh = 10 + rand() * 28;
      ctx.fillStyle = bands[Math.floor(rand() * bands.length)];
      ctx.fillRect(0, y, size, bh);

      const hv = Math.round(70 + rand() * 130);
      hCtx.fillStyle = rgbStr(hv, hv, hv);
      hCtx.fillRect(0, y, size, bh);

      ctx.fillStyle = 'rgba(42,18,10,0.35)';
      ctx.fillRect(0, y, size, 2);
      hCtx.fillStyle = '#202020';
      hCtx.fillRect(0, y, size, 2);
      y += bh;
    }

    for (let i = 0; i < size * 6; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,180,0.08)' : 'rgba(40,18,10,0.12)';
      ctx.fillRect(gx, gy, 3, 2);
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 2.8, rx, ry) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.95, 0.95),
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.03,
  });
}

export function createDesertGroundPBRMaterial(opts: {
  baseHex: string;
  grainHex: string;
  pebbleHex: string;
  repeat?: number;
}): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const rep = opts.repeat ?? 16;
  const key = `ground_${opts.baseHex}_${opts.grainHex}_${opts.pebbleHex}_${rep}_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const rand = seededRand(991);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    ctx.fillStyle = opts.baseHex;
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 12) {
      ctx.strokeStyle = opts.grainHex;
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + 5, size * 0.7, y - 5, size, y);
      ctx.stroke();

      hCtx.strokeStyle = 'rgba(200,200,200,0.35)';
      hCtx.lineWidth = 5;
      hCtx.beginPath();
      hCtx.moveTo(0, y);
      hCtx.bezierCurveTo(size * 0.3, y + 5, size * 0.7, y - 5, size, y);
      hCtx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < size * 4; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const pr = 1 + rand() * 2.5;
      ctx.fillStyle = rand() > 0.4 ? opts.pebbleHex : opts.grainHex;
      ctx.globalAlpha = 0.25 + rand() * 0.3;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      hCtx.fillStyle = rand() > 0.5 ? '#D8D8D8' : '#404040';
      hCtx.beginPath();
      hCtx.arc(px, py, pr, 0, Math.PI * 2);
      hCtx.fill();
    }
    ctx.globalAlpha = 1;

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rep, rep);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 2.2, rep, rep) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.03,
  });
}

export function createAsphaltPBRMaterial(opts?: {
  baseHex?: string;
  cracked?: boolean;
  repeat?: number;
}): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const rep = opts?.repeat ?? 14;
  const baseHex = opts?.baseHex ?? '#3A3E44';
  const cracked = opts?.cracked ?? true;
  const key = `asphalt_${baseHex}_${cracked}_${rep}_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const rand = seededRand(404);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#828282';
    hCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < size * 8; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.8 + rand() * 1.8;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(220,224,230,0.12)' : 'rgba(14,16,20,0.22)';
      ctx.fillRect(x, y, r, r);
      hCtx.fillStyle = rand() > 0.5 ? '#B8B8B8' : '#4C4C4C';
      hCtx.fillRect(x, y, r, r);
    }

    if (cracked) {
      ctx.strokeStyle = 'rgba(16,18,22,0.65)';
      hCtx.strokeStyle = '#181818';
      ctx.lineWidth = 1.5;
      hCtx.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        let cx = rand() * size;
        let cy = rand() * size;
        ctx.beginPath();
        hCtx.beginPath();
        ctx.moveTo(cx, cy);
        hCtx.moveTo(cx, cy);
        for (let seg = 0; seg < 6; seg++) {
          cx += (rand() - 0.5) * (size * 0.25);
          cy += (rand() - 0.5) * (size * 0.25);
          ctx.lineTo(cx, cy);
          hCtx.lineTo(cx, cy);
        }
        ctx.stroke();
        hCtx.stroke();
      }
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rep, rep);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 2.0, rep, rep) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: 0xffffff,
    roughness: 0.91,
    metalness: 0.04,
  });
}

export function createAdobeStuccoPBRMaterial(opts?: {
  baseHex?: string;
  repeatX?: number;
  repeatY?: number;
}): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = budget.texSize;
  const rx = opts?.repeatX ?? 3;
  const ry = opts?.repeatY ?? 2;
  const baseHex = opts?.baseHex ?? '#C99771';
  const key = `adobe_${baseHex}_${rx}_${ry}_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const rand = seededRand(712);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < size * 5; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 3 + rand() * 10;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,235,210,0.08)' : 'rgba(80,45,25,0.09)';
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
      hCtx.fillStyle = rand() > 0.5 ? 'rgba(180,180,180,0.22)' : 'rgba(90,90,90,0.22)';
      hCtx.beginPath();
      hCtx.arc(x, y, rad, 0, Math.PI * 2);
      hCtx.fill();
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 1.9, rx, ry) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02,
  });
}

export function createBrushedSteelPBRMaterial(opts?: {
  color?: number;
  roughness?: number;
  metalness?: number;
  repeatX?: number;
  repeatY?: number;
}): THREE.MeshStandardMaterial {
  const budget = getProceduralDetailBudget();
  const size = Math.min(budget.texSize, 256);
  const rx = opts?.repeatX ?? 2;
  const ry = opts?.repeatY ?? 2;
  const key = `steel_${rx}_${ry}_${size}_${budget.useNormalMaps}`;

  const pair = getOrBuildCachedPair(key, () => {
    const rand = seededRand(314);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const h = document.createElement('canvas');
    h.width = size;
    h.height = size;
    const hCtx = h.getContext('2d')!;

    ctx.fillStyle = '#B4BCC2';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < size * 2; i++) {
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(40,48,54,0.12)';
      ctx.fillRect(0, y, size, 1.2);
      hCtx.fillStyle = rand() > 0.5 ? 'rgba(215,215,215,0.35)' : 'rgba(60,60,60,0.35)';
      hCtx.fillRect(0, y, size, 1.2);
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.anisotropy = budget.anisotropy;
    const normalMap = budget.useNormalMaps ? heightCanvasToNormalTexture(h, 1.4, rx, ry) : null;
    return { map, normalMap };
  });

  return new THREE.MeshStandardMaterial({
    map: pair.map,
    ...(pair.normalMap ? { normalMap: pair.normalMap } : {}),
    normalScale: new THREE.Vector2(0.35, 0.35),
    color: opts?.color ?? 0xffffff,
    roughness: opts?.roughness ?? 0.32,
    metalness: opts?.metalness ?? 0.78,
  });
}
