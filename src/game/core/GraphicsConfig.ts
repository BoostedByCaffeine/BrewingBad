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
    description: 'Fastest frame rate (direct render, contact shadows, 60% midground, solid HUD)',
  },
  MEDIUM: {
    preset: 'MEDIUM',
    maxPixelRatio: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    useRenderPipeline: true,
    bloomStrength: 0.34,
    bloomRadius: 0.38,
    particleCount: 140,
    clutterScale: 0.8,
    textureSize: 256,
    meshDetailScale: 0.8,
    label: 'Medium',
    description: 'Balanced WebGPU (2-MRT Selective Bloom, 1024px PCF shadows, Color Grade, FXAA)',
  },
  HIGH: {
    preset: 'HIGH',
    maxPixelRatio: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    useRenderPipeline: true,
    bloomStrength: 0.44,
    bloomRadius: 0.48,
    particleCount: 360,
    clutterScale: 1.0,
    textureSize: 512,
    meshDetailScale: 1.0,
    label: 'High',
    description: 'Clean 60 FPS WebGPU (2-MRT Selective Bloom, AgX Filmic, PMREM IBL, Crisp Shadows)',
  },
  ULTRA: {
    preset: 'ULTRA',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    useRenderPipeline: true,
    bloomStrength: 0.5,
    bloomRadius: 0.56,
    particleCount: 640,
    clutterScale: 1.0,
    textureSize: 512,
    meshDetailScale: 1.0,
    label: 'Ultra',
    description: 'Flagship Desktop WebGPU (2048px Soft Shadows, 1.5x Sharpness, AgX, Full Particles)',
  },
};

export class FPSMonitor {
  private frames = 0;
  private accum = 0;
  private fps = 60;
  private emaFrameMs = 16.67;

  // Rolling 4.5-second low-FPS watchdog (< 38 FPS sustained after dynamic resolution steps down)
  private lowFpsAccumSec = 0;
  private lowFpsWarning = false;
  private watchdogDismissed = false;

  // Responsive GPU Frame-Budget Auto-Tuner (0.70..1.00 in 0.05 steps, 1.8s hysteresis)
  private dynFrames = 0;
  private dynAccum = 0;
  private dynCooldown = 0;
  private dynamicResScale = 1.0;

  sample(dt: number, canDowngrade: boolean): number {
    this.frames += 1;
    this.accum += dt;
    const ms = Math.min(100, dt * 1000);
    this.emaFrameMs = this.emaFrameMs * 0.92 + ms * 0.08;

    if (this.accum >= 0.5) {
      this.fps = Math.round(this.frames / this.accum);
      if (canDowngrade && !this.watchdogDismissed) {
        if (this.fps < 36) {
          this.lowFpsAccumSec += this.accum;
          if (this.lowFpsAccumSec >= 4.5) {
            this.lowFpsWarning = true;
          }
        } else {
          this.lowFpsAccumSec = Math.max(0, this.lowFpsAccumSec - this.accum * 0.75);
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

  getEmaFrameMs(): number {
    return Math.round(this.emaFrameMs * 10) / 10;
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
   * Rolling GPU frame-budget dynamic resolution controller with 1.8s hysteresis cooldown.
   * Actively defends 60 FPS: steps down -0.05 if rolling FPS < 48; steps up +0.05 if > 57 (range 0.70..1.00).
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
      this.dynFrames = 0;
      this.dynAccum = 0;
      return this.dynamicResScale;
    }

    this.dynFrames += 1;
    this.dynAccum += dt;
    if (this.dynAccum >= 1.5) {
      const rollingFps = this.dynFrames / this.dynAccum;
      this.dynFrames = 0;
      this.dynAccum = 0;

      if (rollingFps < 48 && this.dynamicResScale > 0.7) {
        this.dynamicResScale = Math.max(0.7, Math.round((this.dynamicResScale - 0.05) * 100) / 100);
        this.dynCooldown = 2.2;
      } else if (rollingFps > 57 && this.dynamicResScale < 1.0) {
        this.dynamicResScale = Math.min(1.0, Math.round((this.dynamicResScale + 0.05) * 100) / 100);
        this.dynCooldown = 2.2;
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
