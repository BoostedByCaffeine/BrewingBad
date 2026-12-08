import type { GraphicsPreset } from '../types';

export interface GraphicsPresetConfig {
  preset: GraphicsPreset;
  maxPixelRatio: number;
  shadowMapSize: number;
  bloomStrength: number;
  bloomRadius: number;
  particleCount: number;
  clutterScale: number;
  textureSize: number;
  label: string;
  description: string;
}

export const GRAPHICS_PRESETS: Record<GraphicsPreset, GraphicsPresetConfig> = {
  MEDIUM: {
    preset: 'MEDIUM',
    maxPixelRatio: 1.0,
    shadowMapSize: 1024,
    bloomStrength: 0.55,
    bloomRadius: 0.42,
    particleCount: 150,
    clutterScale: 0.75,
    textureSize: 256,
    label: 'Medium',
    description: 'Balanced desktop WebGPU / fallback (1024px shadows, 150 particles)',
  },
  HIGH: {
    preset: 'HIGH',
    maxPixelRatio: 1.5,
    shadowMapSize: 2048,
    bloomStrength: 0.72,
    bloomRadius: 0.55,
    particleCount: 600,
    clutterScale: 1.0,
    textureSize: 512,
    label: 'High',
    description: 'Default Desktop WebGPU (2048px shadows, MRT Selective Bloom, 600 particles)',
  },
  ULTRA: {
    preset: 'ULTRA',
    maxPixelRatio: 2.0,
    shadowMapSize: 2048,
    bloomStrength: 0.85,
    bloomRadius: 0.7,
    particleCount: 1400,
    clutterScale: 1.0,
    textureSize: 512,
    label: 'Ultra',
    description: 'Dedicated Desktop GPU (2.0x DPR, wide MRT Bloom, 1400 particles)',
  },
};

export class FPSMonitor {
  private frames = 0;
  private accum = 0;
  private fps = 60;

  sample(dt: number): number {
    this.frames += 1;
    this.accum += dt;
    if (this.accum >= 0.5) {
      this.fps = Math.round(this.frames / this.accum);
      this.frames = 0;
      this.accum = 0;
    }
    return this.fps;
  }

  getFps(): number {
    return this.fps;
  }
}
