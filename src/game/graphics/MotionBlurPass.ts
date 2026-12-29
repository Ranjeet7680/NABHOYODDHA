import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export type MotionBlurQuality = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

const QUALITY_SAMPLES: Record<MotionBlurQuality, number> = {
  low: 4,
  medium: 6,
  high: 10,
  ultra: 16,
  cinematic: 24,
};

const SPEED_CURVE: [number, number][] = [
  [0, 0.0],
  [300, 0.0],
  [500, 0.08],
  [700, 0.18],
  [900, 0.30],
  [1100, 0.45],
  [1400, 0.60],
  [1800, 0.75],
];

export function computeNormalizedMotionBlurIntensity(
  speedKmh: number,
  afterburnerLevel: number,
  accelMs2: number,
): number {
  const s = Math.max(0, Math.min(1800, speedKmh));
  let base = 0;
  for (let i = 0; i < SPEED_CURVE.length - 1; i += 1) {
    const [s0, v0] = SPEED_CURVE[i];
    const [s1, v1] = SPEED_CURVE[i + 1];
    if (s <= s1) {
      const t = (s - s0) / Math.max(1, s1 - s0);
      base = v0 + (v1 - v0) * t;
      break;
    }
  }
  const abBoost = afterburnerLevel * 0.11;
  const accelBoost = Math.min(0.08, Math.max(0, accelMs2) / 110);
  return Math.min(0.88, base + abBoost + accelBoost);
}

const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    tJetMask: { value: null as THREE.Texture | null },
    uInvViewProj: { value: new THREE.Matrix4() },
    uPrevViewProj: { value: new THREE.Matrix4() },
    uCameraPos: { value: new THREE.Vector3() },
    uIntensity: { value: 0.0 },
    uShutterScale: { value: 1.0 },
    uPeripheralStrength: { value: 0.0 },
    uCameraBlurEnabled: { value: 1.0 },
    uSamples: { value: 10 },
    uIsCockpit: { value: 0.0 },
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
    uniform sampler2D tDepth;
    uniform sampler2D tJetMask;
    uniform mat4 uInvViewProj;
    uniform mat4 uPrevViewProj;
    uniform vec3 uCameraPos;
    uniform float uIntensity;
    uniform float uShutterScale;
    uniform float uPeripheralStrength;
    uniform float uCameraBlurEnabled;
    uniform int uSamples;
    uniform float uIsCockpit;
    varying vec2 vUv;

    void main() {
      vec4 centerCol = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.004 || uSamples <= 1) {
        gl_FragColor = centerCol;
        return;
      }

      float centerJetMask = texture2D(tJetMask, vUv).r;
      float jetProtect = step(0.35, centerJetMask) * (1.0 - uIsCockpit);
      float centerDepth = texture2D(tDepth, vUv).x;

      // Reconstruct world position from depth buffer (NaN-safe w division)
      vec4 clipPos = vec4(vUv * 2.0 - 1.0, centerDepth * 2.0 - 1.0, 1.0);
      vec4 worldPos = uInvViewProj * clipPos;
      float wSafe = abs(worldPos.w) < 1e-5 ? 1e-5 : worldPos.w;
      worldPos /= wSafe;

      // Reproject to previous frame UV
      vec4 prevClip = uPrevViewProj * worldPos;
      float pwSafe = abs(prevClip.w) < 1e-5 ? 1e-5 : prevClip.w;
      prevClip /= pwSafe;
      vec2 prevUv = prevClip.xy * 0.5 + 0.5;
      vec2 camVel = (vUv - prevUv) * uCameraBlurEnabled * uShutterScale;

      // Depth-aware attenuation: ground rushes fast; far sky/horizon gets clean speed-tunnel peripheral blur
      float isSky = step(0.9996, centerDepth);
      float camDist = length(worldPos.xyz - uCameraPos);
      float nearBoost = mix(1.25, 0.38, smoothstep(80.0, 4200.0, camDist));
      camVel *= mix(nearBoost, 0.25, isSky);

      // Peripheral radial speed blur (strong at screen edges, clear at center sightline)
      vec2 fromCenter = vUv - vec2(0.5);
      float rDist = length(fromCenter);
      float edgeMask = smoothstep(0.16, 0.72, rDist);
      vec2 radialDir = rDist > 1e-4 ? (fromCenter / rDist) : vec2(0.0);
      vec2 periphVel = radialDir * edgeMask * uPeripheralStrength * 0.036;

      vec2 totalVel = (camVel * 0.65 * uIntensity) + periphVel;

      // Clamp maximum blur sample radius and guard against non-finite vectors
      float maxDist = 0.044;
      float vLen = length(totalVel);
      if (!(vLen >= 0.0 && vLen < 10.0)) {
        totalVel = vec2(0.0);
        vLen = 0.0;
      } else if (vLen > maxDist) {
        totalVel = (totalVel / vLen) * maxDist;
        vLen = maxDist;
      }

      float blurMask = step(0.0008, vLen) * (1.0 - jetProtect);
      vec3 safeCenter = clamp(centerCol.rgb, vec3(0.0), vec3(8.0));
      vec3 accum = safeCenter;
      float totalWeight = 1.0;

      // Uniform 10-tap dithered loop with no diverging early returns (prevents X3595 warning)
      float dither = fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      float loopCount = max(2.0, min(10.0, float(uSamples)));
      for (int i = 1; i < 10; i += 1) {
        float activeTap = step(float(i), loopCount - 0.5) * blurMask;
        float t = ((float(i) + dither * 0.45) / max(1.0, loopCount - 1.0)) - 0.5;
        vec2 sampleUv = clamp(vUv + totalVel * t * activeTap, vec2(0.002), vec2(0.998));

        float sMask = texture2D(tJetMask, sampleUv).r;
        float sDepth = texture2D(tDepth, sampleUv).x;

        // Depth rejection prevents distant sky bleeding into close ridges & jet silhouette bleeding
        float depthDiff = abs(sDepth - centerDepth);
        float depthReject = 1.0 - smoothstep(0.004, 0.035, depthDiff) * step(centerDepth, sDepth);
        float maskReject = 1.0 - step(0.35, sMask) * (1.0 - uIsCockpit);
        float w = depthReject * maskReject * activeTap;

        vec3 tapCol = clamp(texture2D(tDiffuse, sampleUv).rgb, vec3(0.0), vec3(8.0));
        accum += tapCol * w;
        totalWeight += w;
      }

      vec3 finalRgb = mix(safeCenter, clamp(accum / max(totalWeight, 1.0), vec3(0.0), vec3(8.0)), blurMask);
      gl_FragColor = vec4(finalRgb, centerCol.a);
    }
  `,
};

export class MotionBlurPass extends ShaderPass {
  private smoothedIntensity = 0;

  constructor() {
    super(MotionBlurShader);
  }

  reset(): void {
    this.smoothedIntensity = 0;
    this.uniforms.uIntensity.value = 0;
    this.uniforms.uPeripheralStrength.value = 0;
  }

  updateParams(params: {
    dt: number;
    enabled: boolean;
    paused: boolean;
    reducedMotion: boolean;
    quality: MotionBlurQuality;
    userIntensity: number; // 0..1
    peripheralEnabled: boolean;
    cameraBlurEnabled: boolean;
    speedKmh: number;
    afterburnerLevel: number;
    accelMs2: number;
    isCockpit: boolean;
    cameraCut: boolean;
    depthTexture: THREE.Texture | null;
    jetMaskTexture: THREE.Texture | null;
    invViewProj: THREE.Matrix4;
    prevViewProj: THREE.Matrix4;
    cameraPos: THREE.Vector3;
  }): void {
    if (!params.enabled || params.paused || params.reducedMotion || params.cameraCut) {
      this.smoothedIntensity = params.cameraCut ? 0 : this.smoothedIntensity * Math.exp(-params.dt * 12);
      if (params.paused || !params.enabled || params.reducedMotion || params.cameraCut) {
        this.enabled = false;
        this.uniforms.uIntensity.value = 0;
        return;
      }
    }

    const curveVal = computeNormalizedMotionBlurIntensity(
      params.speedKmh,
      params.afterburnerLevel,
      params.accelMs2,
    );
    const target = curveVal * THREE.MathUtils.clamp(params.userIntensity, 0, 1);
    const damp = 1 - Math.exp(-Math.max(0.001, params.dt) * 7.5);
    this.smoothedIntensity = THREE.MathUtils.lerp(this.smoothedIntensity, target, damp);

    const isLow = params.quality === 'low';
    const active = this.smoothedIntensity > 0.01 && (!isLow || params.peripheralEnabled);
    this.enabled = active;
    if (!active) return;

    const shutterScale = THREE.MathUtils.clamp((1 / 60) / Math.max(params.dt, 1 / 240), 0.4, 1.65);

    this.uniforms.tDepth.value = params.depthTexture;
    this.uniforms.tJetMask.value = params.jetMaskTexture;
    this.uniforms.uInvViewProj.value.copy(params.invViewProj);
    this.uniforms.uPrevViewProj.value.copy(params.prevViewProj);
    this.uniforms.uCameraPos.value.copy(params.cameraPos);
    this.uniforms.uIntensity.value = this.smoothedIntensity;
    this.uniforms.uShutterScale.value = shutterScale;
    this.uniforms.uPeripheralStrength.value = params.peripheralEnabled
      ? this.smoothedIntensity * (0.75 + params.afterburnerLevel * 0.45)
      : 0;
    this.uniforms.uCameraBlurEnabled.value = params.cameraBlurEnabled && !isLow ? 1.0 : 0.0;
    this.uniforms.uSamples.value = QUALITY_SAMPLES[params.quality];
    this.uniforms.uIsCockpit.value = params.isCockpit ? 1.0 : 0.0;
  }
}
