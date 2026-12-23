export class SFXSynth {
  private ctx: AudioContext;
  private output: GainNode;

  constructor(ctx: AudioContext, output: GainNode) {
    this.ctx = ctx;
    this.output = output;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ): void {
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, filterFreq: number, gainPeak: number): void {
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    src.start(now);
  }

  playClick(): void {
    this.tone(620, 440, 0.05, 'triangle', 0.14);
  }

  playGrind(): void {
    this.noiseBurst(0.32, 820, 0.24);
    this.tone(125, 168, 0.3, 'sawtooth', 0.14);
  }

  playBunsenIgnite(): void {
    this.noiseBurst(0.24, 1450, 0.22);
    this.tone(180, 95, 0.22, 'triangle', 0.16);
  }

  playMilkSteam(): void {
    this.noiseBurst(0.38, 2800, 0.18);
  }

  playPipetteDrop(): void {
    const pitch = 780 + (Math.random() - 0.5) * 120;
    this.tone(pitch, pitch * 1.48, 0.1, 'sine', 0.2);
  }

  playCrystalline99(): void {
    this.tone(1174.66, 1174.66, 0.24, 'sine', 0.22, 0);
    this.tone(1567.98, 1567.98, 0.28, 'sine', 0.22, 0.07);
    this.tone(2349.32, 2349.32, 0.42, 'sine', 0.24, 0.14);
  }

  playCashRegister(): void {
    this.tone(987.77, 987.77, 0.12, 'triangle', 0.22, 0);
    this.tone(1318.51, 1318.51, 0.24, 'triangle', 0.24, 0.08);
  }

  playDumpSludge(): void {
    this.tone(190, 72, 0.26, 'sawtooth', 0.2);
    this.noiseBurst(0.2, 420, 0.18);
  }

  playTucoSlam(): void {
    this.tone(110, 34, 0.38, 'sawtooth', 0.42);
    this.noiseBurst(0.28, 320, 0.36);
  }

  playLowriderHorn(): void {
    this.tone(330, 330, 0.14, 'sawtooth', 0.16, 0);
    this.tone(440, 440, 0.14, 'sawtooth', 0.16, 0.14);
    this.tone(554.37, 554.37, 0.26, 'sawtooth', 0.18, 0.28);
  }

  playPixeliloChime(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.tone(f, f, 0.11, 'square', 0.12, idx * 0.08);
    });
  }

  playSweetSpotChime(): void {
    this.tone(880, 1174.66, 0.14, 'sine', 0.17, 0);
    this.tone(1318.51, 1318.51, 0.18, 'triangle', 0.14, 0.06);
  }

  playOverheatWarning(): void {
    this.tone(620, 520, 0.08, 'sawtooth', 0.16, 0);
    this.tone(620, 480, 0.1, 'sawtooth', 0.18, 0.11);
  }

  playVictoryFanfare(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      this.tone(f, f, 0.35, 'triangle', 0.22, idx * 0.11);
    });
  }

  // === PART 2: CARTEL RETALIATION SFX ===

  /** Tio Salaman-cafe's iconic brass counter bell (3 rapid metallic FM-like strikes) */
  playTioBellRush(): void {
    [0, 0.14, 0.28].forEach((d) => {
      this.tone(880, 880, 0.24, 'sine', 0.28, d);
      this.tone(2420, 2390, 0.16, 'triangle', 0.16, d);
    });
  }

  /** Muted DEA SUV siren whoop + heavy car door thud */
  playDeaSiren(): void {
    this.tone(480, 740, 0.28, 'sawtooth', 0.14, 0);
    this.tone(480, 740, 0.28, 'sawtooth', 0.14, 0.34);
    this.tone(110, 42, 0.22, 'triangle', 0.3, 0.68);
  }

  /** Hinged linoleum floorboard hatch creak + solid wooden thud */
  playFloorboardHatch(stashed = true): void {
    this.tone(stashed ? 260 : 380, stashed ? 410 : 240, 0.12, 'sawtooth', 0.1, 0);
    this.tone(115, 58, 0.14, 'triangle', 0.26, 0.12);
    this.noiseBurst(0.08, 360, 0.16);
  }

  /** Salamancafe Twins "1 MINUTE" muted flip-phone buzz */
  playBurnerPhoneBuzz(): void {
    this.tone(140, 140, 0.18, 'square', 0.16, 0);
    this.tone(140, 140, 0.18, 'square', 0.16, 0.26);
  }

  /** Silver Tamper-Axe metallic slam onto serving ledge */
  playTamperAxeSlam(): void {
    this.tone(140, 32, 0.42, 'sawtooth', 0.44, 0);
    this.tone(1680, 620, 0.28, 'triangle', 0.22, 0.02);
    this.noiseBurst(0.3, 900, 0.34);
  }

  /** Jane Margo-latte's matte-black motorcycle idle rev */
  playJaneMotoRev(): void {
    this.tone(72, 138, 0.35, 'sawtooth', 0.18, 0);
    this.tone(138, 86, 0.28, 'sawtooth', 0.14, 0.36);
  }

  /** Feature-detected haptic feedback (honors settings.hapticsEnabled) */
  triggerHaptic(pattern: number | number[], enabled: boolean): void {
    triggerHaptic(pattern, enabled);
  }
}

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported environments
  }
}
