import * as THREE from 'three/webgpu';
import { getProceduralDetailBudget } from '../core/ProceduralPBRFactory';

type DecalKind =
  | 'coffee_rings'
  | 'coffee_grounds'
  | 'bunsen_scorch'
  | 'spice_speckles'
  | 'boot_scuffs'
  | 'hatch_scratches'
  | 'tire_skids'
  | 'asphalt_tar';

const decalTexCache = new Map<DecalKind, THREE.CanvasTexture>();

function seededRand(seedInit: number): () => number {
  let s = seedInit % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getDecalTexture(kind: DecalKind): THREE.CanvasTexture {
  const existing = decalTexCache.get(kind);
  if (existing) return existing;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const rand = seededRand(kind.charCodeAt(0) * 97 + kind.charCodeAt(3) * 31);

  if (kind === 'coffee_rings') {
    const rings: [number, number, number, number][] = [
      [112, 120, 44, 0.36],
      [158, 138, 38, 0.28],
      [96, 166, 30, 0.22],
    ];
    for (const [cx, cy, rad, alpha] of rings) {
      ctx.strokeStyle = `rgba(68, 36, 18, ${alpha})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0.1, Math.PI * 1.92);
      ctx.stroke();

      ctx.strokeStyle = `rgba(92, 52, 26, ${alpha * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx + 2, cy - 1, rad - 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = `rgba(62, 32, 16, ${0.14 + rand() * 0.2})`;
      ctx.beginPath();
      ctx.arc(40 + rand() * 176, 40 + rand() * 176, 2 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'coffee_grounds') {
    for (let i = 0; i < 240; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 102;
      const x = 128 + Math.cos(ang) * dist;
      const y = 128 + Math.sin(ang) * dist;
      const r = 1.2 + rand() * 2.8;
      ctx.fillStyle = rand() > 0.35 ? 'rgba(54, 30, 16, 0.68)' : 'rgba(88, 52, 28, 0.56)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'bunsen_scorch') {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 112);
    grad.addColorStop(0.0, 'rgba(26, 22, 20, 0.52)');
    grad.addColorStop(0.45, 'rgba(66, 48, 34, 0.32)');
    grad.addColorStop(0.78, 'rgba(110, 74, 38, 0.14)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else if (kind === 'spice_speckles') {
    for (let i = 0; i < 110; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 98;
      const x = 128 + Math.cos(ang) * dist;
      const y = 128 + Math.sin(ang) * dist;
      const isBlue = i % 5 === 0;
      ctx.fillStyle = isBlue ? 'rgba(0, 212, 245, 0.52)' : 'rgba(194, 52, 20, 0.58)';
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + rand() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'boot_scuffs') {
    ctx.strokeStyle = 'rgba(32, 24, 18, 0.24)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 28; i++) {
      ctx.lineWidth = 4 + rand() * 9;
      const x = 32 + rand() * 192;
      const y = 32 + rand() * 192;
      const ang = (rand() - 0.5) * 1.1;
      const len = 18 + rand() * 44;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    const dust = ctx.createRadialGradient(128, 128, 16, 128, 128, 118);
    dust.addColorStop(0, 'rgba(164, 124, 82, 0.22)');
    dust.addColorStop(1, 'rgba(164, 124, 82, 0)');
    ctx.fillStyle = dust;
    ctx.fillRect(0, 0, size, size);
  } else if (kind === 'hatch_scratches') {
    ctx.strokeStyle = 'rgba(196, 174, 134, 0.34)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const ang = rand() * Math.PI * 2;
      const r1 = 68 + rand() * 26;
      const r2 = r1 + 14 + rand() * 18;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang) * r1, 128 + Math.sin(ang) * r1);
      ctx.lineTo(128 + Math.cos(ang + 0.14) * r2, 128 + Math.sin(ang + 0.14) * r2);
      ctx.stroke();
    }
  } else if (kind === 'tire_skids') {
    ctx.fillStyle = 'rgba(14, 14, 16, 0.44)';
    for (const laneX of [68, 188]) {
      for (let y = 14; y < 242; y += 6) {
        const taper = Math.sin(((y - 14) / 228) * Math.PI);
        ctx.globalAlpha = 0.12 + taper * 0.36;
        ctx.fillRect(laneX - 18, y, 36, 4.2);
      }
    }
    ctx.globalAlpha = 1;
  } else if (kind === 'asphalt_tar') {
    ctx.strokeStyle = 'rgba(12, 13, 16, 0.62)';
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      ctx.lineWidth = 4 + rand() * 5;
      let px = 28 + rand() * 200;
      let py = 24 + rand() * 40;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let s = 0; s < 6; s++) {
        px += (rand() - 0.5) * 44;
        py += 30 + rand() * 18;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { sharedCachedTexture: true };
  tex.needsUpdate = true;
  decalTexCache.set(kind, tex);
  return tex;
}

function makeDecalQuad(
  kind: DecalKind,
  width: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  opacity = 0.82,
  roughness = 0.72
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    map: getDecalTexture(kind),
    transparent: true,
    opacity,
    roughness,
    metalness: kind === 'asphalt_tar' ? 0.14 : 0.04,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = rotY;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Storytelling bench & linoleum decals inside the 1986 Bounder RV lab:
 * espresso rings, scattered grounds, Bunsen heat tarnish, spice speckles, boot scuffs & hatch scratches.
 */
export function createRVStorytellingDecals(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'RVStorytellingDecals';

  const topY = 1.19;
  // Counter decals
  group.add(
    makeDecalQuad('coffee_grounds', 0.34, 0.34, -0.66, topY, -1.24, 0.35, 0.78, 0.92),
    makeDecalQuad('bunsen_scorch', 0.36, 0.36, -0.2, topY, -1.32, 0.1, 0.65, 0.55),
    makeDecalQuad('coffee_rings', 0.3, 0.3, 0.74, topY, -0.72, 0.6, 0.72, 0.42),
    makeDecalQuad('coffee_rings', 0.28, 0.28, 1.02, topY, -0.1, -0.4, 0.55, 0.42),
    makeDecalQuad('spice_speckles', 0.32, 0.44, 0.86, topY, -1.04, 0.15, 0.74, 0.88)
  );

  // Linoleum floor boot-scuff track & floorboard contraband hatch scratches (Y = 0.514)
  const floorY = 0.514;
  const scuff1 = makeDecalQuad('boot_scuffs', 1.15, 0.85, -0.15, floorY, -0.45, 0.25, 0.64, 0.86);
  scuff1.userData.lodTier = 'medium';
  const scuff2 = makeDecalQuad('boot_scuffs', 0.88, 0.96, 0.18, floorY, 0.18, -0.5, 0.56, 0.86);
  scuff2.userData.lodTier = 'medium';
  const hatchWear = makeDecalQuad('hatch_scratches', 0.62, 0.52, 0.68, floorY + 0.001, -0.58, 0, 0.72, 0.74);
  hatchWear.userData.lodTier = 'medium';
  group.add(scuff1, scuff2, hatchWear);

  return group;
}

/**
 * Exterior lot decals per stage: tire skid arcs into boss/DEA bays & cracked tar seams.
 */
export function createStageLotDecals(stageId: number): THREE.Group {
  const group = new THREE.Group();
  group.name = `Stage${stageId}WearDecals`;
  const budget = getProceduralDetailBudget();
  if (budget.preset === 'LOW') return group;

  const y = 0.018;
  if (stageId === 1) {
    // Grounded desert RV apron tire marks leading off highway pull-off
    group.add(makeDecalQuad('tire_skids', 2.4, 5.2, 0.0, y, 4.6, 0.08, 0.38, 0.96));
    group.add(makeDecalQuad('tire_skids', 2.2, 4.8, 3.6, y, -3.4, -0.65, 0.32, 0.96));
  } else if (stageId === 2) {
    // Lowrider peel-out skid arc & salvage yard grease/tar seams
    group.add(makeDecalQuad('tire_skids', 2.2, 5.2, 5.4, y, -2.0, -0.62, 0.58, 0.85));
    group.add(makeDecalQuad('tire_skids', 2.2, 4.8, 6.2, y, 5.4, -2.38, 0.45, 0.85));
    group.add(makeDecalQuad('asphalt_tar', 4.2, 4.2, 9.2, y, -0.8, 0.4, 0.52, 0.45));
  } else if (stageId === 3) {
    // South Valley dusk asphalt tar patches & patron stall tire marks
    group.add(makeDecalQuad('asphalt_tar', 4.6, 4.6, 5.2, y, 0.6, 0.25, 0.62, 0.42));
    group.add(makeDecalQuad('asphalt_tar', 4.2, 4.2, 7.6, y, -5.2, -0.7, 0.55, 0.42));
    group.add(makeDecalQuad('tire_skids', 2.2, 4.8, 7.2, y, -3.5, Math.PI / 2, 0.48, 0.78));
  } else {
    // Superstore night lot tire arcs leading to Twins Sedan & DEA bay + tar cracks
    group.add(makeDecalQuad('tire_skids', 2.1, 4.8, 9.6, y, 3.4, -2.25, 0.58, 0.76));
    group.add(makeDecalQuad('tire_skids', 2.2, 4.6, 6.6, y, -3.2, -0.58, 0.5, 0.76));
    group.add(makeDecalQuad('asphalt_tar', 5.0, 5.0, 6.2, y, 1.4, 0.9, 0.6, 0.36));
    group.add(makeDecalQuad('asphalt_tar', 4.8, 4.8, 15.8, y, -0.4, -0.35, 0.55, 0.36));
  }

  return group;
}
