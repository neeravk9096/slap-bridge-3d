export type MusicTrack = 'none' | 'menu' | 'duel';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicEnabled = true;
  private sfxEnabled = true;
  private currentTrack: MusicTrack = 'none';
  private stepTimer: number | null = null;
  private stepIndex = 0;

  private chargeOsc: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;

  constructor(musicEnabled = true, sfxEnabled = true) {
    this.musicEnabled = musicEnabled;
    this.sfxEnabled = sfxEnabled;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.24 : 0;
      this.sfxGain.gain.value = this.sfxEnabled ? 0.45 : 0;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.5);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentTrack !== 'none' && this.stepTimer === null) {
      this.startLoop();
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.24 : 0, this.ctx.currentTime, 0.04);
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.45 : 0, this.ctx.currentTime, 0.03);
    }
    if (!enabled) this.stopCharge();
  }

  public setMusicDuck(ducked: boolean): void {
    if (!this.musicGain || !this.ctx || !this.musicEnabled) return;
    this.musicGain.gain.setTargetAtTime(ducked ? 0.07 : 0.24, this.ctx.currentTime, 0.06);
  }

  public setTrack(track: MusicTrack): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.stepIndex = 0;
    this.stopLoop();
    if (this.ctx && track !== 'none') {
      this.startLoop();
    }
  }

  private stopLoop(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private startLoop(): void {
    this.stopLoop();
    const bpm = this.currentTrack === 'duel' ? 122 : 98;
    const stepMs = (60 / bpm / 2) * 1000; // eighth notes
    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicEnabled || !this.musicGain) return;
      const now = this.ctx.currentTime;
      if (this.currentTrack === 'menu') {
        this.playMenuStep(now, this.stepIndex);
      } else if (this.currentTrack === 'duel') {
        this.playDuelStep(now, this.stepIndex);
      }
      this.stepIndex = (this.stepIndex + 1) % 32;
    }, stepMs);
  }

  private playTone(
    dest: AudioNode,
    freq: number,
    endFreq: number | null,
    time: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), time + duration);
    }
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playNoise(
    dest: AudioNode,
    time: number,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    volume: number,
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, time);
    filter.Q.setValueAtTime(q, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(time, Math.random() * 0.4, duration + 0.02);
  }

  private playMenuStep(t: number, step: number): void {
    if (!this.musicGain) return;
    const bassNotes = [130.81, 0, 164.81, 0, 196.0, 0, 164.81, 0, 146.83, 0, 174.61, 0, 220.0, 0, 196.0, 0];
    const pluckNotes = [523.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 0, 698.46, 0, 880.0, 0, 783.99, 659.25, 587.33, 0];
    const idx = step % 16;
    if (bassNotes[idx] > 0) {
      this.playTone(this.musicGain, bassNotes[idx], bassNotes[idx] * 0.98, t, 0.22, 'triangle', 0.28);
    }
    if (pluckNotes[idx] > 0) {
      this.playTone(this.musicGain, pluckNotes[idx], null, t, 0.14, 'sine', 0.16);
    }
    if (step % 4 === 2) {
      this.playNoise(this.musicGain, t, 0.045, 'highpass', 5000, 1, 0.05);
    }
  }

  private playDuelStep(t: number, step: number): void {
    if (!this.musicGain) return;
    const s = step % 16;
    // Punchy arcade kick on 0, 4, 8, 12
    if (s % 4 === 0) {
      this.playTone(this.musicGain, 155, 42, t, 0.14, 'sine', 0.42);
    }
    // Snappy snare/clap on 4, 12 (or 2,6,10,14 offbeat clap)
    if (s === 4 || s === 12) {
      this.playNoise(this.musicGain, t, 0.11, 'bandpass', 1800, 1.2, 0.22);
    }
    // Crisp hi-hat on odd steps
    if (s % 2 === 1) {
      this.playNoise(this.musicGain, t, 0.04, 'highpass', 6200, 1, 0.07);
    }
    // Funky bassline
    const bass = [110, 0, 110, 130.81, 0, 146.83, 130.81, 0, 98, 0, 98, 123.47, 0, 130.81, 146.83, 164.81];
    if (bass[s] > 0) {
      const transpose = step >= 16 ? 1.122 : 1; // bouncy bar variation
      this.playTone(this.musicGain, bass[s] * transpose, bass[s] * transpose * 0.96, t, 0.15, 'sawtooth', 0.11);
    }
    // Cheeky synth stabs
    if (s === 0 || s === 6 || s === 10 || s === 14) {
      const lead = step >= 16 ? 523.25 : 440;
      const ratio = s === 6 ? 1.2 : s === 14 ? 1.5 : 1;
      this.playTone(this.musicGain, lead * ratio, null, t, 0.09, 'square', 0.075);
    }
  }

  public updateChargeSound(charge01: number): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state !== 'running') return;
    if (!this.chargeOsc || !this.chargeGain) {
      this.chargeOsc = this.ctx.createOscillator();
      this.chargeGain = this.ctx.createGain();
      this.chargeOsc.type = 'triangle';
      this.chargeGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.chargeOsc.connect(this.chargeGain);
      this.chargeGain.connect(this.sfxGain);
      this.chargeOsc.start();
    }
    const targetFreq = 190 + charge01 * 560;
    this.chargeOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.03);
    this.chargeGain.gain.setTargetAtTime(0.06 + charge01 * 0.11, this.ctx.currentTime, 0.04);
  }

  public stopCharge(): void {
    if (this.chargeOsc && this.chargeGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.chargeGain.gain.cancelScheduledValues(now);
        this.chargeGain.gain.setTargetAtTime(0.0001, now, 0.015);
        this.chargeOsc.stop(now + 0.06);
      } catch {
        // already stopped
      }
    }
    this.chargeOsc = null;
    this.chargeGain = null;
  }

  public playSlap(intensity: number, isCritical: boolean, isShockwave = false): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const pitchVar = 0.92 + Math.random() * 0.16;

    // Crisp layered SMACK
    this.playNoise(this.sfxGain, t, 0.095, 'bandpass', 1900 * pitchVar, 1.1, 0.65 * Math.min(1.2, intensity));
    this.playTone(this.sfxGain, 320 * pitchVar, 95, t, 0.11, 'square', 0.25 * Math.min(1.2, intensity));
    this.playTone(this.sfxGain, 165 * pitchVar, 52, t, 0.16, 'sine', 0.45);

    if (isCritical || isShockwave) {
      // Deep bass drop + comic gong/bell + cheer noise
      this.playTone(this.sfxGain, 130, 34, t, 0.42, 'sine', 0.65);
      this.playTone(this.sfxGain, 880, 660, t + 0.01, 0.48, 'triangle', 0.22);
      this.playTone(this.sfxGain, 1318, 987, t + 0.02, 0.45, 'sine', 0.16);
      this.playNoise(this.sfxGain, t + 0.06, 0.55, 'bandpass', 1100, 0.6, 0.22);
    }
    if (isShockwave) {
      this.playTone(this.sfxGain, 420, 75, t, 0.35, 'sawtooth', 0.28);
    }
  }

  public playDodge(): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playNoise(this.sfxGain, t, 0.16, 'bandpass', 950, 1.8, 0.28);
    this.playTone(this.sfxGain, 260, 520, t, 0.13, 'sine', 0.16);
  }

  public playFallWhistle(): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playTone(this.sfxGain, 1180, 195, t, 0.85, 'sine', 0.26);
    this.playTone(this.sfxGain, 1210, 210, t + 0.02, 0.82, 'triangle', 0.11);
  }

  public playAbyssSplash(isLava: boolean): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    if (isLava) {
      this.playNoise(this.sfxGain, t, 0.55, 'bandpass', 2400, 0.8, 0.36);
      this.playTone(this.sfxGain, 180, 60, t, 0.32, 'sawtooth', 0.22);
    } else {
      this.playNoise(this.sfxGain, t, 0.42, 'lowpass', 850, 1.1, 0.34);
      this.playTone(this.sfxGain, 240, 120, t, 0.2, 'sine', 0.22);
    }
  }

  public playCoin(): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playTone(this.sfxGain, 987.77, null, t, 0.09, 'sine', 0.22);
    this.playTone(this.sfxGain, 1318.51, null, t + 0.06, 0.18, 'sine', 0.24);
  }

  public playWheelTick(): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playTone(this.sfxGain, 660 + Math.random() * 140, 320, t, 0.04, 'triangle', 0.18);
  }

  public playUpgrade(): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(this.sfxGain!, n, null, t + idx * 0.055, 0.14, 'triangle', 0.22);
    });
  }

  public playVictory(): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(this.sfxGain!, n, null, t + idx * 0.09, 0.28, 'triangle', 0.26);
    });
  }

  public playDefeat(): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(this.sfxGain!, n, n * 0.94, t + idx * 0.13, 0.28, 'sawtooth', 0.14);
    });
  }

  public playClick(): void {
    if (!this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playTone(this.sfxGain, 540, 680, t, 0.055, 'sine', 0.14);
  }

  public dispose(): void {
    this.stopLoop();
    this.stopCharge();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
