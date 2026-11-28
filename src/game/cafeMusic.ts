import type { CafeTrackId } from '../shared/types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Self-contained procedural Web Audio API Café Turntable & Ambience Synth.
 * Generates 4 warm, relaxing café tracks with zero external audio dependencies:
 * - lo_fi: Warm electric piano 7th/9th chords, mellow groove, vinyl crackle
 * - hicaz: Authentic Turkish Hicaz oud/kanun phrasing over soft drone & bendir
 * - jazz: Walking upright bass, brushed swing ride, mellow acoustic piano chords
 * - rain: Cozy filtered rainfall against café window + warm room undertone
 */
class CafeMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private vinylSource: AudioBufferSourceNode | null = null;
  private vinylGain: GainNode | null = null;

  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  private trackId: CafeTrackId = 'lo_fi';
  private playing = false;
  private volume = 0.45;
  private localMuted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);

      // Warm café low-pass bus so highs are always velvety and never harsh
      const busFilter = this.ctx.createBiquadFilter();
      busFilter.type = 'lowpass';
      busFilter.frequency.value = 3400;
      busFilter.Q.value = 0.6;
      busFilter.connect(this.masterGain);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 1;
      this.musicBus.connect(busFilter);

      // Pre-generate 3s pink-ish noise buffer for rain, brushes, and vinyl warmth
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.06) * 0.7;
      }
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.playing && !this.localMuted ? this.volume * 0.42 : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  public unlock(): void {
    if (!this.playing) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.applyMasterGain();
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.applyMasterGain();
  }

  public setLocalMuted(muted: boolean): void {
    this.localMuted = muted;
    this.applyMasterGain();
  }

  public stop(): void {
    this.playing = false;
    this.stopLoop();
    this.applyMasterGain();
  }

  public sync(trackId: CafeTrackId, playing: boolean): void {
    const trackChanged = this.trackId !== trackId;
    const playChanged = this.playing !== playing;
    this.trackId = trackId;
    this.playing = playing;

    if (!playing) {
      this.stopLoop();
      this.applyMasterGain();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (trackChanged || playChanged || this.schedulerTimer === null) {
      this.stopLoop();
      this.startLoop();
    }
    this.applyMasterGain();
  }

  private startAmbientBed(kind: 'rain' | 'vinyl'): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (kind === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.45;
      gain.gain.value = 0.42;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      src.start();
      this.rainSource = src;
      this.rainGain = gain;
    } else {
      filter.type = 'highpass';
      filter.frequency.value = 1800;
      gain.gain.value = 0.035;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      src.start();
      this.vinylSource = src;
      this.vinylGain = gain;
    }
  }

  private stopAmbientBeds(): void {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
      } catch {
        // ignore
      }
      this.rainSource.disconnect();
      this.rainSource = null;
    }
    if (this.rainGain) {
      this.rainGain.disconnect();
      this.rainGain = null;
    }
    if (this.vinylSource) {
      try {
        this.vinylSource.stop();
      } catch {
        // ignore
      }
      this.vinylSource.disconnect();
      this.vinylSource = null;
    }
    if (this.vinylGain) {
      this.vinylGain.disconnect();
      this.vinylGain = null;
    }
  }

  private startLoop(): void {
    if (!this.ctx) return;
    this.stepIndex = 0;
    this.nextStepTime = this.ctx.currentTime + 0.08;

    if (this.trackId === 'rain') {
      this.startAmbientBed('rain');
    } else if (this.trackId === 'lo_fi') {
      this.startAmbientBed('vinyl');
    }

    const tick = () => {
      if (!this.ctx || !this.playing) return;
      const horizon = this.ctx.currentTime + 0.25;
      while (this.nextStepTime < horizon) {
        const dur = this.scheduleStep(this.stepIndex, this.nextStepTime);
        this.nextStepTime += dur;
        this.stepIndex = (this.stepIndex + 1) % 64;
      }
    };

    tick();
    this.schedulerTimer = window.setInterval(tick, 90);
  }

  private stopLoop(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.stopAmbientBeds();
  }

  // ---- Synthesized Instruments ----

  private playWarmTone(
    time: number,
    midi: number,
    duration: number,
    vol: number,
    type: OscillatorType = 'triangle',
    cutoff = 1600
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.4), time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);

    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private playOudPluck(time: number, midi: number, duration: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    const freq = midiToFreq(midi);
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.003, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(420, time + duration * 0.85);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.04);
    osc2.stop(time + duration + 0.04);
  }

  private playSoftKick(time: number, vol = 0.22): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.14);
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private playBrushHit(time: number, vol = 0.07, duration = 0.09, freq = 2200): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, time);
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    src.start(time, Math.random() * 1.5, duration + 0.02);
  }

  private playBendir(time: number, dum: boolean, vol = 0.14): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    if (dum) {
      osc.frequency.setValueAtTime(138, time);
      osc.frequency.exponentialRampToValueAtTime(74, time + 0.18);
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    } else {
      osc.frequency.setValueAtTime(340, time);
      osc.frequency.exponentialRampToValueAtTime(195, time + 0.06);
      gain.gain.setValueAtTime(vol * 0.55, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    }
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  // ---- Per-Track Sequencers ----

  private scheduleStep(step: number, time: number): number {
    if (this.trackId === 'lo_fi') {
      // 74 BPM eighth notes (~0.405s), 4 chords over 32 steps
      const stepDur = 60 / 74 / 2;
      const bar = Math.floor((step % 32) / 8);
      const beat = step % 8;

      const chords = [
        [50, 57, 60, 64, 67], // Dm9
        [43, 53, 59, 64, 67], // G13
        [48, 55, 59, 62, 64], // Cmaj9
        [45, 55, 58, 61, 64], // A7b9
      ];
      const melody = [
        74, null, 72, null, 69, null, null, 67,
        71, null, null, 69, 67, null, 64, null,
        72, null, 71, null, 67, null, 64, null,
        69, null, 67, null, 64, null, null, null,
      ];

      if (beat === 0) {
        const chord = chords[bar];
        chord.forEach((n, idx) => {
          this.playWarmTone(time + idx * 0.018, n, stepDur * 7.2, 0.085, 'sine', 1200);
        });
      }
      // Subtle Rhodes re-voicing
      if (beat === 5) {
        const chord = chords[bar];
        this.playWarmTone(time, chord[2], stepDur * 2.2, 0.05, 'triangle', 1000);
        this.playWarmTone(time, chord[3], stepDur * 2.2, 0.05, 'triangle', 1000);
      }

      const mel = melody[step % 32];
      if (mel !== null) {
        this.playWarmTone(time, mel, stepDur * 1.9, 0.075, 'triangle', 1500);
      }

      // Soft lo-fi beat
      if (beat === 0 || beat === 5) this.playSoftKick(time, 0.16);
      if (beat === 2 || beat === 6) this.playBrushHit(time, 0.06, 0.1, 1750);
      if (beat % 2 === 1) this.playBrushHit(time, 0.022, 0.045, 3400);

      return stepDur;
    }

    if (this.trackId === 'hicaz') {
      // 84 BPM eighth notes in Turkish Hicaz Makam (D, Eb, F#, G, A, Bb, C, D)
      const stepDur = 60 / 84 / 2;
      const bar = Math.floor((step % 32) / 8);
      const beat = step % 8;

      // Warm drone on D3 & A3 every bar
      if (beat === 0) {
        this.playWarmTone(time, 50, stepDur * 7.6, 0.09, 'sine', 750);
        this.playWarmTone(time, 57, stepDur * 7.6, 0.06, 'triangle', 900);
        if (bar === 2) {
          this.playWarmTone(time, 55, stepDur * 7.2, 0.045, 'sine', 850);
        }
      }

      // Authentic Hicaz phrasing (D4=62, Eb4=63, F#4=66, G4=67, A4=69, Bb4=70, C5=72, D5=74)
      const phrase: (number | null)[] = [
        69, null, 70, 69, 67, null, 66, null,
        67, 66, 63, null, 62, null, null, null,
        62, 63, 66, null, 67, null, 69, 70,
        72, 70, 69, 67, 66, 63, 62, null,
      ];
      const note = phrase[step % 32];
      if (note !== null) {
        this.playOudPluck(time, note, stepDur * 2.1, 0.105);
      }

      // Soft Aksak/Düyek bendir pattern: Dum - tek - tek - Dum - tek
      if (beat === 0 || beat === 4) this.playBendir(time, true, 0.14);
      if (beat === 2 || beat === 3 || beat === 6) this.playBendir(time, false, 0.11);

      return stepDur;
    }

    if (this.trackId === 'jazz') {
      // 96 BPM swung café jazz (Fmaj7 - Dm7 - Gm7 - C9)
      const baseDur = 60 / 96 / 2;
      const isOffbeat = step % 2 === 1;
      const stepDur = isOffbeat ? baseDur * 0.78 : baseDur * 1.22; // gentle swing
      const bar = Math.floor((step % 32) / 8);
      const beat = step % 8;

      const walkingBass = [
        41, 45, 48, 46, // F -> A -> C -> Bb
        50, 48, 45, 44, // D -> C -> A -> Ab
        43, 46, 50, 48, // G -> Bb -> D -> C
        48, 46, 45, 43, // C -> Bb -> A -> G
      ];
      const chords = [
        [53, 57, 60, 64], // Fmaj7
        [50, 53, 57, 60], // Dm7
        [55, 58, 62, 65], // Gm7
        [52, 58, 62, 67], // C9
      ];

      // Walking upright bass on quarter beats
      if (beat % 2 === 0) {
        const bassIdx = bar * 4 + Math.floor(beat / 2);
        this.playWarmTone(time, walkingBass[bassIdx], baseDur * 1.85, 0.17, 'triangle', 580);
      }

      // Piano comping syncopations
      if (beat === 0 || beat === 3 || beat === 6) {
        const chord = chords[bar];
        const dur = beat === 0 ? baseDur * 2.4 : baseDur * 1.5;
        chord.forEach((n, idx) => {
          this.playWarmTone(time + idx * 0.012, n, dur, 0.065, 'sine', 1450);
        });
      }

      // Soft jazz ride brush
      if (beat === 0 || beat === 2 || beat === 3 || beat === 4 || beat === 6 || beat === 7) {
        this.playBrushHit(time, beat % 2 === 0 ? 0.038 : 0.024, 0.075, 4200);
      }

      return stepDur;
    }

    // 'rain' ambient track: gentle random raindrops & warm café hearth tone
    const stepDur = 0.55;
    if (Math.random() < 0.45) {
      const dropMidi = [76, 79, 81, 83, 86][Math.floor(Math.random() * 5)];
      this.playWarmTone(time + Math.random() * 0.3, dropMidi, 0.35, 0.018, 'sine', 1900);
    }
    if (step % 16 === 0) {
      // Very faint cozy warm pad under the rain
      this.playWarmTone(time, 48, 8.5, 0.025, 'sine', 420);
      this.playWarmTone(time, 55, 8.5, 0.018, 'sine', 420);
    }
    return stepDur;
  }
}

export const cafeMusic = new CafeMusicEngine();
