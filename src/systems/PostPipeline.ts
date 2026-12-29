import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { MotionBlurPass, type MotionBlurQuality } from '../game/graphics/MotionBlurPass';
import { VelocityPass } from '../game/graphics/VelocityPass';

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

      // Color grading (contrast, saturation, temperature warmth)
      if (uColorGrading > 0.01) {
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(luma), col, uSaturation);
        col = (col - 0.5) * uContrast + 0.5;
        col.r += uWarmth * 0.04;
        col.b -= uWarmth * 0.04;
        col = max(col, vec3(0.0));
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
  photoGrading?: {
    warmth: number;
    contrast: number;
    saturation: number;
  };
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
    this.fxaaPass.uniforms.resolution.value.set(1 / Math.max(1, width * dpr), 1 / Math.max(1, height * dpr));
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
    u.uSpeedVignette.value = THREE.MathUtils.clamp((options.speedKmh - 750) / 1000, 0, 1) * 0.8 + options.afterburnerLevel * 0.35;
    u.uChromaticAberration.value = options.chromaticAberration && !options.reducedMotion
      ? options.afterburnerLevel * 0.65
      : 0;
    u.uColorGrading.value = options.colorGrading ? 1.0 : 0.0;
    u.uWarmth.value = options.photoGrading?.warmth ?? 0.05;
    u.uContrast.value = options.photoGrading?.contrast ?? 1.05;
    u.uSaturation.value = options.photoGrading?.saturation ?? 1.07;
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
