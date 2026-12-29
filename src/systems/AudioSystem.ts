export interface AudioLevels {
  muted: boolean;
  engine: number; // 0..1
  wind: number; // 0..1
  alerts: number; // 0..1
  environment?: number; // 0..1
  checkpoints?: number; // 0..1
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private turbineOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  private abNoiseSource: AudioBufferSourceNode | null = null;
  private abGain: GainNode | null = null;
  private abFilter: BiquadFilterNode | null = null;

  private envSource: AudioBufferSourceNode | null = null;
  private envGain: GainNode | null = null;
  private envFilter: BiquadFilterNode | null = null;

  private alertTimer = 0;
  private wasAfterburner = false;
  private disposed = false;
  private readonly pendingTimers: number[] = [];

  levels: AudioLevels = {
    muted: false,
    engine: 0.72,
    wind: 0.65,
    alerts: 0.85,
    environment: 0.6,
    checkpoints: 0.82,
  };

  private ensureContext(): boolean {
    if (this.disposed) return false;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.levels.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      // Engine core + turbine whine + sub rumble
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 68;

      this.turbineOsc = this.ctx.createOscillator();
      this.turbineOsc.type = 'sine';
      this.turbineOsc.frequency.value = 240;

      this.subOsc = this.ctx.createOscillator();
      this.subOsc.type = 'triangle';
      this.subOsc.frequency.value = 34;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 340;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc.connect(this.engineFilter);
      this.turbineOsc.connect(this.engineFilter);
      this.subOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.turbineOsc.start();
      this.subOsc.start();

      // Pink-ish noise buffer shared by airflow, afterburner roar, and rain/ocean ambience
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.sin(i * 12.9898) * 43758.5453;
        const r = (white - Math.floor(white)) * 2 - 1;
        b0 = 0.99765 * b0 + r * 0.099046;
        b1 = 0.96300 * b1 + r * 0.2965164;
        b2 = 0.57000 * b2 + r * 1.0526913;
        output[i] = (b0 + b1 + b2 + r * 0.1848) * 0.08;
      }

      this.windSource = this.ctx.createBufferSource();
      this.windSource.buffer = noiseBuffer;
      this.windSource.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 450;
      this.windFilter.Q.value = 0.7;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.0;
      this.windSource.connect(this.windFilter).connect(this.windGain).connect(this.masterGain);
      this.windSource.start();

      // Dedicated afterburner deep crackle/roar channel
      this.abNoiseSource = this.ctx.createBufferSource();
      this.abNoiseSource.buffer = noiseBuffer;
      this.abNoiseSource.loop = true;
      this.abFilter = this.ctx.createBiquadFilter();
      this.abFilter.type = 'lowpass';
      this.abFilter.frequency.value = 220;
      this.abGain = this.ctx.createGain();
      this.abGain.gain.value = 0.0;
      this.abNoiseSource.connect(this.abFilter).connect(this.abGain).connect(this.masterGain);
      this.abNoiseSource.start();

      // Rain / Ocean environment ambience channel
      this.envSource = this.ctx.createBufferSource();
      this.envSource.buffer = noiseBuffer;
      this.envSource.loop = true;
      this.envFilter = this.ctx.createBiquadFilter();
      this.envFilter.type = 'bandpass';
      this.envFilter.frequency.value = 950;
      this.envFilter.Q.value = 0.45;
      this.envGain = this.ctx.createGain();
      this.envGain.gain.value = 0.0;
      this.envSource.connect(this.envFilter).connect(this.envGain).connect(this.masterGain);
      this.envSource.start();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx.state !== 'closed';
  }

  unlock(): void {
    this.ensureContext();
  }

  setLevels(next: Partial<AudioLevels>): void {
    this.levels = { ...this.levels, ...next };
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.levels.muted ? 0 : 1, this.ctx.currentTime, 0.04);
    }
  }

  update(
    delta: number,
    active: boolean,
    throttle: number,
    speedMs: number,
    afterburner: boolean,
    terrainWarning: boolean,
    stallWarning: boolean,
    cloudImmersion: number,
    extra?: {
      gLoad?: number;
      rainAmount?: number;
      aglM?: number;
      isCockpit?: boolean;
      dopplerShift?: number;
      afterburnerLevel?: number;
    },
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      this.abGain?.gain.setTargetAtTime(0, now, 0.08);
      this.envGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const abLevel = extra?.afterburnerLevel ?? (afterburner ? 1 : 0);
    const cockpitDuck = extra?.isCockpit ? 0.62 : 1.0;
    const doppler = extra?.dopplerShift ?? 1.0;
    const speedFactor = Math.min(1.85, speedMs / 260);
    const gStress = Math.max(0, (Math.abs(extra?.gLoad ?? 1) - 2.0) * 0.035);

    if (afterburner && !this.wasAfterburner) {
      this.playAfterburnerIgnition();
    }
    this.wasAfterburner = afterburner;

    const engineVol =
      (0.04 + throttle * 0.085 + abLevel * 0.065) * this.levels.engine * cockpitDuck;
    const enginePitch =
      (56 + throttle * 68 + speedFactor * 34 + abLevel * 28) * doppler;

    this.engineOsc?.frequency.setTargetAtTime(enginePitch, now, 0.05);
    this.turbineOsc?.frequency.setTargetAtTime(enginePitch * 3.8, now, 0.05);
    this.subOsc?.frequency.setTargetAtTime(enginePitch * 0.48, now, 0.05);
    this.engineFilter?.frequency.setTargetAtTime(
      (280 + throttle * 740 + abLevel * 680 - cloudImmersion * 240) *
        (extra?.isCockpit ? 0.68 : 1.0),
      now,
      0.07,
    );
    this.engineGain?.gain.setTargetAtTime(engineVol, now, 0.05);

    const windVol =
      (0.03 + speedFactor * 0.12 + abLevel * 0.08 + gStress) * this.levels.wind * cockpitDuck;
    this.windFilter?.frequency.setTargetAtTime(
      340 + speedFactor * 780 - cloudImmersion * 260,
      now,
      0.07,
    );
    this.windGain?.gain.setTargetAtTime(windVol, now, 0.05);

    // Continuous afterburner low-end roar
    this.abFilter?.frequency.setTargetAtTime(190 + abLevel * 420, now, 0.06);
    this.abGain?.gain.setTargetAtTime(abLevel * 0.24 * this.levels.engine * cockpitDuck, now, 0.06);

    // Ocean + Rain environmental bed
    const rainAmt = extra?.rainAmount ?? 0;
    const oceanProximity = (extra?.aglM ?? 300) < 120 ? (1 - (extra?.aglM ?? 120) / 120) * 0.08 : 0;
    const envVol = (rainAmt * 0.16 + oceanProximity) * (this.levels.environment ?? 0.6) * cockpitDuck;
    this.envFilter?.frequency.setTargetAtTime(rainAmt > 0.1 ? 1400 : 480, now, 0.1);
    this.envGain?.gain.setTargetAtTime(envVol, now, 0.1);

    // Cockpit warnings
    this.alertTimer -= delta;
    if ((terrainWarning || stallWarning) && this.alertTimer <= 0) {
      this.alertTimer = terrainWarning ? 0.5 : 0.85;
      this.playTone(terrainWarning ? 820 : 520, 0.12, 0.18 * this.levels.alerts, 'square');
    }
  }

  playAfterburnerIgnition(): void {
    if (!this.ctx || !this.masterGain || this.levels.muted || this.ctx.state !== 'running') return;
    this.playTone(112, 0.22, 0.18 * this.levels.engine, 'sawtooth');
  }

  playSonicBoom(): void {
    if (!this.ctx || !this.masterGain || this.levels.muted || this.ctx.state !== 'running') return;
    this.playTone(72, 0.38, 0.26 * this.levels.engine, 'triangle');
  }

  playThunder(): void {
    if (!this.ctx || !this.masterGain || this.levels.muted || this.ctx.state !== 'running') return;
    this.playTone(62, 0.85, 0.22 * (this.levels.environment ?? 0.6), 'sawtooth');
  }

  playGateChime(index = 0): void {
    if (this.disposed || this.levels.muted || !this.ctx || this.ctx.state !== 'running') return;
    const lvl = (this.levels.checkpoints ?? this.levels.alerts) * 0.18;
    const base = 523.25 * Math.pow(1.06, Math.min(index, 8));
    this.playTone(base, 0.14, lvl, 'sine');
    const tid = window.setTimeout(() => {
      if (!this.disposed && this.ctx?.state === 'running') {
        this.playTone(base * 1.25, 0.18, lvl * 0.9, 'triangle');
      }
    }, 70);
    this.pendingTimers.push(tid);
  }

  playStarChime(stars: number): void {
    if (this.disposed || this.levels.muted || !this.ctx || this.ctx.state !== 'running') return;
    const freq = 587.33 + stars * 110;
    this.playTone(freq, 0.22, 0.18 * this.levels.alerts, 'triangle');
  }

  playFlarePop(): void {
    if (this.disposed || this.levels.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.playTone(210, 0.09, 0.14 * this.levels.alerts, 'sawtooth');
    const tid = window.setTimeout(() => {
      if (!this.disposed && this.ctx?.state === 'running') {
        this.playTone(155, 0.11, 0.11 * this.levels.alerts, 'triangle');
      }
    }, 55);
    this.pendingTimers.push(tid);
  }

  playUiClick(): void {
    if (this.disposed || this.levels.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.playTone(760, 0.045, 0.08 * this.levels.alerts, 'sine');
  }

  private playTone(freq: number, duration: number, gainAmt: number, type: OscillatorType): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, gainAmt), now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  dispose(): void {
    this.disposed = true;
    for (const tid of this.pendingTimers) clearTimeout(tid);
    this.pendingTimers.length = 0;
    try { this.engineOsc?.stop(); } catch {}
    try { this.turbineOsc?.stop(); } catch {}
    try { this.subOsc?.stop(); } catch {}
    try { this.windSource?.stop(); } catch {}
    try { this.abNoiseSource?.stop(); } catch {}
    try { this.envSource?.stop(); } catch {}
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
