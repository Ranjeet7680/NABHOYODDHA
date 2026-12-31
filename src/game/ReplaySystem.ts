import * as THREE from 'three';

export interface ReplaySample {
  timeSec: number;
  px: number;
  py: number;
  pz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  speedMs: number;
  throttle: number;
  afterburner: boolean;
  afterburnerLevel: number;
  gearDeployed: boolean;
  airbrakeActive: boolean;
  rollInput: number;
  pitchInput: number;
  yawInput: number;
  gLoad: number;
}

export interface ReplayEventMarker {
  type: 'flare' | 'checkpoint' | 'touchdown';
  relSec: number;
  simTimeSec: number;
  label: string;
}

const MAX_SAMPLES = 3600; // 120s at 30 Hz (fixed preallocated ring buffer, zero per-frame GC)
const MAX_EVENTS = 64;
const RECORD_INTERVAL = 1 / 30;
const _tmpQuatB = new THREE.Quaternion();

export class ReplaySystem {
  private readonly buffer: ReplaySample[] = [];
  private readonly events: ReplayEventMarker[] = [];
  private recordAccum = 0;
  private count = 0;
  private head = 0;

  private readonly outSample: ReplaySample = {
    timeSec: 0,
    px: 0,
    py: 0,
    pz: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    speedMs: 150,
    throttle: 0.68,
    afterburner: false,
    afterburnerLevel: 0,
    gearDeployed: false,
    airbrakeActive: false,
    rollInput: 0,
    pitchInput: 0,
    yawInput: 0,
    gLoad: 1,
  };

  active = false;
  playing = false;
  playbackSpeed = 1.0;
  cursorSec = 0;

  constructor() {
    for (let i = 0; i < MAX_SAMPLES; i += 1) {
      this.buffer.push({
        timeSec: 0,
        px: 0,
        py: 0,
        pz: 0,
        qx: 0,
        qy: 0,
        qz: 0,
        qw: 1,
        speedMs: 150,
        throttle: 0.68,
        afterburner: false,
        afterburnerLevel: 0,
        gearDeployed: false,
        airbrakeActive: false,
        rollInput: 0,
        pitchInput: 0,
        yawInput: 0,
        gLoad: 1,
      });
    }
  }

  clear(): void {
    this.count = 0;
    this.head = 0;
    this.events.length = 0;
    this.recordAccum = 0;
    this.active = false;
    this.playing = false;
    this.cursorSec = 0;
  }

  recordEvent(type: ReplayEventMarker['type'], simTimeSec: number, label: string): void {
    if (this.active) return;
    if (this.events.length >= MAX_EVENTS) this.events.shift();
    this.events.push({ type, relSec: 0, simTimeSec, label });
  }

  getEvents(): ReplayEventMarker[] {
    if (this.count < 2) return [];
    const baseTime = this.getOrderedSample(0).timeSec;
    const dur = this.durationSec;
    return this.events
      .map((ev) => ({ ...ev, relSec: Math.max(0, ev.simTimeSec - baseTime) }))
      .filter((ev) => ev.simTimeSec >= baseTime && ev.relSec <= dur);
  }

  record(
    dt: number,
    simTime: number,
    pos: THREE.Vector3,
    quat: THREE.Quaternion,
    speedMs: number,
    throttle: number,
    afterburner: boolean,
    afterburnerLevel: number,
    rollInput: number,
    pitchInput: number,
    yawInput: number,
    gLoad: number,
    gearDeployed = false,
    airbrakeActive = false,
  ): void {
    if (this.active) return;
    this.recordAccum += dt;
    if (this.recordAccum < RECORD_INTERVAL) return;
    this.recordAccum -= RECORD_INTERVAL;

    const slot = this.buffer[this.head];
    slot.timeSec = simTime;
    slot.px = pos.x;
    slot.py = pos.y;
    slot.pz = pos.z;
    slot.qx = quat.x;
    slot.qy = quat.y;
    slot.qz = quat.z;
    slot.qw = quat.w;
    slot.speedMs = speedMs;
    slot.throttle = throttle;
    slot.afterburner = afterburner;
    slot.afterburnerLevel = afterburnerLevel;
    slot.gearDeployed = gearDeployed;
    slot.airbrakeActive = airbrakeActive;
    slot.rollInput = rollInput;
    slot.pitchInput = pitchInput;
    slot.yawInput = yawInput;
    slot.gLoad = gLoad;

    this.head = (this.head + 1) % MAX_SAMPLES;
    if (this.count < MAX_SAMPLES) this.count += 1;
  }

  get durationSec(): number {
    if (this.count < 2) return 0;
    const oldest = this.getOrderedSample(0);
    const newest = this.getOrderedSample(this.count - 1);
    return Math.max(0, newest.timeSec - oldest.timeSec);
  }

  private getOrderedSample(index: number): ReplaySample {
    const start = (this.head - this.count + MAX_SAMPLES) % MAX_SAMPLES;
    return this.buffer[(start + index) % MAX_SAMPLES];
  }

  enter(): boolean {
    if (this.count < 2) return false;
    this.active = true;
    this.playing = true;
    this.cursorSec = 0;
    return true;
  }

  exit(): void {
    this.active = false;
    this.playing = false;
  }

  restart(): void {
    this.cursorSec = 0;
    this.playing = true;
  }

  step(
    dt: number,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion,
  ): ReplaySample | null {
    if (!this.active || this.count < 2) return null;
    const dur = this.durationSec;
    if (this.playing) {
      this.cursorSec += dt * this.playbackSpeed;
      if (this.cursorSec >= dur) {
        this.cursorSec = dur;
        this.playing = false;
      }
    }

    const oldest = this.getOrderedSample(0);
    const targetTime = oldest.timeSec + this.cursorSec;

    let lo = 0;
    let hi = this.count - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.getOrderedSample(mid).timeSec <= targetTime) lo = mid;
      else hi = mid;
    }

    const a = this.getOrderedSample(lo);
    const b = this.getOrderedSample(hi);
    const span = Math.max(1e-4, b.timeSec - a.timeSec);
    const t = THREE.MathUtils.clamp((targetTime - a.timeSec) / span, 0, 1);

    outPos.set(
      THREE.MathUtils.lerp(a.px, b.px, t),
      THREE.MathUtils.lerp(a.py, b.py, t),
      THREE.MathUtils.lerp(a.pz, b.pz, t),
    );
    outQuat.set(a.qx, a.qy, a.qz, a.qw);
    _tmpQuatB.set(b.qx, b.qy, b.qz, b.qw);
    outQuat.slerp(_tmpQuatB, t);

    const out = this.outSample;
    out.timeSec = targetTime;
    out.px = outPos.x;
    out.py = outPos.y;
    out.pz = outPos.z;
    out.qx = outQuat.x;
    out.qy = outQuat.y;
    out.qz = outQuat.z;
    out.qw = outQuat.w;
    out.speedMs = THREE.MathUtils.lerp(a.speedMs, b.speedMs, t);
    out.throttle = THREE.MathUtils.lerp(a.throttle, b.throttle, t);
    out.afterburner = t < 0.5 ? a.afterburner : b.afterburner;
    out.afterburnerLevel = THREE.MathUtils.lerp(a.afterburnerLevel, b.afterburnerLevel, t);
    out.gearDeployed = t < 0.5 ? a.gearDeployed : b.gearDeployed;
    out.airbrakeActive = t < 0.5 ? a.airbrakeActive : b.airbrakeActive;
    out.rollInput = THREE.MathUtils.lerp(a.rollInput, b.rollInput, t);
    out.pitchInput = THREE.MathUtils.lerp(a.pitchInput, b.pitchInput, t);
    out.yawInput = THREE.MathUtils.lerp(a.yawInput, b.yawInput, t);
    out.gLoad = THREE.MathUtils.lerp(a.gLoad, b.gLoad, t);
    return out;
  }
}
