export interface RVPlayerPose {
  x: number;
  y: number;
  z: number;
  yaw: number;   // radians around Y (0 = looking toward -Z front cab, -PI/2 = looking toward +X serving window)
  pitch: number; // radians up/down
}

export type RVCameraPresetId =
  | 'bench'
  | 'grinder'
  | 'bunsen'
  | 'milk'
  | 'pipette'
  | 'edibles'
  | 'window'
  | 'cab_peek';

export const RV_PLAYER_EYE_HEIGHT = 1.72;

export const RV_WALK_LIMITS = {
  minX: -0.88,
  maxX: 0.88,
  minZ: -0.64,
  maxZ: 2.42,
  // Right serving counter occupies x > 0.36 when z < 0.54
  rightCounterMaxX: 0.36,
  rightCounterMaxZ: 0.54,
  // Rear clandestine lab aisle: left steel shelving (x < -0.5) & right fridge/bunk (x > 0.44)
  rearAisleStartZ: 0.58,
  rearAisleMinX: -0.5,
  rearAisleMaxX: 0.44,
};

/**
 * Clamps player foot coordinates (x, z) inside the walkable RV cabin floor without clipping
 * into exterior walls, front lab workbench, right serving counter, or rear lab shelves/bunk.
 */
export function clampRVPlayerPosition(x: number, z: number): { x: number; z: number } {
  let cx = Math.max(RV_WALK_LIMITS.minX, Math.min(RV_WALK_LIMITS.maxX, x));
  let cz = Math.max(RV_WALK_LIMITS.minZ, Math.min(RV_WALK_LIMITS.maxZ, z));

  // Resolve right-counter L-cutout by pushing out along the shorter penetration axis
  if (cx > RV_WALK_LIMITS.rightCounterMaxX && cz < RV_WALK_LIMITS.rightCounterMaxZ) {
    const penX = cx - RV_WALK_LIMITS.rightCounterMaxX;
    const penZ = RV_WALK_LIMITS.rightCounterMaxZ - cz;
    if (penX <= penZ) {
      cx = RV_WALK_LIMITS.rightCounterMaxX;
    } else {
      cz = RV_WALK_LIMITS.rightCounterMaxZ;
    }
  }

  // Keep player centered in the rear clandestine lab walkway between shelves & bunk
  if (cz > RV_WALK_LIMITS.rearAisleStartZ) {
    cx = Math.max(RV_WALK_LIMITS.rearAisleMinX, Math.min(RV_WALK_LIMITS.rearAisleMaxX, cx));
  }

  return { x: cx, z: cz };
}

/**
 * Helper converting a look-at target relative to an eye position into Euler YXZ (yaw, pitch).
 */
export function computeYawPitchToTarget(
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number
): { yaw: number; pitch: number } {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dz = toZ - fromZ;
  const horiz = Math.sqrt(dx * dx + dz * dz) || 1e-5;
  // Standard Three.js YXZ camera: forward at yaw=0 is (0, 0, -1)
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.max(-1.05, Math.min(1.05, Math.atan2(dy, horiz)));
  return { yaw, pitch };
}

function makePreset(
  x: number,
  y: number,
  z: number,
  lookX: number,
  lookY: number,
  lookZ: number
): RVPlayerPose {
  const { yaw, pitch } = computeYawPitchToTarget(x, y, z, lookX, lookY, lookZ);
  return { x, y, z, yaw, pitch };
}

export const RV_CAMERA_PRESETS: Record<RVCameraPresetId, RVPlayerPose> = {
  bench: makePreset(-0.48, RV_PLAYER_EYE_HEIGHT, 0.56, 0.62, 1.38, -0.78),
  grinder: makePreset(-0.56, RV_PLAYER_EYE_HEIGHT, -0.26, -0.78, 1.34, -1.32),
  bunsen: makePreset(-0.24, RV_PLAYER_EYE_HEIGHT, -0.34, -0.2, 1.38, -1.32),
  milk: makePreset(0.14, RV_PLAYER_EYE_HEIGHT, -0.28, 0.36, 1.35, -1.32),
  pipette: makePreset(0.24, RV_PLAYER_EYE_HEIGHT, -0.18, 0.84, 1.32, -1.04),
  edibles: makePreset(0.12, RV_PLAYER_EYE_HEIGHT, 0.08, 0.92, 1.3, -0.48),
  window: makePreset(0.06, RV_PLAYER_EYE_HEIGHT, 0.16, 2.2, 1.46, -0.18),
  cab_peek: makePreset(-0.54, 1.74, -2.38, 0.9, 1.58, -7.2),
};
