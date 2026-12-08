import { STEREO_STATIONS } from '../data/upgrades';
import type { StereoStationId } from '../types';
import { SFXSynth } from './SFXSynth';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private synth: SFXSynth | null = null;

  private masterVolume = 0.78;
  private bgmVolume = 0.55;
  private sfxVolume = 0.85;
  private muted = false;
  private ducked = false;
  private paused = false;

  private station: StereoStationId = 'desert_mariachi';
  private stepIdx = 0;
  private bgmTimer: number | null = null;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.synth = new SFXSynth(this.ctx, this.sfxGain);
      this.applyGains();
      this.startBgmLoop();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  getSfx(): SFXSynth | null {
    return this.muted ? null : this.synth;
  }

  setVolumes(master: number, bgm: number, sfx: number, muted: boolean): void {
    this.masterVolume = master;
    this.bgmVolume = bgm;
    this.sfxVolume = sfx;
    this.muted = muted;
    this.applyGains();
  }

  setThreatDucking(active: boolean): void {
    this.ducked = active;
    this.applyGains();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyGains();
  }

  setStation(station: StereoStationId): void {
    this.station = station;
    if (this.ctx) {
      this.startBgmLoop();
    }
  }

  getStationBpm(): number {
    return STEREO_STATIONS.find((s) => s.id === this.station)?.bpm ?? 116;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const masterVal = this.muted ? 0 : this.masterVolume;
    const duckMult = this.ducked ? 0.5 : 1.0; // -6 dB threat ducking
    const pauseMult = this.paused ? 0.15 : 1.0;

    this.masterGain.gain.setTargetAtTime(masterVal, now, 0.04);
    this.bgmGain.gain.setTargetAtTime(this.bgmVolume * duckMult * pauseMult * 0.28, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    const bpm = this.getStationBpm();
    const eighthMs = Math.round((60 / bpm / 2) * 1000);

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmGain || this.muted || this.paused || this.ctx.state !== 'running') {
        return;
      }
      this.playBgmStep(this.stepIdx++);
    }, eighthMs);
  }

  private playBgmStep(step: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;

    const scales: Record<StereoStationId, number[]> = {
      desert_mariachi: [196.0, 246.94, 293.66, 329.63, 293.66, 246.94, 220.0, 196.0],
      dark_synthwave: [110.0, 110.0, 130.81, 146.83, 110.0, 164.81, 146.83, 130.81],
      dusty_slide: [146.83, 0, 174.61, 220.0, 0, 196.0, 174.61, 146.83],
    };
    const pattern = scales[this.station];
    const freq = pattern[step % pattern.length];
    if (freq <= 0) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = this.station === 'dark_synthwave' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (this.station === 'dusty_slide') {
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.25);
    }

    filter.type = 'lowpass';
    filter.frequency.value = this.station === 'dark_synthwave' ? 620 : 1200;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  dispose(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
