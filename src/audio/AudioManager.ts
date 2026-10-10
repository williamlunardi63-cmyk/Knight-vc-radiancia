import { BossManager } from '../game/boss/BossRegistry';
import { SettingsManager, AudioSettings } from '../game/settings';

export const AudioManager = {
  ctx: null as AudioContext | null,
  musicOscillators: [] as OscillatorNode[],
  musicIntervals: [] as number[],
  masterGainNode: null as GainNode | null,
  musicGainNode: null as GainNode | null,
  sfxGainNode: null as GainNode | null,
  gainNode: null as GainNode | null, // backward compatibility for sound effects
  mediaStreamDestination: null as MediaStreamAudioDestinationNode | null,
  isInitialized: false,
  currentTrack: 'none' as 'none' | 'menu' | 'battle' | 'charms',
  currentBossMusicId: '' as string,
  subscribedToSettings: false,

  init() {
    if (this.isInitialized) return;
    try {
      this.ctx = new window.AudioContext();
      this.masterGainNode = this.ctx.createGain();
      this.musicGainNode = this.ctx.createGain();
      this.sfxGainNode = this.ctx.createGain();
      this.mediaStreamDestination = this.ctx.createMediaStreamDestination();

      this.musicGainNode.connect(this.masterGainNode);
      this.sfxGainNode.connect(this.masterGainNode);
      this.masterGainNode.connect(this.ctx.destination);
      this.masterGainNode.connect(this.mediaStreamDestination);

      // Point gainNode to sfxGainNode so all existing sound effects route through SFX volume
      this.gainNode = this.sfxGainNode;
      this.isInitialized = true;

      const audioSettings = SettingsManager.load().audio;
      this.applySettings(audioSettings);

      if (!this.subscribedToSettings) {
        this.subscribedToSettings = true;
        SettingsManager.subscribe((settings) => {
          this.applySettings(settings.audio);
        });
      }
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  },

  getAudioStream(): MediaStream | null {
    this.init();
    return this.mediaStreamDestination ? this.mediaStreamDestination.stream : null;
  },

  connectMusic(node: AudioNode) {
    if (this.musicGainNode) {
      node.connect(this.musicGainNode);
    } else if (this.gainNode) {
      node.connect(this.gainNode);
    }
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

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

    osc.connect(gain);
    gain.connect(this.musicGainNode);
    osc.start(t);
    osc.stop(t + 0.65);
  },

  playMenuMusic() {
    if (!this.ctx || !this.gainNode) return;
    if (this.currentTrack === 'menu') return;
    this.stopMusic();
    this.currentTrack = 'menu';
    this.currentBossMusicId = '';

    const time = this.ctx.currentTime;

    // 1. Deep, resonant cello drone (D minor / A minor warm gothic chords)
    const droneFreqs = [73.42, 110.00, 146.83, 220.00]; // D2, A2, D3, A3
    droneFreqs.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;

      // Slow mystical undulating vibrato
      const lfo = this.ctx!.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.15 + i * 0.04;
      const lfoGain = this.ctx!.createGain();
      lfoGain.gain.value = 1.2;
      lfo.connect(osc.frequency);
      lfo.start(time);
      this.musicOscillators.push(lfo);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.045 / (i * 0.5 + 1), time + 2.5);

      osc.connect(filter);
      filter.connect(gain);
      this.connectMusic(gain);
      osc.start(time);
      this.musicOscillators.push(osc);
    });

    // 2. Ethereal choir / crystal resonance pad
    const choirFreqs = [293.66, 349.23, 440.00, 523.25]; // D4, F4, A4, C5
    choirFreqs.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.022 / (i + 1), time + 3.5);

      osc.connect(gain);
      this.connectMusic(gain);
      osc.start(time);
      this.musicOscillators.push(osc);
    });

    // 3. Melancholic piano / music box arpeggio melody in D minor
    // (D4, F4, A4, D5, C5, A4, F4, G4, E4, D4...)
    const melody = [
      293.66, 349.23, 440.00, 587.33, 523.25, 440.00, 349.23, 392.00,
      329.63, 293.66, 440.00, 523.25, 493.88, 392.00, 349.23, 293.66
    ];
    let noteIndex = 0;

    const melodyInterval = window.setInterval(() => {
      if (!this.ctx || this.currentTrack !== 'menu') return;
      const t = this.ctx.currentTime;
      const freq = melody[noteIndex % melody.length];

      // Primary tone
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      // Warm harmonic bell overtone
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, t);

      const noteGain = this.ctx.createGain();
      noteGain.gain.setValueAtTime(0, t);
      noteGain.gain.linearRampToValueAtTime(0.04, t + 0.03);
      noteGain.gain.exponentialRampToValueAtTime(0.0003, t + 2.1);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;

      osc.connect(noteGain);
      osc2.connect(noteGain);
      noteGain.connect(filter);
      this.connectMusic(filter);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + 2.2);
      osc2.stop(t + 2.2);

      noteIndex++;
    }, 1400);

    this.musicIntervals.push(melodyInterval);
  },

  playCharmMenuMusic() {
    if (!this.ctx || !this.gainNode) return;
    if (this.currentTrack === 'charms') return;
    this.stopMusic();
    this.currentTrack = 'charms';
    this.currentBossMusicId = '';

    const time = this.ctx.currentTime;

    // 1. Ethereal, mysterious ambient crystal pad (A minor 9th / D minor airy chords)
    const padFreqs = [110.00, 164.81, 220.00, 261.63, 329.63]; // A2, E3, A3, C4, E4
    padFreqs.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      // Slow mystical undulating vibrato
      const lfo = this.ctx!.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.2 + i * 0.05;
      const lfoGain = this.ctx!.createGain();
      lfoGain.gain.value = 0.8;
      lfo.connect(osc.frequency);
      lfo.start(time);
      this.musicOscillators.push(lfo);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.025 / (i * 0.4 + 1), time + 3);

      osc.connect(gain);
      this.connectMusic(gain);
      osc.start(time);
      this.musicOscillators.push(osc);
    });

    // 2. Contemplative, slow resonant chime melody (notes played every ~2.5s)
    const chimeNotes = [440.00, 523.25, 659.25, 587.33, 783.99, 659.25, 493.88, 440.00];
    let noteIdx = 0;

    const chimeInterval = window.setInterval(() => {
      if (!this.ctx || this.currentTrack !== 'charms') return;
      const t = this.ctx.currentTime;
      const freq = chimeNotes[noteIdx % chimeNotes.length];

      // Bell / Glass harmonic chime
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      // Overtone
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.01, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.025, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 2.4);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1200;

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(filter);
      this.connectMusic(filter);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + 2.5);
      osc2.stop(t + 2.5);

      noteIdx++;
    }, 2400);

    this.musicIntervals.push(chimeInterval);
  },

  /**
   * Dedicated, ear-friendly, high-fidelity music compositions for each boss
   */
  playBossMusic(bossId: string, phase: string = 'PHASE_1') {
    if (!this.ctx || !this.gainNode) return;
    const trackKey = `${bossId}_${phase}`;
    if (this.currentTrack === 'battle' && this.currentBossMusicId === trackKey) return;
    
    this.stopMusic();
    this.currentTrack = 'battle';
    this.currentBossMusicId = trackKey;
    const time = this.ctx.currentTime;

    switch (bossId) {
      case 'absolute_knight': {
        // --- O CAVALEIRO (Pure Vessel / Sealed Vessel Style) ---
        // Solemn, tragic, poignant strings and rapid piano ostinato in A Minor
        // 1. Deep cello / string drone with warm lowpass filter
        const celloPads = [110.00, 164.81, 220.00]; // A2, E3, A3
        celloPads.forEach((freq, i) => {
          const osc = this.ctx!.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;

          const filt = this.ctx!.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.value = 450;

          const gain = this.ctx!.createGain();
          gain.gain.setValueAtTime(0, time);
          gain.gain.linearRampToValueAtTime(0.035 / (i + 1), time + 2);

          osc.connect(filt);
          filt.connect(gain);
          this.connectMusic(gain);
          osc.start(time);
          this.musicOscillators.push(osc);
        });

        // 2. Elegant, melancholy piano arpeggio (gentle triangle wave, 650Hz filter)
        const pianoNotes = [220.00, 261.63, 329.63, 392.00, 440.00, 392.00, 329.63, 261.63]; // A3, C4, E4, G4, A4, G4, E4, C4
        let pIdx = 0;
        const pianoInterval = window.setInterval(() => {
          if (!this.ctx || this.currentTrack !== 'battle') return;
          const t = this.ctx.currentTime + 0.03;
          const osc = this.ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(pianoNotes[pIdx % pianoNotes.length], t);

          const filt = this.ctx.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.value = 750;

          const gain = this.ctx.createGain();
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.022, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

          osc.connect(filt);
          filt.connect(gain);
          this.connectMusic(gain);

          osc.start(t);
          osc.stop(t + 0.25);
          pIdx++;
        }, 130);
        this.musicIntervals.push(pianoInterval);

        // 3. Heartfelt violin counter-melody
        const violinTheme = [440.00, 523.25, 493.88, 392.00, 440.00, 329.63];
        let vIdx = 0;
        const violinInterval = window.setInterval(() => {
          if (!this.ctx || this.currentTrack !== 'battle') return;
          const t = this.ctx.currentTime + 0.05;
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(violinTheme[vIdx % violinTheme.length], t);

          const gain = this.ctx.createGain();
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.028, t + 0.25);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);

          osc.connect(gain);
          this.connectMusic(gain);

          osc.start(t);
          osc.stop(t + 1.3);
          vIdx++;
        }, 1100);
        this.musicIntervals.push(violinInterval);
        break;
      }

      case 'moon_lord': {
        // --- MOON LORD (Senhor Cósmico - Terraria) ---
        // Deep cosmic space symphony, otherworldly shimmer, and lunar synthwave
        // 1. Resonant sub-bass drone in C Minor
        const subOsc = this.ctx.createOscillator();
        subOsc.type = 'sine';
        subOsc.frequency.value = 65.41; // C2
        const subGain = this.ctx.createGain();
        subGain.gain.setValueAtTime(0, time);
        subGain.gain.linearRampToValueAtTime(0.04, time + 2);
        subOsc.connect(subGain);
        this.connectMusic(subGain);
        subOsc.start(time);
        this.musicOscillators.push(subOsc);

        // 2. Cosmic lunar choir shimmer (C4, Eb4, G4, Bb4)
        const moonChords = [261.63, 311.13, 392.00, 466.16];
        moonChords.forEach((freq, i) => {
          const osc = this.ctx!.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;

          const lfo = this.ctx!.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 0.25 + i * 0.08;
          const lfoGain = this.ctx!.createGain();
          lfoGain.gain.value = 1.2;
          lfo.connect(osc.frequency);
          lfo.start(time);
          this.musicOscillators.push(lfo);

          const filt = this.ctx!.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.value = 700;

          const gain = this.ctx!.createGain();
          gain.gain.setValueAtTime(0, time);
          gain.gain.linearRampToValueAtTime(0.024, time + 3);

          osc.connect(filt);
          filt.connect(gain);
          this.connectMusic(gain);
          osc.start(time);
          this.musicOscillators.push(osc);
        });

        // 3. Stardust crystalline arpeggio with space echo
        const stardust = [523.25, 622.25, 783.99, 932.33, 1046.50, 783.99]; // C5, Eb5, G5, Bb5, C6, G5
        let sIdx = 0;
        const starInterval = window.setInterval(() => {
          if (!this.ctx || this.currentTrack !== 'battle') return;
          const t = this.ctx.currentTime + 0.04;
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(stardust[sIdx % stardust.length], t);

          const gain = this.ctx.createGain();
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.022, t + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

          osc.connect(gain);
          this.connectMusic(gain);

          osc.start(t);
          osc.stop(t + 0.4);
          sIdx++;
        }, 180);
        this.musicIntervals.push(starInterval);
        break;
      }
      case 'aura_eterna': {
        // --- AURA ETERNA (A Luz que Nunca Morre) ---
        // Divine hymn with golden cathedral organ, celestial choir and crystal glass bells
        // 1. Holy Dual Choral Pad in F# Minor (F#3, C#4, A4)
        const auraPads = [185.00, 277.18, 440.00];
        auraPads.forEach((freq, i) => {
          const osc = this.ctx!.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;

          const lfo = this.ctx!.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 0.28 + i * 0.06;
          const lfoGain = this.ctx!.createGain();
          lfoGain.gain.value = 1.1;
          lfo.connect(osc.frequency);
          lfo.start(time);
          this.musicOscillators.push(lfo);

          const filt = this.ctx!.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.value = 600;

          const gain = this.ctx!.createGain();
          gain.gain.setValueAtTime(0, time);
          gain.gain.linearRampToValueAtTime(0.038, time + 2);

          osc.connect(filt);
          filt.connect(gain);
          this.connectMusic(gain);
          osc.start(time);
          this.musicOscillators.push(osc);
        });

        // 2. Crystal Harp Cascade
        const auraArp = [369.99, 440.00, 554.37, 659.25, 739.99, 554.37]; // F#4, A4, C#5, E5, F#5, C#5
        let aIdx = 0;
        const harpInterval = window.setInterval(() => {
          if (!this.ctx || this.currentTrack !== 'battle') return;
          const t = this.ctx.currentTime + 0.03;
          const osc = this.ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(auraArp[aIdx % auraArp.length], t);

          const filt = this.ctx.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.value = 850;

          const gain = this.ctx.createGain();
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.024, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

          osc.connect(filt);
          filt.connect(gain);
          this.connectMusic(gain);
          osc.start(t);
          osc.stop(t + 0.25);
          aIdx++;
        }, 220);
        this.musicIntervals.push(harpInterval);
        break;
      }
      default:
      case 'radiance': {
        // --- RADIANCIA (Deusa Celestial da Luz) ---
        // Majestic sacred cathedral choir, warm golden organ, and soaring celestial hymn
        // 1. Ethereal Cathedral Choral Pad (D Minor / F Major warmth)
        const pads = [146.83, 220.00, 293.66, 349.23]; // D3, A3, D4, F4
        pads.forEach((freq, i) => {
          const osc = this.ctx!.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;

          const lfo = this.ctx!.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 0.3 + i * 0.08;
          const lfoGain = this.ctx!.createGain();
          lfoGain.gain.value = 1.0;
          lfo.connect(osc.frequency);
          lfo.start(time);
          this.musicOscillators.push(lfo);

          const filt = this.ctx!.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.value = 550;

          const gain = this.ctx!.createGain();
          gain.gain.setValueAtTime(0, time);
          gain.gain.linearRampToValueAtTime(0.035, time + 2);

          osc.connect(filt);
          filt.connect(gain);
          this.connectMusic(gain);
          osc.start(time);
          this.musicOscillators.push(osc);
        });

        // 2. Sacred celestial harp arpeggio (gentle sine/triangle, pleasant to human ears)
        const arpFreqs = [293.66, 349.23, 440.00, 523.25, 587.33, 440.00, 349.23, 440.00];
        let noteIndex = 0;
        const arpInterval = window.setInterval(() => {
          if (!this.ctx || this.currentTrack !== 'battle') return;
          const t = this.ctx.currentTime + 0.04;
          const osc = this.ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(arpFreqs[noteIndex % arpFreqs.length], t);

          const filt = this.ctx.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.value = 800;

          const gain = this.ctx.createGain();
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.022, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

          osc.connect(filt);
          filt.connect(gain);
          this.connectMusic(gain);

          osc.start(t);
          osc.stop(t + 0.22);
          noteIndex++;
        }, 150);
        this.musicIntervals.push(arpInterval);

        // 3. Sacred choral bell chime (every 2.4s)
        const chimeNotes = [587.33, 698.46, 880.00, 783.99];
        let chIdx = 0;
        const chimeInterval = window.setInterval(() => {
          if (!this.ctx || this.currentTrack !== 'battle') return;
          const t = this.ctx.currentTime + 0.05;
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(chimeNotes[chIdx % chimeNotes.length], t);

          const gain = this.ctx.createGain();
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.026, t + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);

          osc.connect(gain);
          this.connectMusic(gain);

          osc.start(t);
          osc.stop(t + 1.5);
          chIdx++;
        }, 2400);
        this.musicIntervals.push(chimeInterval);
        break;
      }
    }
  },

  playPhaseMusic(phase: string) {
    // Dynamically play music for current boss
    const activeBossId = BossManager.getActiveBossId ? BossManager.getActiveBossId() : 'radiance';
    this.playBossMusic(activeBossId, phase);
  },

  playBattleMusic() {
    const activeBossId = BossManager.getActiveBossId ? BossManager.getActiveBossId() : 'radiance';
    this.playBossMusic(activeBossId, 'PHASE_1');
  },

  stopMusic() {
    if (!this.ctx) return;
    const time = this.ctx.currentTime;
    this.musicOscillators.forEach(osc => {
      try {
        osc.stop(time + 0.15); 
      } catch (e) {}
    });
    this.musicOscillators = [];
    this.musicIntervals.forEach(id => window.clearInterval(id));
    this.musicIntervals = [];
    this.currentTrack = 'none';
    this.currentBossMusicId = '';
  },

  // --- Sound Effects (SFX) ---
  
  playNailSlash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    
    // 1. Sharp metallic blade whistle (Airy high steel edge)
    const edgeOsc = this.ctx.createOscillator();
    edgeOsc.type = 'triangle';
    edgeOsc.frequency.setValueAtTime(1400, time);
    edgeOsc.frequency.exponentialRampToValueAtTime(320, time + 0.12);

    const edgeGain = this.ctx.createGain();
    edgeGain.gain.setValueAtTime(0.09, time);
    edgeGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    edgeOsc.connect(edgeGain);
    edgeGain.connect(this.gainNode);
    edgeOsc.start(time);
    edgeOsc.stop(time + 0.13);

    // 2. Blade rushing whoosh (resonant bandpass sweep)
    const whooshOsc = this.ctx.createOscillator();
    whooshOsc.type = 'sawtooth';
    whooshOsc.frequency.setValueAtTime(750, time);
    whooshOsc.frequency.exponentialRampToValueAtTime(120, time + 0.14);
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, time);
    filter.frequency.exponentialRampToValueAtTime(420, time + 0.14);
    filter.Q.value = 4.2;

    const whooshGain = this.ctx.createGain();
    whooshGain.gain.setValueAtTime(0.18, time);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    whooshOsc.connect(filter);
    filter.connect(whooshGain);
    whooshGain.connect(this.gainNode);

    whooshOsc.start(time);
    whooshOsc.stop(time + 0.15);

    // 3. Sub-bass kinetic body punch
    const bodyOsc = this.ctx.createOscillator();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(260, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(65, time + 0.10);

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.10, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.10);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.gainNode);
    bodyOsc.start(time);
    bodyOsc.stop(time + 0.11);
  },

  playNailHit() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    
    // 1. Iconic Hollow Knight Metallic Clink & Schwing (Dual Chime Ring)
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(1975.53, time); // B6 metallic ring
    osc1.frequency.exponentialRampToValueAtTime(780, time + 0.22);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2793.83, time); // F7 metallic harmonic
    osc2.frequency.exponentialRampToValueAtTime(1400, time + 0.18);

    const chimeGain = this.ctx.createGain();
    chimeGain.gain.setValueAtTime(0.24, time);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc1.connect(chimeGain);
    osc2.connect(chimeGain);
    chimeGain.connect(this.gainNode);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.23);
    osc2.stop(time + 0.23);

    // 2. Heavy Impact Thump & Shell Crack
    const crackOsc = this.ctx.createOscillator();
    crackOsc.type = 'sawtooth';
    crackOsc.frequency.setValueAtTime(320, time);
    crackOsc.frequency.exponentialRampToValueAtTime(55, time + 0.12);

    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'lowpass';
    crackFilter.frequency.setValueAtTime(900, time);
    crackFilter.frequency.exponentialRampToValueAtTime(180, time + 0.12);

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.22, time);
    crackGain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    crackOsc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.gainNode);

    crackOsc.start(time);
    crackOsc.stop(time + 0.14);

    // 3. High-Frequency Spark Shimmer
    const sparkOsc = this.ctx.createOscillator();
    sparkOsc.type = 'sine';
    sparkOsc.frequency.setValueAtTime(3951.07, time); // B7 spark
    
    const sparkGain = this.ctx.createGain();
    sparkGain.gain.setValueAtTime(0.08, time);
    sparkGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    sparkOsc.connect(sparkGain);
    sparkGain.connect(this.gainNode);
    sparkOsc.start(time);
    sparkOsc.stop(time + 0.16);
  },

  playPogo() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    
    // 1. Sharp blade rebound clink
    const clink = this.ctx.createOscillator();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(1480, time);
    clink.frequency.exponentialRampToValueAtTime(600, time + 0.12);

    const clinkGain = this.ctx.createGain();
    clinkGain.gain.setValueAtTime(0.22, time);
    clinkGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    clink.connect(clinkGain);
    clinkGain.connect(this.gainNode);
    clink.start(time);
    clink.stop(time + 0.13);

    // 2. Upward spring lift bounce
    const spring = this.ctx.createOscillator();
    spring.type = 'sine';
    spring.frequency.setValueAtTime(380, time);
    spring.frequency.exponentialRampToValueAtTime(960, time + 0.14);

    const springGain = this.ctx.createGain();
    springGain.gain.setValueAtTime(0.18, time);
    springGain.gain.exponentialRampToValueAtTime(0.001, time + 0.26);

    spring.connect(springGain);
    springGain.connect(this.gainNode);
    spring.start(time);
    spring.stop(time + 0.28);
  },

  playJump() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Soft airy cloth leap rustle + upward lift
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, time);
    osc.frequency.exponentialRampToValueAtTime(540, time + 0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, time);
    filter.frequency.exponentialRampToValueAtTime(1600, time + 0.14);
    filter.Q.value = 2.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.07, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);

    osc.start(time);
    osc.stop(time + 0.16);
  },

  playLanding() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Soft stone step thud + cloak settling
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.09);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.10);

    osc.connect(gain);
    gain.connect(this.gainNode);

    osc.start(time);
    osc.stop(time + 0.11);
  },

  playParryClash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. High-frequency metallic clash ring
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(1760, time); // A6
    osc1.frequency.exponentialRampToValueAtTime(1100, time + 0.35);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2637, time); // E7 harmonic

    const gain1 = this.ctx.createGain();
    gain1.gain.setValueAtTime(0.24, time);
    gain1.gain.exponentialRampToValueAtTime(0.001, time + 0.38);

    osc1.connect(gain1);
    osc2.connect(gain1);
    gain1.connect(this.gainNode);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.4);
    osc2.stop(time + 0.4);

    // 2. Heavy impact punch
    const punch = this.ctx.createOscillator();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(240, time);
    punch.frequency.exponentialRampToValueAtTime(60, time + 0.15);

    const punchGain = this.ctx.createGain();
    punchGain.gain.setValueAtTime(0.25, time);
    punchGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    punch.connect(punchGain);
    punchGain.connect(this.gainNode);

    punch.start(time);
    punch.stop(time + 0.18);
  },

  playComboFinisher() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Heavy cleaving whoosh with low-end rumble
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(450, time);
    osc.frequency.exponentialRampToValueAtTime(80, time + 0.2);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, time);
    filter.frequency.exponentialRampToValueAtTime(200, time + 0.22);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);

    osc.start(time);
    osc.stop(time + 0.23);
  },

  playDoubleJump() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Ethereal Monarch Wings flutter & holy chime
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, time); // C5
    osc1.frequency.exponentialRampToValueAtTime(1046.50, time + 0.2); // C6

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(659.25, time); // E5
    osc2.frequency.exponentialRampToValueAtTime(1318.51, time + 0.22); // E6

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.gainNode);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.36);
    osc2.stop(time + 0.36);
  },

  playDash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Void Shade dash whoosh
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, time);
    osc.frequency.exponentialRampToValueAtTime(90, time + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, time);
    filter.frequency.exponentialRampToValueAtTime(200, time + 0.18);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);

    osc.start(time);
    osc.stop(time + 0.2);
  },

  playFocusTick() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300 + Math.random() * 200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.02, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);

    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.07);
  },

  playHealComplete() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Bright soothing soul burst chime (F major arpeggio harmonic)
    const notes = [349.23, 440.00, 523.25, 698.46]; // F4, A4, C5, F5
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time + i * 0.04);
      
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0, time);
      gain.gain.setValueAtTime(0.07, time + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, time + i * 0.04 + 0.4);

      osc.connect(gain);
      gain.connect(this.gainNode!);
      osc.start(time + i * 0.04);
      osc.stop(time + i * 0.04 + 0.45);
    });
  },

  playSpellSoul(isShade: boolean = true) {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Authentic Hollow Knight Soul blast:
    // 1. Visceral howling soul visceral body
    const osc = this.ctx.createOscillator();
    osc.type = isShade ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isShade ? 380 : 520, time);
    osc.frequency.exponentialRampToValueAtTime(isShade ? 85 : 180, time + 0.38);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isShade ? 750 : 1100, time);
    filter.frequency.exponentialRampToValueAtTime(isShade ? 240 : 400, time + 0.38);
    filter.Q.value = 5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.45);

    // 2. Screeching spectral overtone
    const screech = this.ctx.createOscillator();
    screech.type = 'sine';
    screech.frequency.setValueAtTime(isShade ? 980 : 1320, time);
    screech.frequency.linearRampToValueAtTime(isShade ? 1450 : 1800, time + 0.08);
    screech.frequency.exponentialRampToValueAtTime(260, time + 0.35);

    const scGain = this.ctx.createGain();
    scGain.gain.setValueAtTime(0.09, time);
    scGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.36);

    screech.connect(scGain);
    scGain.connect(this.gainNode);
    screech.start(time);
    screech.stop(time + 0.38);
  },

  playSpellShriek(isAbyss: boolean = true) {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Hollow Knight Abyss Shriek: 4 rapid agonizing void scream wails
    const bursts = [0, 0.08, 0.16, 0.24];
    bursts.forEach((burstTime, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = isAbyss ? 'sawtooth' : 'triangle';
      const baseF = isAbyss ? 190 + idx * 35 : 280 + idx * 45;
      osc.frequency.setValueAtTime(baseF, time + burstTime);
      osc.frequency.linearRampToValueAtTime(baseF * 1.8, time + burstTime + 0.12);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.7, time + burstTime + 0.3);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = isAbyss ? 1600 : 2200;

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.08, time + burstTime);
      gain.gain.exponentialRampToValueAtTime(0.001, time + burstTime + 0.32);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.gainNode!);

      osc.start(time + burstTime);
      osc.stop(time + burstTime + 0.35);
    });

    // Subterranean Abyss rumble
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(75, time);
    sub.frequency.exponentialRampToValueAtTime(32, time + 0.6);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.18, time);
    subG.gain.exponentialRampToValueAtTime(0.001, time + 0.6);
    sub.connect(subG);
    subG.connect(this.gainNode);
    sub.start(time);
    sub.stop(time + 0.62);
  },

  playDreamNailCharge() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Shimmering ethereal rising dream hum with harmonic dream sparkles
    const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    freqs.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.linearRampToValueAtTime(f * 1.35, time + 0.28);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.02, time);
      gain.gain.linearRampToValueAtTime(0.06, time + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.3);

      osc.connect(gain);
      gain.connect(this.gainNode!);
      osc.start(time);
      osc.stop(time + 0.32);
    });
  },

  playDreamNailSlash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Crystal clear cosmic dream whoosh (high resonant sweep)
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, time);
    osc.frequency.exponentialRampToValueAtTime(220, time + 0.22);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, time);
    filter.frequency.exponentialRampToValueAtTime(450, time + 0.22);
    filter.Q.value = 6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.26);

    // 2. Starry chime sparkles
    const sparkles = [1318.51, 1567.98, 2093.00, 2637.02];
    sparkles.forEach((sf, idx) => {
      const sOsc = this.ctx!.createOscillator();
      sOsc.type = 'sine';
      sOsc.frequency.setValueAtTime(sf, time + idx * 0.03);
      const sGain = this.ctx!.createGain();
      sGain.gain.setValueAtTime(0.05, time + idx * 0.03);
      sGain.gain.exponentialRampToValueAtTime(0.0001, time + idx * 0.03 + 0.35);
      sOsc.connect(sGain);
      sGain.connect(this.gainNode!);
      sOsc.start(time + idx * 0.03);
      sOsc.stop(time + idx * 0.03 + 0.38);
    });
  },

  playDreamNailHit() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Resonant psychic bell chime + dream essence absorption chime
    const bellNotes = [587.33, 880.00, 1174.66, 1760.00]; // D5, A5, D6, A6
    bellNotes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.12 / (i + 1), time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.85);

      osc.connect(gain);
      gain.connect(this.gainNode!);
      osc.start(time);
      osc.stop(time + 0.9);
    });

    // Deep Soul surge hum
    const soulOsc = this.ctx.createOscillator();
    soulOsc.type = 'triangle';
    soulOsc.frequency.setValueAtTime(140, time);
    soulOsc.frequency.exponentialRampToValueAtTime(320, time + 0.35);
    const soulG = this.ctx.createGain();
    soulG.gain.setValueAtTime(0.15, time);
    soulG.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
    soulOsc.connect(soulG);
    soulG.connect(this.gainNode);
    soulOsc.start(time);
    soulOsc.stop(time + 0.42);
  },

  playBossTeleport() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, time);
    osc.frequency.exponentialRampToValueAtTime(1600, time + 0.15);
    osc.frequency.exponentialRampToValueAtTime(400, time + 0.3);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.07, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);

    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.32);
  },

  playBossAttack() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, time);
    osc.frequency.linearRampToValueAtTime(600, time + 0.1);
    osc.frequency.exponentialRampToValueAtTime(150, time + 0.3);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.36);
  },

  playBeamTelegraph() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, time);
    osc.frequency.linearRampToValueAtTime(1600, time + 0.4);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.03, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.42);
    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.43);
  },

  playBeamFire() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1200, time);
    osc.frequency.exponentialRampToValueAtTime(180, time + 0.28);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.3);
  },

  playSwordBurst() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100, time);
    osc.frequency.exponentialRampToValueAtTime(450, time + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.2);
  },

  playSwordWall() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(500, time);
    osc.frequency.linearRampToValueAtTime(850, time + 0.25);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.36);
  },

  playWallOfLight() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, time);
    osc.frequency.linearRampToValueAtTime(440, time + 0.4);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.52);
  },

  playShadeCloakDash() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Supernatural Void sub-bass sweep (deep, dark, smooth vacuum)
    const oscSub = this.ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(130, time);
    oscSub.frequency.exponentialRampToValueAtTime(45, time + 0.24);

    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(220, time);
    subFilter.frequency.exponentialRampToValueAtTime(70, time + 0.24);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0, time);
    subGain.gain.linearRampToValueAtTime(0.18, time + 0.02);
    subGain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);

    oscSub.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(this.gainNode);
    oscSub.start(time);
    oscSub.stop(time + 0.26);

    // 2. Ethereal dark void resonance (ghostly phase shift)
    const oscVoid = this.ctx.createOscillator();
    oscVoid.type = 'triangle';
    oscVoid.frequency.setValueAtTime(240, time);
    oscVoid.frequency.exponentialRampToValueAtTime(95, time + 0.22);

    const voidFilter = this.ctx.createBiquadFilter();
    voidFilter.type = 'bandpass';
    voidFilter.frequency.setValueAtTime(420, time);
    voidFilter.frequency.exponentialRampToValueAtTime(160, time + 0.22);
    voidFilter.Q.value = 5;

    const voidGain = this.ctx.createGain();
    voidGain.gain.setValueAtTime(0, time);
    voidGain.gain.linearRampToValueAtTime(0.12, time + 0.025);
    voidGain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);

    oscVoid.connect(voidFilter);
    voidFilter.connect(voidGain);
    voidGain.connect(this.gainNode);
    oscVoid.start(time);
    oscVoid.stop(time + 0.26);
  },

  playDesolateDiveStall() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, time);
    osc.frequency.linearRampToValueAtTime(540, time + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, time);
    gain.gain.linearRampToValueAtTime(0.09, time + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.15);
  },

  playDesolateDiveImpact() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Magic impact punch
    const oscPunch = this.ctx.createOscillator();
    oscPunch.type = 'triangle';
    oscPunch.frequency.setValueAtTime(320, time);
    oscPunch.frequency.exponentialRampToValueAtTime(65, time + 0.15);

    const punchGain = this.ctx.createGain();
    punchGain.gain.setValueAtTime(0.22, time);
    punchGain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    oscPunch.connect(punchGain);
    punchGain.connect(this.gainNode);
    oscPunch.start(time);
    oscPunch.stop(time + 0.24);

    // 2. Crystal Soul reverberation
    const freqs = [220, 330, 440];
    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, time + 0.35);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.07 / (idx + 1), time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.38);

      osc.connect(gain);
      gain.connect(this.gainNode!);
      osc.start(time);
      osc.stop(time + 0.4);
    });
  },

  playDescendingDarkStall() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Dark void accumulation tone
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(320, time + 0.12);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, time);
    filter.frequency.linearRampToValueAtTime(800, time + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.02, time);
    gain.gain.linearRampToValueAtTime(0.12, time + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.15);
  },

  playDescendingDarkImpact() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Deep Subterranean Sub-Bass Shockwave
    const oscSub = this.ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(180, time);
    oscSub.frequency.exponentialRampToValueAtTime(35, time + 0.28);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.3, time);
    subGain.gain.exponentialRampToValueAtTime(0.001, time + 0.38);

    oscSub.connect(subGain);
    subGain.connect(this.gainNode);
    oscSub.start(time);
    oscSub.stop(time + 0.4);

    // 2. Void Energy Explosion Layer
    const oscVoid = this.ctx.createOscillator();
    oscVoid.type = 'sawtooth';
    oscVoid.frequency.setValueAtTime(260, time);
    oscVoid.frequency.exponentialRampToValueAtTime(55, time + 0.35);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, time);
    filter.frequency.exponentialRampToValueAtTime(120, time + 0.35);
    filter.Q.value = 4;

    const voidGain = this.ctx.createGain();
    voidGain.gain.setValueAtTime(0.2, time);
    voidGain.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

    oscVoid.connect(filter);
    filter.connect(voidGain);
    voidGain.connect(this.gainNode);
    oscVoid.start(time);
    oscVoid.stop(time + 0.48);

    // 3. Reverberant Void Echo Trail
    const echoTimes = [0.06, 0.13, 0.21];
    echoTimes.forEach((delay, idx) => {
      const oscEcho = this.ctx!.createOscillator();
      oscEcho.type = 'sine';
      oscEcho.frequency.setValueAtTime(110 / (idx + 1), time + delay);
      oscEcho.frequency.exponentialRampToValueAtTime(40, time + delay + 0.25);

      const gainEcho = this.ctx!.createGain();
      gainEcho.gain.setValueAtTime(0.09 / (idx + 1), time + delay);
      gainEcho.gain.exponentialRampToValueAtTime(0.0001, time + delay + 0.25);

      oscEcho.connect(gainEcho);
      gainEcho.connect(this.gainNode!);
      oscEcho.start(time + delay);
      oscEcho.stop(time + delay + 0.28);
    });
  },

  playFloorBreak() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(350, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.22);
  },

  playOrbSpawn() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(650, time);
    osc.frequency.exponentialRampToValueAtTime(1300, time + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.16);
  },

  playSpikesErupt() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.linearRampToValueAtTime(320, time + 0.08);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.2);
  },

  playBigBeamCharge() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(800, time + 0.8);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.85);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.9);
  },

  playBossStagger() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(400, time);
    osc.frequency.exponentialRampToValueAtTime(60, time + 0.6);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.7);
    osc.connect(gain);
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.72);
  },

  playFinalClimax() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const chord = [220, 277.18, 329.63, 440, 554.37, 659.25];
    chord.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1000 + idx * 300;
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.12, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 3.0);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.gainNode!);
      osc.start(time);
      osc.stop(time + 3.2);
    });
  },

  playPlayerHurt() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // 1. Visceral Shell Fracture Crack (Hollow Knight Mask Break transient)
    const crack = this.ctx.createOscillator();
    crack.type = 'sawtooth';
    crack.frequency.setValueAtTime(480, time);
    crack.frequency.exponentialRampToValueAtTime(75, time + 0.14);

    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1400, time);
    crackFilter.frequency.exponentialRampToValueAtTime(320, time + 0.14);
    crackFilter.Q.value = 3;

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.24, time);
    crackGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.gainNode);
    crack.start(time);
    crack.stop(time + 0.16);

    // 2. Heavy Void Impact Thump (Visceral sub-bass body punch)
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(145, time);
    thump.frequency.exponentialRampToValueAtTime(38, time + 0.18);

    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(0.28, time);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, time + 0.20);

    thump.connect(thumpGain);
    thumpGain.connect(this.gainNode);
    thump.start(time);
    thump.stop(time + 0.22);

    // 3. Eerie Mask Ring (Lingering hollow tone)
    const ring = this.ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(220, time);
    ring.frequency.exponentialRampToValueAtTime(110, time + 0.35);

    const ringGain = this.ctx.createGain();
    ringGain.gain.setValueAtTime(0.08, time);
    ringGain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

    ring.connect(ringGain);
    ringGain.connect(this.gainNode);
    ring.start(time);
    ring.stop(time + 0.38);
  },

  playCustomSound(type: string) {
    if (!this.ctx || !this.gainNode) return;
    try {
      if (type === 'laser') {
        this.playBeamFire();
      } else if (type === 'impact') {
        this.playDesolateDiveImpact();
      } else if (type === 'teleport') {
        this.playBossTeleport();
      } else if (type === 'radiance_scream' || type === 'charge') {
        this.playBigBeamCharge();
      } else if (type === 'radiance_defeat') {
        this.playFinalClimax();
      } else if (type === 'spell') {
        this.playSpellShriek();
      } else if (type === 'nail_hit') {
        this.playNailHit();
      } else {
        this.playSwordBurst();
      }
    } catch {
      // safe fallback
    }
  },

  playSound(type: 'hover' | 'select' | 'bind' | 'apply' | 'cancel' | 'error' | 'achievement') {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    
    osc.connect(oscGain);
    oscGain.connect(this.gainNode);

    if (type === 'hover') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, time);
      osc.frequency.exponentialRampToValueAtTime(600, time + 0.05);
      oscGain.gain.setValueAtTime(0.02, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
      osc.start(time);
      osc.stop(time + 0.05);
    } else if (type === 'select') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, time);
      oscGain.gain.setValueAtTime(0.05, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
      osc.start(time);
      osc.stop(time + 0.1);
    } else if (type === 'bind') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, time);
      osc.frequency.linearRampToValueAtTime(1200, time + 0.1);
      oscGain.gain.setValueAtTime(0, time);
      oscGain.gain.linearRampToValueAtTime(0.05, time + 0.05);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
      osc.start(time);
      osc.stop(time + 0.2);
    } else if (type === 'apply') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(400, time);
      osc.frequency.linearRampToValueAtTime(800, time + 0.1);
      oscGain.gain.setValueAtTime(0.1, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
      osc.start(time);
      osc.stop(time + 0.4);
    } else if (type === 'cancel') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, time);
      osc.frequency.linearRampToValueAtTime(150, time + 0.15);
      oscGain.gain.setValueAtTime(0.05, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      osc.start(time);
      osc.stop(time + 0.15);
    } else if (type === 'error') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(150, time);
      oscGain.gain.setValueAtTime(0.03, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
      osc.start(time);
      osc.stop(time + 0.1);
    } else if (type === 'achievement') {
      // Iconic Steam achievement chime: two bright, crystalline bell tones
      // Note 1 (G5: 783.99 Hz), Note 2 (C6: 1046.50 Hz) with soft bell harmonics
      const osc2 = this.ctx.createOscillator();
      const osc2Gain = this.ctx.createGain();
      osc2.connect(osc2Gain);
      osc2Gain.connect(this.gainNode);

      osc.type = 'sine';
      osc2.type = 'triangle';

      // Primary chime
      osc.frequency.setValueAtTime(783.99, time);
      osc.frequency.setValueAtTime(1046.50, time + 0.12);

      // Harmonic chime
      osc2.frequency.setValueAtTime(1567.98, time);
      osc2.frequency.setValueAtTime(2093.00, time + 0.12);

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
      osc.stop(time + 0.85);
      osc2.start(time);
      osc2.stop(time + 0.85);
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
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.05);
  },

  playCharmEquip() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Rich mystical locking chime (D major resonant chord with bass notch thud)
    // 1. Thud
    const oscThud = this.ctx.createOscillator();
    oscThud.type = 'triangle';
    oscThud.frequency.setValueAtTime(180, time);
    oscThud.frequency.exponentialRampToValueAtTime(60, time + 0.12);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.12, time);
    thudGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    oscThud.connect(thudGain);
    thudGain.connect(this.gainNode);
    oscThud.start(time);
    oscThud.stop(time + 0.16);

    // 2. Chime sequence
    const notes = [587.33, 739.99, 880.00, 1174.66]; // D5, F#5, A5, D6
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time + idx * 0.03);

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.05 / (idx + 1), time + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + idx * 0.03 + 0.35);

      osc.connect(gain);
      gain.connect(this.gainNode!);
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
    gain.connect(this.gainNode);
    osc.start(time);
    osc.stop(time + 0.18);
  },

  playCharmError() {
    if (!this.ctx || !this.gainNode) return;
    const time = this.ctx.currentTime;

    // Deep heavy rejected clunk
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
    gain.connect(this.gainNode);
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
      gain.connect(this.gainNode!);
      osc.start(time + idx * 0.04);
      osc.stop(time + idx * 0.04 + 0.5);
    });
  }
};
