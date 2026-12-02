// Web Audio API Synthesizer for OO-Gauge Model Railway Simulator

export class RailwayAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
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
    this.spatial = { trainGain: 1, trainPan: 0, crossingGain: 1, crossingPan: 0 };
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
}
