import * as THREE from 'three/webgpu';
import { getProceduralDetailBudget } from '../../../core/ProceduralPBRFactory';

export type DetailTier = 'low' | 'medium' | 'high';

export function getEnvDetailTier(): DetailTier {
  const preset = getProceduralDetailBudget().preset;
  if (preset === 'LOW') return 'low';
  if (preset === 'MEDIUM') return 'medium';
  return 'high'; // HIGH and ULTRA push maximum sculpted detail
}

export function isLiveAmbientFxEnabled(): boolean {
  const preset = getProceduralDetailBudget().preset;
  return preset === 'HIGH' || preset === 'ULTRA';
}

export function createSeededRng(seedInit: number): () => number {
  let s = Math.floor(Math.abs(seedInit)) % 2147483647;
  if (s <= 0) s = 1234567;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Pure three/webgpu geometry merger (avoids importing three/examples/jsm which mixes 'three').
 * Normalizes every input geometry to non-indexed with guaranteed position, normal, and uv attributes.
 * Automatically disposes the input array geometries after merging when disposeInputs is true.
 */
export function mergeStaticGeometries(
  geometries: THREE.BufferGeometry[],
  disposeInputs = true
): THREE.BufferGeometry {
  if (geometries.length === 0) {
    return new THREE.BufferGeometry();
  }

  const normalized: THREE.BufferGeometry[] = [];
  let totalVerts = 0;

  for (const raw of geometries) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const pos = g.attributes.position;
    if (!pos) {
      g.dispose();
      continue;
    }
    if (!g.attributes.uv) {
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = pos.getX(i) * 0.5 + 0.5;
        uvs[i * 2 + 1] = pos.getY(i) * 0.5 + 0.5;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    totalVerts += pos.count;
    normalized.push(g);
    if (disposeInputs) {
      raw.dispose();
    }
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of normalized) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const idx3 = (offset + i) * 3;
      const idx2 = (offset + i) * 2;
      positions[idx3] = pos.getX(i);
      positions[idx3 + 1] = pos.getY(i);
      positions[idx3 + 2] = pos.getZ(i);

      normals[idx3] = norm.getX(i);
      normals[idx3 + 1] = norm.getY(i);
      normals[idx3 + 2] = norm.getZ(i);

      uvs[idx2] = uv.getX(i);
      uvs[idx2 + 1] = uv.getY(i);
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Helper to transform a geometry in-place cleanly.
 */
export function placeGeo(
  geo: THREE.BufferGeometry,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.BufferGeometry {
  if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  if (tx !== 0 || ty !== 0 || tz !== 0) geo.translate(tx, ty, tz);
  return geo;
}
