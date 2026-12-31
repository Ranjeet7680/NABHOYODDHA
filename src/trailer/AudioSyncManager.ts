import { TRAILER_AUDIO_URL, TRAILER_DURATION_SEC, getBeatPulseAtTime } from './SceneTimeline';

export interface AudioSyncMetrics {
  masterTimeSec: number;
  durationSec: number;
  playing: boolean;
  ready: boolean;
  rmsEnergy: number;
  bassEnergy: number;
  trebleEnergy: number;
  beatPulse: number;
  waveform: Uint8Array;
}

/**
 * Master timeline clock synchronized to NABHOYODDHA.mp3 via Web Audio API.
 * Never chains setTimeout; derives every frame's masterTimeSec directly from
 * AudioContext.currentTime to prevent drift during frame drops, with deterministic
 * offline clock override for 4K60 FFmpeg frame export.
 */
export class AudioSyncManager {
  private ctx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;

  // Optional subtle aircraft SFX bus kept strictly below vocals
  private sfxEngineOsc: OscillatorNode | null = null;
  private sfxNoiseSrc: AudioBufferSourceNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxFilter: BiquadFilterNode | null = null;

  private freqBins = new Uint8Array(64);
  private waveBins = new Uint8Array(64);

  private playing = false;
  private ready = false;
  private volume = 0.9;
  private muted = false;
  private pausedAtSec = 0;
  private ctxStartTime = 0;
  private offlineMode = false;
  private offlineTimeSec = 0;
  private fallbackObjectUrl: string | null = null;
  private disposed = false;

  onEnded?: () => void;

  async preload(url = TRAILER_AUDIO_URL): Promise<void> {
    if (this.disposed) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.72;

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);
      this.waveBins = new Uint8Array(this.analyser.frequencyBinCount);

      this.initSubtleAircraftSfx();
    }

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Unable to load trailer audio (${res.status} ${url})`);
    }
    const arr = await res.arrayBuffer();
    if (this.disposed) return;
    this.buffer = await this.ctx.decodeAudioData(arr);
    this.ready = true;
  }

  async loadFromFile(file: File): Promise<void> {
    if (this.fallbackObjectUrl) URL.revokeObjectURL(this.fallbackObjectUrl);
    this.fallbackObjectUrl = URL.createObjectURL(file);
    await this.preload(this.fallbackObjectUrl);
  }

  private initSubtleAircraftSfx(): void {
    if (!this.ctx || !this.masterGain) return;
    this.sfxEngineOsc = this.ctx.createOscillator();
    this.sfxEngineOsc.type = 'sawtooth';
    this.sfxEngineOsc.frequency.value = 64;

    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i += 1) {
      ch[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 2 - 1;
    }
    this.sfxNoiseSrc = this.ctx.createBufferSource();
    this.sfxNoiseSrc.buffer = noiseBuf;
    this.sfxNoiseSrc.loop = true;

    this.sfxFilter = this.ctx.createBiquadFilter();
    this.sfxFilter.type = 'lowpass';
    this.sfxFilter.frequency.value = 260;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0;

    this.sfxEngineOsc.connect(this.sfxFilter);
    this.sfxNoiseSrc.connect(this.sfxFilter);
    this.sfxFilter.connect(this.sfxGain);
    this.sfxGain.connect(this.masterGain);

    this.sfxEngineOsc.start();
    this.sfxNoiseSrc.start();
  }

  setOfflineMode(enabled: boolean): void {
    this.offlineMode = enabled;
    if (enabled && this.playing) {
      this.pause();
    }
  }

  setOfflineTime(sec: number): void {
    this.offlineTimeSec = Math.max(0, Math.min(TRAILER_DURATION_SEC, sec));
  }

  isReady(): boolean {
    return this.ready || this.offlineMode;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  getDuration(): number {
    return this.buffer ? Math.min(TRAILER_DURATION_SEC, this.buffer.duration) : TRAILER_DURATION_SEC;
  }

  setVolume(vol: number, muted = this.muted): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
  }

  getVolume(): { volume: number; muted: boolean } {
    return { volume: this.volume, muted: this.muted };
  }

  async play(): Promise<void> {
    if (this.offlineMode || !this.ctx || !this.buffer || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.stopSourceOnly();

    const offset = Math.max(0, Math.min(TRAILER_DURATION_SEC - 0.05, this.pausedAtSec));
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.connect(this.masterGain);
    src.onended = () => {
      if (this.source === src && this.playing) {
        this.playing = false;
        this.pausedAtSec = TRAILER_DURATION_SEC;
        this.silenceSfx();
        this.onEnded?.();
      }
    };
    this.source = src;
    this.ctxStartTime = this.ctx.currentTime - offset;
    this.playing = true;
    src.start(0, offset);
  }

  pause(): void {
    if (!this.playing) return;
    this.pausedAtSec = this.getMasterTimeSec();
    this.playing = false;
    this.stopSourceOnly();
    this.silenceSfx();
  }

  async seek(sec: number): Promise<void> {
    const clamped = Math.max(0, Math.min(TRAILER_DURATION_SEC, sec));
    const wasPlaying = this.playing;
    this.pausedAtSec = clamped;
    if (this.offlineMode) {
      this.offlineTimeSec = clamped;
      return;
    }
    if (wasPlaying) {
      await this.play();
    }
  }

  async restart(): Promise<void> {
    this.pausedAtSec = 0;
    this.offlineTimeSec = 0;
    await this.play();
  }

  getMasterTimeSec(): number {
    if (this.offlineMode) return this.offlineTimeSec;
    if (!this.playing || !this.ctx) return this.pausedAtSec;
    const t = this.ctx.currentTime - this.ctxStartTime;
    return Math.max(0, Math.min(TRAILER_DURATION_SEC, t));
  }

  updateSubtleAircraftSfx(throttle: number, afterburnerLevel: number, active: boolean): void {
    if (!this.ctx || !this.sfxGain || !this.sfxFilter || !this.sfxEngineOsc) return;
    if (!active || !this.playing || this.offlineMode || this.muted) {
      this.silenceSfx();
      return;
    }
    const now = this.ctx.currentTime;
    // Strictly ducked below vocals/music (max 0.045 gain)
    const targetGain = (0.012 + throttle * 0.016 + afterburnerLevel * 0.017) * this.volume;
    this.sfxGain.gain.setTargetAtTime(targetGain, now, 0.06);
    this.sfxEngineOsc.frequency.setTargetAtTime(58 + throttle * 65 + afterburnerLevel * 42, now, 0.08);
    this.sfxFilter.frequency.setTargetAtTime(200 + throttle * 450 + afterburnerLevel * 700, now, 0.08);
  }

  private silenceSfx(): void {
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }

  sampleMetrics(): AudioSyncMetrics {
    const t = this.getMasterTimeSec();
    const markerPulse = getBeatPulseAtTime(t);
    let rms = 0;
    let bass = 0;
    let treble = 0;

    if (this.analyser && this.playing && !this.offlineMode) {
      this.analyser.getByteFrequencyData(this.freqBins);
      this.analyser.getByteTimeDomainData(this.waveBins);

      let sumSq = 0;
      for (let i = 0; i < this.waveBins.length; i += 1) {
        const n = (this.waveBins[i] - 128) / 128;
        sumSq += n * n;
      }
      rms = Math.sqrt(sumSq / this.waveBins.length);

      for (let i = 0; i < 8; i += 1) bass += this.freqBins[i] / 255;
      bass /= 8;
      for (let i = 16; i < Math.min(48, this.freqBins.length); i += 1) treble += this.freqBins[i] / 255;
      treble /= 32;
    } else {
      rms = 0.14 + markerPulse * 0.35;
      bass = 0.2 + markerPulse * 0.65;
      treble = 0.15 + markerPulse * 0.45;
    }

    return {
      masterTimeSec: t,
      durationSec: this.getDuration(),
      playing: this.playing,
      ready: this.isReady(),
      rmsEnergy: rms,
      bassEnergy: bass,
      trebleEnergy: treble,
      beatPulse: Math.max(markerPulse, bass * 0.85),
      waveform: this.waveBins,
    };
  }

  private stopSourceOnly(): void {
    if (this.source) {
      this.source.onended = null;
      try {
        this.source.stop();
      } catch {
        // already stopped
      }
      this.source.disconnect();
      this.source = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.playing = false;
    this.stopSourceOnly();
    try {
      this.sfxEngineOsc?.stop();
      this.sfxNoiseSrc?.stop();
    } catch {
      // ignore
    }
    if (this.fallbackObjectUrl) {
      URL.revokeObjectURL(this.fallbackObjectUrl);
      this.fallbackObjectUrl = null;
    }
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
