import { DEFAULT_KEY_BINDINGS } from '../data/gameCatalog';
import type { FlightControlInput } from '../physics/FlightModel';
import type { KeyBindings } from '../types/game';

export type ActionCommand =
  | 'cycle-camera'
  | 'cinematic-camera'
  | 'toggle-hud'
  | 'toggle-autopilot'
  | 'reset-aircraft'
  | 'toggle-basic-ultra'
  | 'start-evolution'
  | 'toggle-pause'
  | 'toggle-fullscreen'
  | 'open-map'
  | 'toggle-gear'
  | 'toggle-flaps'
  | 'toggle-landing-lights'
  | 'deploy-flares'
  | 'start-engine'
  | 'auto-landing'
  | 'shutdown-engine'
  | 'fire-weapon';

export type GyroMode = 'off' | 'always' | 'flight' | 'cockpit' | 'hybrid' | 'freelook';
export type ControlCurve = 'linear' | 'smooth' | 'progressive' | 'custom';

export class InputController {
  private readonly keys = new Set<string>();
  private readonly prevPadButtons = new Set<number>();

  bindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };

  // Touch / virtual controls state
  touchBank = 0;
  touchPitch = 0;
  touchYaw = 0;
  touchThrottle = 0; // -1..1 delta fallback
  touchThrottleTarget: number | null = null; // persistent 0..1 slider target
  touchBoost = false;
  touchAirbrake = false;
  touchFire = false;
  touchSensitivity = 1.0;
  touchDeadZone = 0.08;
  pitchSensitivity = 0.65;
  rollSensitivity = 0.75;
  yawSensitivity = 0.45;
  controlCurve: ControlCurve = 'smooth';

  // Optional mouse steering & right-mouse free look
  mouseSteeringEnabled = false;
  mouseSensitivity = 1.0;
  mouseBank = 0;
  mousePitch = 0;
  freeLookActive = false;
  freeLookYaw = 0;
  freeLookPitch = 0;

  // Optional tilt / gyroscope steering (landscape neutral)
  tiltEnabled = false;
  gyroMode: GyroMode = 'off';
  gyroPitchSens = 0.55;
  gyroRollSens = 0.65;
  gyroDeadZoneDeg = 2;
  gyroMaxTiltDeg = 35;
  gyroSmoothing = 0.35;
  gyroInvertPitch = false;
  gyroInvertRoll = false;
  private tiltZeroBeta = 0;
  private tiltZeroGamma = 0;
  private tiltZeroAlpha = 0;
  private tiltRawBeta = 0;
  private tiltRawGamma = 0;
  private tiltRawAlpha = 0;
  private tiltBank = 0;
  private tiltPitch = 0;
  private tiltYaw = 0;
  private lastSensorEventAt = 0;

  // Lifecycle flag (when parked, E can trigger engine start instead of yaw)
  isAircraftParked = false;
  isCockpitView = false;

  deadZone = 0.08;
  gamepadSensitivity = 1.0;
  hapticEnabled = true;
  rightStickOrbit = { x: 0, y: 0 };
  private resetHoldTime = 0;

  private readonly onCommand: (cmd: ActionCommand) => void;

  private readonly handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      const b = this.bindings;
      const flareKey = b.flares ?? 'KeyF';
      const cinKey = b.cinematicCamera ?? 'KeyV';
      const fullscreenKey = b.fullscreen === 'KeyF' ? 'F11' : b.fullscreen;
      if (this.isAircraftParked && e.code === (b.startEngine ?? 'KeyE')) {
        this.onCommand('start-engine');
      } else if (e.code === 'Enter' || (!this.isAircraftParked && e.code === (b.shutdownEngine ?? 'KeyX'))) {
        this.onCommand('fire-weapon');
      } else if (this.isAircraftParked && e.code === (b.shutdownEngine ?? 'KeyX')) {
        this.onCommand('shutdown-engine');
      } else if (e.code === b.cycleCamera) this.onCommand('cycle-camera');
      else if (e.code === cinKey) this.onCommand('cinematic-camera');
      else if (e.code === b.toggleHud) this.onCommand('toggle-hud');
      else if (e.code === b.autopilot) this.onCommand('toggle-autopilot');
      else if (e.code === b.reset) this.onCommand('reset-aircraft');
      else if (e.code === b.graphicsCompare) this.onCommand('toggle-basic-ultra');
      else if (e.code === b.graphicsEvolution) this.onCommand('start-evolution');
      else if (e.code === b.pause) this.onCommand('toggle-pause');
      else if (e.code === flareKey) this.onCommand('deploy-flares');
      else if (e.code === fullscreenKey) this.onCommand('toggle-fullscreen');
      else if (e.code === b.worldMap) this.onCommand('open-map');
      else if (e.code === b.landingGear) this.onCommand('toggle-gear');
      else if (e.code === b.flaps) this.onCommand('toggle-flaps');
      else if (e.code === (b.autoLanding ?? b.landingLights)) {
        if (!this.isAircraftParked && e.code === (b.autoLanding ?? 'KeyL')) {
          this.onCommand('auto-landing');
        } else {
          this.onCommand('toggle-landing-lights');
        }
      }
    }
    this.keys.add(e.code);
  };

  private readonly handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly clearHeldInputs = () => {
    this.keys.clear();
    this.touchBank = 0;
    this.touchPitch = 0;
    this.touchYaw = 0;
    this.touchThrottle = 0;
    this.touchBoost = false;
    this.touchAirbrake = false;
    this.touchFire = false;
    this.mouseBank = 0;
    this.mousePitch = 0;
    this.freeLookActive = false;
  };

  private readonly handleOrientation = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    this.lastSensorEventAt = performance.now();
    this.tiltRawBeta = e.beta;
    this.tiltRawGamma = e.gamma;
    this.tiltRawAlpha = e.alpha ?? 0;

    const modeActive =
      this.tiltEnabled &&
      this.gyroMode !== 'off' &&
      (this.gyroMode !== 'cockpit' || this.isCockpitView);
    if (!modeActive) {
      this.tiltBank = 0;
      this.tiltPitch = 0;
      this.tiltYaw = 0;
      return;
    }

    const landscapeFlip = window.screen?.orientation?.angle === 270 ? -1 : 1;
    const maxTilt = Math.max(15, this.gyroMaxTiltDeg);
    const dzDeg = Math.max(0, this.gyroDeadZoneDeg);

    let dBeta = (e.beta - this.tiltZeroBeta) * landscapeFlip;
    let dGamma = (e.gamma - this.tiltZeroGamma) * landscapeFlip;
    if (Math.abs(dBeta) < dzDeg) dBeta = 0;
    else dBeta = Math.sign(dBeta) * (Math.abs(dBeta) - dzDeg);
    if (Math.abs(dGamma) < dzDeg) dGamma = 0;
    else dGamma = Math.sign(dGamma) * (Math.abs(dGamma) - dzDeg);

    const rawBank = Math.max(-1, Math.min(1, dBeta / maxTilt)) * (this.gyroInvertRoll ? -1 : 1) * (this.gyroRollSens / 0.65);
    const rawPitch = Math.max(-1, Math.min(1, dGamma / maxTilt)) * (this.gyroInvertPitch ? -1 : 1) * (this.gyroPitchSens / 0.55);

    const smooth = Math.max(0.05, Math.min(0.95, 1 - this.gyroSmoothing * 0.78));
    if (this.gyroMode === 'freelook') {
      this.freeLookYaw = rawBank * 1.4;
      this.freeLookPitch = rawPitch * 0.9;
      this.tiltBank = 0;
      this.tiltPitch = 0;
    } else {
      this.tiltBank = this.tiltBank + (rawBank - this.tiltBank) * smooth;
      this.tiltPitch = this.tiltPitch + (rawPitch - this.tiltPitch) * smooth;
    }
  };

  constructor(onCommand: (cmd: ActionCommand) => void) {
    this.onCommand = onCommand;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearHeldInputs);
    window.addEventListener('deviceorientation', this.handleOrientation);
  }

  recalibrateTilt(): void {
    this.tiltZeroBeta = this.tiltRawBeta;
    this.tiltZeroGamma = this.tiltRawGamma;
    this.tiltZeroAlpha = this.tiltRawAlpha;
    this.tiltBank = 0;
    this.tiltPitch = 0;
    this.tiltYaw = 0;
  }

  setTiltEnabled(enabled: boolean): void {
    this.tiltEnabled = enabled;
    if (enabled) this.recalibrateTilt();
    else {
      this.tiltBank = 0;
      this.tiltPitch = 0;
      this.tiltYaw = 0;
    }
  }

  getSensorTelemetry() {
    return {
      active: this.lastSensorEventAt > 0 && performance.now() - this.lastSensorEventAt < 3000,
      pitchDeg: Number((this.tiltRawGamma - this.tiltZeroGamma).toFixed(1)),
      rollDeg: Number((this.tiltRawBeta - this.tiltZeroBeta).toFixed(1)),
      yawDeg: Number((this.tiltRawAlpha - this.tiltZeroAlpha).toFixed(1)),
      filteredBank: this.tiltBank,
      filteredPitch: this.tiltPitch,
    };
  }

  private applyCurve(value: number, deadZone: number): number {
    const abs = Math.abs(value);
    if (abs <= deadZone) return 0;
    const norm = (abs - deadZone) / Math.max(0.01, 1 - deadZone);
    const sign = Math.sign(value);
    if (this.controlCurve === 'linear') return sign * norm;
    if (this.controlCurve === 'progressive') return sign * Math.pow(norm, 1.85);
    if (this.controlCurve === 'custom') return sign * (norm * 0.55 + Math.pow(norm, 2.0) * 0.45);
    // 'smooth' S-curve
    return sign * (norm * 0.65 + norm * norm * 0.35);
  }

  readFlightInput(dt: number): FlightControlInput {
    const b = this.bindings;
    let throttleDelta = 0;
    if (this.keys.has(b.throttleUp)) throttleDelta += 1;
    if (this.keys.has(b.throttleDown)) throttleDelta -= 1;

    let bankInput = 0;
    if (this.keys.has(b.rollLeft) || this.keys.has('ArrowLeft')) bankInput -= 1;
    if (this.keys.has(b.rollRight) || this.keys.has('ArrowRight')) bankInput += 1;

    let pitchInput = 0;
    if (this.keys.has(b.pitchUp)) pitchInput += 1;
    if (this.keys.has(b.pitchDown)) pitchInput -= 1;

    let yawInput = 0;
    if (this.keys.has(b.yawLeft)) yawInput -= 1;
    if (!this.isAircraftParked && this.keys.has(b.yawRight)) yawInput += 1;

    let afterburner =
      this.keys.has(b.boost) || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    let airbrake =
      this.keys.has(b.airbrake) || this.keys.has('Space');
    const wheelBrake = this.keys.has(b.wheelBrakes) || this.touchAirbrake;

    // Gamepad (Xbox layout + right stick camera orbit)
    this.rightStickOrbit.x = 0;
    this.rightStickOrbit.y = 0;
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      if (!pad) continue;
      const ax0 = this.applyCurve(pad.axes[0] ?? 0, this.deadZone);
      const ax1 = this.applyCurve(pad.axes[1] ?? 0, this.deadZone);
      const rx = this.applyCurve(pad.axes[2] ?? 0, this.deadZone);
      const ry = this.applyCurve(pad.axes[3] ?? 0, this.deadZone);

      bankInput += ax0 * this.gamepadSensitivity;
      pitchInput += ax1 * this.gamepadSensitivity;
      this.rightStickOrbit.x = rx * this.gamepadSensitivity;
      this.rightStickOrbit.y = ry * this.gamepadSensitivity;

      const lt = pad.buttons[6]?.value ?? 0;
      const rt = pad.buttons[7]?.value ?? 0;
      throttleDelta += rt - lt;

      if (pad.buttons[4]?.pressed) yawInput -= 1;
      if (pad.buttons[5]?.pressed) yawInput += 1;
      if (pad.buttons[0]?.pressed) afterburner = true;
      if (pad.buttons[2]?.pressed) airbrake = true;

      if (pad.buttons[1]?.pressed) {
        this.resetHoldTime += dt;
        if (this.resetHoldTime >= 0.45) {
          this.resetHoldTime = -1;
          this.onCommand('reset-aircraft');
        }
      } else {
        this.resetHoldTime = 0;
      }

      const checkBtn = (idx: number, cmd: ActionCommand) => {
        const down = Boolean(pad.buttons[idx]?.pressed);
        if (down && !this.prevPadButtons.has(idx)) this.onCommand(cmd);
        if (down) this.prevPadButtons.add(idx);
        else this.prevPadButtons.delete(idx);
      };
      checkBtn(3, 'cycle-camera');
      checkBtn(12, 'toggle-hud');
      checkBtn(13, 'toggle-autopilot');
      checkBtn(14, 'toggle-basic-ultra');
      checkBtn(15, 'start-evolution');
      checkBtn(9, 'toggle-pause');
      checkBtn(8, 'toggle-fullscreen');
      break;
    }

    const curvedTouchBank = this.applyCurve(this.touchBank, this.touchDeadZone) * this.touchSensitivity;
    const curvedTouchPitch = this.applyCurve(this.touchPitch, this.touchDeadZone) * this.touchSensitivity;

    if (this.mouseSteeringEnabled && !this.freeLookActive) {
      bankInput += this.applyCurve(this.mouseBank, 0.06) * this.mouseSensitivity;
      pitchInput += this.applyCurve(this.mousePitch, 0.06) * this.mouseSensitivity;
    }

    bankInput += curvedTouchBank + this.tiltBank;
    pitchInput += curvedTouchPitch + this.tiltPitch;
    yawInput += this.touchYaw + this.tiltYaw;
    throttleDelta += this.touchThrottle;
    if (this.touchBoost) afterburner = true;
    if (this.touchAirbrake) airbrake = true;

    const pitchScale = 0.55 + this.pitchSensitivity * 0.7;
    const rollScale = 0.55 + this.rollSensitivity * 0.7;
    const yawScale = 0.55 + this.yawSensitivity * 0.7;

    // Keyboard throttle override releases persistent touch slider target
    const effectiveThrottleTarget =
      Math.abs(throttleDelta) > 0.05 ? null : this.touchThrottleTarget;
    if (Math.abs(throttleDelta) > 0.05) {
      this.touchThrottleTarget = null;
    }

    return {
      throttleDelta: Math.max(-1, Math.min(1, throttleDelta)),
      throttleTarget: effectiveThrottleTarget,
      bankInput: Math.max(-1, Math.min(1, bankInput * rollScale)),
      pitchInput: Math.max(-1, Math.min(1, pitchInput * pitchScale)),
      yawInput: Math.max(-1, Math.min(1, yawInput * yawScale)),
      afterburner,
      airbrake,
      wheelBrake,
    };
  }

  rumble(durationMs: number, strong = 0.5, weak = 0.25): void {
    if (!this.hapticEnabled) return;
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(Math.min(120, Math.round(durationMs * 0.4)));
    }
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      const act = pad?.vibrationActuator;
      if (!act) continue;
      void act.playEffect('dual-rumble', {
        duration: durationMs,
        strongMagnitude: strong,
        weakMagnitude: weak,
      });
    }
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearHeldInputs);
    window.removeEventListener('deviceorientation', this.handleOrientation);
  }
}
