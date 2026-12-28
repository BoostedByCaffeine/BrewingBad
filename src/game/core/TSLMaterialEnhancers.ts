import * as THREE from 'three/webgpu';
import {
  abs,
  clamp,
  color,
  dot,
  float,
  mix,
  normalView,
  normalWorld,
  positionLocal,
  positionViewDirection,
  pow,
  sin,
  time,
  uniform,
  vec3,
} from 'three/tsl';
import { getProceduralDetailBudget } from './ProceduralPBRFactory';

// Shared zero-GC sun direction uniform updated once per frame from WorldComposer.getSunLight()
export const globalSunDirUniform = uniform(new THREE.Vector3(0.58, 0.71, 0.39).normalize());
const _sunTmp = new THREE.Vector3();

export function syncGlobalSunDirection(sunPosition: THREE.Vector3): void {
  _sunTmp.copy(sunPosition);
  if (_sunTmp.lengthSq() > 1e-6) {
    _sunTmp.normalize();
    (globalSunDirUniform.value as THREE.Vector3).copy(_sunTmp);
  }
}

export interface SubsurfaceMaterialOptions {
  color?: number;
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  normalScale?: THREE.Vector2;
  roughness?: number;
  roughnessMap?: THREE.Texture | null;
  aoMap?: THREE.Texture | null;
  aoMapIntensity?: number;
  metalness?: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: THREE.Color;
  sssTintHex: number;
  sssStrength?: number;
}

/**
 * Builds a physically based material with lightweight TSL wrap-diffuse + backlit subsurface
 * scattering (SSS) on HIGH/ULTRA (skin/ears, milk carton, ceramic cup, saguaro cactus flesh).
 * Falls back cleanly to standard MeshPhysicalMaterial on LOW/MEDIUM for maximum FPS.
 */
export function createSubsurfacePhysicalMaterial(
  opts: SubsurfaceMaterialOptions
): THREE.MeshPhysicalMaterial | THREE.MeshPhysicalNodeMaterial {
  const budget = getProceduralDetailBudget();
  const baseParams: THREE.MeshPhysicalMaterialParameters = {
    color: opts.color ?? 0xffffff,
    ...(opts.map ? { map: opts.map } : {}),
    ...(opts.normalMap ? { normalMap: opts.normalMap } : {}),
    ...(opts.normalScale ? { normalScale: opts.normalScale } : {}),
    roughness: opts.roughnessMap ? 1.0 : (opts.roughness ?? 0.65),
    ...(opts.roughnessMap ? { roughnessMap: opts.roughnessMap } : {}),
    ...(opts.aoMap ? { aoMap: opts.aoMap, aoMapIntensity: opts.aoMapIntensity ?? 0.75 } : {}),
    metalness: opts.metalness ?? 0.02,
    sheen: opts.sheen ?? 0.18,
    sheenRoughness: opts.sheenRoughness ?? 0.76,
    sheenColor: opts.sheenColor ?? new THREE.Color(opts.sssTintHex),
  };

  if (budget.preset === 'LOW' || budget.preset === 'MEDIUM') {
    return new THREE.MeshPhysicalMaterial(baseParams);
  }

  const mat = new THREE.MeshPhysicalNodeMaterial(baseParams);
  const strength = opts.sssStrength ?? 0.18;

  // Lightweight wrap-diffuse + grazing Fresnel rim warmth (kept strictly below bloom threshold 0.18!)
  const ndlWrap = clamp(dot(normalWorld, globalSunDirUniform).mul(0.55).add(0.45), 0.0, 1.0);
  const ndv = abs(dot(normalView, positionViewDirection));
  const rimScatter = pow(clamp(float(1.0).sub(ndv), 0.0, 1.0), 2.4);
  const sssFactor = ndlWrap.mul(rimScatter.mul(0.68).add(0.32)).mul(float(strength * 0.52));

  mat.emissiveNode = color(opts.sssTintHex).mul(sssFactor);
  return mat;
}

export interface LabGlassOptions {
  tintHex?: number;
  edgeTintHex?: number;
  baseOpacity?: number;
  fresnelOpacity?: number;
  roughness?: number;
  ior?: number;
  thickness?: number;
  transmissionOnUltra?: boolean;
  doubleSided?: boolean;
}

/**
 * Optical borosilicate glass material using Schlick Fresnel grazing-angle rim boost,
 * subtle teal-green borosilicate edge tint, ior 1.47, and real transmission on ULTRA.
 */
export function createLabGlassMaterial(
  opts: LabGlassOptions = {}
): THREE.MeshPhysicalNodeMaterial {
  const budget = getProceduralDetailBudget();
  const useTransmission = Boolean(opts.transmissionOnUltra) && budget.preset === 'ULTRA';

  const baseTint = opts.tintHex ?? 0xeaf8fc;
  const edgeTint = opts.edgeTintHex ?? 0xb8ebe3;
  const baseAlpha = opts.baseOpacity ?? 0.18;
  const edgeAlpha = opts.fresnelOpacity ?? 0.72;

  const mat = new THREE.MeshPhysicalNodeMaterial({
    color: baseTint,
    roughness: opts.roughness ?? 0.06,
    metalness: 0.02,
    ior: opts.ior ?? 1.47,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: !useTransmission,
    depthWrite: useTransmission,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    ...(useTransmission
      ? {
          transmission: 0.82,
          thickness: opts.thickness ?? 0.06,
          attenuationColor: new THREE.Color(edgeTint),
          attenuationDistance: 0.42,
        }
      : {}),
  });

  if (!useTransmission) {
    const ndv = abs(dot(normalView, positionViewDirection));
    const fresnel = pow(clamp(float(1.0).sub(ndv), 0.0, 1.0), 3.0);
    mat.colorNode = mix(color(baseTint), color(edgeTint), fresnel.mul(0.75));
    mat.opacityNode = mix(float(baseAlpha), float(edgeAlpha), fresnel);
  }

  return mat;
}

/**
 * Lightweight TSL height-weighted wind vertex sway for desert Yucca rosettes & courtyard palms (HIGH/ULTRA).
 */
export function createWindSwayFloraMaterial(opts: {
  color: number;
  roughness?: number;
  swayAmp?: number;
  swayFreq?: number;
  heightScale?: number;
}): THREE.MeshStandardMaterial | THREE.MeshStandardNodeMaterial {
  const budget = getProceduralDetailBudget();
  if (budget.preset === 'LOW' || budget.preset === 'MEDIUM') {
    return new THREE.MeshStandardMaterial({
      color: opts.color,
      roughness: opts.roughness ?? 0.84,
      metalness: 0.02,
    });
  }

  const mat = new THREE.MeshStandardNodeMaterial({
    color: opts.color,
    roughness: opts.roughness ?? 0.84,
    metalness: 0.02,
  });

  const amp = opts.swayAmp ?? 0.045;
  const freq = opts.swayFreq ?? 1.65;
  const hNorm = clamp(positionLocal.y.div(float(opts.heightScale ?? 1.0)), 0.0, 1.5);
  const weight = hNorm.mul(hNorm);
  const gustX = sin(time.mul(freq).add(positionLocal.x.mul(2.1)).add(positionLocal.z.mul(1.7))).mul(amp).mul(weight);
  const gustZ = sin(time.mul(freq * 0.78).add(positionLocal.z.mul(2.4)).add(1.3)).mul(amp * 0.65).mul(weight);

  mat.positionNode = positionLocal.add(vec3(gustX, float(0.0), gustZ));
  return mat;
}
