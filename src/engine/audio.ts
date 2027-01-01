import type { StageDefinition } from '../types/combat';

const MUSIC_SCALES: Record<StageDefinition['musicKey'], number[]> = {
  heroic: [261.6, 293.7, 329.6, 392.0, 440.0, 523.3],
  street: [196.0, 233.1, 261.6, 293.7, 349.2, 392.0],
  martial: [220.0, 261.6, 293.7, 329.6, 392.0, 440.0],
  retro: [329.6, 392.0, 440.0, 523.3, 587.3, 659.3],
  speed: [293.7, 349.2, 440.0, 493.9, 587.3, 659.3],
  dark: [146.8, 155.6, 196.0, 220.0, 233.1, 293.7],
  cartoon: [261.6, 329.6, 392.0, 440.0, 523.3, 659.3],
  news: [246.9, 293.7, 370.0, 392.0, 493.9, 587.3],
  concert: [130.8, 155.6, 174.6, 196.0, 233.1, 261.6],
  notakuna: [220.0, 246.9, 293.7, 329.6, 392.0, 493.9],
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterVolume = 0.72;
  private sfxVolume = 0.85;
  private musicVolume = 0.45;
  private musicInterval: number | null = null;
  private musicStep = 0;
  private currentTrack: StageDefinition['musicKey'] | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolumes(master: number, sfx: number, music: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playSfx(
    kind:
      | 'uiClick'
      | 'uiConfirm'
      | 'lightHit'
      | 'heavyHit'
      | 'block'
      | 'parry'
      | 'special'
      | 'ultimate'
      | 'jump'
      | 'dash'
      | 'throw'
      | 'ko'
      | 'roundStart'
      | 'wallBounce'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.masterVolume * this.sfxVolume;
    if (vol <= 0.005) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    switch (kind) {
      case 'uiClick':
        this.tone(ctx, gain, 'triangle', 640, 420, 0.06, vol * 0.25, now);
        break;
      case 'uiConfirm':
        this.tone(ctx, gain, 'sawtooth', 440, 880, 0.12, vol * 0.3, now);
        break;
      case 'lightHit':
        this.noiseBurst(ctx, gain, 0.07, 1600, vol * 0.45, now);
        this.tone(ctx, gain, 'square', 220, 90, 0.07, vol * 0.35, now);
        break;
      case 'heavyHit':
        this.noiseBurst(ctx, gain, 0.16, 900, vol * 0.65, now);
        this.tone(ctx, gain, 'sawtooth', 160, 42, 0.18, vol * 0.55, now);
        break;
      case 'block':
        this.tone(ctx, gain, 'square', 320, 180, 0.07, vol * 0.32, now);
        break;
      case 'parry':
        this.tone(ctx, gain, 'sine', 1120, 1680, 0.18, vol * 0.45, now);
        this.tone(ctx, gain, 'triangle', 840, 1260, 0.22, vol * 0.35, now + 0.02);
        break;
      case 'special':
        this.tone(ctx, gain, 'sawtooth', 260, 740, 0.22, vol * 0.38, now);
        break;
      case 'ultimate':
        this.tone(ctx, gain, 'sawtooth', 120, 620, 0.45, vol * 0.55, now);
        this.tone(ctx, gain, 'sine', 520, 1040, 0.35, vol * 0.4, now + 0.1);
        break;
      case 'jump':
        this.tone(ctx, gain, 'sine', 190, 420, 0.09, vol * 0.22, now);
        break;
      case 'dash':
        this.noiseBurst(ctx, gain, 0.09, 2400, vol * 0.28, now);
        break;
      case 'throw':
        this.tone(ctx, gain, 'triangle', 150, 55, 0.22, vol * 0.52, now);
        this.noiseBurst(ctx, gain, 0.14, 700, vol * 0.45, now);
        break;
      case 'wallBounce':
        this.tone(ctx, gain, 'sawtooth', 130, 50, 0.22, vol * 0.55, now);
        this.noiseBurst(ctx, gain, 0.14, 1100, vol * 0.5, now);
        break;
      case 'roundStart':
        this.tone(ctx, gain, 'triangle', 392, 587, 0.18, vol * 0.35, now);
        this.tone(ctx, gain, 'triangle', 587, 784, 0.22, vol * 0.4, now + 0.16);
        break;
      case 'ko':
        this.tone(ctx, gain, 'sawtooth', 180, 32, 0.55, vol * 0.65, now);
        this.noiseBurst(ctx, gain, 0.42, 650, vol * 0.6, now);
        break;
    }
  }

  public startMusic(track: StageDefinition['musicKey']): void {
    if (this.currentTrack === track && this.musicInterval !== null) return;
    this.stopMusic();
    this.currentTrack = track;
    this.musicStep = 0;

    if (typeof window === 'undefined') return;
    const tempoMs =
      track === 'speed' || track === 'martial'
        ? 145
        : track === 'dark'
          ? 220
          : track === 'street' || track === 'concert'
            ? 175
            : 165;

    this.musicInterval = window.setInterval(() => {
      const vol = this.masterVolume * this.musicVolume;
      if (vol <= 0.005) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const scale = MUSIC_SCALES[track] ?? MUSIC_SCALES.heroic;
      const step = this.musicStep++;
      const now = ctx.currentTime;

      const gain = ctx.createGain();
      gain.connect(ctx.destination);

      // Bass pulse on even beats
      if (step % 2 === 0) {
        const bassFreq = scale[(Math.floor(step / 4) % 4)] * 0.5;
        this.tone(ctx, gain, 'sawtooth', bassFreq, bassFreq * 0.96, 0.12, vol * 0.16, now);
      }

      // Melodic riff
      const pattern = [0, 2, 3, 2, 4, 3, 5, 1];
      const idx = pattern[step % pattern.length] % scale.length;
      if (step % 4 !== 3) {
        const leadType: OscillatorType =
          track === 'retro' || track === 'cartoon'
            ? 'square'
            : track === 'dark' || track === 'notakuna'
              ? 'triangle'
              : 'sawtooth';
        this.tone(ctx, gain, leadType, scale[idx], scale[idx], 0.11, vol * 0.1, now);
      }

      // Hi-hat percussion tick
      if (step % 2 === 1) {
        this.noiseBurst(ctx, gain, 0.03, 5200, vol * 0.08, now);
      }
    }, tempoMs);
  }

  public stopMusic(): void {
    if (this.musicInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicInterval);
    }
    this.musicInterval = null;
    this.currentTrack = null;
  }

  private tone(
    ctx: AudioContext,
    dest: GainNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    dur: number,
    vol: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + dur);
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    dest: GainNode,
    dur: number,
    filterFreq: number,
    vol: number,
    startTime: number
  ): void {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(startTime);
    src.stop(startTime + dur + 0.02);
  }
}

export const audioEngine = new AudioEngine();
