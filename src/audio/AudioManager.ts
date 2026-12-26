import { BossManager } from '../game/boss/BossRegistry';
import { SettingsManager, AudioSettings } from '../game/settings';
import { isLowFxMode } from '../game/graphics/GlowCache';

type TrackMode = 'none' | 'menu' | 'battle' | 'charms';
type IntensityLevel = 0 | 1 | 2 | 3;

export const AudioManager = {
  ctx: null as AudioContext | null,
  musicOscillators: [] as OscillatorNode[],
  musicIntervals: [] as number[],
  musicTimeouts: [] as number[],
  lookaheadTimerId: null as number | null,
  masterGainNode: null as GainNode | null,
  musicGainNode: null as GainNode | null,
  sfxGainNode: null as GainNode | null,
  gainNode: null as GainNode | null, // backward compatibility for SFX
  compressorNode: null as DynamicsCompressorNode | null,
  musicBusNode: null as GainNode | null,
  musicBusAuxNodes: [] as GainNode[],
  musicRevSends: [] as GainNode[],
  musicDelaySends: [] as GainNode[],
  sfxRevSends: [] as GainNode[],
  musicFilterNode: null as BiquadFilterNode | null,
  reverbNode: null as ConvolverNode | null,
  musicReverbGain: null as GainNode | null,
  sfxReverbGain: null as GainNode | null,
  delayNode: null as DelayNode | null,
  delayFeedbackGain: null as GainNode | null,
  delaySendGain: null as GainNode | null,
  noiseBuffer: null as AudioBuffer | null,
  mediaStreamDestination: null as MediaStreamAudioDestinationNode | null,
  isInitialized: false,
  currentTrack: 'none' as TrackMode,
  currentBossMusicId: '' as string,
  subscribedToSettings: false,
  gestureUnlockAttached: false,
  trackGeneration: 0,

  attachGestureUnlockers() {
    if (this.gestureUnlockAttached || typeof window === 'undefined') return;
    this.gestureUnlockAttached = true;
    const unlock = () => {
      if (this.ctx && this.ctx.state !== 'running') {
        this.ensureResumed();
      }
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('mousedown', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
  },

  ensureResumed() {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') {
      this.ctx.resume().then(() => {
        if (this.ctx && this.ctx.state === 'running' && this.musicBusNode) {
          try {
            this.musicBusNode.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.06);
          } catch {}
        }
      }).catch(() => {});
    }
  },

  init() {
    this.attachGestureUnlockers();
    if (this.isInitialized) {
      this.ensureResumed();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGainNode = this.ctx.createGain();
      this.musicGainNode = this.ctx.createGain();
      this.sfxGainNode = this.ctx.createGain();

      // Master safety compressor so layered battles & impacts sound punchy without clipping
      this.compressorNode = this.ctx.createDynamicsCompressor();
      this.compressorNode.threshold.value = -14;
      this.compressorNode.knee.value = 18;
      this.compressorNode.ratio.value = 4;
      this.compressorNode.attack.value = 0.004;
      this.compressorNode.release.value = 0.16;

      // Music warm filter & dynamic track bus
      this.musicFilterNode = this.ctx.createBiquadFilter();
      this.musicFilterNode.type = 'lowpass';
      this.musicFilterNode.frequency.value = 6800;
      this.musicFilterNode.Q.value = 0.5;

      // Cathedral Impulse Response Reverb (generated once, lightweight 1.1s stereo tail)
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createReverbImpulse(1.1, 3.2);

      this.musicReverbGain = this.ctx.createGain();
      this.musicReverbGain.gain.value = 0.28;

      this.sfxReverbGain = this.ctx.createGain();
      this.sfxReverbGain.gain.value = 0.18;

      // Warm tempo-neutral echo bus for celestial chimes & dream effects
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      this.delayFeedbackGain = this.ctx.createGain();
      this.delayFeedbackGain.gain.value = 0.26;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2100;
      this.delaySendGain = this.ctx.createGain();
      this.delaySendGain.gain.value = 0.22;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedbackGain);
      this.delayFeedbackGain.connect(this.delayNode);
      delayFilter.connect(this.delaySendGain);
      this.delaySendGain.connect(this.musicGainNode);

      // Cached crisp white/pink noise buffer for percussions & kinetic whooshes
      this.noiseBuffer = this.createNoiseBuffer(1.5);

      // Routing
      this.musicFilterNode.connect(this.musicGainNode);
      this.musicReverbGain.connect(this.reverbNode);
      this.sfxReverbGain.connect(this.reverbNode);
      this.reverbNode.connect(this.masterGainNode);

      this.musicGainNode.connect(this.masterGainNode);
      this.sfxGainNode.connect(this.masterGainNode);

      // Pre-allocated quantized SFX reverb send buses (zero per-SFX GainNode creation)
      this.sfxRevSends = [0.1, 0.2, 0.35].map((lvl) => {
        const g = this.ctx!.createGain();
        g.gain.value = lvl;
        g.connect(this.sfxReverbGain!);
        return g;
      });

      this.masterGainNode.connect(this.compressorNode);
      this.compressorNode.connect(this.ctx.destination);

      this.gainNode = this.sfxGainNode;
      this.isInitialized = true;
      this.ensureResumed();

      const audioSettings = SettingsManager.load().audio;
      this.applySettings(audioSettings);

      if (!this.subscribedToSettings) {
        this.subscribedToSettings = true;
        SettingsManager.subscribe((settings) => {
          this.applySettings(settings.audio);
        });
      }
    } catch (e) {
      console.warn('Web Audio API not supported', e);
    }
  },

  createNoiseBuffer(durationSec: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const length = Math.floor(this.ctx.sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Subtle pink-ish warmth blend
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.35) * 0.55;
    }
    return buffer;
  },

  createReverbImpulse(durationSec: number, decay: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.65 + white * 0.35; // gentle high-frequency air damping
        data[i] = lp * env * 0.65;
      }
    }
    return impulse;
  },

  getAudioStream(): MediaStream | null {
    this.init();
    if (this.ctx && this.compressorNode && !this.mediaStreamDestination) {
      try {
        this.mediaStreamDestination = this.ctx.createMediaStreamDestination();
        this.compressorNode.connect(this.mediaStreamDestination);
      } catch {}
    }
    return this.mediaStreamDestination ? this.mediaStreamDestination.stream : null;
  },

  connectMusic(node: AudioNode, reverbSend: number = 0.25, delaySend: number = 0) {
    if (this.musicBusNode) {
      node.connect(this.musicBusNode);
      if (reverbSend > 0 && this.musicRevSends.length === 4) {
        const idx = reverbSend < 0.22 ? 0 : reverbSend < 0.37 ? 1 : reverbSend < 0.52 ? 2 : 3;
        node.connect(this.musicRevSends[idx]);
      }
      if (delaySend > 0 && this.musicDelaySends.length === 3) {
        const idx = delaySend < 0.18 ? 0 : delaySend < 0.3 ? 1 : 2;
        node.connect(this.musicDelaySends[idx]);
      }
    } else if (this.musicGainNode) {
      node.connect(this.musicGainNode);
    } else if (this.gainNode) {
      node.connect(this.gainNode);
    }
  },

  connectSfx(node: AudioNode, reverbSend: number = 0.12) {
    if (!this.gainNode) return;
    node.connect(this.gainNode);
    if (reverbSend > 0 && this.sfxRevSends.length === 3) {
      const idx = reverbSend < 0.15 ? 0 : reverbSend < 0.28 ? 1 : 2;
      node.connect(this.sfxRevSends[idx]);
    }
  },

  humanize(freq: number, cents: number = 35): number {
    const semi = ((Math.random() * 2 - 1) * cents) / 1200;
    return freq * Math.pow(2, semi);
  },

  applySettings(settings: AudioSettings) {
    if (!this.ctx || !this.masterGainNode || !this.musicGainNode || !this.sfxGainNode) return;
    const time = this.ctx.currentTime;
    const effectiveMaster = settings.muted ? 0 : Math.max(0, Math.min(1, settings.masterVolume));
    const effectiveMusic = Math.max(0, Math.min(1, settings.musicVolume));
    const effectiveSfx = Math.max(0, Math.min(1, settings.sfxVolume));

    this.masterGainNode.gain.cancelScheduledValues(time);
    this.masterGainNode.gain.linearRampToValueAtTime(effectiveMaster, time + 0.05);

    this.musicGainNode.gain.cancelScheduledValues(time);
    this.musicGainNode.gain.linearRampToValueAtTime(effectiveMusic, time + 0.05);

    this.sfxGainNode.gain.cancelScheduledValues(time);
    this.sfxGainNode.gain.linearRampToValueAtTime(effectiveSfx, time + 0.05);
  },

  playTestSfx() {
    this.init();
    this.playNailSlash();
  },

  playTestMusicNote() {
    this.init();
    if (!this.ctx || !this.musicGainNode) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.35);

    const oscHarm = this.ctx.createOscillator();
    oscHarm.type = 'sine';
    oscHarm.frequency.setValueAtTime(880, t);
    oscHarm.frequency.exponentialRampToValueAtTime(1760, t + 0.35);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

    osc.connect(gain);
    oscHarm.connect(gain);
    gain.connect(this.musicGainNode);
    if (this.musicReverbGain) gain.connect(this.musicReverbGain);
    osc.start(t);
    oscHarm.start(t);
    osc.stop(t + 0.7);
    oscHarm.stop(t + 0.7);
  },

  // --- Synth Helpers for Rich Music & Drums ---

  ensureMusicBus() {
    if (!this.ctx || !this.musicFilterNode) return;
    const bus = this.ctx.createGain();
    const t = this.ctx.currentTime;
    bus.gain.setValueAtTime(0.001, t);
    bus.gain.linearRampToValueAtTime(1.0, t + 0.35);
    bus.connect(this.musicFilterNode);
    this.musicBusNode = bus;

    // Track-scoped wet send buses wired to musicReverbGain and delayNode
    const revLvls = [0.15, 0.3, 0.45, 0.6];
    this.musicRevSends = this.musicReverbGain
      ? revLvls.map((lvl) => {
          const g = this.ctx!.createGain();
          g.gain.value = lvl;
          g.connect(this.musicReverbGain!);
          return g;
        })
      : [];

    const delLvls = [0.12, 0.24, 0.35];
    this.musicDelaySends = this.delayNode
      ? delLvls.map((lvl) => {
          const g = this.ctx!.createGain();
          g.gain.value = lvl;
          g.connect(this.delayNode!);
          return g;
        })
      : [];

    this.musicBusAuxNodes = [...this.musicRevSends, ...this.musicDelaySends];
  },

  addDroneVoice(
    freq: number,
    type: OscillatorType,
    volume: number,
    cutoff: number,
    fadeIn: number,
    vibratoRate: number,
    vibratoDepth: number,
    detuneCents: number = 0
  ) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detuneCents;

    if (vibratoRate > 0 && vibratoDepth > 0 && !isLowFxMode()) {
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = vibratoRate;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = vibratoDepth;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t);
      this.musicOscillators.push(lfo);
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + fadeIn);

    osc.connect(filter);
    filter.connect(gain);
    this.connectMusic(gain, 0.35, 0);
    osc.start(t);
    this.musicOscillators.push(osc);
  },

  scheduleNote(
    when: number,
    freq: number,
    duration: number,
    options: {
      wave?: OscillatorType;
      harmWave?: OscillatorType;
      harmRatio?: number;
      harmLevel?: number;
      detune?: number;
      volume?: number;
      attack?: number;
      cutoff?: number;
      cutoffEnd?: number;
      q?: number;
      reverb?: number;
      delay?: number;
    }
  ) {
    if (!this.ctx || !this.musicBusNode) return;
    const wave = options.wave ?? 'triangle';
    const vol = options.volume ?? 0.03;
    const attack = options.attack ?? 0.02;
    const cutoff = options.cutoff ?? 1600;
    const cutoffEnd = options.cutoffEnd ?? cutoff * 0.45;

    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, when);
    if (options.detune) osc.detune.value = options.detune;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = options.q ?? 1.0;
    filter.frequency.setValueAtTime(cutoff, when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoffEnd), when + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0002, when + duration);

    osc.connect(filter);

    let hOsc: OscillatorNode | null = null;
    let hGain: GainNode | null = null;
    // Skip secondary harmonic oscillator on rapid ostinatos or Max Optimization mode to reduce audio-thread node churn
    const allowHarm = options.harmWave && options.harmRatio && duration >= 0.45 && !isLowFxMode();
    if (allowHarm) {
      hOsc = this.ctx.createOscillator();
      hOsc.type = options.harmWave!;
      hOsc.frequency.setValueAtTime(freq * options.harmRatio!, when);
      hGain = this.ctx.createGain();
      hGain.gain.value = options.harmLevel ?? 0.35;
      hOsc.connect(hGain);
      hGain.connect(filter);
      hOsc.start(when);
      hOsc.stop(when + duration + 0.04);
    }

    filter.connect(gain);
    this.connectMusic(gain, options.reverb ?? 0.25, options.delay ?? 0.1);
    osc.onended = () => {
      try {
        osc.disconnect();
        hOsc?.disconnect();
        hGain?.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {}
    };
    osc.start(when);
    osc.stop(when + duration + 0.04);
  },

  schedulePercussion(
    when: number,
    kind: 'timpani' | 'kick' | 'snare' | 'hat' | 'bell',
    volume: number = 0.08,
    pitch: number = 1.0
  ) {
    if (!this.ctx || !this.musicBusNode) return;

    if (kind === 'timpani' || kind === 'kick') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const startF = (kind === 'timpani' ? 145 : 120) * pitch;
      const endF = (kind === 'timpani' ? 52 : 42) * pitch;
      const dur = kind === 'timpani' ? 0.38 : 0.22;
      osc.frequency.setValueAtTime(startF, when);
      osc.frequency.exponentialRampToValueAtTime(endF, when + dur * 0.7);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, when);
      gain.gain.linearRampToValueAtTime(volume, when + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0005, when + dur);

      osc.connect(gain);
      this.connectMusic(gain, kind === 'timpani' ? 0.35 : 0.08, 0);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {}
      };
      osc.start(when);
      osc.stop(when + dur + 0.03);
    }

    if ((kind === 'snare' || kind === 'hat' || kind === 'timpani') && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
      filter.frequency.value = kind === 'hat' ? 6200 : kind === 'snare' ? 1850 : 420;
      filter.Q.value = kind === 'hat' ? 1.2 : 1.5;

      const dur = kind === 'hat' ? 0.07 : kind === 'snare' ? 0.16 : 0.12;
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, when);
      noiseGain.gain.linearRampToValueAtTime(volume * (kind === 'timpani' ? 0.28 : 0.55), when + 0.004);
      noiseGain.gain.exponentialRampToValueAtTime(0.0005, when + dur);

      src.connect(filter);
      filter.connect(noiseGain);
      this.connectMusic(noiseGain, kind === 'snare' ? 0.28 : 0.14, 0);
      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          noiseGain.disconnect();
        } catch {}
      };
      src.start(when);
      src.stop(when + dur + 0.02);
    }

    if (kind === 'bell') {
      const base = 880 * pitch;
      [1, 2.756, 5.404].forEach((ratio, idx) => {
        const osc = this.ctx!.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * ratio, when);
        const gain = this.ctx!.createGain();
        const dur = 1.6 / (idx + 1);
        gain.gain.setValueAtTime(0.0005, when);
        gain.gain.linearRampToValueAtTime(volume / (idx * 2 + 1), when + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0002, when + dur);
        osc.connect(gain);
        this.connectMusic(gain, 0.45, 0.2);
        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
          } catch {}
        };
        osc.start(when);
        osc.stop(when + dur + 0.03);
      });
    }
  },

  startLookaheadLoop(stepDurationSec: number, onStep: (stepIndex: number, when: number) => void) {
    if (!this.ctx) return;
    const gen = this.trackGeneration;
    let step = 0;
    let nextStepTime = this.ctx.currentTime + 0.06;

    const tick = () => {
      if (!this.ctx || gen !== this.trackGeneration) return;

      // If AudioContext is suspended (e.g. awaiting user gesture or background tab), pause lookahead cleanly
      if (this.ctx.state !== 'running') {
        nextStepTime = Math.max(nextStepTime, this.ctx.currentTime + 0.05);
        this.lookaheadTimerId = window.setTimeout(tick, 120);
        return;
      }

      const now = this.ctx.currentTime;
      // Clamp stale backlog after frame lag / resume so we never flood WebAudio
      if (nextStepTime < now - 0.08) {
        nextStepTime = now + 0.02;
      }
      const horizon = now + 0.16;
      let stepsThisTick = 0;
      while (nextStepTime < horizon && stepsThisTick < 4) {
        try {
          onStep(step, nextStepTime);
        } catch {}
        nextStepTime += stepDurationSec;
        step++;
        stepsThisTick++;
      }
      this.lookaheadTimerId = window.setTimeout(tick, 45);
    };
    tick();
  },

  playMenuMusic() {
    this.init();
    if (!this.ctx || !this.gainNode) return;
    if (this.currentTrack === 'menu' && this.musicBusNode && this.lookaheadTimerId !== null) return;
    this.stopMusic();
    this.currentTrack = 'menu';
    this.currentBossMusicId = '';
    this.ensureMusicBus();

    // Lush Gothic Hollow Drone + Choir Pad (D minor)
    this.addDroneVoice(73.42, 'sine', 0.055, 380, 2.2, 0.14, 0.6); // D2
    this.addDroneVoice(110.0, 'triangle', 0.032, 420, 2.5, 0.18, 0.9, -4); // A2
    this.addDroneVoice(146.83, 'sawtooth', 0.016, 480, 2.8, 0.22, 1.1, 6); // D3 warm bowed string
    this.addDroneVoice(220.0, 'sine', 0.022, 650, 3.0, 0.26, 0.8); // A3

    // Chord progression roots (Dm -> Bb -> Gm -> A)
    const prog = [
      { bass: 73.42, pad: [293.66, 349.23, 440.0], arp: [293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 349.23, 392.0] },
      { bass: 58.27, pad: [233.08, 293.66, 349.23], arp: [233.08, 293.66, 349.23, 466.16, 440.0, 349.23, 293.66, 349.23] },
      { bass: 98.0, pad: [293.66, 392.0, 466.16], arp: [293.66, 392.0, 466.16, 587.33, 523.25, 466.16, 392.0, 349.23] },
      { bass: 110.0, pad: [277.18, 329.63, 440.0], arp: [277.18, 329.63, 440.0, 554.37, 493.88, 440.0, 329.63, 293.66] }
    ];

    this.startLookaheadLoop(0.68, (step, when) => {
      const bar = Math.floor(step / 8) % prog.length;
      const beatInBar = step % 8;
      const ch = prog[bar];

      // Deep resonant piano bass + choral swell on downbeat
      if (beatInBar === 0) {
        this.scheduleNote(when, ch.bass * 2, 3.2, {
          wave: 'triangle',
          harmWave: 'sine',
          harmRatio: 2,
          harmLevel: 0.35,
          volume: 0.045,
          attack: 0.05,
          cutoff: 620,
          reverb: 0.45
        });
        ch.pad.forEach((pf, idx) => {
          this.scheduleNote(when + idx * 0.04, pf, 4.6, {
            wave: 'sine',
            harmWave: 'triangle',
            harmRatio: 0.5,
            harmLevel: 0.25,
            volume: 0.014,
            attack: 0.9,
            cutoff: 900,
            reverb: 0.55
          });
        });
      }

      // Music-box + gothic piano arpeggio
      const noteFreq = ch.arp[beatInBar];
      this.scheduleNote(when, noteFreq, 1.85, {
        wave: 'sine',
        harmWave: 'triangle',
        harmRatio: 2,
        harmLevel: 0.28,
        volume: 0.036,
        attack: 0.015,
        cutoff: 1900,
        cutoffEnd: 650,
        reverb: 0.45,
        delay: 0.28
      });
    });
  },

  playCharmMenuMusic() {
    this.init();
    if (!this.ctx || !this.gainNode) return;
    if (this.currentTrack === 'charms' && this.musicBusNode && this.lookaheadTimerId !== null) return;
    this.stopMusic();
    this.currentTrack = 'charms';
    this.currentBossMusicId = '';
    this.ensureMusicBus();

    // Mysterious Crystalline Am9 Ambient Pad
    this.addDroneVoice(110.0, 'sine', 0.035, 500, 2.5, 0.18, 0.7);
    this.addDroneVoice(164.81, 'triangle', 0.02, 560, 2.8, 0.22, 0.9, -5);
    this.addDroneVoice(246.94, 'sine', 0.018, 720, 3.2, 0.27, 1.0, 5); // B3 (9th color)

    const chimes = [440.0, 523.25, 659.25, 587.33, 783.99, 659.25, 493.88, 523.25];
    const glassBass = [220.0, 174.61, 146.83, 164.81];

    this.startLookaheadLoop(1.15, (step, when) => {
      if (step % 4 === 0) {
        const bf = glassBass[Math.floor(step / 4) % glassBass.length];
        this.scheduleNote(when, bf, 3.8, {
          wave: 'sine',
          harmWave: 'triangle',
          harmRatio: 1.5,
          harmLevel: 0.25,
          volume: 0.028,
          attack: 0.35,
          cutoff: 820,
          reverb: 0.55
        });
      }
      const cf = chimes[step % chimes.length];
      this.scheduleNote(when, cf, 2.6, {
        wave: 'sine',
        harmWave: 'sine',
        harmRatio: 2.004,
        harmLevel: 0.3,
        volume: 0.026,
        attack: 0.025,
        cutoff: 2200,
        reverb: 0.55,
        delay: 0.35
      });
    });
  },

  getIntensityForPhase(phase: string): IntensityLevel {
    if (phase === 'INTRO') return 0;
    if (phase === 'PHASE_1') return 1;
    if (phase === 'PHASE_2' || phase === 'PHASE_3' || phase === 'PHASE_4' || phase === 'TRANSITION_3_4') return 2;
    return 3; // PHASE_5, PHASE_6, FINAL_VULNERABLE, SOLAR_CALAMITY
  },

  /**
   * Dedicated, high-fidelity dynamic boss compositions with phase escalation
   */
  playBossMusic(bossId: string, phase: string = 'PHASE_1') {
    this.init();
    if (!this.ctx || !this.gainNode) return;
    const intensity = this.getIntensityForPhase(phase);
    const trackKey = `${bossId}_L${intensity}`;
    if (this.currentTrack === 'battle' && this.currentBossMusicId === trackKey && this.musicBusNode && this.lookaheadTimerId !== null) return;

    this.stopMusic();
    this.currentTrack = 'battle';
    this.currentBossMusicId = trackKey;
    this.ensureMusicBus();

    // Dramatic orchestral phase-change stinger when entering Phase 2/3!
    if (intensity >= 2 && this.ctx) {
      const st = this.ctx.currentTime + 0.02;
      const stRoot = bossId === 'aura_eterna' ? 185.0 : bossId === 'moon_lord' ? 130.81 : 110.0;
      const mult = intensity >= 3 ? 1.122 : 1.0; // tense whole-step lift in final climax
      this.schedulePercussion(st, 'timpani', 0.14, 0.78);
      this.schedulePercussion(st, 'bell', 0.08, intensity >= 3 ? 1.15 : 0.92);
      [1, 1.5, 2, 2.378].forEach((r, idx) => {
        this.scheduleNote(st + idx * 0.02, stRoot * r * mult, 1.1, {
          wave: 'sawtooth',
          volume: 0.028,
          attack: 0.015,
          cutoff: 2200,
          cutoffEnd: 480,
          reverb: 0.55
        });
      });
    }

    switch (bossId) {
      case 'absolute_knight': {
        // --- O CAVALEIRO ABSOLUTO (8-Bar A/B Heroic Tragic Orchestral Duel) ---
        // A: Am -> F -> Dm -> E7 | B: Am -> C -> G -> E7 (soaring modulation)
        this.addDroneVoice(55.0, 'sine', 0.055, 340, 1.2, 0.16, 0.45);
        this.addDroneVoice(110.0, 'sawtooth', 0.024, 560 + intensity * 190, 1.5, 0.22, 0.9, -6);
        this.addDroneVoice(110.0, 'sawtooth', 0.022, 560 + intensity * 190, 1.5, 0.24, 0.9, 6);
        this.addDroneVoice(164.81, 'triangle', 0.026 + (intensity >= 2 ? 0.008 : 0), 780, 1.8, 0.28, 1.0);

        const tempoSec = intensity >= 3 ? 0.098 : intensity === 2 ? 0.112 : 0.130;
        const isP2Plus = intensity >= 2;
        const bars = isP2Plus ? [
          // Phase 2/3 Arrangement: raised Bb-minor heroic tragedy (new chords, relentless ostinato!)
          { bass: 116.54, chord: [233.08, 277.18, 349.23], ost: [233.08, 349.23, 466.16, 349.23, 277.18, 349.23, 466.16, 554.37] }, // Bbm
          { bass: 92.5,   chord: [185.0,  233.08, 277.18], ost: [185.0,  277.18, 369.99, 277.18, 466.16, 369.99, 277.18, 369.99] }, // Gb
          { bass: 103.83, chord: [207.65, 261.63, 311.13], ost: [207.65, 311.13, 415.30, 311.13, 523.25, 415.30, 311.13, 415.30] }, // Ab
          { bass: 87.31,  chord: [174.61, 220.0,  261.63], ost: [174.61, 261.63, 349.23, 440.0,  523.25, 440.0,  349.23, 261.63] }, // F7
          { bass: 116.54, chord: [233.08, 277.18, 349.23], ost: [349.23, 466.16, 554.37, 698.46, 554.37, 466.16, 349.23, 466.16] }, // Bbm soar
          { bass: 138.59, chord: [277.18, 349.23, 415.30], ost: [277.18, 415.30, 554.37, 415.30, 698.46, 554.37, 415.30, 554.37] }, // Db
          { bass: 103.83, chord: [207.65, 261.63, 311.13], ost: [311.13, 415.30, 523.25, 622.25, 523.25, 415.30, 311.13, 415.30] }, // Ab
          { bass: 87.31,  chord: [174.61, 220.0,  261.63], ost: [261.63, 349.23, 440.0,  523.25, 698.46, 523.25, 440.0,  349.23] }  // F7
        ] : [
          // Section A (0..3)
          { bass: 110.0, chord: [220.0, 261.63, 329.63], ost: [220.0, 329.63, 261.63, 329.63, 440.0, 329.63, 261.63, 329.63] }, // Am
          { bass: 87.31, chord: [174.61, 220.0, 261.63], ost: [174.61, 261.63, 220.0, 261.63, 349.23, 261.63, 220.0, 261.63] }, // F
          { bass: 73.42, chord: [146.83, 220.0, 293.66], ost: [146.83, 220.0, 293.66, 220.0, 349.23, 293.66, 220.0, 261.63] }, // Dm
          { bass: 82.41, chord: [164.81, 207.65, 246.94], ost: [164.81, 246.94, 329.63, 246.94, 415.30, 329.63, 246.94, 207.65] }, // E7
          // Section B (4..7) — heroic tragic lift
          { bass: 110.0, chord: [220.0, 261.63, 329.63], ost: [329.63, 440.0, 523.25, 440.0, 392.0, 329.63, 261.63, 329.63] }, // Am
          { bass: 130.81, chord: [261.63, 329.63, 392.0], ost: [261.63, 392.0, 329.63, 523.25, 392.0, 329.63, 523.25, 659.25] }, // C
          { bass: 98.0, chord: [196.0, 246.94, 293.66], ost: [196.0, 293.66, 392.0, 293.66, 493.88, 392.0, 293.66, 246.94] }, // G
          { bass: 82.41, chord: [164.81, 207.65, 246.94], ost: [246.94, 329.63, 415.30, 493.88, 659.25, 493.88, 415.30, 329.63] } // E7
        ];

        // 128-step (8-bar A/B) memorable duel melody — distinct fierce anthem in Phase 2/3!
        const leadMelody: number[] = isP2Plus ? [
          698.46, 0, 554.37, 0,  622.25, 0, 698.46, 0,  932.33, 0, 830.61, 0,  698.46, 0, 554.37, 0,
          739.99, 0, 698.46, 0,  554.37, 0, 466.16, 0,  554.37, 0, 739.99, 0,  932.33, 0, 830.61, 0,
          830.61, 0, 698.46, 0,  622.25, 0, 523.25, 0,  622.25, 0, 830.61, 0,  1046.5, 0, 830.61, 0,
          880.0,  0, 698.46, 0,  523.25, 0, 698.46, 0,  1046.5, 0, 932.33, 0,  880.0,  0, 698.46, 0,
          1108.73,0, 932.33, 0,  830.61, 0, 932.33, 0,  1108.73,0, 1244.51,0,  1108.73,0, 932.33, 0,
          1108.73,0, 1046.5, 0,  830.61, 0, 698.46, 0,  830.61, 0, 1108.73,0,  1396.91,0, 1108.73,0,
          1244.51,0, 1046.5, 0,  932.33, 0, 830.61, 0,  698.46, 0, 830.61, 0,  1046.5, 0, 1244.51,0,
          1046.5, 0, 1174.66,0,  1396.91,0, 1046.5, 0,  880.0,  0, 698.46, 0,  880.0,  0, 1046.5, 0
        ] : [
          // A0 (Am)
          440.0, 0, 0, 523.25,  659.25, 0, 587.33, 0,  523.25, 0, 493.88, 0,  440.0, 0, 329.63, 0,
          // A1 (F)
          523.25, 0, 0, 440.0,  349.23, 0, 440.0, 523.25,  698.46, 0, 0, 659.25,  587.33, 0, 523.25, 0,
          // A2 (Dm)
          587.33, 0, 659.25, 0,  698.46, 0, 783.99, 0,  880.0, 0, 783.99, 698.46,  659.25, 0, 587.33, 0,
          // A3 (E7)
          659.25, 0, 0, 587.33,  523.25, 0, 493.88, 0,  415.30, 0, 493.88, 0,  659.25, 0, 0, 0,
          // B0 (Am soaring)
          880.0, 0, 783.99, 0,  659.25, 0, 523.25, 659.25,  880.0, 0, 987.77, 0,  880.0, 0, 659.25, 0,
          // B1 (C triumphant)
          783.99, 0, 659.25, 0,  523.25, 0, 659.25, 783.99,  1046.5, 0, 987.77, 0,  783.99, 0, 659.25, 0,
          // B2 (G wide heroic descent)
          987.77, 0, 880.0, 0,  783.99, 0, 659.25, 0,  587.33, 0, 659.25, 783.99,  987.77, 0, 783.99, 0,
          // B3 (E7 climactic tension into loop)
          830.61, 0, 987.77, 0,  1046.5, 0, 987.77, 830.61,  659.25, 0, 830.61, 0,  987.77, 0, 830.61, 0
        ];

        const counterHarmony: number[] = [
          329.63, 0, 0, 0,  392.0, 0, 0, 0,  329.63, 0, 0, 0,  261.63, 0, 0, 0,
          261.63, 0, 0, 0,  220.0, 0, 0, 0,  349.23, 0, 0, 0,  329.63, 0, 0, 0,
          293.66, 0, 0, 0,  349.23, 0, 0, 0,  440.0, 0, 0, 0,  392.0, 0, 0, 0,
          329.63, 0, 0, 0,  329.63, 0, 0, 0,  246.94, 0, 0, 0,  329.63, 0, 0, 0,
          440.0, 0, 0, 0,  523.25, 0, 0, 0,  440.0, 0, 0, 0,  329.63, 0, 0, 0,
          392.0, 0, 0, 0,  523.25, 0, 0, 0,  659.25, 0, 0, 0,  523.25, 0, 0, 0,
          493.88, 0, 0, 0,  392.0, 0, 0, 0,  293.66, 0, 0, 0,  392.0, 0, 0, 0,
          415.30, 0, 0, 0,  493.88, 0, 0, 0,  329.63, 0, 0, 0,  415.30, 0, 0, 0
        ];

        this.startLookaheadLoop(tempoSec, (step, when) => {
          const phraseIdx = step % 128;
          const bar = Math.floor(phraseIdx / 16) % bars.length;
          const bStep = phraseIdx % 16;
          const cur = bars[bar];
          const isSectionB = bar >= 4;

          // Driving gothic harpsichord/piano ostinato
          const pFreq = cur.ost[bStep % cur.ost.length] * (intensity >= 3 && bStep % 4 === 2 ? 2 : 1);
          this.scheduleNote(when, pFreq, 0.24, {
            wave: 'triangle',
            volume: 0.032 + intensity * 0.004 + (isSectionB ? 0.004 : 0),
            attack: 0.006,
            cutoff: 1650 + intensity * 360 + (isSectionB ? 300 : 0),
            cutoffEnd: 520,
            reverb: 0.28,
            delay: 0.14
          });

          // Punchy Orchestral Brass/String Bass Stabs (faster pedal in P2/P3)
          if (bStep === 0 || bStep === 6 || (intensity >= 2 && (bStep === 10 || bStep === 12)) || (intensity >= 3 && bStep % 4 === 2)) {
            this.scheduleNote(when, cur.bass * (intensity >= 3 && bStep % 8 === 6 ? 2 : 1), intensity >= 3 ? 0.42 : 0.72, {
              wave: 'sawtooth',
              volume: 0.042 + intensity * 0.006,
              attack: 0.02,
              cutoff: 700 + intensity * 210,
              cutoffEnd: 260,
              reverb: 0.3
            });
          }

          // Heroic Violin/Brass Chord Stab on Bar Start
          if (bStep === 0 || (isSectionB && intensity >= 2 && bStep === 8)) {
            cur.chord.forEach((cf, idx) => {
              this.scheduleNote(when + idx * 0.015, cf * (intensity >= 3 && isSectionB ? 2 : 1), 0.85, {
                wave: 'sawtooth',
                volume: 0.015 + intensity * 0.003,
                attack: 0.045,
                cutoff: 1120 + intensity * 260,
                cutoffEnd: 460,
                reverb: 0.4
              });
            });
          }

          // Main Melodic Lead (P2/P3 doubles upper octave on Section B for explosive power!)
          const melFreq = leadMelody[phraseIdx];
          if (melFreq > 0) {
            this.scheduleNote(when, melFreq, tempoSec * 3.8, {
              wave: 'sawtooth',
              harmWave: 'triangle',
              harmRatio: 2,
              harmLevel: intensity >= 2 ? 0.4 : 0.28,
              detune: 3,
              volume: 0.052 + intensity * 0.006,
              attack: 0.03,
              cutoff: 2250 + intensity * 420,
              cutoffEnd: 1050,
              q: 1.4,
              reverb: 0.42,
              delay: 0.2
            });
            if (intensity >= 2 && isSectionB) {
              this.scheduleNote(when, melFreq * 0.5, tempoSec * 3.0, {
                wave: 'sawtooth',
                volume: 0.026,
                attack: 0.035,
                cutoff: 1300,
                reverb: 0.38
              });
            }
          }

          const harmFreq = counterHarmony[phraseIdx];
          if (harmFreq > 0) {
            this.scheduleNote(when, harmFreq, tempoSec * 4.5, {
              wave: 'triangle',
              volume: 0.028 + intensity * 0.004,
              attack: 0.06,
              cutoff: 1450,
              reverb: 0.4
            });
          }

          // Driving War Percussion + Bar 7 dramatic snare turnaround fill
          if (bStep === 0 || bStep === 8 || (intensity >= 2 && bStep === 14) || (intensity >= 3 && bStep === 6)) {
            this.schedulePercussion(when, 'timpani', 0.075 + intensity * 0.018, bar === 7 ? 0.88 : 1.0);
          }
          if (bStep === 4 || bStep === 12 || (bar === 7 && bStep >= 12) || (intensity >= 3 && (bStep === 10 || bStep === 15))) {
            this.schedulePercussion(when, 'snare', 0.048 + intensity * 0.008, bar === 7 ? 1.15 : 1.0);
          }
          if (intensity >= 2 && (bStep % 2 === 1 || (intensity >= 3 && isSectionB))) {
            this.schedulePercussion(when, 'hat', 0.024 + (intensity >= 3 ? 0.006 : 0), 1.15);
          }
        });
        break;
      }

      case 'moon_lord': {
        // --- MOON LORD (Cosmic C-Minor Synthwave Anthem + Haunting Stellar Lead) ---
        this.addDroneVoice(65.41, 'sine', 0.06, 280, 1.2, 0.12, 0.5); // C2 sub
        this.addDroneVoice(130.81, 'sawtooth', 0.022, 600 + intensity * 180, 1.6, 0.35, 1.5, -7);
        this.addDroneVoice(130.81, 'sawtooth', 0.022, 600 + intensity * 180, 1.6, 0.35, 1.5, 7);

        const tempoSec = intensity >= 3 ? 0.118 : intensity === 2 ? 0.135 : 0.155;
        const isMoonP2 = intensity >= 2;
        const lunarBars = isMoonP2 ? [
          // Phase 2 Cosmic Dread: C# minor / D minor phrygian modulation
          { bass: 69.30, arp: [277.18, 329.63, 415.30, 554.37, 493.88, 415.30, 329.63, 415.30], bell: 830.61 }, // C#m
          { bass: 55.00, arp: [220.0,  277.18, 329.63, 440.0,  523.25, 440.0,  329.63, 277.18], bell: 659.25 }, // Amaj
          { bass: 61.74, arp: [246.94, 311.13, 369.99, 493.88, 554.37, 493.88, 369.99, 311.13], bell: 739.99 }, // B
          { bass: 51.91, arp: [207.65, 261.63, 311.13, 415.30, 523.25, 415.30, 311.13, 261.63], bell: 622.25 }  // G#
        ] : [
          { bass: 65.41, arp: [261.63, 311.13, 392.0, 523.25, 466.16, 392.0, 311.13, 392.0], bell: 783.99 }, // Cm7
          { bass: 51.91, arp: [207.65, 261.63, 311.13, 466.16, 392.0, 311.13, 261.63, 311.13], bell: 622.25 }, // Abmaj7
          { bass: 58.27, arp: [233.08, 293.66, 349.23, 523.25, 466.16, 349.23, 293.66, 349.23], bell: 698.46 }, // Bb6
          { bass: 49.0, arp: [196.0, 246.94, 293.66, 493.88, 392.0, 293.66, 246.94, 293.66], bell: 587.33 }    // G
        ];

        const lunarLead: number[] = isMoonP2 ? [
          830.61, 0, 659.25, 0,  739.99, 0, 830.61, 0,  1108.73,0, 987.77, 0,  830.61, 0, 659.25, 0,
          880.0,  0, 659.25, 0,  554.37, 0, 659.25, 0,  880.0,  0, 1046.5, 0,  880.0,  0, 659.25, 0,
          987.77, 0, 739.99, 0,  622.25, 0, 739.99, 0,  987.77, 0, 1108.73,0,  987.77, 0, 739.99, 0,
          1046.5, 0, 830.61, 0,  622.25, 0, 830.61, 0,  1244.51,0, 1046.5, 0,  830.61, 0, 622.25, 0
        ] : [
          523.25, 0, 622.25, 0,  783.99, 0, 0, 698.46,  622.25, 0, 587.33, 0,  523.25, 0, 392.0, 0,
          415.30, 0, 523.25, 0,  622.25, 0, 0, 587.33,  523.25, 0, 466.16, 0,  392.0, 0, 0, 0,
          466.16, 0, 587.33, 0,  698.46, 0, 783.99, 0,  830.61, 0, 783.99, 0,  698.46, 0, 587.33, 0,
          783.99, 0, 0, 698.46,  622.25, 0, 587.33, 0,  493.88, 0, 587.33, 0,  783.99, 0, 0, 0
        ];

        this.startLookaheadLoop(tempoSec, (step, when) => {
          const phraseIdx = step % 64;
          const bar = Math.floor(phraseIdx / 16) % lunarBars.length;
          const bStep = phraseIdx % 16;
          const cur = lunarBars[bar];

          // Driving cosmic arpeggiator
          const af = cur.arp[bStep % cur.arp.length] * (intensity >= 2 && bStep % 8 === 4 ? 2 : 1);
          this.scheduleNote(when, af, 0.28, {
            wave: 'triangle',
            volume: 0.030 + intensity * 0.004,
            attack: 0.008,
            cutoff: 1900 + intensity * 380,
            cutoffEnd: 560,
            reverb: 0.32,
            delay: 0.28
          });

          // Pulsing lunar bassline
          if (bStep % 2 === 0) {
            this.scheduleNote(when, cur.bass * (bStep % 4 === 2 ? 4 : 2), 0.22, {
              wave: 'sawtooth',
              volume: 0.038 + intensity * 0.004,
              attack: 0.01,
              cutoff: 720 + intensity * 200,
              cutoffEnd: 240,
              reverb: 0.1
            });
          }

          // Haunting Cosmic Lead Hook
          const lf = lunarLead[phraseIdx];
          if (lf > 0) {
            this.scheduleNote(when, lf, tempoSec * 3.4, {
              wave: 'sawtooth',
              harmWave: 'sine',
              harmRatio: 2,
              harmLevel: 0.25,
              volume: 0.048 + intensity * 0.005,
              attack: 0.025,
              cutoff: 2400 + intensity * 400,
              cutoffEnd: 950,
              reverb: 0.44,
              delay: 0.3
            });
          }

          if (bStep === 0 || bStep === 10) {
            this.schedulePercussion(when, 'bell', 0.038, cur.bell / 880);
          }

          if (bStep % 4 === 0) {
            this.schedulePercussion(when, 'kick', 0.088, 0.95);
          }
          if (intensity >= 1 && (bStep === 4 || bStep === 12)) {
            this.schedulePercussion(when, 'snare', 0.056, 1.0);
          }
          if (intensity >= 2 && bStep % 2 === 1) {
            this.schedulePercussion(when, 'hat', 0.024, 1.0);
          }
        });
        break;
      }

      case 'aura_eterna': {
        // --- AURA ETERNA (8-Bar A/B Majestic Cathedral Anthem with Phase 2 Ascension) ---
        this.addDroneVoice(92.5, 'sine', 0.052, 380, 1.4, 0.16, 0.5);
        this.addDroneVoice(185.0, 'sawtooth', 0.024, 680 + intensity * 220, 1.8, 0.25, 1.0, -5);
        this.addDroneVoice(277.18, 'triangle', 0.026 + (intensity >= 2 ? 0.008 : 0), 860, 1.8, 0.28, 1.1, 5);

        const tempoSec = intensity >= 3 ? 0.106 : intensity === 2 ? 0.120 : 0.150;
        const isAuraP2 = intensity >= 2;
        const auraProg = isAuraP2 ? [
          // Phase 2 Ascension: G minor / Eb / F / D7 cathedral fury (genuinely new key & chords!)
          { bass: 98.0,   chord: [392.0,  466.16, 587.33], arp: [392.0,  587.33, 466.16, 783.99, 698.46, 587.33, 466.16, 587.33] },
          { bass: 77.78,  chord: [311.13, 392.0,  466.16], arp: [311.13, 466.16, 392.0,  622.25, 587.33, 466.16, 392.0,  466.16] },
          { bass: 87.31,  chord: [349.23, 440.0,  523.25], arp: [349.23, 523.25, 440.0,  698.46, 622.25, 523.25, 440.0,  523.25] },
          { bass: 73.42,  chord: [293.66, 369.99, 440.0],  arp: [293.66, 440.0,  369.99, 587.33, 523.25, 440.0,  369.99, 440.0] },
          { bass: 98.0,   chord: [392.0,  466.16, 587.33], arp: [587.33, 783.99, 932.33, 783.99, 698.46, 587.33, 466.16, 587.33] },
          { bass: 130.81, chord: [261.63, 311.13, 392.0],  arp: [311.13, 392.0,  523.25, 622.25, 523.25, 392.0,  622.25, 783.99] },
          { bass: 87.31,  chord: [349.23, 440.0,  523.25], arp: [440.0,  523.25, 698.46, 880.0,  698.46, 523.25, 880.0,  1046.5] },
          { bass: 116.54, chord: [233.08, 293.66, 349.23], arp: [293.66, 349.23, 466.16, 587.33, 698.46, 587.33, 466.16, 349.23] }
        ] : [
          // Section A: F#m -> Dmaj7 -> E -> C#7
          { bass: 92.5, chord: [369.99, 440.0, 554.37], arp: [369.99, 554.37, 440.0, 739.99, 659.25, 554.37, 440.0, 554.37] },
          { bass: 73.42, chord: [293.66, 369.99, 440.0], arp: [293.66, 440.0, 369.99, 587.33, 554.37, 440.0, 369.99, 440.0] },
          { bass: 82.41, chord: [329.63, 415.30, 493.88], arp: [329.63, 493.88, 415.30, 659.25, 587.33, 493.88, 415.30, 493.88] },
          { bass: 69.30, chord: [277.18, 349.23, 415.30], arp: [277.18, 415.30, 349.23, 554.37, 493.88, 415.30, 349.23, 415.30] },
          // Section B: F#m -> Bm -> E -> A (soaring golden cathedral modulation)
          { bass: 92.5, chord: [369.99, 440.0, 554.37], arp: [554.37, 739.99, 880.0, 739.99, 659.25, 554.37, 440.0, 554.37] },
          { bass: 123.47, chord: [246.94, 293.66, 369.99], arp: [293.66, 369.99, 493.88, 587.33, 493.88, 369.99, 587.33, 739.99] },
          { bass: 82.41, chord: [329.63, 415.30, 493.88], arp: [415.30, 493.88, 659.25, 830.61, 659.25, 493.88, 830.61, 987.77] },
          { bass: 110.0, chord: [220.0, 277.18, 329.63], arp: [277.18, 329.63, 440.0, 554.37, 659.25, 554.37, 440.0, 329.63] }
        ];

        const auraMelody: number[] = isAuraP2 ? [
          932.33, 0, 783.99, 0,  1174.66,0, 1046.5, 0,  932.33, 0, 783.99, 0,  698.46, 0, 587.33, 0,
          783.99, 0, 932.33, 0,  1244.51,0, 1174.66,0,  932.33, 0, 783.99, 0,  622.25, 0, 783.99, 0,
          1046.5, 0, 880.0,  0,  698.46, 0, 880.0,  0,  1046.5, 0, 1174.66,0,  1046.5, 0, 880.0,  0,
          1174.66,0, 932.33, 0,  739.99, 0, 932.33, 0,  1174.66,0, 1046.5, 0,  932.33, 0, 739.99, 0,
          1567.98,0, 1396.91,0,  1174.66,0, 1046.5, 0,  1174.66,0, 1396.91,0,  1567.98,0, 1174.66,0,
          1244.51,0, 1174.66,0,  1046.5, 0, 783.99, 0,  1046.5, 0, 1244.51,0,  1567.98,0, 1244.51,0,
          1396.91,0, 1174.66,0,  1046.5, 0, 880.0,  0,  1046.5, 0, 1396.91,0,  1567.98,0, 1396.91,0,
          1174.66,0, 1046.5, 0,  932.33, 0, 783.99, 0,  932.33, 0, 1174.66,0,  1396.91,0, 1174.66,0
        ] : [
          // A0..A3
          739.99, 0, 0, 880.0,  1108.73, 0, 987.77, 0,  880.0, 0, 739.99, 0,  659.25, 0, 554.37, 0,
          587.33, 0, 739.99, 0,  880.0, 0, 0, 987.77,  1108.73, 0, 880.0, 0,  739.99, 0, 0, 0,
          659.25, 0, 830.61, 0,  987.77, 0, 1108.73, 0,  987.77, 0, 830.61, 0,  739.99, 0, 659.25, 0,
          554.37, 0, 698.46, 0,  830.61, 0, 1108.73, 0,  987.77, 0, 830.61, 698.46,  830.61, 0, 0, 0,
          // B0..B3 (angelic soaring climax)
          1108.73, 0, 987.77, 0,  880.0, 0, 1108.73, 0,  1318.51, 0, 1108.73, 0,  987.77, 0, 880.0, 0,
          987.77, 0, 1174.66, 0,  1108.73, 0, 987.77, 0,  739.99, 0, 880.0, 0,  987.77, 0, 0, 0,
          1318.51, 0, 1108.73, 0,  987.77, 0, 830.61, 0,  987.77, 0, 1108.73, 0,  1318.51, 0, 1108.73, 0,
          1108.73, 0, 880.0, 0,  739.99, 0, 880.0, 0,  1108.73, 0, 987.77, 0,  830.61, 0, 0, 0
        ];

        const auraChoirCounter: number[] = [
          440.0, 0, 0, 0,  0, 0, 0, 0,  554.37, 0, 0, 0,  0, 0, 0, 0,
          369.99, 0, 0, 0,  0, 0, 0, 0,  440.0, 0, 0, 0,  0, 0, 0, 0,
          415.30, 0, 0, 0,  0, 0, 0, 0,  493.88, 0, 0, 0,  0, 0, 0, 0,
          349.23, 0, 0, 0,  0, 0, 0, 0,  415.30, 0, 0, 0,  0, 0, 0, 0,
          554.37, 0, 0, 0,  0, 0, 0, 0,  659.25, 0, 0, 0,  0, 0, 0, 0,
          493.88, 0, 0, 0,  0, 0, 0, 0,  587.33, 0, 0, 0,  0, 0, 0, 0,
          493.88, 0, 0, 0,  0, 0, 0, 0,  659.25, 0, 0, 0,  0, 0, 0, 0,
          440.0, 0, 0, 0,  0, 0, 0, 0,  554.37, 0, 0, 0,  0, 0, 0, 0
        ];

        this.startLookaheadLoop(tempoSec, (step, when) => {
          const phraseIdx = step % 128;
          const bar = Math.floor(phraseIdx / 16) % auraProg.length;
          const bStep = phraseIdx % 16;
          const cur = auraProg[bar];
          const isSectionB = bar >= 4;

          const hf = cur.arp[bStep % cur.arp.length] * (intensity >= 2 && isSectionB && bStep % 8 === 4 ? 2 : 1);
          this.scheduleNote(when, hf, 0.34, {
            wave: 'triangle',
            harmWave: 'sine',
            harmRatio: 2,
            harmLevel: 0.32,
            volume: 0.032 + intensity * 0.004,
            attack: 0.008,
            cutoff: 2150 + intensity * 380,
            cutoffEnd: 720,
            reverb: 0.42,
            delay: 0.24
          });

          if (bStep === 0 || bStep === 8 || (intensity >= 2 && bStep === 12)) {
            this.scheduleNote(when, cur.bass * 2, intensity >= 2 ? 0.85 : 1.15, {
              wave: 'sawtooth',
              volume: 0.042 + intensity * 0.006,
              attack: 0.035,
              cutoff: 900 + intensity * 240,
              reverb: 0.45
            });
            if (bStep === 0) {
              cur.chord.forEach((cf, idx) => {
                this.scheduleNote(when + idx * 0.025, cf, 1.4, {
                  wave: intensity >= 2 ? 'sawtooth' : 'triangle',
                  volume: 0.018 + intensity * 0.004,
                  attack: 0.07,
                  cutoff: 1500 + (intensity >= 2 ? 300 : 0),
                  reverb: 0.52
                });
              });
            }
          }

          const mf = auraMelody[phraseIdx];
          if (mf > 0) {
            this.scheduleNote(when, mf, tempoSec * 3.8, {
              wave: intensity >= 2 ? 'sawtooth' : 'triangle',
              harmWave: 'sine',
              harmRatio: 2,
              harmLevel: 0.34,
              volume: 0.056 + intensity * 0.006,
              attack: 0.02,
              cutoff: 2800 + intensity * 420,
              cutoffEnd: 1200,
              reverb: 0.48,
              delay: 0.28
            });
            this.scheduleNote(when, mf * 0.5, tempoSec * 3.2, {
              wave: 'sawtooth',
              volume: 0.024 + intensity * 0.005,
              attack: 0.035,
              cutoff: 1400 + (intensity >= 2 ? 250 : 0),
              reverb: 0.42
            });
          }

          const cf = auraChoirCounter[phraseIdx];
          if (cf > 0) {
            this.scheduleNote(when, cf, 1.35, {
              wave: 'sine',
              volume: 0.032 + (intensity >= 2 ? 0.006 : 0),
              attack: 0.14,
              cutoff: 1650,
              reverb: 0.56
            });
          }
          if (bStep === 0) {
            this.schedulePercussion(when, 'bell', 0.042, bar % 4 === 0 ? 0.84 : bar % 4 === 2 ? 0.75 : 0.67);
          }

          if (bStep === 0 || bStep === 6 || bStep === 10 || (intensity >= 2 && bStep === 14)) {
            this.schedulePercussion(when, 'timpani', 0.072 + intensity * 0.018, bar === 7 ? 0.92 : 1.0);
          }
          if (bStep === 4 || bStep === 12 || (bar === 7 && bStep >= 12)) {
            this.schedulePercussion(when, 'snare', 0.046 + (intensity >= 2 ? 0.008 : 0), 1.08);
          }
          if (intensity >= 2 && (bStep % 2 === 1 || isSectionB)) {
            this.schedulePercussion(when, 'hat', 0.024, 1.15);
          }
        });
        break;
      }

      default:
      case 'radiance': {
        // --- A RADIÂNCIA PRIMORDIAL (8-Bar A/B Apocalyptic Sacred Choir in D Minor) ---
        this.addDroneVoice(73.42, 'sine', 0.056, 360, 1.2, 0.14, 0.5);
        this.addDroneVoice(146.83, 'sawtooth', 0.024, 640 + intensity * 200, 1.6, 0.25, 1.0, -6);
        this.addDroneVoice(220.0, 'triangle', 0.026 + (intensity >= 2 ? 0.008 : 0), 780, 1.6, 0.28, 0.9, 6);

        const tempoSec = intensity >= 3 ? 0.098 : intensity === 2 ? 0.114 : 0.140;
        const radProg = [
          // Section A: Dm -> Bb -> C -> A
          { bass: 73.42, chord: [293.66, 349.23, 440.0], arp: [293.66, 440.0, 349.23, 587.33, 523.25, 440.0, 349.23, 440.0] },
          { bass: 58.27, chord: [233.08, 293.66, 349.23], arp: [233.08, 349.23, 293.66, 466.16, 440.0, 349.23, 293.66, 349.23] },
          { bass: 65.41, chord: [261.63, 329.63, 392.0], arp: [261.63, 392.0, 329.63, 523.25, 493.88, 392.0, 329.63, 392.0] },
          { bass: 55.0, chord: [220.0, 277.18, 329.63], arp: [220.0, 329.63, 277.18, 440.0, 554.37, 440.0, 329.63, 277.18] },
          // Section B: Dm -> Gm -> C -> A7 (apocalyptic high bridge)
          { bass: 73.42, chord: [293.66, 349.23, 440.0], arp: [440.0, 587.33, 698.46, 587.33, 523.25, 440.0, 349.23, 440.0] },
          { bass: 98.0, chord: [196.0, 233.08, 293.66], arp: [233.08, 293.66, 392.0, 466.16, 587.33, 466.16, 392.0, 293.66] },
          { bass: 65.41, chord: [261.63, 329.63, 392.0], arp: [329.63, 392.0, 523.25, 659.25, 783.99, 659.25, 523.25, 392.0] },
          { bass: 55.0, chord: [220.0, 277.18, 329.63], arp: [277.18, 329.63, 440.0, 554.37, 659.25, 554.37, 440.0, 329.63] }
        ];

        const radLead: number[] = [
          // A0..A3
          587.33, 0, 0, 698.46,  880.0, 0, 783.99, 0,  698.46, 0, 659.25, 0,  587.33, 0, 440.0, 0,
          466.16, 0, 587.33, 0,  698.46, 0, 0, 783.99,  880.0, 0, 698.46, 0,  587.33, 0, 0, 0,
          523.25, 0, 659.25, 0,  783.99, 0, 880.0, 0,  1046.5, 0, 880.0, 0,  783.99, 0, 659.25, 0,
          880.0, 0, 0, 783.99,  698.46, 0, 659.25, 0,  554.37, 0, 659.25, 0,  880.0, 0, 0, 0,
          // B0..B3 (soaring sunburst climax)
          1174.66, 0, 1046.5, 0,  880.0, 0, 698.46, 0,  880.0, 0, 1046.5, 0,  1174.66, 0, 880.0, 0,
          932.33, 0, 880.0, 0,  783.99, 0, 932.33, 0,  1174.66, 0, 932.33, 0,  783.99, 0, 0, 0,
          1046.5, 0, 1174.66, 0,  1318.51, 0, 1174.66, 0,  1046.5, 0, 880.0, 0,  783.99, 0, 659.25, 0,
          1108.73, 0, 880.0, 0,  659.25, 0, 880.0, 0,  1108.73, 0, 1046.5, 0,  880.0, 0, 0, 0
        ];

        this.startLookaheadLoop(tempoSec, (step, when) => {
          const phraseIdx = step % 128;
          const bar = Math.floor(phraseIdx / 16) % radProg.length;
          const bStep = phraseIdx % 16;
          const cur = radProg[bar];
          const isSectionB = bar >= 4;

          const af = cur.arp[bStep % cur.arp.length] * (intensity >= 2 && isSectionB && bStep % 8 === 3 ? 2 : 1);
          this.scheduleNote(when, af, 0.28, {
            wave: 'triangle',
            volume: 0.030 + intensity * 0.004,
            attack: 0.008,
            cutoff: 1980 + intensity * 380,
            cutoffEnd: 620,
            reverb: 0.36,
            delay: 0.2
          });

          if (bStep === 0 || (intensity >= 2 && bStep === 8) || (intensity >= 3 && bStep === 12)) {
            this.scheduleNote(when, cur.bass * 2, intensity >= 3 ? 0.65 : 1.15, {
              wave: 'sawtooth',
              volume: 0.044 + intensity * 0.006,
              attack: 0.03,
              cutoff: 820 + intensity * 240,
              reverb: 0.42
            });
            if (bStep === 0) {
              cur.chord.forEach((cf, idx) => {
                this.scheduleNote(when + idx * 0.02, cf * (intensity >= 3 && isSectionB ? 2 : 1), 1.25, {
                  wave: 'sawtooth',
                  volume: 0.017 + intensity * 0.003,
                  attack: 0.045,
                  cutoff: 1250 + (intensity >= 2 ? 280 : 0),
                  reverb: 0.48
                });
              });
            }
          }

          const rf = radLead[phraseIdx];
          if (rf > 0) {
            this.scheduleNote(when, rf, tempoSec * 3.6, {
              wave: 'sawtooth',
              harmWave: 'triangle',
              harmRatio: 2,
              harmLevel: intensity >= 2 ? 0.38 : 0.28,
              volume: 0.054 + intensity * 0.006,
              attack: 0.022,
              cutoff: 2450 + intensity * 420,
              cutoffEnd: 1100,
              reverb: 0.46,
              delay: 0.25
            });
            if (intensity >= 2 && isSectionB) {
              this.scheduleNote(when, rf * 0.5, tempoSec * 3.0, {
                wave: 'sawtooth',
                volume: 0.024,
                attack: 0.03,
                cutoff: 1300,
                reverb: 0.4
              });
            }
          }

          if (bStep === 0) {
            this.schedulePercussion(when, 'bell', 0.042, bar % 4 === 3 ? 0.92 : 1.0);
          }

          if (bStep === 0 || bStep === 6 || bStep === 12 || (intensity >= 3 && bStep === 9)) {
            this.schedulePercussion(when, 'timpani', 0.075 + intensity * 0.018, bar === 7 ? 0.9 : 1.0);
          }
          if (bStep === 4 || bStep === 10 || bStep === 14 || (bar === 7 && bStep >= 12)) {
            this.schedulePercussion(when, 'snare', 0.048 + (intensity >= 2 ? 0.008 : 0), 1.0);
          }
          if (intensity >= 2 && (bStep % 2 === 1 || (intensity >= 3 && isSectionB))) {
            this.schedulePercussion(when, 'hat', 0.024, 1.12);
          }
        });
        break;
      }
    }
  },

  playPhaseMusic(phase: string) {
    const activeBossId = BossManager.getActiveBossId ? BossManager.getActiveBossId() : 'radiance';
    this.playBossMusic(activeBossId, phase);
  },

  playBattleMusic() {
    const activeBossId = BossManager.getActiveBossId ? BossManager.getActiveBossId() : 'radiance';
    this.playBossMusic(activeBossId, 'PHASE_1');
  },

  stopMusic() {
    this.trackGeneration++;
    if (this.lookaheadTimerId !== null) {
      window.clearTimeout(this.lookaheadTimerId);
      this.lookaheadTimerId = null;
    }
    this.musicIntervals.forEach(id => window.clearInterval(id));
    this.musicIntervals = [];
    this.musicTimeouts.forEach(id => window.clearTimeout(id));
    this.musicTimeouts = [];

    if (this.ctx) {
      const time = this.ctx.currentTime;
      const oldAux = this.musicBusAuxNodes;
      this.musicBusAuxNodes = [];
      this.musicRevSends = [];
      this.musicDelaySends = [];

      if (this.musicBusNode) {
        const oldBus = this.musicBusNode;
        this.musicBusNode = null;
        try {
          oldBus.gain.cancelScheduledValues(time);
          oldBus.gain.setValueAtTime(oldBus.gain.value, time);
          oldBus.gain.linearRampToValueAtTime(0.0001, time + 0.22);
          window.setTimeout(() => {
            try { oldBus.disconnect(); } catch {}
            for (const aux of oldAux) {
              try { aux.disconnect(); } catch {}
            }
          }, 260);
        } catch {}
      } else {
        for (const aux of oldAux) {
          try { aux.disconnect(); } catch {}
        }
      }

      const oldOscs = this.musicOscillators;
      this.musicOscillators = [];
      oldOscs.forEach(osc => {
        try {
          osc.stop(time + 0.24);
          osc.onended = () => { try { osc.disconnect(); } catch {} };
        } catch {}
      });
    } else {
      this.musicOscillators = [];
      this.musicBusAuxNodes = [];
      this.musicRevSends = [];
      this.musicDelaySends = [];
    }

    this.currentTrack = 'none';
    this.currentBossMusicId = '';
  },

  // --- Sound Effects (SFX) ---

  playFilteredNoise(
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    gainPeak: number,
    duration: number,
    reverbSend: number = 0.14
  ) {
    if (!this.ctx || !this.gainNode || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.92 + Math.random() * 0.16;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.015, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0005, t + duration);

    src.connect(filter);
    filter.connect(g);
    this.connectSfx(g, reverbSend);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        g.disconnect();
      } catch {}
    };
    src.start(t);
    src.stop(t + duration + 0.02);
  },

  playNailSlash() {
    this.ensureResumed();
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Crisp air-cutting steel noise sweep
    this.playFilteredNoise('bandpass', 2600, 480, 2.0, 0.25, 0.14, 0.14);

    // 2. Sharp metallic blade whistle (humanized)
    const edgeOsc = this.ctx.createOscillator();
    edgeOsc.type = 'triangle';
    edgeOsc.frequency.setValueAtTime(this.humanize(1540, 55), time);
    edgeOsc.frequency.exponentialRampToValueAtTime(320, time + 0.12);

    const edgeGain = this.ctx.createGain();
    edgeGain.gain.setValueAtTime(0.11, time);
    edgeGain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    edgeOsc.connect(edgeGain);
    this.connectSfx(edgeGain, 0.12);
    edgeOsc.start(time);
    edgeOsc.stop(time + 0.14);

    // 3. Kinetic body whoosh + sub punch
    const whooshOsc = this.ctx.createOscillator();
    whooshOsc.type = 'sawtooth';
    whooshOsc.frequency.setValueAtTime(this.humanize(720, 45), time);
    whooshOsc.frequency.exponentialRampToValueAtTime(105, time + 0.15);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, time);
    filter.frequency.exponentialRampToValueAtTime(360, time + 0.15);
    filter.Q.value = 3.2;

    const whooshGain = this.ctx.createGain();
    whooshGain.gain.setValueAtTime(0.18, time);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    whooshOsc.connect(filter);
    filter.connect(whooshGain);
    this.connectSfx(whooshGain, 0.1);
    whooshOsc.start(time);
    whooshOsc.stop(time + 0.16);
  },

  playNailHit() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Crisp Carapace Crack Noise
    this.playFilteredNoise('bandpass', 2800, 620, 1.7, 0.28, 0.1, 0.2);

    // 2. Iconic Metallic Nail Ring (inharmonic dual chime with pitch humanization)
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(this.humanize(2040, 40), time);
    osc1.frequency.exponentialRampToValueAtTime(760, time + 0.23);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(this.humanize(3080, 40), time);
    osc2.frequency.exponentialRampToValueAtTime(1520, time + 0.19);

    const chimeGain = this.ctx.createGain();
    chimeGain.gain.setValueAtTime(0.26, time);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);

    osc1.connect(chimeGain);
    osc2.connect(chimeGain);
    this.connectSfx(chimeGain, 0.22);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.25);
    osc2.stop(time + 0.25);

    // 3. Visceral Impact Sub Thump
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(195, time);
    subOsc.frequency.exponentialRampToValueAtTime(44, time + 0.12);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.30, time);
    subGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    subOsc.connect(subGain);
    this.connectSfx(subGain, 0.08);
    subOsc.start(time);
    subOsc.stop(time + 0.15);
  },

  playPogo() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('highpass', 3200, 1200, 1.5, 0.12, 0.08, 0.18);

    // 1. Sharp metallic steel rebound
    const clink = this.ctx.createOscillator();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(this.humanize(1560, 35), time);
    clink.frequency.exponentialRampToValueAtTime(640, time + 0.13);

    const clinkGain = this.ctx.createGain();
    clinkGain.gain.setValueAtTime(0.21, time);
    clinkGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    clink.connect(clinkGain);
    this.connectSfx(clinkGain, 0.22);
    clink.start(time);
    clink.stop(time + 0.15);

    // 2. Upward spring lift bounce
    const spring = this.ctx.createOscillator();
    spring.type = 'sine';
    spring.frequency.setValueAtTime(400, time);
    spring.frequency.exponentialRampToValueAtTime(1020, time + 0.15);

    const springGain = this.ctx.createGain();
    springGain.gain.setValueAtTime(0.17, time);
    springGain.gain.exponentialRampToValueAtTime(0.001, time + 0.26);

    spring.connect(springGain);
    this.connectSfx(springGain, 0.14);
    spring.start(time);
    spring.stop(time + 0.28);
  },

  playJump() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 750, 1900, 2.0, 0.09, 0.11, 0.1);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.humanize(250, 40), time);
    osc.frequency.exponentialRampToValueAtTime(530, time + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.07, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    osc.connect(gain);
    this.connectSfx(gain, 0.08);
    osc.start(time);
    osc.stop(time + 0.16);
  },

  playLanding() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('lowpass', 700, 180, 1.2, 0.10, 0.08, 0.12);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.humanize(118, 45), time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    osc.connect(gain);
    this.connectSfx(gain, 0.1);
    osc.start(time);
    osc.stop(time + 0.12);
  },

  playParryClash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Explosive steel spark transient
    this.playFilteredNoise('highpass', 3800, 1400, 1.5, 0.25, 0.16, 0.35);

    // 2. Inharmonic bell steel ring partials (classic katana/nail clash)
    const partials = [
      { f1: 1760, f2: 1220, amp: 0.22, dur: 0.42 },
      { f1: 2637, f2: 2420, amp: 0.15, dur: 0.38 },
      { f1: 3729, f2: 3520, amp: 0.09, dur: 0.30 }
    ];
    partials.forEach(p => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.humanize(p.f1, 20), time);
      osc.frequency.exponentialRampToValueAtTime(p.f2, time + p.dur);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(p.amp, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + p.dur);
      osc.connect(g);
      this.connectSfx(g, 0.32);
      osc.start(time);
      osc.stop(time + p.dur + 0.03);
    });

    // 3. Heavy shock punch
    const punch = this.ctx.createOscillator();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(190, time);
    punch.frequency.exponentialRampToValueAtTime(45, time + 0.16);

    const punchGain = this.ctx.createGain();
    punchGain.gain.setValueAtTime(0.28, time);
    punchGain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    punch.connect(punchGain);
    this.connectSfx(punchGain, 0.12);
    punch.start(time);
    punch.stop(time + 0.19);
  },

  playComboFinisher() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 1900, 320, 2.0, 0.24, 0.22, 0.2);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, time);
    osc.frequency.exponentialRampToValueAtTime(75, time + 0.22);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, time);
    filter.frequency.exponentialRampToValueAtTime(220, time + 0.22);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.20, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.23);

    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.22);
    osc.start(time);
    osc.stop(time + 0.24);
  },

  playDoubleJump() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Monarch Wings flutter + ethereal chime
    this.playFilteredNoise('bandpass', 1400, 3200, 1.8, 0.11, 0.16, 0.24);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, time);
    osc1.frequency.exponentialRampToValueAtTime(1046.5, time + 0.22);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(659.25, time);
    osc2.frequency.exponentialRampToValueAtTime(1318.51, time + 0.24);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.085, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

    osc1.connect(gain);
    osc2.connect(gain);
    this.connectSfx(gain, 0.28);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.38);
    osc2.stop(time + 0.38);
  },

  playDash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 1600, 400, 1.8, 0.16, 0.16, 0.14);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.humanize(290, 40), time);
    osc.frequency.exponentialRampToValueAtTime(85, time + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850, time);
    filter.frequency.exponentialRampToValueAtTime(200, time + 0.18);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.12);
    osc.start(time);
    osc.stop(time + 0.2);
  },

  playFocusTick() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340 + Math.random() * 180, time);
    osc.frequency.exponentialRampToValueAtTime(620, time + 0.06);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.028, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);

    osc.connect(gain);
    this.connectSfx(gain, 0.25);
    osc.start(time);
    osc.stop(time + 0.08);
  },

  playHealComplete() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('highpass', 2400, 4800, 1.4, 0.06, 0.25, 0.35);

    const notes = [349.23, 440.0, 523.25, 698.46, 880.0];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, time + i * 0.035);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.setValueAtTime(0.065 / (1 + i * 0.15), time + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + i * 0.035 + 0.45);

      osc.connect(gain);
      this.connectSfx(gain, 0.38);
      osc.start(time + i * 0.035);
      osc.stop(time + i * 0.035 + 0.48);
    });
  },

  playSpellSoul(isShade: boolean = true) {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', isShade ? 900 : 1400, 260, 2.2, 0.24, 0.36, 0.28);

    const osc = this.ctx.createOscillator();
    osc.type = isShade ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isShade ? 380 : 520, time);
    osc.frequency.exponentialRampToValueAtTime(isShade ? 82 : 175, time + 0.38);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isShade ? 750 : 1100, time);
    filter.frequency.exponentialRampToValueAtTime(isShade ? 230 : 400, time + 0.38);
    filter.Q.value = 4.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.25);
    osc.start(time);
    osc.stop(time + 0.45);

    const screech = this.ctx.createOscillator();
    screech.type = 'sine';
    screech.frequency.setValueAtTime(isShade ? 980 : 1320, time);
    screech.frequency.linearRampToValueAtTime(isShade ? 1480 : 1840, time + 0.08);
    screech.frequency.exponentialRampToValueAtTime(260, time + 0.36);

    const scGain = this.ctx.createGain();
    scGain.gain.setValueAtTime(0.095, time);
    scGain.gain.exponentialRampToValueAtTime(0.0002, time + 0.37);

    screech.connect(scGain);
    this.connectSfx(scGain, 0.3);
    screech.start(time);
    screech.stop(time + 0.39);
  },

  playSpellShriek(isAbyss: boolean = true) {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', isAbyss ? 1200 : 1800, 420, 2.0, 0.26, 0.5, 0.34);

    const bursts = [0, 0.075, 0.15, 0.225];
    bursts.forEach((burstTime, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = isAbyss ? 'sawtooth' : 'triangle';
      const baseF = isAbyss ? 190 + idx * 38 : 280 + idx * 45;
      osc.frequency.setValueAtTime(baseF, time + burstTime);
      osc.frequency.linearRampToValueAtTime(baseF * 1.85, time + burstTime + 0.11);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.68, time + burstTime + 0.3);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = isAbyss ? 1750 : 2300;

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.085, time + burstTime);
      gain.gain.exponentialRampToValueAtTime(0.001, time + burstTime + 0.33);

      osc.connect(filter);
      filter.connect(gain);
      this.connectSfx(gain, 0.3);

      osc.start(time + burstTime);
      osc.stop(time + burstTime + 0.35);
    });

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(80, time);
    sub.frequency.exponentialRampToValueAtTime(30, time + 0.6);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.20, time);
    subG.gain.exponentialRampToValueAtTime(0.001, time + 0.62);
    sub.connect(subG);
    this.connectSfx(subG, 0.15);
    sub.start(time);
    sub.stop(time + 0.64);
  },

  playDreamNailCharge() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach(f => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.linearRampToValueAtTime(f * 1.38, time + 0.28);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.015, time);
      gain.gain.linearRampToValueAtTime(0.055, time + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0002, time + 0.31);

      osc.connect(gain);
      this.connectSfx(gain, 0.42);
      osc.start(time);
      osc.stop(time + 0.33);
    });
  },

  playDreamNailSlash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('highpass', 2200, 900, 1.5, 0.14, 0.22, 0.35);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(840, time);
    osc.frequency.exponentialRampToValueAtTime(220, time + 0.22);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, time);
    filter.frequency.exponentialRampToValueAtTime(480, time + 0.22);
    filter.Q.value = 5.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.35);
    osc.start(time);
    osc.stop(time + 0.26);

    const sparkles = [1318.51, 1567.98, 2093.0, 2637.02];
    sparkles.forEach((sf, idx) => {
      const sOsc = this.ctx!.createOscillator();
      sOsc.type = 'sine';
      sOsc.frequency.setValueAtTime(sf, time + idx * 0.028);
      const sGain = this.ctx!.createGain();
      sGain.gain.setValueAtTime(0.055, time + idx * 0.028);
      sGain.gain.exponentialRampToValueAtTime(0.0002, time + idx * 0.028 + 0.38);
      sOsc.connect(sGain);
      this.connectSfx(sGain, 0.45);
      sOsc.start(time + idx * 0.028);
      sOsc.stop(time + idx * 0.028 + 0.4);
    });
  },

  playDreamNailHit() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const bellNotes = [587.33, 880.0, 1174.66, 1760.0];
    bellNotes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.11 / (i + 1), time);
      gain.gain.exponentialRampToValueAtTime(0.0002, time + 0.9);

      osc.connect(gain);
      this.connectSfx(gain, 0.48);
      osc.start(time);
      osc.stop(time + 0.95);
    });

    const soulOsc = this.ctx.createOscillator();
    soulOsc.type = 'triangle';
    soulOsc.frequency.setValueAtTime(140, time);
    soulOsc.frequency.exponentialRampToValueAtTime(340, time + 0.35);
    const soulG = this.ctx.createGain();
    soulG.gain.setValueAtTime(0.15, time);
    soulG.gain.exponentialRampToValueAtTime(0.001, time + 0.42);
    soulOsc.connect(soulG);
    this.connectSfx(soulG, 0.3);
    soulOsc.start(time);
    soulOsc.stop(time + 0.44);
  },

  playBossTeleport() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 1800, 600, 2.4, 0.14, 0.28, 0.32);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.humanize(780, 40), time);
    osc.frequency.exponentialRampToValueAtTime(1680, time + 0.14);
    osc.frequency.exponentialRampToValueAtTime(420, time + 0.32);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.085, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.33);

    osc.connect(gain);
    this.connectSfx(gain, 0.32);
    osc.start(time);
    osc.stop(time + 0.35);
  },

  playBossAttack() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 1200, 380, 1.8, 0.12, 0.25, 0.22);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.humanize(310, 40), time);
    osc.frequency.linearRampToValueAtTime(620, time + 0.1);
    osc.frequency.exponentialRampToValueAtTime(150, time + 0.3);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

    osc.connect(gain);
    this.connectSfx(gain, 0.22);
    osc.start(time);
    osc.stop(time + 0.36);
  },

  playBeamTelegraph() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, time);
    osc.frequency.exponentialRampToValueAtTime(1760, time + 0.42);

    const harm = this.ctx.createOscillator();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(420, time);
    harm.frequency.exponentialRampToValueAtTime(880, time + 0.42);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.005, time);
    gain.gain.linearRampToValueAtTime(0.05, time + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.44);

    osc.connect(gain);
    harm.connect(gain);
    this.connectSfx(gain, 0.32);
    osc.start(time);
    harm.start(time);
    osc.stop(time + 0.46);
    harm.stop(time + 0.46);
  },

  playBeamFire() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Searing plasma laser crackle + roar
    this.playFilteredNoise('bandpass', 2600, 620, 1.5, 0.22, 0.30, 0.28);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.humanize(1180, 30), time);
    osc.frequency.exponentialRampToValueAtTime(160, time + 0.28);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.13, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.29);

    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.28);
    osc.start(time);
    osc.stop(time + 0.31);

    // Sub laser thump
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, time);
    sub.frequency.exponentialRampToValueAtTime(44, time + 0.22);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.16, time);
    sg.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    sub.connect(sg);
    this.connectSfx(sg, 0.12);
    sub.start(time);
    sub.stop(time + 0.25);
  },

  playSwordBurst() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('highpass', 2800, 1100, 1.6, 0.10, 0.14, 0.22);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.humanize(1140, 50), time);
    osc.frequency.exponentialRampToValueAtTime(460, time + 0.17);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.095, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    osc.connect(gain);
    this.connectSfx(gain, 0.22);
    osc.start(time);
    osc.stop(time + 0.2);
  },

  playSwordWall() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 1100, 2200, 1.8, 0.13, 0.32, 0.25);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, time);
    osc.frequency.linearRampToValueAtTime(860, time + 0.25);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1050;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.095, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.26);
    osc.start(time);
    osc.stop(time + 0.38);
  },

  playWallOfLight() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 600, 1600, 1.4, 0.14, 0.45, 0.35);

    [220, 329.63].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.linearRampToValueAtTime(f * 2, time + 0.42);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.11 / (idx + 1), time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.52);
      osc.connect(gain);
      this.connectSfx(gain, 0.35);
      osc.start(time);
      osc.stop(time + 0.54);
    });
  },

  playShadeCloakDash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('lowpass', 950, 180, 1.6, 0.18, 0.24, 0.22);

    const oscSub = this.ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(135, time);
    oscSub.frequency.exponentialRampToValueAtTime(42, time + 0.24);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.001, time);
    subGain.gain.linearRampToValueAtTime(0.20, time + 0.02);
    subGain.gain.exponentialRampToValueAtTime(0.001, time + 0.26);

    oscSub.connect(subGain);
    this.connectSfx(subGain, 0.18);
    oscSub.start(time);
    oscSub.stop(time + 0.27);

    const oscVoid = this.ctx.createOscillator();
    oscVoid.type = 'triangle';
    oscVoid.frequency.setValueAtTime(245, time);
    oscVoid.frequency.exponentialRampToValueAtTime(92, time + 0.22);

    const voidFilter = this.ctx.createBiquadFilter();
    voidFilter.type = 'bandpass';
    voidFilter.frequency.setValueAtTime(440, time);
    voidFilter.frequency.exponentialRampToValueAtTime(155, time + 0.22);
    voidFilter.Q.value = 4.5;

    const voidGain = this.ctx.createGain();
    voidGain.gain.setValueAtTime(0.001, time);
    voidGain.gain.linearRampToValueAtTime(0.13, time + 0.025);
    voidGain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);

    oscVoid.connect(voidFilter);
    voidFilter.connect(voidGain);
    this.connectSfx(voidGain, 0.24);
    oscVoid.start(time);
    oscVoid.stop(time + 0.26);
  },

  playDesolateDiveStall() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, time);
    osc.frequency.linearRampToValueAtTime(560, time + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, time);
    gain.gain.linearRampToValueAtTime(0.095, time + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(gain);
    this.connectSfx(gain, 0.25);
    osc.start(time);
    osc.stop(time + 0.15);
  },

  playDesolateDiveImpact() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('lowpass', 1400, 160, 1.3, 0.25, 0.26, 0.28);

    const oscPunch = this.ctx.createOscillator();
    oscPunch.type = 'triangle';
    oscPunch.frequency.setValueAtTime(300, time);
    oscPunch.frequency.exponentialRampToValueAtTime(55, time + 0.18);

    const punchGain = this.ctx.createGain();
    punchGain.gain.setValueAtTime(0.24, time);
    punchGain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);

    oscPunch.connect(punchGain);
    this.connectSfx(punchGain, 0.2);
    oscPunch.start(time);
    oscPunch.stop(time + 0.26);

    [220, 330, 440].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, time + 0.36);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.075 / (idx + 1), time);
      gain.gain.exponentialRampToValueAtTime(0.0002, time + 0.38);

      osc.connect(gain);
      this.connectSfx(gain, 0.3);
      osc.start(time);
      osc.stop(time + 0.4);
    });
  },

  playDescendingDarkStall() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(340, time + 0.12);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, time);
    filter.frequency.linearRampToValueAtTime(840, time + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.02, time);
    gain.gain.linearRampToValueAtTime(0.12, time + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.25);
    osc.start(time);
    osc.stop(time + 0.15);
  },

  playDescendingDarkImpact() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('lowpass', 1200, 120, 1.4, 0.30, 0.38, 0.34);

    const oscSub = this.ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(180, time);
    oscSub.frequency.exponentialRampToValueAtTime(34, time + 0.3);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.32, time);
    subGain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);

    oscSub.connect(subGain);
    this.connectSfx(subGain, 0.22);
    oscSub.start(time);
    oscSub.stop(time + 0.42);

    const oscVoid = this.ctx.createOscillator();
    oscVoid.type = 'sawtooth';
    oscVoid.frequency.setValueAtTime(260, time);
    oscVoid.frequency.exponentialRampToValueAtTime(52, time + 0.35);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, time);
    filter.frequency.exponentialRampToValueAtTime(120, time + 0.35);
    filter.Q.value = 4;

    const voidGain = this.ctx.createGain();
    voidGain.gain.setValueAtTime(0.20, time);
    voidGain.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

    oscVoid.connect(filter);
    filter.connect(voidGain);
    this.connectSfx(voidGain, 0.3);
    oscVoid.start(time);
    oscVoid.stop(time + 0.48);

    [0.06, 0.13, 0.21].forEach((delay, idx) => {
      const oscEcho = this.ctx!.createOscillator();
      oscEcho.type = 'sine';
      oscEcho.frequency.setValueAtTime(115 / (idx + 1), time + delay);
      oscEcho.frequency.exponentialRampToValueAtTime(38, time + delay + 0.25);

      const gainEcho = this.ctx!.createGain();
      gainEcho.gain.setValueAtTime(0.095 / (idx + 1), time + delay);
      gainEcho.gain.exponentialRampToValueAtTime(0.0002, time + delay + 0.26);

      oscEcho.connect(gainEcho);
      this.connectSfx(gainEcho, 0.32);
      oscEcho.start(time + delay);
      oscEcho.stop(time + delay + 0.28);
    });
  },

  playFloorBreak() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 900, 180, 1.2, 0.25, 0.24, 0.25);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(gain);
    this.connectSfx(gain, 0.22);
    osc.start(time);
    osc.stop(time + 0.24);
  },

  playOrbSpawn() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.humanize(640, 45), time);
    osc.frequency.exponentialRampToValueAtTime(1320, time + 0.13);

    const harm = this.ctx.createOscillator();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(960, time);
    harm.frequency.exponentialRampToValueAtTime(1980, time + 0.13);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.065, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    osc.connect(gain);
    harm.connect(gain);
    this.connectSfx(gain, 0.3);
    osc.start(time);
    harm.start(time);
    osc.stop(time + 0.18);
    harm.stop(time + 0.18);
  },

  playSpikesErupt() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 1800, 620, 2.0, 0.16, 0.16, 0.18);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.linearRampToValueAtTime(340, time + 0.08);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.1, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.18);
    osc.start(time);
    osc.stop(time + 0.2);
  },

  playBigBeamCharge() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 300, 2400, 2.5, 0.14, 0.8, 0.35);

    [150, 225].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.exponentialRampToValueAtTime(f * 5.2, time + 0.8);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(450, time);
      filter.frequency.exponentialRampToValueAtTime(1900, time + 0.8);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.02, time);
      gain.gain.linearRampToValueAtTime(0.11 / (idx + 1), time + 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.88);

      osc.connect(filter);
      filter.connect(gain);
      this.connectSfx(gain, 0.36);
      osc.start(time);
      osc.stop(time + 0.9);
    });
  },

  playBossStagger() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('lowpass', 1100, 140, 1.3, 0.28, 0.55, 0.38);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.65);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.72);

    osc.connect(gain);
    this.connectSfx(gain, 0.35);
    osc.start(time);
    osc.stop(time + 0.75);
  },

  playFinalClimax() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    this.playFilteredNoise('bandpass', 2400, 220, 1.2, 0.25, 1.2, 0.5);

    const chord = [220, 277.18, 329.63, 440, 554.37, 659.25];
    chord.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400 + idx * 280, time);
      filter.frequency.exponentialRampToValueAtTime(420, time + 3.0);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.11, time + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0005, time + 3.1);

      osc.connect(filter);
      filter.connect(gain);
      this.connectSfx(gain, 0.52);
      osc.start(time);
      osc.stop(time + 3.25);
    });
  },

  playBossTelegraph(pitchScale: number = 1.0) {
    this.ensureResumed();
    if (!this.ctx || !this.gainNode) return;
    const t = this.ctx.currentTime;

    // Distinct high glint chime so every boss attack has an unmistakable audible warning
    const glint = this.ctx.createOscillator();
    glint.type = 'triangle';
    glint.frequency.setValueAtTime(660 * pitchScale, t);
    glint.frequency.exponentialRampToValueAtTime(1180 * pitchScale, t + 0.16);

    const glintHarm = this.ctx.createOscillator();
    glintHarm.type = 'sine';
    glintHarm.frequency.setValueAtTime(990 * pitchScale, t);
    glintHarm.frequency.exponentialRampToValueAtTime(1770 * pitchScale, t + 0.14);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.095, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.22);

    glint.connect(g);
    glintHarm.connect(g);
    this.connectSfx(g, 0.28);
    glint.start(t);
    glintHarm.start(t);
    glint.stop(t + 0.24);
    glintHarm.stop(t + 0.24);
  },

  playVictoryFanfare() {
    this.init();
    this.ensureResumed();
    if (!this.ctx || !this.gainNode) return;
    const t = this.ctx.currentTime;

    // 1. Deep resonant finality boom (Hollow Knight boss-slain shockwave)
    this.playFilteredNoise('lowpass', 1800, 120, 1.1, 0.34, 0.9, 0.45);
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, t);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.85);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.36, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    sub.connect(subG);
    this.connectSfx(subG, 0.25);
    sub.start(t);
    sub.stop(t + 1.05);

    // 2. Ascending golden heroic fanfare arpeggio (D Major resolution)
    const arpeggio = [
      { f: 293.66, delay: 0.05, dur: 2.8, vol: 0.14 }, // D4
      { f: 440.0,  delay: 0.22, dur: 2.6, vol: 0.13 }, // A4
      { f: 587.33, delay: 0.39, dur: 2.5, vol: 0.14 }, // D5
      { f: 739.99, delay: 0.56, dur: 2.4, vol: 0.12 }, // F#5
      { f: 880.0,  delay: 0.74, dur: 2.6, vol: 0.15 }, // A5
      { f: 1174.66, delay: 0.92, dur: 2.8, vol: 0.14 } // D6
    ];

    arpeggio.forEach((n) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, t + n.delay);

      const brass = this.ctx!.createOscillator();
      brass.type = 'sawtooth';
      brass.frequency.setValueAtTime(n.f * 0.5, t + n.delay);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t + n.delay);
      filter.frequency.exponentialRampToValueAtTime(700, t + n.delay + n.dur);

      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0005, t + n.delay);
      g.gain.linearRampToValueAtTime(n.vol, t + n.delay + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0004, t + n.delay + n.dur);

      osc.connect(filter);
      brass.connect(filter);
      filter.connect(g);
      this.connectSfx(g, 0.55);

      osc.start(t + n.delay);
      brass.start(t + n.delay);
      osc.stop(t + n.delay + n.dur + 0.05);
      brass.stop(t + n.delay + n.dur + 0.05);
    });

    // 3. Bright Cathedral Triumph Bell on resolve
    const bellBase = 1174.66;
    [1, 2.0, 2.756].forEach((ratio, idx) => {
      const bOsc = this.ctx!.createOscillator();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(bellBase * ratio, t + 0.92);
      const bG = this.ctx!.createGain();
      bG.gain.setValueAtTime(0.0005, t + 0.92);
      bG.gain.linearRampToValueAtTime(0.09 / (idx + 1), t + 0.94);
      bG.gain.exponentialRampToValueAtTime(0.0003, t + 3.2);
      bOsc.connect(bG);
      this.connectSfx(bG, 0.55);
      bOsc.start(t + 0.92);
      bOsc.stop(t + 3.3);
    });
  },

  playPlayerHurt() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Visceral Shell Shatter Noise
    this.playFilteredNoise('bandpass', 2200, 420, 1.6, 0.28, 0.16, 0.25);

    // 2. Shell Crack Transient
    const crack = this.ctx.createOscillator();
    crack.type = 'sawtooth';
    crack.frequency.setValueAtTime(480, time);
    crack.frequency.exponentialRampToValueAtTime(72, time + 0.14);

    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1400, time);
    crackFilter.frequency.exponentialRampToValueAtTime(300, time + 0.14);
    crackFilter.Q.value = 3;

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.24, time);
    crackGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    this.connectSfx(crackGain, 0.18);
    crack.start(time);
    crack.stop(time + 0.16);

    // 3. Heavy Void Body Thump
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(145, time);
    thump.frequency.exponentialRampToValueAtTime(36, time + 0.19);

    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(0.30, time);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, time + 0.21);

    thump.connect(thumpGain);
    this.connectSfx(thumpGain, 0.12);
    thump.start(time);
    thump.stop(time + 0.22);

    // 4. Eerie Mask Ring
    const ring = this.ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(220, time);
    ring.frequency.exponentialRampToValueAtTime(110, time + 0.35);

    const ringGain = this.ctx.createGain();
    ringGain.gain.setValueAtTime(0.08, time);
    ringGain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

    ring.connect(ringGain);
    this.connectSfx(ringGain, 0.28);
    ring.start(time);
    ring.stop(time + 0.38);
  },

  playCustomSound(type: string) {
    this.ensureResumed();
    if (!this.ctx || !this.gainNode) return;
    try {
      switch (type) {
        case 'laser':
          this.playBeamFire();
          break;
        case 'impact':
          this.playDesolateDiveImpact();
          break;
        case 'teleport':
          this.playBossTeleport();
          break;
        case 'radiance_scream':
        case 'charge':
          this.playBigBeamCharge();
          break;
        case 'radiance_defeat':
          this.playFinalClimax();
          break;
        case 'spell':
          this.playSpellShriek();
          break;
        case 'nail_hit':
          this.playNailHit();
          break;
        case 'parry':
          this.playParryClash();
          break;
        case 'dive':
          this.playDesolateDiveStall();
          break;
        case 'dream_nail':
          this.playDreamNailSlash();
          break;
        case 'dash':
          this.playDash();
          break;
        case 'focus_charge':
          this.playDreamNailCharge();
          break;
        case 'focus_heal':
          this.playHealComplete();
          break;
        default:
          this.playSwordBurst();
          break;
      }
    } catch {
      // safe fallback
    }
  },

  playSound(type: 'hover' | 'select' | 'bind' | 'apply' | 'cancel' | 'error' | 'achievement') {
    this.init();
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    osc.connect(oscGain);
    this.connectSfx(oscGain, type === 'achievement' ? 0.35 : 0.14);

    if (type === 'hover') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(840, time);
      osc.frequency.exponentialRampToValueAtTime(620, time + 0.05);
      oscGain.gain.setValueAtTime(0.024, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
      osc.start(time);
      osc.stop(time + 0.06);
    } else if (type === 'select') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, time);
      osc.frequency.exponentialRampToValueAtTime(1420, time + 0.08);
      oscGain.gain.setValueAtTime(0.055, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      osc.start(time);
      osc.stop(time + 0.12);
    } else if (type === 'bind') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, time);
      osc.frequency.linearRampToValueAtTime(1200, time + 0.1);
      oscGain.gain.setValueAtTime(0, time);
      oscGain.gain.linearRampToValueAtTime(0.06, time + 0.05);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
      osc.start(time);
      osc.stop(time + 0.24);
    } else if (type === 'apply') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, time);
      osc.frequency.linearRampToValueAtTime(880, time + 0.12);
      oscGain.gain.setValueAtTime(0.11, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
      osc.start(time);
      osc.stop(time + 0.42);
    } else if (type === 'cancel') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, time);
      osc.frequency.linearRampToValueAtTime(150, time + 0.15);
      oscGain.gain.setValueAtTime(0.05, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.start(time);
      osc.stop(time + 0.17);
    } else if (type === 'error') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.linearRampToValueAtTime(110, time + 0.1);
      oscGain.gain.setValueAtTime(0.032, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
      osc.start(time);
      osc.stop(time + 0.13);
    } else if (type === 'achievement') {
      const osc2 = this.ctx.createOscillator();
      const osc2Gain = this.ctx.createGain();
      osc2.connect(osc2Gain);
      this.connectSfx(osc2Gain, 0.35);

      osc.type = 'sine';
      osc2.type = 'triangle';

      osc.frequency.setValueAtTime(783.99, time);
      osc.frequency.setValueAtTime(1046.5, time + 0.12);

      osc2.frequency.setValueAtTime(1567.98, time);
      osc2.frequency.setValueAtTime(2093.0, time + 0.12);

      oscGain.gain.setValueAtTime(0, time);
      oscGain.gain.linearRampToValueAtTime(0.12, time + 0.02);
      oscGain.gain.setValueAtTime(0.06, time + 0.11);
      oscGain.gain.linearRampToValueAtTime(0.14, time + 0.14);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.85);

      osc2Gain.gain.setValueAtTime(0, time);
      osc2Gain.gain.linearRampToValueAtTime(0.04, time + 0.02);
      osc2Gain.gain.setValueAtTime(0.02, time + 0.11);
      osc2Gain.gain.linearRampToValueAtTime(0.05, time + 0.14);
      osc2Gain.gain.exponentialRampToValueAtTime(0.001, time + 0.65);

      osc.start(time);
      osc.stop(time + 0.88);
      osc2.start(time);
      osc2.stop(time + 0.88);
    }
  },

  playCharmHover() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(950, time);
    osc.frequency.exponentialRampToValueAtTime(750, time + 0.04);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.025, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    osc.connect(gain);
    this.connectSfx(gain, 0.15);
    osc.start(time);
    osc.stop(time + 0.05);
  },

  playCharmEquip() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const oscThud = this.ctx.createOscillator();
    oscThud.type = 'triangle';
    oscThud.frequency.setValueAtTime(185, time);
    oscThud.frequency.exponentialRampToValueAtTime(58, time + 0.12);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.13, time);
    thudGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    oscThud.connect(thudGain);
    this.connectSfx(thudGain, 0.16);
    oscThud.start(time);
    oscThud.stop(time + 0.16);

    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time + idx * 0.03);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.055 / (idx + 1), time + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0002, time + idx * 0.03 + 0.36);

      osc.connect(gain);
      this.connectSfx(gain, 0.32);
      osc.start(time + idx * 0.03);
      osc.stop(time + idx * 0.03 + 0.4);
    });
  },

  playCharmUnequip() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, time);
    osc.frequency.linearRampToValueAtTime(320, time + 0.15);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    osc.connect(gain);
    this.connectSfx(gain, 0.18);
    osc.start(time);
    osc.stop(time + 0.18);
  },

  playCharmError() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    this.connectSfx(gain, 0.1);
    osc.start(time);
    osc.stop(time + 0.2);
  },

  playCharmPreset() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time + idx * 0.04);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.06, time + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, time + idx * 0.04 + 0.45);

      osc.connect(gain);
      this.connectSfx(gain, 0.35);
      osc.start(time + idx * 0.04);
      osc.stop(time + idx * 0.04 + 0.5);
    });
  }
};
