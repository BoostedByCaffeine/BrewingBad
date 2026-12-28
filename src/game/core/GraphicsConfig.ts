import type { GraphicsPreset } from '../types';

export interface GraphicsPresetConfig {
  preset: GraphicsPreset;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  useRenderPipeline: boolean;
  bloomStrength: number;
  bloomRadius: number;
  particleCount: number;
  clutterScale: number;
  textureSize: number;
  meshDetailScale: number;
  label: string;
  description: string;
}

export const GRAPHICS_PRESETS: Record<GraphicsPreset, GraphicsPresetConfig> = {
  LOW: {
    preset: 'LOW',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 0,
    useRenderPipeline: false,
    bloomStrength: 0,
    bloomRadius: 0,
    particleCount: 40,
    clutterScale: 0.6,
    textureSize: 128,
    meshDetailScale: 0.6,
    label: 'Low',
    description: 'Fastest performance (direct render, contact shadows, 60% midground, opaque HUD)',
  },
  MEDIUM: {
    preset: 'MEDIUM',
    maxPixelRatio: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    useRenderPipeline: true,
    bloomStrength: 0.36,
    bloomRadius: 0.4,
    particleCount: 160,
    clutterScale: 0.78,
    textureSize: 256,
    meshDetailScale: 0.78,
    label: 'Medium',
    description: 'Balanced desktop WebGPU (1024px PCF shadows, Color Grade, FXAA, 160 particles)',
  },
  HIGH: {
    preset: 'HIGH',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    useRenderPipeline: true,
    bloomStrength: 0.48,
    bloomRadius: 0.52,
    particleCount: 600,
    clutterScale: 1.0,
    textureSize: 512,
    meshDetailScale: 1.0,
    label: 'High',
    description: 'Default Desktop WebGPU (3-Cascade CSM, GTAO, SSR, AgX, SMAA, Volumetrics)',
  },
  ULTRA: {
    preset: 'ULTRA',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    useRenderPipeline: true,
    bloomStrength: 0.56,
    bloomRadius: 0.62,
    particleCount: 1400,
    clutterScale: 1.0,
    textureSize: 512,
    meshDetailScale: 1.0,
    label: 'Ultra',
    description: 'Dedicated Desktop GPU (2048px CSM, SSGI, Full SSR, Transmissive Glass, SMAA)',
  },
};

export class FPSMonitor {
  private frames = 0;
  private accum = 0;
  private fps = 60;

  // Rolling 5-second low-FPS watchdog (< 28 FPS sustained)
  private lowFpsAccumSec = 0;
  private lowFpsWarning = false;
  private watchdogDismissed = false;

  // Rolling 2-second dynamic resolution scaler (0.72..1.00 in 0.05 steps, 2.5s hysteresis)
  private dynFrames = 0;
  private dynAccum = 0;
  private dynCooldown = 0;
  private dynamicResScale = 1.0;

  sample(dt: number, canDowngrade: boolean): number {
    this.frames += 1;
    this.accum += dt;
    if (this.accum >= 0.5) {
      this.fps = Math.round(this.frames / this.accum);
      if (canDowngrade && !this.watchdogDismissed) {
        if (this.fps < 28) {
          this.lowFpsAccumSec += this.accum;
          if (this.lowFpsAccumSec >= 5.0) {
            this.lowFpsWarning = true;
          }
        } else {
          this.lowFpsAccumSec = Math.max(0, this.lowFpsAccumSec - this.accum * 0.5);
        }
      } else {
        this.lowFpsAccumSec = 0;
        this.lowFpsWarning = false;
      }
      this.frames = 0;
      this.accum = 0;
    }
    return this.fps;
  }

  getFps(): number {
    return this.fps;
  }

  isLowFpsWarning(): boolean {
    return this.lowFpsWarning;
  }

  dismissWarning(): void {
    this.lowFpsWarning = false;
    this.watchdogDismissed = true;
    this.lowFpsAccumSec = 0;
  }

  resetWatchdog(): void {
    this.lowFpsWarning = false;
    this.lowFpsAccumSec = 0;
  }

  /**
   * 2-second rolling dynamic resolution controller with 2.5s hysteresis cooldown.
   * Steps down -0.05 if rolling FPS < 44; steps up +0.05 if rolling FPS > 57 (range 0.72..1.00).
   */
  updateDynamicResolution(dt: number, enabled: boolean, activeGameplay: boolean): number {
    if (!enabled) {
      this.dynamicResScale = 1.0;
      this.dynFrames = 0;
      this.dynAccum = 0;
      this.dynCooldown = 0;
      return 1.0;
    }
    if (!activeGameplay) {
      this.dynFrames = 0;
      this.dynAccum = 0;
      return this.dynamicResScale;
    }

    if (this.dynCooldown > 0) {
      this.dynCooldown = Math.max(0, this.dynCooldown - dt);
    }

    this.dynFrames += 1;
    this.dynAccum += dt;
    if (this.dynAccum >= 2.0) {
      const rollingFps = this.dynFrames / this.dynAccum;
      this.dynFrames = 0;
      this.dynAccum = 0;

      if (this.dynCooldown <= 0) {
        if (rollingFps < 44 && this.dynamicResScale > 0.72) {
          this.dynamicResScale = Math.max(0.72, Math.round((this.dynamicResScale - 0.05) * 100) / 100);
          this.dynCooldown = 2.5;
        } else if (rollingFps > 57 && this.dynamicResScale < 1.0) {
          this.dynamicResScale = Math.min(1.0, Math.round((this.dynamicResScale + 0.05) * 100) / 100);
          this.dynCooldown = 2.5;
        }
      }
    }
    return this.dynamicResScale;
  }

  resetDynamicResolution(): void {
    this.dynamicResScale = 1.0;
    this.dynFrames = 0;
    this.dynAccum = 0;
    this.dynCooldown = 0;
  }

  getDynamicResScale(): number {
    return this.dynamicResScale;
  }
}
