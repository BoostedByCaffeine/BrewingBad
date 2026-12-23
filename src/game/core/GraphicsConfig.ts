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
    bloomStrength: 0.5,
    bloomRadius: 0.4,
    particleCount: 150,
    clutterScale: 0.78,
    textureSize: 256,
    meshDetailScale: 0.78,
    label: 'Medium',
    description: 'Balanced desktop WebGPU (1024px shadows, reduced mesh LOD, 150 particles)',
  },
  HIGH: {
    preset: 'HIGH',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    useRenderPipeline: true,
    bloomStrength: 0.72,
    bloomRadius: 0.55,
    particleCount: 600,
    clutterScale: 1.0,
    textureSize: 512,
    meshDetailScale: 1.0,
    label: 'High',
    description: 'Default Desktop WebGPU (2048px shadows, MRT Selective Bloom, 600 particles)',
  },
  ULTRA: {
    preset: 'ULTRA',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    useRenderPipeline: true,
    bloomStrength: 0.85,
    bloomRadius: 0.7,
    particleCount: 1400,
    clutterScale: 1.0,
    textureSize: 512,
    meshDetailScale: 1.0,
    label: 'Ultra',
    description: 'Dedicated Desktop GPU (2.0x DPR, wide MRT Bloom, 1400 particles)',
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
}
