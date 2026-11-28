import type { CafeTrackId } from '../shared/types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface HalayNote {
  midi: number;
  dur: number; // duration in 16th-note steps
  grace?: number; // optional Turkish çarpma / slide grace note MIDI
}

// 128-step (8 bars × 16th notes) original Anatolian Halay melody in D Hüseyni/Uşşak
const HALAY_MELODY: Record<number, HalayNote> = {
  // ---- Section A: Classic bouncing Anatolian Halay hook (bars 0–3) ----
  // Bar 0
  0: { midi: 69, dur: 2, grace: 67 },
  2: { midi: 67, dur: 1 },
  3: { midi: 69, dur: 1 },
  4: { midi: 70, dur: 2, grace: 69 },
  6: { midi: 69, dur: 1 },
  7: { midi: 67, dur: 1 },
  8: { midi: 69, dur: 2, grace: 70 },
  10: { midi: 67, dur: 1 },
  11: { midi: 65, dur: 1 },
  12: { midi: 67, dur: 2 },
  14: { midi: 69, dur: 2 },
  // Bar 1
  16: { midi: 67, dur: 2, grace: 69 },
  18: { midi: 65, dur: 1 },
  19: { midi: 64, dur: 1 },
  20: { midi: 65, dur: 2, grace: 67 },
  22: { midi: 67, dur: 1 },
  23: { midi: 65, dur: 1 },
  24: { midi: 64, dur: 2, grace: 65 },
  26: { midi: 65, dur: 1 },
  27: { midi: 64, dur: 1 },
  28: { midi: 62, dur: 3.6, grace: 64 },
  // Bar 2
  32: { midi: 69, dur: 2, grace: 67 },
  34: { midi: 67, dur: 1 },
  35: { midi: 69, dur: 1 },
  36: { midi: 72, dur: 2, grace: 70 },
  38: { midi: 70, dur: 1 },
  39: { midi: 69, dur: 1 },
  40: { midi: 67, dur: 2, grace: 69 },
  42: { midi: 69, dur: 1 },
  43: { midi: 67, dur: 1 },
  44: { midi: 65, dur: 2 },
  46: { midi: 67, dur: 2 },
  // Bar 3
  48: { midi: 65, dur: 2, grace: 67 },
  50: { midi: 64, dur: 1 },
  51: { midi: 65, dur: 1 },
  52: { midi: 67, dur: 2, grace: 69 },
  54: { midi: 65, dur: 1 },
  55: { midi: 64, dur: 1 },
  56: { midi: 62, dur: 2 },
  58: { midi: 64, dur: 1 },
  59: { midi: 65, dur: 1 },
  60: { midi: 62, dur: 3.6, grace: 64 },

  // ---- Section B: High-energy celebratory Halay refrain (bars 4–7) ----
  // Bar 4
  64: { midi: 74, dur: 2, grace: 72 },
  66: { midi: 72, dur: 1 },
  67: { midi: 74, dur: 1 },
  68: { midi: 76, dur: 2, grace: 74 },
  70: { midi: 74, dur: 1 },
  71: { midi: 72, dur: 1 },
  72: { midi: 74, dur: 2, grace: 76 },
  74: { midi: 72, dur: 1 },
  75: { midi: 70, dur: 1 },
  76: { midi: 69, dur: 3.6, grace: 70 },
  // Bar 5
  80: { midi: 72, dur: 2, grace: 70 },
  82: { midi: 70, dur: 1 },
  83: { midi: 72, dur: 1 },
  84: { midi: 74, dur: 2, grace: 72 },
  86: { midi: 72, dur: 1 },
  87: { midi: 70, dur: 1 },
  88: { midi: 69, dur: 2, grace: 70 },
  90: { midi: 70, dur: 1 },
  91: { midi: 69, dur: 1 },
  92: { midi: 67, dur: 2 },
  94: { midi: 69, dur: 2 },
  // Bar 6
  96: { midi: 70, dur: 2, grace: 69 },
  98: { midi: 69, dur: 1 },
  99: { midi: 70, dur: 1 },
  100: { midi: 72, dur: 2, grace: 70 },
  102: { midi: 70, dur: 1 },
  103: { midi: 69, dur: 1 },
  104: { midi: 67, dur: 2, grace: 69 },
  106: { midi: 69, dur: 1 },
  107: { midi: 67, dur: 1 },
  108: { midi: 65, dur: 2 },
  110: { midi: 67, dur: 2 },
  // Bar 7 (16th-note run & triumphant D-A-D turnaround)
  112: { midi: 67, dur: 1 },
  113: { midi: 65, dur: 1 },
  114: { midi: 64, dur: 1 },
  115: { midi: 65, dur: 1 },
  116: { midi: 67, dur: 2, grace: 69 },
  118: { midi: 65, dur: 1 },
  119: { midi: 64, dur: 1 },
  120: { midi: 62, dur: 2 },
  122: { midi: 69, dur: 2, grace: 67 },
  124: { midi: 62, dur: 3.6, grace: 64 },
};

/**
 * Self-contained procedural Web Audio API Café Turntable & Ambience Synth.
 * Generates 5 café tracks with zero external audio dependencies:
 * - lo_fi: Warm electric piano 7th/9th chords, mellow groove, vinyl crackle
 * - hicaz: Authentic Turkish Hicaz oud/kanun phrasing over soft drone & bendir
 * - jazz: Walking upright bass, brushed swing ride, mellow acoustic piano chords
 * - halay: 16th-note Anatolian Halay with tokmak/çubuk davul, formant zurna, bağlama & zilli tef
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

      // Pre-generate 3s pink-ish noise buffer for rain, brushes, drums, and vinyl warmth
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
        this.stepIndex = (this.stepIndex + 1) % 128;
      }
    };

    tick();
    this.schedulerTimer = window.setInterval(tick, 70);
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

  private playBaglama(time: number, midi: number, duration: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const freq = midiToFreq(midi);

    // Double-course metallic-woody saz strings + bright tezene (pick) harmonic
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const pick = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    pick.type = 'sine';

    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.004, time);
    pick.frequency.setValueAtTime(freq * 2, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2900, time);
    filter.frequency.exponentialRampToValueAtTime(520, time + Math.min(duration, 0.35));
    filter.Q.value = 1.2;

    const mainGain = this.ctx.createGain();
    mainGain.gain.setValueAtTime(0.0001, time);
    mainGain.gain.linearRampToValueAtTime(vol, time + 0.006);
    mainGain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    const pickGain = this.ctx.createGain();
    pickGain.gain.setValueAtTime(vol * 0.42, time);
    pickGain.gain.exponentialRampToValueAtTime(0.0005, time + 0.055);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(mainGain);
    mainGain.connect(this.musicBus);

    pick.connect(pickGain);
    pickGain.connect(this.musicBus);

    osc1.start(time);
    osc2.start(time);
    pick.start(time);
    osc1.stop(time + duration + 0.03);
    osc2.stop(time + duration + 0.03);
    pick.stop(time + 0.07);
  }

  private playDavul(time: number, heavy: boolean, vol = 0.22): void {
    if (!this.ctx || !this.musicBus) return;
    if (heavy) {
      // Tokmak: deep resonant Anatolian bass drum Düm + leather skin thump
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(120, time);
      sub.frequency.exponentialRampToValueAtTime(44, time + 0.16);
      subGain.gain.setValueAtTime(0.001, time);
      subGain.gain.linearRampToValueAtTime(vol, time + 0.006);
      subGain.gain.exponentialRampToValueAtTime(0.001, time + 0.26);
      sub.connect(subGain);
      subGain.connect(this.musicBus);
      sub.start(time);
      sub.stop(time + 0.28);

      // Wooden shell resonance
      const body = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(84, time);
      body.frequency.exponentialRampToValueAtTime(52, time + 0.12);
      bodyGain.gain.setValueAtTime(vol * 0.38, time);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      body.connect(bodyGain);
      bodyGain.connect(this.musicBus);
      body.start(time);
      body.stop(time + 0.17);

      this.playBrushHit(time, vol * 0.24, 0.045, 360);
    } else {
      // Çubuk: crisp thin-willow stick Tek / Ka
      const stick = this.ctx.createOscillator();
      const stickGain = this.ctx.createGain();
      stick.type = 'triangle';
      stick.frequency.setValueAtTime(510, time);
      stick.frequency.exponentialRampToValueAtTime(205, time + 0.05);
      stickGain.gain.setValueAtTime(vol * 0.5, time);
      stickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.068);
      stick.connect(stickGain);
      stickGain.connect(this.musicBus);
      stick.start(time);
      stick.stop(time + 0.08);

      this.playBrushHit(time, vol * 0.3, 0.038, 2450);
    }
  }

  private playTef(time: number, accent: boolean, vol = 0.065): void {
    // Shimmering Turkish zilli tef / kaşık brass jingle
    this.playBrushHit(time, accent ? vol : vol * 0.55, accent ? 0.075 : 0.04, 3150);
    if (accent) {
      this.playBrushHit(time + 0.015, vol * 0.45, 0.06, 2600);
    }
  }

  private playZurna(
    time: number,
    midi: number,
    duration: number,
    vol = 0.085,
    graceMidi?: number
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const freq = midiToFreq(midi);
    const startFreq = graceMidi !== undefined ? midiToFreq(graceMidi) : freq * 0.965;
    const glideDur = graceMidi !== undefined ? 0.028 : 0.018;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    sub.type = 'triangle';

    // Turkish çarpma / slide into target pitch
    osc1.frequency.setValueAtTime(startFreq, time);
    osc1.frequency.exponentialRampToValueAtTime(freq, time + glideDur);
    osc2.frequency.setValueAtTime(startFreq * 1.0035, time);
    osc2.frequency.exponentialRampToValueAtTime(freq * 1.0035, time + glideDur);
    sub.frequency.setValueAtTime(freq * 0.5, time);

    // Expressive breath vibrato blooming on held notes
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.8, time);
    lfoGain.gain.setValueAtTime(0, time);
    lfoGain.gain.linearRampToValueAtTime(Math.min(7, freq * 0.013), time + 0.09);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    const g1 = this.ctx.createGain();
    const g2 = this.ctx.createGain();
    const gSub = this.ctx.createGain();
    g1.gain.value = 0.62;
    g2.gain.value = 0.34;
    gSub.gain.value = 0.15;

    // Dual woodwind + double-reed formants for warm, authentic zurna timbre
    const bodyFormant = this.ctx.createBiquadFilter();
    bodyFormant.type = 'peaking';
    bodyFormant.frequency.setValueAtTime(960, time);
    bodyFormant.Q.value = 1.4;
    bodyFormant.gain.value = 3.5;

    const reedFormant = this.ctx.createBiquadFilter();
    reedFormant.type = 'peaking';
    reedFormant.frequency.setValueAtTime(1850, time);
    reedFormant.Q.value = 1.8;
    reedFormant.gain.value = 4.5;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2450, time);
    lp.frequency.exponentialRampToValueAtTime(1650, time + duration);
    lp.Q.value = 0.8;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.016);
    env.gain.setValueAtTime(vol * 0.88, time + Math.max(0.025, duration * 0.74));
    env.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    osc1.connect(g1);
    osc2.connect(g2);
    sub.connect(gSub);
    g1.connect(bodyFormant);
    g2.connect(bodyFormant);
    gSub.connect(bodyFormant);
    bodyFormant.connect(reedFormant);
    reedFormant.connect(lp);
    lp.connect(env);
    env.connect(this.musicBus);

    osc1.start(time);
    osc2.start(time);
    sub.start(time);
    lfo.start(time);
    osc1.stop(time + duration + 0.04);
    osc2.stop(time + duration + 0.04);
    sub.stop(time + duration + 0.04);
    lfo.stop(time + duration + 0.04);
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

    if (this.trackId === 'halay') {
      // 118 BPM 16th-note Anatolian Halay (128 steps = 8 lively bars, A + B folk dance arrangement)
      const stepDur = 60 / 118 / 4;
      const s = step % 128;
      const bar = Math.floor(s / 16); // 0..7
      const beat = s % 16; // 0..15
      const isClimax = bar >= 4;
      const isTurnaround = bar === 3 || bar === 7;

      // 1) Driving Anatolian Davul (Tokmak Düm + 16th-note Çubuk çiftleme)
      if (isTurnaround && beat >= 12) {
        // Festive turnaround davul roll: Düm - tek - Düm - Düm
        if (beat === 12 || beat === 14 || beat === 15) {
          this.playDavul(time, true, beat === 15 ? 0.25 : 0.2);
        } else {
          this.playDavul(time, false, 0.18);
        }
      } else {
        if (beat === 0 || beat === 6 || beat === 8 || beat === 12) {
          this.playDavul(time, true, beat === 0 || beat === 8 ? 0.24 : 0.18);
        }
        if (beat === 3 || beat === 4 || beat === 7 || beat === 10 || beat === 11 || beat === 14 || beat === 15) {
          const strongStick = beat === 4 || beat === 14;
          this.playDavul(time, false, strongStick ? 0.16 : 0.115);
        }
      }

      // 2) Zilli Tef / Kaşık shimmer
      if (beat === 4 || beat === 12) {
        this.playTef(time, true, isClimax ? 0.075 : 0.058);
      } else if (isClimax && (beat === 2 || beat === 6 || beat === 10 || beat === 14)) {
        this.playTef(time, false, 0.048);
      }

      // 3) Folk Bass & Bağlama harmonic roots per half-bar
      const barRoots: [number, number][] = [
        [38, 38], // Bar 0: D2 -> D2
        [36, 38], // Bar 1: C2 -> D2
        [38, 41], // Bar 2: D2 -> F2
        [36, 38], // Bar 3: C2 -> D2
        [38, 38], // Bar 4: D2 -> D2
        [36, 43], // Bar 5: C2 -> G2
        [34, 36], // Bar 6: Bb1 -> C2
        [33, 38], // Bar 7: A1 -> D2
      ];
      const bassRoot = beat < 8 ? barRoots[bar][0] : barRoots[bar][1];

      if (beat === 0 || beat === 6 || beat === 8 || beat === 12) {
        this.playWarmTone(time, bassRoot, stepDur * 2.4, 0.16, 'sine', 380);
      }

      // 4) Bağlama rhythmic dem (chord strum)
      if (beat === 0 || beat === 4 || beat === 6 || beat === 8 || beat === 12 || beat === 14) {
        const sazRoot = bassRoot + 12; // D3 / C3 / F3 / G3 / Bb2 / A2
        const sazFifth = sazRoot + 7;
        const accent = beat === 0 || beat === 8;
        this.playBaglama(time, sazRoot, stepDur * (accent ? 2.4 : 1.5), accent ? 0.088 : 0.056);
        this.playBaglama(time + 0.008, sazFifth, stepDur * (accent ? 2.1 : 1.3), accent ? 0.068 : 0.044);
      }

      // 5) Zurna lead + accented Bağlama melody doubling
      const note = HALAY_MELODY[s];
      if (note) {
        const durSec = stepDur * note.dur * 0.96;
        this.playZurna(time, note.midi, durSec, isClimax ? 0.086 : 0.078, note.grace);
        // Double downbeats & energetic 16th runs with crisp bağlama pick
        if (beat === 0 || beat === 4 || beat === 8 || beat === 12 || (bar === 7 && beat < 4)) {
          this.playBaglama(time, note.midi, Math.max(stepDur * 1.4, durSec * 0.85), 0.064);
        }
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
