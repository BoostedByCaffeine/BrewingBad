import * as THREE from 'three/webgpu';

/**
 * Dark transparent floor/counter/asphalt decal quads previously caused shadow-acne
 * black blotches inside the RV, outside on the lots, and on the Title Screen.
 * Surface patina and wear now live cleanly inside ProceduralPBRFactory albedo/roughness maps.
 * These builders remain as zero-draw-call clean stubs to keep stage & interior composition intact.
 */
export function createRVStorytellingDecals(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'RVStorytellingDecals';
  return group;
}

export function createStageLotDecals(stageId: number): THREE.Group {
  const group = new THREE.Group();
  group.name = `Stage${stageId}WearDecals`;
  return group;
}
