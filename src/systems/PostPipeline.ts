import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { MotionBlurPass, type MotionBlurQuality } from '../game/graphics/MotionBlurPass';
import { VelocityPass } from '../game/graphics/VelocityPass';
import type { ColorCorrectionSettings, VisualFilterId } from '../types/game';

/**
 * Loop-free 5-tap directional FXAA shader (eliminates ANGLE/HLSL X3595 & X4000 compile stalls).
 */
const FastFxaaShader = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec3 rgbNW = texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * resolution).rgb;
      vec3 rgbNE = texture2D(tDiffuse, vUv + vec2(1.0, -1.0) * resolution).rgb;
      vec3 rgbSW = texture2D(tDiffuse, vUv + vec2(-1.0, 1.0) * resolution).rgb;
      vec3 rgbSE = texture2D(tDiffuse, vUv + vec2(1.0, 1.0) * resolution).rgb;
      vec4 center = texture2D(tDiffuse, vUv);
      vec3 rgbM = center.rgb;

      float lumaNW = luma(rgbNW);
      float lumaNE = luma(rgbNE);
      float lumaSW = luma(rgbSW);
      float lumaSE = luma(rgbSE);
      float lumaM  = luma(rgbM);

      float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
      float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));

      vec2 dir;
      dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
      dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));

      float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 1.0 / 128.0);
      float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
      dir = clamp(dir * rcpDirMin, vec2(-8.0), vec2(8.0)) * resolution;

      vec3 rgbA = 0.5 * (
        texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +
        texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb
      );
      vec3 rgbB = rgbA * 0.5 + 0.25 * (
        texture2D(tDiffuse, vUv + dir * -0.5).rgb +
        texture2D(tDiffuse, vUv + dir * 0.5).rgb
      );

      float lumaB = luma(rgbB);
      float useA = step(lumaB, lumaMin) + step(lumaMax, lumaB);
      gl_FragColor = vec4(mix(rgbB, rgbA, clamp(useA, 0.0, 1.0)), center.a);
    }
  `,
};

const OpticalFinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSunScreenPos: { value: new THREE.Vector2(0.5, 0.7) },
    uSunVisible: { value: 0.0 },
    uSunColor: { value: new THREE.Color(0xffdfa8) },
    uGodRays: { value: 0.0 },
    uAnamorphic: { value: 0.0 },
    uCloudImmersion: { value: 0.0 },
    uSsrBoost: { value: 0.0 },
    uVignette: { value: 0.24 },
    uSpeedVignette: { value: 0.0 },
    uChromaticAberration: { value: 0.0 },
    uColorGrading: { value: 1.0 },
    uWarmth: { value: 0.0 },
    uContrast: { value: 1.04 },
    uSaturation: { value: 1.06 },
    uBrightness: { value: 0.0 },
    uGamma: { value: 1.0 },
    uTint: { value: 0.0 },
    uHighlights: { value: 0.0 },
    uShadows: { value: 0.0 },
    uSharpness: { value: 0.2 },
    uNightVision: { value: 0.0 },
    uTealOrange: { value: 0.0 },
    uFilterIntensity: { value: 1.0 },
    uResolution: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uSunScreenPos;
    uniform float uSunVisible;
    uniform vec3 uSunColor;
    uniform float uGodRays;
    uniform float uAnamorphic;
    uniform float uCloudImmersion;
    uniform float uSsrBoost;
    uniform float uVignette;
    uniform float uSpeedVignette;
    uniform float uChromaticAberration;
    uniform float uColorGrading;
    uniform float uWarmth;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uBrightness;
    uniform float uGamma;
    uniform float uTint;
    uniform float uHighlights;
    uniform float uShadows;
    uniform float uSharpness;
    uniform float uNightVision;
    uniform float uTealOrange;
    uniform float uFilterIntensity;
    uniform vec2 uResolution;
    uniform float uTime;
    varying vec2 vUv;

    void main() {
      vec2 offsetDir = vUv - vec2(0.5);
      float radial = length(offsetDir);

      // Subtle peripheral chromatic aberration on boost / transonic
      vec3 col;
      if (uChromaticAberration > 0.001) {
        vec2 caOff = offsetDir * (0.0045 * uChromaticAberration * radial);
        col.r = texture2D(tDiffuse, clamp(vUv + caOff, 0.001, 0.999)).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, clamp(vUv - caOff, 0.001, 0.999)).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Screen-space radial crepuscular God Rays (unbranched weight avoids HLSL X3595 warning)
      vec2 rayDelta = (vUv - uSunScreenPos) * 0.055;
      vec2 rayUv = vUv;
      float illumination = 0.0;
      float decay = 1.0;
      float godRayActive = step(0.01, uGodRays) * step(0.01, uSunVisible);
      for (int i = 0; i < 6; i++) {
        rayUv -= rayDelta;
        vec3 s = texture2D(tDiffuse, clamp(rayUv, 0.002, 0.998)).rgb;
        float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
        illumination += smoothstep(0.58, 1.0, lum) * decay * godRayActive;
        decay *= 0.80;
      }
      float sunDist = length(vUv - uSunScreenPos);
      float radialFade = 1.0 - smoothstep(0.0, 1.0, sunDist);
      col += uSunColor * (illumination / 6.0) * radialFade * uSunVisible * uGodRays * 0.20;

      // Horizontal Anamorphic Lens Streak Flare (unbranched weight avoids HLSL X3595 warning)
      vec3 streak = vec3(0.0);
      float anamActive = step(0.01, uAnamorphic);
      for (int i = -2; i <= 2; i++) {
        float fi = float(i);
        vec2 off = vec2(fi * 0.024, 0.0);
        vec3 s = texture2D(tDiffuse, clamp(vUv + off, 0.002, 0.998)).rgb;
        float lum = max(0.0, dot(s, vec3(0.2126, 0.7152, 0.0722)) - 1.05);
        float w = (1.0 - abs(fi) * 0.25) * anamActive;
        streak += s * lum * w;
      }
      float sunBand = exp(-abs(vUv.y - uSunScreenPos.y) * 36.0) * uSunVisible;
      float sunHoriz = exp(-abs(vUv.x - uSunScreenPos.x) * 2.8);
      col += streak * 0.04 * uAnamorphic;
      col += mix(vec3(0.45, 0.72, 1.0), uSunColor, 0.5) * sunBand * sunHoriz * 0.11 * uAnamorphic;

      // Subtle screen-space sheen on bright water/horizon reflections
      if (uSsrBoost > 0.01) {
        float lowerMask = 1.0 - smoothstep(0.05, 0.55, vUv.y);
        vec3 reflected = texture2D(tDiffuse, vec2(vUv.x, clamp(1.0 - vUv.y * 0.92, 0.02, 0.98))).rgb;
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(col, max(col, reflected * 0.62), lowerMask * smoothstep(0.2, 0.58, luma) * 0.11 * uSsrBoost);
      }

      // Cloud interior softening veil
      if (uCloudImmersion > 0.01) {
        vec3 cloudVeil = mix(vec3(0.84, 0.89, 0.95), uSunColor, 0.2);
        col = mix(col, cloudVeil, clamp(uCloudImmersion * 0.66, 0.0, 0.72));
      }

      // Color grading + 15 Visual Filters + Custom Color Correction
      if (uColorGrading > 0.01) {
        vec3 origCol = col;
        if (uSharpness > 0.02) {
          vec3 blurAvg = (
            texture2D(tDiffuse, clamp(vUv + vec2(uResolution.x, 0.0), 0.001, 0.999)).rgb +
            texture2D(tDiffuse, clamp(vUv - vec2(uResolution.x, 0.0), 0.001, 0.999)).rgb +
            texture2D(tDiffuse, clamp(vUv + vec2(0.0, uResolution.y), 0.001, 0.999)).rgb +
            texture2D(tDiffuse, clamp(vUv - vec2(0.0, uResolution.y), 0.001, 0.999)).rgb
          ) * 0.25;
          col = clamp(col + (col - blurAvg) * (uSharpness * 0.65), vec3(0.0), vec3(4.0));
        }

        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(luma), col, uSaturation);
        col = (col - 0.5) * uContrast + 0.5 + vec3(uBrightness);
        col.r += uWarmth * 0.055;
        col.b -= uWarmth * 0.055;
        col.g += uTint * 0.035;

        float shadowW = 1.0 - smoothstep(0.0, 0.45, luma);
        float highW = smoothstep(0.55, 1.0, luma);
        col += vec3(uShadows * 0.14 * shadowW + uHighlights * 0.14 * highW);

        if (uTealOrange > 0.01) {
          vec3 teal = vec3(0.05, 0.28, 0.36);
          vec3 orange = vec3(1.0, 0.62, 0.28);
          col = mix(col, mix(col * teal * 2.2, col * orange * 1.15, smoothstep(0.2, 0.8, luma)), uTealOrange * 0.35);
        }

        if (uNightVision > 0.01) {
          float nvLuma = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 nv = vec3(0.08, 0.95, 0.34) * pow(clamp(nvLuma * 1.35, 0.0, 1.2), 0.85);
          col = mix(col, nv, uNightVision);
        }

        col = pow(max(col, vec3(0.0001)), vec3(1.0 / max(0.5, uGamma)));
        col = mix(origCol, max(col, vec3(0.0)), clamp(uFilterIntensity, 0.0, 1.0));
      }

      // Cinematic + high-speed edge vignette
      float vigStrength = clamp(uVignette + uSpeedVignette * 0.22, 0.0, 0.58);
      col *= mix(1.0, 1.0 - smoothstep(0.36, 0.95, radial), vigStrength);

      gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.0)), 1.0);
    }
  `,
};

const _proj = new THREE.Vector3();

export interface PostUpdateOptions {
  dt: number;
  paused: boolean;
  reducedMotion: boolean;
  usePost: boolean;
  bloomEnabled: boolean;
  bloomStrength: number;
  godRays: boolean;
  anamorphic: boolean;
  ssr: boolean;
  cloudImmersion: number;
  sunOcclusion?: number;
  antiAliasing: boolean;
  motionBlurEnabled: boolean;
  motionBlurQuality: MotionBlurQuality;
  motionBlurIntensity: number;
  peripheralBlur: boolean;
  cameraMotionBlur: boolean;
  speedKmh: number;
  afterburnerLevel: number;
  accelMs2: number;
  isCockpit: boolean;
  cameraCut: boolean;
  chromaticAberration: boolean;
  colorGrading: boolean;
  visualFilter?: VisualFilterId;
  colorCorrection?: ColorCorrectionSettings;
  photoGrading?: {
    warmth: number;
    contrast: number;
    saturation: number;
  };
  vignetteOverride?: number;
  exposureOverride?: number;
  speedVignetteOverride?: number;
}

export class PostPipeline {
  readonly composer: EffectComposer;
  readonly velocityPass: VelocityPass;
  readonly motionBlurPass: MotionBlurPass;
  private readonly hdrTarget: THREE.WebGLRenderTarget;
  private readonly bloom: UnrealBloomPass;
  private readonly opticalPass: ShaderPass;
  private readonly fxaaPass: ShaderPass;
  private enabled = true;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
  ) {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    const depthTexture = new THREE.DepthTexture(w, h);
    depthTexture.type = THREE.UnsignedIntType;

    // Non-MSAA HalfFloatType target allows direct DepthTexture sampling in MotionBlurPass,
    // paired with FXAAShader at the end for crisp anti-aliased edges.
    this.hdrTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: 0,
      depthTexture,
    });

    this.composer = new EffectComposer(renderer, this.hdrTarget);
    // Ensure renderTarget2 does not share a reference to renderTarget1's depthTexture
    this.composer.renderTarget2.depthTexture = null;
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.composer.addPass(new RenderPass(scene, camera));

    this.velocityPass = new VelocityPass(w, h);
    this.motionBlurPass = new MotionBlurPass();
    this.composer.addPass(this.motionBlurPass);

    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      0.18,
      0.20,
      1.68,
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.opticalPass = new ShaderPass(OpticalFinishShader);
    this.composer.addPass(this.opticalPass);

    this.fxaaPass = new ShaderPass(FastFxaaShader);
    this.fxaaPass.uniforms.resolution.value.set(1 / w, 1 / h);
    this.composer.addPass(this.fxaaPass);
  }

  resize(width: number, height: number, dpr: number): void {
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.bloom.resolution.set(width, height);
    this.velocityPass.resize(width * dpr, height * dpr);
    const invW = 1 / Math.max(1, width * dpr);
    const invH = 1 / Math.max(1, height * dpr);
    this.fxaaPass.uniforms.resolution.value.set(invW, invH);
    this.opticalPass.uniforms.uResolution.value.set(invW, invH);
  }

  resetMotionHistory(): void {
    this.velocityPass.resetHistory();
    this.motionBlurPass.reset();
  }

  update(
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    jetGroup: THREE.Object3D,
    sunWorldPos: THREE.Vector3,
    sunColor: THREE.Color,
    options: PostUpdateOptions,
  ): void {
    this.enabled = options.usePost;
    this.bloom.enabled = options.bloomEnabled;
    this.bloom.strength = options.bloomEnabled ? options.bloomStrength : 0;
    this.fxaaPass.enabled = options.antiAliasing;

    // Update camera transform history for velocity motion blur
    this.velocityPass.updateCameraMatrices(camera, options.cameraCut);

    this.motionBlurPass.updateParams({
      dt: options.dt,
      enabled: options.usePost && options.motionBlurEnabled,
      paused: options.paused,
      reducedMotion: options.reducedMotion,
      quality: options.motionBlurQuality,
      userIntensity: options.motionBlurIntensity,
      peripheralEnabled: options.peripheralBlur,
      cameraBlurEnabled: options.cameraMotionBlur,
      speedKmh: options.speedKmh,
      afterburnerLevel: options.afterburnerLevel,
      accelMs2: options.accelMs2,
      isCockpit: options.isCockpit,
      cameraCut: options.cameraCut,
      depthTexture: this.hdrTarget.depthTexture,
      jetMaskTexture: this.velocityPass.maskTexture,
      invViewProj: this.velocityPass.invCurrViewProj,
      prevViewProj: this.velocityPass.prevViewProj,
      cameraPos: camera.position,
    });

    if (this.motionBlurPass.enabled) {
      this.velocityPass.renderJetMask(this.renderer, camera, jetGroup);
    }

    _proj.copy(sunWorldPos).project(camera);
    const inFront = _proj.z < 1.0 && _proj.z > -1.0;
    const sx = _proj.x * 0.5 + 0.5;
    const sy = _proj.y * 0.5 + 0.5;
    const distFromCenter = Math.hypot(sx - 0.5, sy - 0.5);
    const rawVisible = inFront ? THREE.MathUtils.clamp(1.25 - distFromCenter * 1.1, 0, 1) : 0;
    const visible = rawVisible * (1 - THREE.MathUtils.clamp(options.sunOcclusion ?? 0, 0, 1));

    const u = this.opticalPass.uniforms;
    u.uTime.value = elapsed;
    u.uSunScreenPos.value.set(sx, sy);
    u.uSunVisible.value = visible;
    u.uSunColor.value.copy(sunColor);
    u.uGodRays.value = options.godRays ? 1.0 : 0.0;
    u.uAnamorphic.value = options.anamorphic ? 1.0 : 0.0;
    u.uSsrBoost.value = options.ssr ? 1.0 : 0.0;
    u.uCloudImmersion.value = options.cloudImmersion;
    u.uSpeedVignette.value =
      options.speedVignetteOverride !== undefined
        ? options.speedVignetteOverride
        : THREE.MathUtils.clamp((options.speedKmh - 750) / 1000, 0, 1) * 0.8 + options.afterburnerLevel * 0.35;
    u.uVignette.value = options.vignetteOverride !== undefined ? options.vignetteOverride : (options.colorCorrection?.vignette ?? 0.22);
    u.uChromaticAberration.value = options.chromaticAberration && !options.reducedMotion
      ? options.afterburnerLevel * 0.65
      : 0;
    u.uColorGrading.value = options.colorGrading ? 1.0 : 0.0;
    const f = options.visualFilter ?? 'original';
    const cc = options.colorCorrection;
    const filterMap: Record<VisualFilterId, { w: number; c: number; s: number; b: number; g: number; t: number; sh: number; hi: number; to: number; nv: number }> = {
      original: { w: 0.04, c: 1.04, s: 1.05, b: 0, g: 1.0, t: 0, sh: 0, hi: 0, to: 0, nv: 0 },
      cinematic: { w: 0.16, c: 1.12, s: 1.08, b: -0.02, g: 0.96, t: 0.04, sh: -0.08, hi: 0.08, to: 0.25, nv: 0 },
      realistic: { w: 0.0, c: 1.02, s: 0.98, b: 0, g: 1.0, t: 0, sh: 0, hi: 0.02, to: 0, nv: 0 },
      vibrant: { w: 0.06, c: 1.08, s: 1.32, b: 0.02, g: 1.02, t: 0.02, sh: 0.04, hi: 0.05, to: 0, nv: 0 },
      'hdr-punch': { w: 0.05, c: 1.24, s: 1.16, b: -0.02, g: 0.94, t: 0, sh: -0.14, hi: 0.16, to: 0, nv: 0 },
      'golden-hour': { w: 0.48, c: 1.08, s: 1.15, b: 0.01, g: 1.0, t: -0.06, sh: 0.04, hi: 0.1, to: 0, nv: 0 },
      'cool-blue': { w: -0.38, c: 1.06, s: 1.02, b: 0.0, g: 1.0, t: 0.08, sh: 0.02, hi: 0, to: 0, nv: 0 },
      military: { w: 0.06, c: 1.1, s: 0.72, b: -0.03, g: 0.98, t: 0.1, sh: -0.05, hi: 0, to: 0, nv: 0 },
      desert: { w: 0.42, c: 1.06, s: 0.94, b: 0.03, g: 1.02, t: -0.08, sh: 0.06, hi: 0.05, to: 0, nv: 0 },
      arctic: { w: -0.45, c: 1.1, s: 0.9, b: 0.04, g: 1.04, t: 0.06, sh: 0.05, hi: 0.08, to: 0, nv: 0 },
      'night-vision': { w: 0, c: 1.22, s: 0.1, b: 0.04, g: 1.08, t: 0.4, sh: 0.12, hi: 0.1, to: 0, nv: 1.0 },
      'black-and-white': { w: 0, c: 1.25, s: 0.0, b: 0.0, g: 0.98, t: 0, sh: -0.06, hi: 0.08, to: 0, nv: 0 },
      retro: { w: 0.25, c: 0.96, s: 0.85, b: 0.03, g: 1.06, t: -0.1, sh: 0.12, hi: -0.05, to: 0.15, nv: 0 },
      'teal-and-orange': { w: 0.12, c: 1.14, s: 1.12, b: -0.01, g: 0.98, t: 0, sh: -0.08, hi: 0.08, to: 0.85, nv: 0 },
      custom: {
        w: cc?.temperature ?? 0,
        c: cc?.contrast ?? 1.04,
        s: cc?.saturation ?? 1.05,
        b: cc?.brightness ?? 0,
        g: cc?.gamma ?? 1.0,
        t: cc?.tint ?? 0,
        sh: cc?.shadows ?? 0,
        hi: cc?.highlights ?? 0,
        to: 0,
        nv: 0,
      },
    };
    const fp = filterMap[f] ?? filterMap.original;
    u.uWarmth.value = options.photoGrading?.warmth ?? fp.w;
    u.uContrast.value = options.photoGrading?.contrast ?? fp.c;
    u.uSaturation.value = options.photoGrading?.saturation ?? fp.s;
    u.uBrightness.value = f === 'custom' ? fp.b : fp.b + (cc?.brightness ?? 0) * 0.4;
    u.uGamma.value = fp.g;
    u.uTint.value = fp.t;
    u.uShadows.value = fp.sh;
    u.uHighlights.value = fp.hi;
    u.uSharpness.value = cc?.sharpness ?? 0.22;
    u.uTealOrange.value = fp.to;
    u.uNightVision.value = fp.nv;
    u.uFilterIntensity.value = cc?.filterIntensity ?? 1.0;
    if (options.exposureOverride !== undefined) {
      this.renderer.toneMappingExposure = options.exposureOverride;
    }
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    if (this.enabled) {
      // Lock RenderPass -> RT1 (owns depthTexture) and MotionBlurPass -> reads RT1, writes RT2
      this.composer.readBuffer = this.composer.renderTarget1;
      this.composer.writeBuffer = this.composer.renderTarget2;
      this.composer.render();
    } else {
      this.renderer.render(scene, camera);
    }
  }

  dispose(): void {
    this.velocityPass.dispose();
    this.hdrTarget.dispose();
    this.composer.dispose();
  }
}
