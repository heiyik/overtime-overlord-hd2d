export type SfxId =
  | 'sfx_place_tile'
  | 'sfx_rotate'
  | 'sfx_trap_spike'
  | 'sfx_trap_spring'
  | 'sfx_chest_open'
  | 'sfx_mimic_bite'
  | 'sfx_coin_gain'
  | 'sfx_wave_start'
  | 'sfx_core_hit'
  | 'sfx_victory';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxMuted = false;
  private bgmEnabled = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private overrides = new Map<string, string>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.buildNoiseBuffer(this.ctx);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext): void {
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setSfxMuted(muted: boolean): void {
    this.sfxMuted = muted;
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled) {
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public registerAudioOverride(id: SfxId, url: string): void {
    this.overrides.set(id, url);
  }

  public play(id: SfxId, opts?: { isSylvie?: boolean }): void {
    if (this.sfxMuted) return;

    const overrideUrl = this.overrides.get(id);
    if (overrideUrl && typeof Audio !== 'undefined') {
      try {
        const audio = new Audio(overrideUrl);
        audio.volume = 0.6;
        void audio.play().catch(() => {});
        return;
      } catch {
        // Fallback to procedural synth
      }
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    switch (id) {
      case 'sfx_place_tile':
        this.tone(ctx, 'triangle', 180, 90, now, 0.08, 0.22);
        break;
      case 'sfx_rotate':
        this.tone(ctx, 'sine', 440, 660, now, 0.045, 0.14);
        break;
      case 'sfx_trap_spike':
        this.noiseBurst(ctx, now, 0.06, 1800, 0.16);
        this.tone(ctx, 'sawtooth', 300, 80, now, 0.08, 0.16);
        break;
      case 'sfx_trap_spring':
        this.tone(ctx, 'sine', 220, 880, now, 0.18, 0.2);
        break;
      case 'sfx_chest_open':
        this.note(ctx, 'square', 523.25, now, 0.07, 0.12); // C5
        this.note(ctx, 'square', 659.25, now + 0.075, 0.07, 0.12); // E5
        this.note(ctx, 'square', 783.99, now + 0.15, 0.1, 0.13); // G5
        break;
      case 'sfx_mimic_bite':
        this.tone(ctx, 'sawtooth', 140, 45, now, 0.2, 0.24);
        this.noiseBurst(ctx, now, 0.09, 900, 0.14);
        if (opts?.isSylvie) {
          // Comical panic whistle slide for Sylvie
          this.tone(ctx, 'square', 1120, 340, now + 0.1, 0.26, 0.13);
        }
        break;
      case 'sfx_coin_gain':
        this.note(ctx, 'square', 987.77, now, 0.05, 0.1); // B5
        this.note(ctx, 'square', 1318.51, now + 0.055, 0.12, 0.11); // E6
        break;
      case 'sfx_wave_start':
        this.note(ctx, 'sawtooth', 146.83, now, 0.45, 0.14); // D3
        this.note(ctx, 'sawtooth', 220.0, now + 0.04, 0.45, 0.12); // A3
        break;
      case 'sfx_core_hit':
        this.note(ctx, 'square', 110, now, 0.11, 0.2);
        this.note(ctx, 'square', 110, now + 0.16, 0.12, 0.2);
        break;
      case 'sfx_victory':
        this.note(ctx, 'triangle', 261.63, now, 0.1, 0.18); // C4
        this.note(ctx, 'triangle', 329.63, now + 0.1, 0.1, 0.18); // E4
        this.note(ctx, 'triangle', 392.0, now + 0.2, 0.1, 0.18); // G4
        this.note(ctx, 'triangle', 523.25, now + 0.3, 0.26, 0.2); // C5
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    startTime: number,
    duration: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private note(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    highpassHz: number,
    peakGain: number,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassHz, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null || typeof window === 'undefined') return;
    const bassPattern = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const leadPattern = [220, 0, 261.63, 293.66, 329.63, 0, 293.66, 261.63];

    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || this.sfxMuted) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const step = this.bgmStep % bassPattern.length;
      this.bgmStep++;

      this.note(ctx, 'triangle', bassPattern[step], now, 0.24, 0.05);
      const lead = leadPattern[step];
      if (lead > 0) {
        this.note(ctx, 'square', lead, now, 0.14, 0.025);
      }
    }, 340);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audioEngine = new AudioEngine();
