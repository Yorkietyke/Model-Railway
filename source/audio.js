// Web Audio API Synthesizer for OO-Gauge Model Railway Simulator

export class RailwayAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.noiseBuffer = null;
    this.masterFilter = null;
    this.dieselOsc = null;
    this.dieselSubOsc = null;
    this.dieselSubGain = null;
    this.dieselFilter = null;
    this.dieselPulseGain = null;
    this.dieselLfo = null;
    this.dieselLfoDepth = null;
    this.dieselFilterLfoDepth = null;
    this.dieselGain = null;
    this.chuffTimer = 0;
    this.bellTimer = 0;
    this.flangeTimer = 0;
    this.jointTimer = 0;
    this.ambientGain = null;
    this.ambientFilter = null;
    this.ambientSrc = null;
    this.dieselPanner = null;
    this.sfxGain = null;
    this.compressor = null;
    // Master boost for all generated sound effects (horns, chuffs, bells,
    // rail joints, diesel hum). Weather ambience has its own gain.
    this.effectsVolume = 2.5;
    this.birdTimer = 2.0;
    this.churchBellTimer = 4.5;
    this.spatial = { trainGain: 1, trainPan: 0, crossingGain: 1, crossingPan: 0 };

    // Timetable Station Public Address (PA) announcer state
    this.paEnabled = true;
    this.paQueue = [];
    this.paSpeaking = false;
    this.paVoice = null;
    this.paChimeTimer = null;
    this.paSafetyTimer = null;
    this.paGapTimer = null;
    this.paMinTimer = null;
    this.paVariantIdx = 0;
    this.paToken = 0;
    this.onPAStateChange = null;
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        if (window.speechSynthesis.addEventListener) {
          window.speechSynthesis.addEventListener('voiceschanged', () => this._pickPAVoice());
        } else {
          window.speechSynthesis.onvoiceschanged = () => this._pickPAVoice();
        }
      } catch (_) {}
    }
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    // Master lowpass filter for tunnel acoustics (open = 18000 Hz, tunnel = 520 Hz)
    this.masterFilter = this.ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 18000;

    // Gentle master limiter keeps the boosted effects bus from clipping when
    // several sounds (horn + chuff + bell + rail joints) overlap.
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 5;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.22;

    this.masterFilter.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);

    // Shared effects bus: every one-shot effect and the diesel hum feed this,
    // so effectsVolume controls them together without touching weather.
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.effectsVolume;
    this.sfxGain.connect(this.masterFilter);

    // Pre-generate 1 second white noise buffer for steam chuffs & sparks
    const sampleRate = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sampleRate, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < sampleRate; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Soft rhythmic diesel engine thrum (modulated by active diesel speed + 3D spatial pan)
    // Uses a warm triangle prime-mover oscillator + subtle fifth harmonic, shaped by
    // a resonant low-pass filter and an LFO that pulses amplitude and filter warmth.
    this.dieselOsc = this.ctx.createOscillator();
    this.dieselOsc.type = 'triangle';
    this.dieselOsc.frequency.value = 54;

    this.dieselSubOsc = this.ctx.createOscillator();
    this.dieselSubOsc.type = 'sine';
    this.dieselSubOsc.frequency.value = 81;

    this.dieselSubGain = this.ctx.createGain();
    this.dieselSubGain.gain.value = 0.35;

    this.dieselFilter = this.ctx.createBiquadFilter();
    this.dieselFilter.type = 'lowpass';
    this.dieselFilter.frequency.value = 165;
    this.dieselFilter.Q.value = 2.2;

    this.dieselPulseGain = this.ctx.createGain();
    this.dieselPulseGain.gain.value = 0.56;

    this.dieselLfo = this.ctx.createOscillator();
    this.dieselLfo.type = 'sine';
    this.dieselLfo.frequency.value = 5.6;

    this.dieselLfoDepth = this.ctx.createGain();
    this.dieselLfoDepth.gain.value = 0.42;

    this.dieselFilterLfoDepth = this.ctx.createGain();
    this.dieselFilterLfoDepth.gain.value = 55;

    this.dieselGain = this.ctx.createGain();
    this.dieselGain.gain.value = 0;

    this.dieselOsc.connect(this.dieselFilter);
    this.dieselSubOsc.connect(this.dieselSubGain);
    this.dieselSubGain.connect(this.dieselFilter);
    this.dieselFilter.connect(this.dieselPulseGain);
    this.dieselLfo.connect(this.dieselLfoDepth);
    this.dieselLfoDepth.connect(this.dieselPulseGain.gain);
    this.dieselLfo.connect(this.dieselFilterLfoDepth);
    this.dieselFilterLfoDepth.connect(this.dieselFilter.frequency);
    this.dieselPulseGain.connect(this.dieselGain);
    if (this.ctx.createStereoPanner) {
      this.dieselPanner = this.ctx.createStereoPanner();
      this.dieselGain.connect(this.dieselPanner);
      this.dieselPanner.connect(this.sfxGain);
    } else {
      this.dieselGain.connect(this.sfxGain);
    }
    this.dieselOsc.start();
    this.dieselSubOsc.start();
    this.dieselLfo.start();

    // Looping ambient weather soundscape (rain patter / winter wind)
    this.ambientSrc = this.ctx.createBufferSource();
    this.ambientSrc.buffer = this.noiseBuffer;
    this.ambientSrc.loop = true;

    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'bandpass';
    this.ambientFilter.frequency.value = 900;
    this.ambientFilter.Q.value = 0.7;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0;

    this.ambientSrc.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.ctx.destination);
    this.ambientSrc.start();
  }

  _fxDest() {
    return this.sfxGain || this.masterFilter || this.ctx.destination;
  }

  _connectSpatial(node, gainScale = 1, pan = 0, useMasterFilter = true) {
    const dest = this._fxDest();
    const g = this.ctx.createGain();
    g.gain.value = Math.max(0.05, Math.min(1.2, gainScale));
    node.connect(g);
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      g.connect(panner);
      panner.connect(dest);
    } else {
      g.connect(dest);
    }
  }

  playBirdChirp() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const base = 3100 + Math.random() * 800;
    for (const off of [0, 0.14]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now + off);
      osc.frequency.exponentialRampToValueAtTime(base * 1.24, now + off + 0.06);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0004, now + off);
      gain.gain.linearRampToValueAtTime(0.008, now + off + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + off + 0.1);
      osc.connect(gain);
      gain.connect(this._fxDest());
      osc.start(now + off);
      osc.stop(now + off + 0.11);
    }
  }

  playLampSwitch(isOn = true) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this._fxDest();

    // Subtle crisp pull-chain click (short dual-transient tap)
    const freqs = isOn ? [1850, 2400] : [1350, 980];
    freqs.forEach((f, idx) => {
      const t0 = now + idx * 0.016;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.52, t0 + 0.025);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0004, t0);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.04 : 0.026, t0 + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.032);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.036);
    });
  }

  playChurchBellPeal() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this._fxDest();

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.Q.setValueAtTime(0.7, now);

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(0.38, now);
      filter.connect(panner);
      panner.connect(dest);
    } else {
      filter.connect(dest);
    }

    // Two gentle descending British village change-ringing cadences
    const patterns = [
      [659.25, 587.33, 523.25, 493.88, 392.0],
      [659.25, 523.25, 587.33, 493.88, 392.0]
    ];
    const notes = patterns[Math.floor(Math.random() * patterns.length)];
    const partials = [
      { mult: 1.0, weight: 1.0, decay: 2.1 },   // prime
      { mult: 2.0, weight: 0.45, decay: 1.45 }, // nominal
      { mult: 2.4, weight: 0.22, decay: 1.15 }  // minor-third tierce
    ];

    notes.forEach((freq, i) => {
      const t0 = now + i * 0.58;
      for (const p of partials) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * p.mult, t0);
        const gain = this.ctx.createGain();
        const peak = 0.026 * p.weight;
        gain.gain.setValueAtTime(0.0002, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0002, t0 + p.decay);
        osc.connect(gain);
        gain.connect(filter);
        osc.start(t0);
        osc.stop(t0 + p.decay + 0.05);
      }
    });
  }

  toggle() {
    this.init();
    this.enabled = !this.enabled;
    if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') && this.enabled) {
      this.ctx.resume().catch(() => {});
    }
    if (!this.enabled && this.ctx) {
      if (this.dieselGain) this.dieselGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      if (this.ambientGain) this.ambientGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
    return this.enabled;
  }

  setEffectsVolume(volume) {
    this.effectsVolume = Math.max(0, Math.min(4, volume));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.effectsVolume, this.ctx.currentTime, 0.05);
    }
  }

  update(dt, trains, selectedIndex, network = null, atmosphere = 'daylight', spatial = null) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.spatial = spatial || { trainGain: 1, trainPan: 0, crossingGain: 1, crossingPan: 0 };

    // Weather & time-of-day ambient soundscape
    if (this.ambientGain && this.ambientFilter) {
      if (atmosphere === 'rainy_night') {
        this.ambientFilter.type = 'bandpass';
        this.ambientFilter.frequency.setTargetAtTime(1100, now, 0.2);
        this.ambientFilter.Q.setTargetAtTime(0.7, now, 0.2);
        this.ambientGain.gain.setTargetAtTime(0.022, now, 0.25);
      } else if (atmosphere === 'winter_snow') {
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(320 + Math.sin(now * 0.7) * 90, now, 0.2);
        this.ambientGain.gain.setTargetAtTime(0.018, now, 0.25);
      } else {
        this.ambientGain.gain.setTargetAtTime(0, now, 0.2);
        if (atmosphere === 'morning') {
          this.birdTimer -= dt;
          if (this.birdTimer <= 0) {
            this.birdTimer = 3.5 + Math.random() * 5;
            this.playBirdChirp();
          }
          this.churchBellTimer -= dt;
          if (this.churchBellTimer <= 0) {
            this.churchBellTimer = 15 + Math.random() * 11;
            this.playChurchBellPeal();
          }
        }
      }
    }

    // Tunnel acoustics for selected locomotive
    const sel = trains[selectedIndex];
    const selLoco = sel && sel.vehicles[0];
    const inTunnel = selLoco && selLoco.segId === 'via_tunnel';
    if (this.masterFilter) {
      this.masterFilter.frequency.setTargetAtTime(inTunnel ? 520 : 18000, now, 0.12);
    }

    // Level crossing bell while closing or closed
    if (network && network.levelCrossing && network.levelCrossing.active) {
      this.bellTimer += dt;
      if (this.bellTimer >= 0.62) {
        this.bellTimer = 0;
        this.playCrossingBell();
      }
    } else {
      this.bellTimer = 0.5;
    }

    // Subtle flange squeal when selected train takes tight crossover/yard curve at speed
    if (sel && !sel.derailed && Math.abs(sel.speed) > 22 && selLoco) {
      const sid = selLoco.segId || '';
      if (sid.startsWith('xo_') || sid.startsWith('yd_sw_') || sid.startsWith('sh_') || sid === 'via_climb_w') {
        this.flangeTimer += dt;
        if (this.flangeTimer >= 0.45) {
          this.flangeTimer = 0;
          this.playFlangeSqueal();
        }
      }
    }

    // Rhythmic rail-joint clickety-clack & hollow viaduct bridge rumble
    if (sel && !sel.derailed && Math.abs(sel.speed) > 8 && selLoco) {
      const rate = Math.max(0.7, Math.abs(sel.speed) * 0.045);
      this.jointTimer += dt * rate;
      if (this.jointTimer >= 1) {
        this.jointTimer -= 1;
        this.playRailJoint(selLoco.segId === 'via_bridge');
      }
    }

    let fastestSteam = 0;
    for (const t of trains) {
      if (t.type === 'steam' && !t.derailed && Math.abs(t.speed) > fastestSteam) {
        fastestSteam = Math.abs(t.speed);
      }
    }
    if (fastestSteam > 1.5) {
      const chuffRate = Math.max(1.8, fastestSteam * 0.16);
      this.chuffTimer += dt * chuffRate;
      if (this.chuffTimer >= 1) {
        this.chuffTimer -= 1;
        this.playChuff(Math.min(1, fastestSteam / 70));
      }
    }

    // Soft rhythmic diesel engine thrum for selected diesel or fastest moving diesel
    let dieselSpeed = 0;
    let isDiesel = false;
    let selectedIsDiesel = false;
    if (sel && sel.type !== 'steam' && !sel.derailed) {
      isDiesel = true;
      selectedIsDiesel = true;
      dieselSpeed = Math.abs(sel.speed);
    } else {
      for (const t of trains) {
        if (t.type !== 'steam' && !t.derailed && Math.abs(t.speed) > dieselSpeed) {
          dieselSpeed = Math.abs(t.speed);
          isDiesel = true;
        }
      }
    }

    if (this.dieselPanner) {
      this.dieselPanner.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, this.spatial.trainPan || 0)), now, 0.08);
    }
    if (isDiesel && (dieselSpeed > 0.8 || (selectedIsDiesel && sel.throttle > 0))) {
      const targetFreq = 54 + dieselSpeed * 0.42;
      const targetLfoRate = 5.6 + Math.min(8.5, dieselSpeed * 0.11);
      const targetCutoff = 165 + Math.min(130, dieselSpeed * 1.6);
      const focusScale = selectedIsDiesel ? 1.0 : 0.5;
      const targetGain = (0.011 + Math.min(0.022, dieselSpeed * 0.00032)) * (this.spatial.trainGain ?? 1) * focusScale;
      this.dieselOsc.frequency.setTargetAtTime(targetFreq, now, 0.1);
      if (this.dieselSubOsc) this.dieselSubOsc.frequency.setTargetAtTime(targetFreq * 1.5, now, 0.1);
      if (this.dieselLfo) this.dieselLfo.frequency.setTargetAtTime(targetLfoRate, now, 0.12);
      if (this.dieselFilter) this.dieselFilter.frequency.setTargetAtTime(targetCutoff, now, 0.12);
      this.dieselGain.gain.setTargetAtTime(targetGain, now, 0.1);
    } else {
      this.dieselGain.gain.setTargetAtTime(0, now, 0.1);
    }
  }

  playChuff(intensity = 0.5) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650 + intensity * 300, now);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const peak = 0.04 + intensity * 0.045;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    this._connectSpatial(gain, this.spatial.trainGain ?? 1, this.spatial.trainPan ?? 0, true);
    src.start(now);
    src.stop(now + 0.12);
  }

  playHorn(type) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (type === 'steam') {
      // Classic LNER A3 chime whistle
      [587.3, 739.9, 880].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.045 - idx * 0.008, now + 0.05);
        gain.gain.setValueAtTime(0.04 - idx * 0.008, now + 0.42);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(gain);
        gain.connect(this._fxDest());
        osc.start(now);
        osc.stop(now + 0.68);
      });
    } else if (type === 'shunter') {
      // Crisp single-tone BR Class 08 horn
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(370, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this._fxDest());
      osc.start(now);
      osc.stop(now + 0.38);
    } else {
      // BR Class 47 classic two-tone horn
      [
        { freq: 392, start: 0, dur: 0.24 },
        { freq: 311, start: 0.22, dur: 0.36 }
      ].forEach(n => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1250;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.linearRampToValueAtTime(0.055, now + n.start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this._fxDest());
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      });
    }
  }

  playPointSnap() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.06);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this._fxDest());
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playCouple() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.08);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this._fxDest());
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playMailCatch() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Crisp metallic spring-arm clatter
    const clatter = this.ctx.createOscillator();
    clatter.type = 'triangle';
    clatter.frequency.setValueAtTime(980, now);
    clatter.frequency.exponentialRampToValueAtTime(340, now + 0.065);
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.09, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    clatter.connect(cGain);
    cGain.connect(this._fxDest());
    clatter.start(now);
    clatter.stop(now + 0.09);

    // Muffled leather mailbag thump into brass catch net
    if (this.noiseBuffer) {
      const thump = this.ctx.createBufferSource();
      thump.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, now + 0.01);
      bp.Q.value = 1.4;
      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(0.001, now);
      tGain.gain.linearRampToValueAtTime(0.18, now + 0.025);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      thump.connect(bp);
      bp.connect(tGain);
      tGain.connect(this._fxDest());
      thump.start(now);
      thump.stop(now + 0.2);
    }
  }

  playDerail() {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this._fxDest());
    src.start(now);
    src.stop(now + 0.36);
  }

  playCrossingBell() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [freq, amp] of [[1180, 0.032], [2390, 0.014]]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
      osc.connect(gain);
      this._connectSpatial(gain, this.spatial.crossingGain ?? 1, this.spatial.crossingPan ?? 0, true);
      osc.start(now);
      osc.stop(now + 0.34);
    }
  }

  playGuardWhistle() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this._fxDest();
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2850, now);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 26;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.03);
    gain.gain.setValueAtTime(0.024, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.5);
    lfo.stop(now + 0.5);
  }

  playFlangeSqueal() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this._fxDest();
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2150 + Math.random() * 280, now);
    osc.frequency.linearRampToValueAtTime(2420, now + 0.25);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.009, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playRailJoint(onBridge = false) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Double-beat clickety-clack (front & rear bogie axles)
    for (const offset of [0, 0.085]) {
      const t0 = now + offset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(onBridge ? 320 : 920, t0);
      filter.Q.value = onBridge ? 2.4 : 3.0;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(onBridge ? 0.036 : 0.022, t0 + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + (onBridge ? 0.095 : 0.045));
      src.connect(filter);
      filter.connect(gain);
      this._connectSpatial(gain, this.spatial.trainGain ?? 1, this.spatial.trainPan ?? 0, true);
      src.start(t0);
      src.stop(t0 + 0.11);
    }
    if (onBridge) {
      // Hollow stone/steel viaduct resonance thrum
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(78, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.028, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      osc.connect(gain);
      this._connectSpatial(gain, this.spatial.trainGain ?? 1, this.spatial.trainPan ?? 0, true);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  playStationChime() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this._fxDest();
    // Classic 3-note British station arrival chime (E5 - C5 - G4)
    [[659.25, 0], [523.25, 0.18], [392.0, 0.36]].forEach(([freq, off]) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + off);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + off);
      gain.gain.linearRampToValueAtTime(0.035, now + off + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + off + 0.38);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + off);
      osc.stop(now + off + 0.4);
    });
  }

  playRefill() {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.linearRampToValueAtTime(1100, now + 0.45);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this._fxDest());
    src.start(now);
    src.stop(now + 0.52);
  }

  // ---------------------------------------------------------------------
  // Timetable Station Public Address (PA) Announcements
  // ---------------------------------------------------------------------

  unlockPA() {
    this.init();
    if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
      this.ctx.resume().catch(() => {});
    }
    this._pickPAVoice();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.resume();
      } catch (_) {}
    }
  }

  setPAEnabled(enabled) {
    this.paEnabled = !!enabled;
    if (!this.paEnabled) {
      this.clearPA();
    }
    return this.paEnabled;
  }

  clearPA() {
    this.paToken++;
    this.paQueue = [];
    this.paSpeaking = false;
    if (this.paChimeTimer) {
      clearTimeout(this.paChimeTimer);
      this.paChimeTimer = null;
    }
    if (this.paSafetyTimer) {
      clearTimeout(this.paSafetyTimer);
      this.paSafetyTimer = null;
    }
    if (this.paGapTimer) {
      clearTimeout(this.paGapTimer);
      this.paGapTimer = null;
    }
    if (this.paMinTimer) {
      clearTimeout(this.paMinTimer);
      this.paMinTimer = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    if (this.onPAStateChange) {
      this.onPAStateChange({ active: false, stationLabel: '', text: '', kind: '' });
    }
  }

  _pickPAVoice() {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    let voices = [];
    try {
      voices = window.speechSynthesis.getVoices() || [];
    } catch (_) {
      return null;
    }
    if (!voices.length) return null;

    let best = null;
    let bestScore = -Infinity;
    for (const v of voices) {
      const lang = (v.lang || '').toLowerCase();
      const name = v.name || '';
      let score = 0;
      if (lang === 'en-gb' || lang === 'en_gb') score += 100;
      else if (lang === 'en-au' || lang === 'en-ie' || lang === 'en-nz') score += 50;
      else if (lang.startsWith('en')) score += 20;

      if (/chrome os uk|libby|sonia|ryan|serena|martha|daniel|kate|arthur|oliver|hazel|george|british|\buk\b/i.test(name)) {
        score += 35;
      }
      if (/google uk english/i.test(name)) score += 20;
      if (/espeak/i.test(name)) score -= 40;
      // Prefer local OS voices (e.g. Chrome OS UK English) over cloud voices that can stall
      if (v.localService && lang.startsWith('en')) score += 50;

      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    this.paVoice = best;
    return best;
  }

  playPAChime(kind = 'departure') {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 260;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3400;

    hp.connect(lp);
    const outDest = this.compressor || this.ctx.destination;
    lp.connect(outDest);

    if (this.ctx.createDelay) {
      const delay = this.ctx.createDelay(0.25);
      delay.delayTime.value = 0.115;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.22;
      lp.connect(delay);
      delay.connect(wetGain);
      wetGain.connect(outDest);
    }

    const notes = kind === 'arrival'
      ? [[783.99, 0], [659.25, 0.16], [523.25, 0.32]]
      : [[523.25, 0], [659.25, 0.16], [783.99, 0.32]];

    for (const [freq, off] of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + off);

      const harmonic = this.ctx.createOscillator();
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 2, now + off);

      const fundGain = this.ctx.createGain();
      fundGain.gain.setValueAtTime(0.0008, now + off);
      fundGain.gain.linearRampToValueAtTime(0.095, now + off + 0.015);
      fundGain.gain.exponentialRampToValueAtTime(0.0008, now + off + 0.42);

      const harmGain = this.ctx.createGain();
      harmGain.gain.setValueAtTime(0.0004, now + off);
      harmGain.gain.linearRampToValueAtTime(0.022, now + off + 0.012);
      harmGain.gain.exponentialRampToValueAtTime(0.0004, now + off + 0.26);

      osc.connect(fundGain);
      harmonic.connect(harmGain);
      fundGain.connect(hp);
      harmGain.connect(hp);

      osc.start(now + off);
      osc.stop(now + off + 0.45);
      harmonic.start(now + off);
      harmonic.stop(now + off + 0.28);
    }
  }

  _formatDisplayTime(minutes) {
    if (minutes == null || !isFinite(minutes)) return '08:00';
    const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(Math.floor(m % 60)).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  _formatSpokenTime(minutes) {
    if (minutes == null || !isFinite(minutes)) return 'oh eight hundred';
    const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    const hh = Math.floor(m / 60);
    const mm = Math.floor(m % 60);
    const hhStr = hh === 0 ? 'zero zero' : (hh < 10 ? `oh ${words[hh]}` : String(hh));
    let mmStr;
    if (mm === 0) mmStr = 'hundred';
    else if (mm < 10) mmStr = `oh ${words[mm]}`;
    else mmStr = String(mm);
    return `${hhStr} ${mmStr}`;
  }

  _trainNames(service) {
    const map = {
      scotsman: { spoken: 'Flying Scotsman', display: 'Flying Scotsman', verb: 'hauled by' },
      mallard: { spoken: 'Mallard', display: 'Mallard', verb: 'hauled by' },
      deltic: { spoken: 'Deltic Alycidon', display: 'Deltic Alycidon', verb: 'hauled by' },
      king: { spoken: 'King George the Fifth', display: 'King George V', verb: 'hauled by' },
      class47: { spoken: 'Class 47', display: 'Class 47', verb: 'hauled by' },
      hst125: { spoken: 'InterCity 125', display: 'InterCity 125', verb: 'worked by' },
      duchess: { spoken: 'Duchess of Hamilton', display: 'Duchess of Hamilton', verb: 'hauled by' },
      shunter: { spoken: 'Class 08', display: 'Class 08', verb: 'hauled by' }
    };
    const hit = (service && typeof service.stock === 'string' && Object.hasOwn(map, service.stock))
      ? map[service.stock]
      : null;
    if (hit) return hit;
    const fallback = (service && service.train && service.train.name)
      ? String(service.train.name).slice(0, 48)
      : '';
    return { spoken: fallback, display: fallback, verb: 'hauled by' };
  }

  _stationPhrase(st) {
    if (!st) return 'the station';
    const platMatch = st.platform && /^P(\d+)$/i.exec(st.platform);
    if (platMatch) return `${st.name}, Platform ${platMatch[1]}`;
    return st.name;
  }

  announceStation(payload, stationsMap, timeScale = 1) {
    if (!this.paEnabled || !payload || !payload.service) return;
    const svc = payload.service;
    const station = stationsMap ? stationsMap[payload.stationKey] : null;
    const origin = stationsMap ? stationsMap[payload.originKey] : null;
    const dest = stationsMap ? stationsMap[payload.destinationKey] : null;

    const stationPhrase = this._stationPhrase(station);
    const originName = origin ? origin.name : (payload.originKey || 'origin');
    const destPhrase = dest ? this._stationPhrase(dest) : (payload.destinationKey || 'destination');
    const displayTime = this._formatDisplayTime(payload.bookedTime);
    const spokenTime = this._formatSpokenTime(payload.bookedTime);
    const svcKind = svc.type === 'express' ? 'express service' : 'passenger service';
    const trainInfo = this._trainNames(svc);
    const spokenLoco = trainInfo.spoken ? `, ${trainInfo.verb} ${trainInfo.spoken},` : '';
    const displayLoco = trainInfo.display ? `, ${trainInfo.verb} ${trainInfo.display},` : '';
    const isCircular = payload.originKey && payload.originKey === payload.destinationKey;
    const delayMin = Math.round(payload.delay || 0);

    let spokenText = '';
    let displayText = '';

    if (payload.kind === 'departure') {
      const variant = this.paVariantIdx % 2;
      this.paVariantIdx++;
      if (isCircular) {
        if (variant === 0) {
          spokenText = `${stationPhrase}. The ${spokenTime} circular service${spokenLoco} is now departing. Please stand clear of the doors.`;
          displayText = `${stationPhrase}. The ${displayTime} circular service${displayLoco} is now departing. Please stand clear of the doors.`;
        } else {
          spokenText = `Platform announcement at ${stationPhrase}. Stand clear please — the ${spokenTime} circular service${spokenLoco} is ready to depart.`;
          displayText = `Platform announcement at ${stationPhrase}. Stand clear please — the ${displayTime} circular service${displayLoco} is ready to depart.`;
        }
      } else {
        if (variant === 0) {
          spokenText = `${stationPhrase}. The ${spokenTime} ${svcKind} to ${destPhrase}${spokenLoco} is now departing. Please stand clear of the doors.`;
          displayText = `${stationPhrase}. The ${displayTime} ${svcKind} to ${destPhrase}${displayLoco} is now departing. Please stand clear of the doors.`;
        } else {
          spokenText = `Your attention please at ${stationPhrase}. The ${spokenTime} ${svcKind} for ${destPhrase}${spokenLoco} is now departing.`;
          displayText = `Your attention please at ${stationPhrase}. The ${displayTime} ${svcKind} for ${destPhrase}${displayLoco} is now departing.`;
        }
      }
    } else {
      const isTerminus = payload.isTerminus !== false;
      if (delayMin >= 2) {
        const minWord = delayMin === 1 ? '1 minute' : `${delayMin} minutes`;
        if (isCircular) {
          spokenText = `${stationPhrase}. The ${spokenTime} circular service${spokenLoco} has arrived, ${minWord} late. We apologise for the delay.`;
          displayText = `${stationPhrase}. The ${displayTime} circular service${displayLoco} has arrived, ${minWord} late. We apologise for the delay.`;
        } else if (isTerminus) {
          spokenText = `${stationPhrase}. The ${spokenTime} ${svcKind} from ${originName} has arrived, ${minWord} late. We apologise for the delay to your journey.`;
          displayText = `${stationPhrase}. The ${displayTime} ${svcKind} from ${originName} has arrived, ${minWord} late. We apologise for the delay to your journey.`;
        } else {
          spokenText = `${stationPhrase}. The ${spokenTime} ${svcKind} to ${destPhrase} has arrived, ${minWord} late. Please mind the gap.`;
          displayText = `${stationPhrase}. The ${displayTime} ${svcKind} to ${destPhrase} has arrived, ${minWord} late. Please mind the gap.`;
        }
      } else if (isCircular) {
        spokenText = `${stationPhrase}. The ${spokenTime} circular service${spokenLoco} has arrived. Please mind the gap between the train and the platform.`;
        displayText = `${stationPhrase}. The ${displayTime} circular service${displayLoco} has arrived. Please mind the gap between the train and the platform.`;
      } else if (isTerminus) {
        spokenText = `${stationPhrase}. The ${spokenTime} ${svcKind} from ${originName}${spokenLoco} has arrived. Please mind the gap when alighting.`;
        displayText = `${stationPhrase}. The ${displayTime} ${svcKind} from ${originName}${displayLoco} has arrived. Please mind the gap when alighting.`;
      } else {
        spokenText = `${stationPhrase}. The ${spokenTime} ${svcKind} to ${destPhrase}${spokenLoco} has arrived. Please mind the gap.`;
        displayText = `${stationPhrase}. The ${displayTime} ${svcKind} to ${destPhrase}${displayLoco} has arrived. Please mind the gap.`;
      }
    }

    const rate = timeScale >= 4 ? 1.14 : (timeScale >= 2 ? 1.04 : 0.94);
    const stationLabel = station ? station.short : String(payload.stationKey || 'STATION').toUpperCase();
    const item = {
      kind: payload.kind,
      stationLabel,
      spokenText,
      displayText,
      rate
    };

    if (this.paSpeaking) {
      this.paQueue[0] = item;
    } else {
      this._playPAItem(item);
    }
  }

  _playPAItem(item) {
    if (!this.paEnabled || !item) return;
    const token = ++this.paToken;
    const shownAt = Date.now();
    this.paSpeaking = true;

    if (this.onPAStateChange) {
      this.onPAStateChange({
        active: true,
        stationLabel: item.stationLabel,
        text: item.displayText,
        kind: item.kind
      });
    }

    this.playPAChime(item.kind);

    let finished = false;
    const finish = () => {
      if (finished || token !== this.paToken) return;
      finished = true;
      this._activeUtterance = null;
      if (this.paChimeTimer) {
        clearTimeout(this.paChimeTimer);
        this.paChimeTimer = null;
      }
      if (this.paSafetyTimer) {
        clearTimeout(this.paSafetyTimer);
        this.paSafetyTimer = null;
      }
      if (this.paMinTimer) {
        clearTimeout(this.paMinTimer);
        this.paMinTimer = null;
      }
      this.paSpeaking = false;
      if (this.paEnabled && this.paQueue.length) {
        const nextItem = this.paQueue.shift();
        this.paGapTimer = setTimeout(() => {
          this.paGapTimer = null;
          if (token === this.paToken && this.paEnabled) this._playPAItem(nextItem);
        }, 380);
      } else if (this.onPAStateChange) {
        this.onPAStateChange({ active: false, stationLabel: '', text: '', kind: '' });
      }
    };

    const finishWithMinDisplay = () => {
      if (finished || token !== this.paToken) return;
      const elapsed = Date.now() - shownAt;
      const remain = 3800 - elapsed;
      if (remain > 250 && this.paEnabled) {
        if (this.paMinTimer) clearTimeout(this.paMinTimer);
        this.paMinTimer = setTimeout(() => {
          this.paMinTimer = null;
          finish();
        }, remain);
      } else {
        finish();
      }
    };

    const hasSpeech = typeof window !== 'undefined' &&
      window.speechSynthesis &&
      typeof window.SpeechSynthesisUtterance === 'function';

    if (!hasSpeech) {
      this.paSafetyTimer = setTimeout(finish, 4200);
      return;
    }

    const watchdogMs = Math.max(8500, item.spokenText.length * 95);
    this.paSafetyTimer = setTimeout(() => {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
      finish();
    }, watchdogMs);

    this.paChimeTimer = setTimeout(() => {
      this.paChimeTimer = null;
      if (token !== this.paToken || !this.paEnabled) {
        finish();
        return;
      }
      const speakAttempt = (useVoice) => {
        if (finished || token !== this.paToken || !this.paEnabled) return;
        try {
          const utt = new window.SpeechSynthesisUtterance(item.spokenText);
          utt.lang = 'en-GB';
          if (useVoice) {
            const voice = this.paVoice || this._pickPAVoice();
            if (voice) utt.voice = voice;
          }
          utt.rate = item.rate || 0.94;
          utt.pitch = 1.0;
          utt.volume = 0.92;
          utt.onend = () => {
            if (Date.now() - shownAt < 1400) finishWithMinDisplay();
            else finish();
          };
          utt.onerror = () => {
            if (useVoice) {
              this.paVoice = null;
              speakAttempt(false);
            } else {
              finishWithMinDisplay();
            }
          };
          // Retain reference so Chromium GC cannot drop the utterance mid-speech.
          this._activeUtterance = utt;

          const speakNow = () => {
            if (finished || token !== this.paToken || !this.paEnabled) return;
            try {
              window.speechSynthesis.resume();
              window.speechSynthesis.speak(utt);
            } catch (_) {
              finishWithMinDisplay();
            }
          };

          if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
            setTimeout(speakNow, 50);
          } else {
            speakNow();
          }
        } catch (_) {
          finishWithMinDisplay();
        }
      };
      speakAttempt(true);
    }, 480);
  }
}
