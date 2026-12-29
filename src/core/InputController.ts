import { DEFAULT_KEY_BINDINGS } from '../data/gameCatalog';
import type { FlightControlInput } from '../physics/FlightModel';
import type { KeyBindings } from '../types/game';

export type ActionCommand =
  | 'cycle-camera'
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
  | 'deploy-flares';

export class InputController {
  private readonly keys = new Set<string>();
  private readonly prevPadButtons = new Set<number>();

  bindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };

  // Touch / virtual controls state
  touchBank = 0;
  touchPitch = 0;
  touchYaw = 0;
  touchThrottle = 0; // -1..1
  touchBoost = false;
  touchAirbrake = false;
  touchSensitivity = 1.0;

  // Optional tilt steering (landscape neutral)
  tiltEnabled = false;
  private tiltZeroBeta = 0;
  private tiltZeroGamma = 0;
  private tiltRawBeta = 0;
  private tiltRawGamma = 0;
  private tiltBank = 0;
  private tiltPitch = 0;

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
      const fullscreenKey = b.fullscreen === 'KeyF' ? 'F11' : b.fullscreen;
      if (e.code === b.cycleCamera) this.onCommand('cycle-camera');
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
      else if (e.code === b.landingLights) this.onCommand('toggle-landing-lights');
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
  };

  private readonly handleOrientation = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    this.tiltRawBeta = e.beta;
    this.tiltRawGamma = e.gamma;
    if (!this.tiltEnabled) return;
    const landscapeFlip = window.screen?.orientation?.angle === 270 ? -1 : 1;
    const dBank = ((e.beta - this.tiltZeroBeta) / 35) * landscapeFlip;
    const dPitch = ((e.gamma - this.tiltZeroGamma) / 30) * landscapeFlip;
    this.tiltBank = Math.max(-1, Math.min(1, Math.abs(dBank) < this.deadZone ? 0 : dBank));
    this.tiltPitch = Math.max(-1, Math.min(1, Math.abs(dPitch) < this.deadZone ? 0 : dPitch));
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
  }

  setTiltEnabled(enabled: boolean): void {
    this.tiltEnabled = enabled;
    if (enabled) this.recalibrateTilt();
    else {
      this.tiltBank = 0;
      this.tiltPitch = 0;
    }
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
    if (this.keys.has(b.yawRight)) yawInput += 1;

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
      const ax0 = Math.abs(pad.axes[0] ?? 0) > this.deadZone ? pad.axes[0] : 0;
      const ax1 = Math.abs(pad.axes[1] ?? 0) > this.deadZone ? pad.axes[1] : 0;
      const rx = Math.abs(pad.axes[2] ?? 0) > this.deadZone ? pad.axes[2] : 0;
      const ry = Math.abs(pad.axes[3] ?? 0) > this.deadZone ? pad.axes[3] : 0;

      bankInput += ax0 * this.gamepadSensitivity;
      pitchInput -= ax1 * this.gamepadSensitivity;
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

    bankInput += this.touchBank * this.touchSensitivity + this.tiltBank;
    pitchInput += this.touchPitch * this.touchSensitivity + this.tiltPitch;
    yawInput += this.touchYaw;
    throttleDelta += this.touchThrottle;
    if (this.touchBoost) afterburner = true;
    if (this.touchAirbrake) airbrake = true;

    return {
      throttleDelta: Math.max(-1, Math.min(1, throttleDelta)),
      bankInput: Math.max(-1, Math.min(1, bankInput)),
      pitchInput: Math.max(-1, Math.min(1, pitchInput)),
      yawInput: Math.max(-1, Math.min(1, yawInput)),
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
