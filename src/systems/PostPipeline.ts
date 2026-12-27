import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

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
    uVignette: { value: 0.28 },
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
    uniform float uTime;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Upgrade 10: Screen-space radial crepuscular God Rays
      if (uGodRays > 0.01 && uSunVisible > 0.01) {
        vec2 delta = (vUv - uSunScreenPos) * 0.032;
        vec2 sampleUv = vUv;
        float illumination = 0.0;
        float decay = 1.0;
        for (int i = 0; i < 12; i++) {
          sampleUv -= delta;
          vec3 s = texture2D(tDiffuse, clamp(sampleUv, 0.002, 0.998)).rgb;
          float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
          illumination += smoothstep(0.55, 1.0, lum) * decay;
          decay *= 0.88;
        }
        float sunDist = length(vUv - uSunScreenPos);
        float radialFade = smoothstep(1.15, 0.0, sunDist);
        col += uSunColor * (illumination / 12.0) * radialFade * uSunVisible * uGodRays * 0.72;
      }

      // Upgrade 11: Horizontal Anamorphic Lens Streak Flare
      if (uAnamorphic > 0.01) {
        vec3 streak = vec3(0.0);
        for (int i = -4; i <= 4; i++) {
          float fi = float(i);
          vec2 off = vec2(fi * 0.014, 0.0);
          vec3 s = texture2D(tDiffuse, clamp(vUv + off, 0.002, 0.998)).rgb;
          float lum = max(0.0, dot(s, vec3(0.2126, 0.7152, 0.0722)) - 0.78);
          float w = 1.0 - abs(fi) * 0.18;
          streak += s * lum * w;
        }
        // Subtle blue-gold anamorphic tint toward sun
        float sunBand = exp(-abs(vUv.y - uSunScreenPos.y) * 26.0) * uSunVisible;
        float sunHoriz = exp(-abs(vUv.x - uSunScreenPos.x) * 2.2);
        col += streak * 0.19 * uAnamorphic;
        col += mix(vec3(0.45, 0.72, 1.0), uSunColor, 0.5) * sunBand * sunHoriz * 0.34 * uAnamorphic;
      }

      // Upgrade 06: Subtle screen-space sheen on bright water/horizon reflections
      if (uSsrBoost > 0.01) {
        float lowerMask = smoothstep(0.55, 0.05, vUv.y);
        vec3 reflected = texture2D(tDiffuse, vec2(vUv.x, clamp(1.0 - vUv.y * 0.92, 0.02, 0.98))).rgb;
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(col, max(col, reflected * 0.65), lowerMask * smoothstep(0.18, 0.55, luma) * 0.12 * uSsrBoost);
      }

      // Upgrade 09: Cloud interior softening veil
      if (uCloudImmersion > 0.01) {
        vec3 cloudVeil = mix(vec3(0.84, 0.89, 0.95), uSunColor, 0.2);
        col = mix(col, cloudVeil, clamp(uCloudImmersion * 0.68, 0.0, 0.72));
      }

      // Cinematic vignette
      float d = distance(vUv, vec2(0.5));
      col *= mix(1.0, smoothstep(0.95, 0.38, d), uVignette);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostPipeline {
  readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly opticalPass: ShaderPass;
  private enabled = true;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
  ) {
    const hdrTarget = new THREE.WebGLRenderTarget(
      Math.max(1, window.innerWidth),
      Math.max(1, window.innerHeight),
      {
        type: THREE.HalfFloatType,
        samples: renderer.capabilities.isWebGL2 ? 2 : 0,
      },
    );
    this.composer = new EffectComposer(renderer, hdrTarget);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight)),
      0.22,
      0.24,
      1.18,
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.opticalPass = new ShaderPass(OpticalFinishShader);
    this.composer.addPass(this.opticalPass);
  }

  resize(width: number, height: number, dpr: number): void {
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.bloom.resolution.set(width, height);
  }

  update(
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    sunWorldPos: THREE.Vector3,
    sunColor: THREE.Color,
    options: {
      usePost: boolean;
      bloomStrength: number;
      godRays: boolean;
      anamorphic: boolean;
      ssr: boolean;
      cloudImmersion: number;
    },
  ): void {
    this.enabled = options.usePost;
    this.bloom.strength = options.bloomStrength;

    const proj = sunWorldPos.clone().project(camera);
    const inFront = proj.z < 1.0 && proj.z > -1.0;
    const sx = proj.x * 0.5 + 0.5;
    const sy = proj.y * 0.5 + 0.5;
    const distFromCenter = Math.hypot(sx - 0.5, sy - 0.5);
    const visible = inFront ? THREE.MathUtils.clamp(1.25 - distFromCenter * 1.1, 0, 1) : 0;

    const u = this.opticalPass.uniforms;
    u.uTime.value = elapsed;
    u.uSunScreenPos.value.set(sx, sy);
    u.uSunVisible.value = visible;
    u.uSunColor.value.copy(sunColor);
    u.uGodRays.value = options.godRays ? 1.0 : 0.0;
    u.uAnamorphic.value = options.anamorphic ? 1.0 : 0.0;
    u.uSsrBoost.value = options.ssr ? 1.0 : 0.0;
    u.uCloudImmersion.value = options.cloudImmersion;
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    if (this.enabled) {
      this.composer.render();
    } else {
      this.renderer.render(scene, camera);
    }
  }

  dispose(): void {
    this.composer.dispose();
  }
}
