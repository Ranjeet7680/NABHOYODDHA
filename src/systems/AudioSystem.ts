export interface AudioLevels {
  muted: boolean;
  engine: number; // 0..1
  wind: number; // 0..1
  alerts: number; // 0..1
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  private alertTimer = 0;
  levels: AudioLevels = {
    muted: false,
    engine: 0.72,
    wind: 0.65,
    alerts: 0.85,
  };

  private ensureContext(): boolean {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.levels.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      // Engine turbine oscillators
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 68;

      this.subOsc = this.ctx.createOscillator();
      this.subOsc.type = 'triangle';
      this.subOsc.frequency.value = 34;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc.connect(this.engineFilter);
      this.subOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.subOsc.start();

      // Pink-ish noise buffer for jet wind & afterburner roar
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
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

      this.windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      this.windSource.start();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return true;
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
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const speedFactor = Math.min(1.4, speedMs / 250);
    const engineVol = (0.045 + throttle * 0.09 + (afterburner ? 0.07 : 0)) * this.levels.engine;
    const enginePitch = 58 + throttle * 64 + speedFactor * 36 + (afterburner ? 24 : 0);

    this.engineOsc?.frequency.setTargetAtTime(enginePitch, now, 0.06);
    this.subOsc?.frequency.setTargetAtTime(enginePitch * 0.5, now, 0.06);
    this.engineFilter?.frequency.setTargetAtTime(
      260 + throttle * 680 + (afterburner ? 700 : 0) - cloudImmersion * 220,
      now,
      0.08,
    );
    this.engineGain?.gain.setTargetAtTime(engineVol, now, 0.06);

    const windVol = (0.04 + speedFactor * 0.14 + (afterburner ? 0.11 : 0)) * this.levels.wind;
    this.windFilter?.frequency.setTargetAtTime(
      340 + speedFactor * 720 - cloudImmersion * 240,
      now,
      0.08,
    );
    this.windGain?.gain.setTargetAtTime(windVol, now, 0.06);

    // Cockpit warnings
    this.alertTimer -= delta;
    if ((terrainWarning || stallWarning) && this.alertTimer <= 0) {
      this.alertTimer = terrainWarning ? 0.55 : 0.85;
      this.playTone(terrainWarning ? 780 : 520, 0.12, 0.18 * this.levels.alerts, 'square');
    }
  }

  playGateChime(index = 0): void {
    if (!this.ensureContext() || this.levels.muted) return;
    const base = 523.25 * Math.pow(1.06, Math.min(index, 8));
    this.playTone(base, 0.14, 0.16 * this.levels.alerts, 'sine');
    setTimeout(() => this.playTone(base * 1.25, 0.18, 0.14 * this.levels.alerts, 'triangle'), 70);
  }

  playStarChime(stars: number): void {
    if (!this.ensureContext() || this.levels.muted) return;
    const freq = 587.33 + stars * 110;
    this.playTone(freq, 0.22, 0.18 * this.levels.alerts, 'triangle');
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
    this.engineOsc?.stop();
    this.subOsc?.stop();
    this.windSource?.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
