import * as THREE from 'three';
import { WORLD_SIZE_M } from '../data/worldData';

const MAX_SHIP_WAKES = 8;

/**
 * Physically inspired animated Ocean shader (WO-06) with 4-wave Gerstner swell,
 * depth-aware turquoise/cobalt/navy coloration, half-res coastline planar reflections,
 * synchronized cloud shadows, Kelvin V-ship wakes, and rain-impact surface ripples.
 */
export class OceanSimulation {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  private readonly wakeUniforms: THREE.Vector4[] = Array.from(
    { length: MAX_SHIP_WAKES },
    () => new THREE.Vector4(0, 0, 0, 0),
  );

  constructor(heightTex: THREE.DataTexture) {
    const geometry = new THREE.PlaneGeometry(WORLD_SIZE_M * 2.6, WORLD_SIZE_M * 2.6, 96, 96);
    geometry.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.5, 0.35, -0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xfff0cc) },
        uSkyHorizon: { value: new THREE.Color(0x8ec5e8) },
        uSkyZenith: { value: new THREE.Color(0x1f568d) },
        uDeepColor: { value: new THREE.Color(0x063653) },
        uMediumColor: { value: new THREE.Color(0x086b91) },
        uCoastalColor: { value: new THREE.Color(0x149fae) },
        uShallowColor: { value: new THREE.Color(0x38d5cf) },
        uWaveSpectrum: { value: 1.0 },
        uReflectionStrength: { value: 0.9 },
        uWindIntensity: { value: 0.3 },
        uRainAmount: { value: 0.0 },
        uHeightMap: { value: heightTex },
        uWorldSize: { value: WORLD_SIZE_M },
        uWorldOrigin: { value: new THREE.Vector2(0, 0) },
        uCloudShadowWind: { value: new THREE.Vector2(0, 0) },
        uCloudShadowStrength: { value: 0.0 },
        uShipWakes: { value: this.wakeUniforms },
        uReflMap: { value: null },
        uHasReflMap: { value: 0.0 },
        uReflMatrix: { value: new THREE.Matrix4() },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uWaveSpectrum;
        uniform float uWindIntensity;
        uniform vec2 uWorldOrigin;
        varying vec3 vWorldPos;
        varying vec3 vRenderPos;
        varying vec2 vWorldUv;
        varying float vWaveHeight;

        vec3 gerstner(vec2 pos, vec2 dir, float steep, float wl, float spd, float t) {
          float k = 6.28318 / wl;
          float a = steep / k;
          float f = k * (dot(dir, pos) - spd * t);
          return vec3(dir.x * a * cos(f), a * sin(f), dir.y * a * cos(f));
        }

        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vec2 absXZ = worldPosition.xz + uWorldOrigin;
          float ampScale = (0.75 + uWindIntensity * 0.85) * uWaveSpectrum;
          vec3 g1 = gerstner(absXZ, normalize(vec2(0.85, 0.52)), 0.19 * ampScale, 340.0, 26.0, uTime);
          vec3 g2 = gerstner(absXZ, normalize(vec2(-0.42, 0.91)), 0.15 * ampScale, 200.0, 20.0, uTime);
          vec3 g3 = gerstner(absXZ, normalize(vec2(0.65, -0.76)), 0.11 * ampScale, 118.0, 15.0, uTime);
          vec3 g4 = gerstner(absXZ, normalize(vec2(-0.78, -0.62)), 0.08 * ampScale, 72.0, 11.0, uTime);
          vec3 disp = g1 + g2 + g3 + g4;
          worldPosition.xyz += disp;
          vRenderPos = worldPosition.xyz;
          vWorldPos = vec3(absXZ.x + disp.x, worldPosition.y, absXZ.y + disp.z);
          vWorldUv = absXZ / 48000.0;
          vWaveHeight = disp.y;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSkyZenith;
        uniform vec3 uDeepColor;
        uniform vec3 uMediumColor;
        uniform vec3 uCoastalColor;
        uniform vec3 uShallowColor;
        uniform float uWaveSpectrum;
        uniform float uReflectionStrength;
        uniform float uWindIntensity;
        uniform float uRainAmount;
        uniform vec2 uCloudShadowWind;
        uniform float uCloudShadowStrength;
        uniform sampler2D uHeightMap;
        uniform vec4 uShipWakes[${MAX_SHIP_WAKES}];
        uniform sampler2D uReflMap;
        uniform float uHasReflMap;
        uniform mat4 uReflMatrix;

        varying vec3 vWorldPos;
        varying vec3 vRenderPos;
        varying vec2 vWorldUv;
        varying float vWaveHeight;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float waveSurface(vec2 pos, float t, float detailWeight) {
          float wBroad = noise(pos * 0.0085 + vec2(t * 0.14, t * 0.09)) * 0.95;
          if (detailWeight < 0.04) return wBroad;
          float wMed = noise(pos * 0.024 - vec2(t * 0.28, -t * 0.22)) * 0.62;
          float wFine = (noise(pos * 0.072 + vec2(t * 0.52, -t * 0.44)) * 0.45
                       + noise(pos * 0.155 - vec2(t * 0.78, t * 0.62)) * 0.24) * detailWeight;
          float rainRipple = 0.0;
          if (uRainAmount > 0.05 && detailWeight > 0.05) {
            vec2 cell = pos * 0.36;
            vec2 ci = floor(cell);
            vec2 cf = fract(cell) - 0.5;
            float phase = fract(uTime * 1.9 + hash(ci));
            float ring = smoothstep(0.09, 0.0, abs(length(cf) - phase * 0.45)) * (1.0 - phase);
            rainRipple = ring * uRainAmount * 0.42 * detailWeight;
          }
          return (wBroad + wMed + wFine) * (0.75 + uWindIntensity * 0.65) * uWaveSpectrum + rainRipple;
        }

        void main() {
          vec3 viewVec = cameraPosition - vRenderPos;
          float dist = length(viewVec);
          vec3 V = viewVec / max(dist, 0.001);

          float nearRippleFade = 1.0 - smoothstep(900.0, 4800.0, dist);
          float broadFade = 1.0 - smoothstep(5500.0, 21000.0, dist);
          float eps = mix(8.0, 2.6, nearRippleFade);
          float hC = 0.0;
          vec3 N = vec3(0.0, 1.0, 0.0);
          if (broadFade > 0.03) {
            hC = waveSurface(vWorldPos.xz, uTime, nearRippleFade);
            float hX = waveSurface(vWorldPos.xz + vec2(eps, 0.0), uTime, nearRippleFade);
            float hZ = waveSurface(vWorldPos.xz + vec2(0.0, eps), uTime, nearRippleFade);
            N = normalize(vec3((hC - hX) * 0.42 * broadFade, 1.0, (hC - hZ) * 0.42 * broadFade));
          }

          vec2 clampedUv = clamp(vWorldUv, 0.0, 1.0);
          float edgeFade =
            smoothstep(0.0, 0.035, vWorldUv.x) * (1.0 - smoothstep(0.965, 1.0, vWorldUv.x)) *
            smoothstep(0.0, 0.035, vWorldUv.y) * (1.0 - smoothstep(0.965, 1.0, vWorldUv.y));
          float encodedH = texture2D(uHeightMap, clampedUv).r;
          float terrainY = mix(-55.0, encodedH * 2060.0 - 60.0, edgeFade);
          float depth = max(0.0, -terrainY);

          float colorPatch = broadFade > 0.02 ? noise(vWorldPos.xz * 0.0012) : 0.5;
          float reefCaustics = (depth < 11.0 && nearRippleFade > 0.04) ? noise(vWorldPos.xz * 0.032 + vec2(uTime * 0.16, -uTime * 0.12)) : 0.5;
          float shallowMix = 1.0 - smoothstep(1.0, 26.0, depth);
          float coastalMix = 1.0 - smoothstep(8.0, 48.0, depth);
          float reefSandMix = 1.0 - smoothstep(0.0, 9.0, depth);
          vec3 deepTint = mix(uDeepColor, uMediumColor, colorPatch * 0.55 + (1.0 - smoothstep(32.0, 75.0, depth)) * 0.45);
          vec3 coastalTint = mix(deepTint, uCoastalColor, coastalMix * 0.68);
          vec3 turquoiseShallow = mix(uCoastalColor, uShallowColor, reefSandMix * 0.52 + reefCaustics * 0.16 * reefSandMix);
          vec3 waterBase = mix(coastalTint, turquoiseShallow, shallowMix * (0.40 + 0.38 * uWaveSpectrum));
          float skyLum = clamp(dot(uSkyHorizon * 0.65 + uSkyZenith * 0.45, vec3(0.299, 0.587, 0.114)) * 1.45, 0.08, 1.0);
          waterBase = mix(vec3(0.012, 0.045, 0.085), waterBase, skyLum);

          // Synchronized cloud shadow coverage over open ocean (WO-05)
          float cs1 = noise((vWorldPos.xz - uCloudShadowWind) * 0.00018);
          float cs2 = noise((vWorldPos.xz - uCloudShadowWind * 0.7) * 0.00043);
          float cloudCov = smoothstep(0.54, 0.80, cs1 * 0.65 + cs2 * 0.35);
          float sunOcclusion = mix(1.0, 0.42, cloudCov * uCloudShadowStrength);
          waterBase *= mix(1.0, 0.62, cloudCov * uCloudShadowStrength);

          float NdotV = max(0.001, dot(N, V));
          float fresnel = 0.02 + 0.96 * pow(max(0.0001, 1.0 - NdotV), 4.6);
          vec3 R = reflect(-V, N);
          float skyPitch = clamp(R.y, 0.0, 1.0);
          vec3 envReflect = mix(uSkyHorizon, uSkyZenith, pow(max(0.0001, skyPitch), 0.65));

          if (uHasReflMap > 0.5 && broadFade > 0.02) {
            vec4 reflClip = uReflMatrix * vec4(vRenderPos, 1.0);
            if (reflClip.w > 0.1) {
              vec2 rUv = (reflClip.xy / reflClip.w) * 0.5 + 0.5;
              rUv += N.xz * vec2(0.055, 0.085);
              if (rUv.x >= 0.01 && rUv.x <= 0.99 && rUv.y >= 0.01 && rUv.y <= 0.99) {
                vec3 planar = texture2D(uReflMap, rUv).rgb;
                envReflect = mix(envReflect, planar, 0.62 * broadFade);
              }
            }
          }

          vec3 sunD = normalize(uSunDir + vec3(0.0, 0.0001, 0.0));
          vec3 H = normalize(V + sunD);
          float specPow = mix(48.0, 220.0, nearRippleFade);
          float spec = pow(max(0.0001, dot(N, H)), specPow) * (0.45 + 0.95 * uReflectionStrength) * (0.4 + 0.6 * nearRippleFade) * sunOcclusion;
          vec3 specular = uSunColor * spec;

          // Shoreline breaking surf + Kelvin ship V-wakes (WO-06)
          float foamBand = (1.0 - smoothstep(0.5, 13.0, depth)) * step(-16.0, terrainY) * nearRippleFade;
          float crestFoam = smoothstep(1.45, 2.5, hC) * nearRippleFade * (0.14 + uWindIntensity * 0.3);
          float foamNoise = (foamBand > 0.01 || crestFoam > 0.01 || nearRippleFade > 0.15)
            ? noise(vWorldPos.xz * 0.048 + vec2(uTime * 0.32, -uTime * 0.24)) * 0.65
              + noise(vWorldPos.xz * 0.11 - vec2(uTime * 0.38, uTime * 0.28)) * 0.35
            : 0.0;

          float shipFoam = 0.0;
          if (nearRippleFade > 0.04 && uWaveSpectrum > 0.5) {
            for (int i = 0; i < ${MAX_SHIP_WAKES}; i++) {
              vec4 w = uShipWakes[i];
              if (w.w < 0.5) continue;
              vec2 rel = vWorldPos.xz - w.xy;
              if (dot(rel, rel) > 520000.0) continue;
              vec2 fwd = vec2(sin(w.z), cos(w.z));
              vec2 rgt = vec2(cos(w.z), -sin(w.z));
              float behind = -dot(rel, fwd);
              float lat = dot(rel, rgt);
              if (behind > 12.0 && behind < 580.0) {
                float wakeHalfW = 9.0 + behind * 0.24;
                float edgeDist = abs(abs(lat) - wakeHalfW * 0.85);
                float wakeRim = smoothstep(16.0, 0.0, edgeDist) * (1.0 - smoothstep(220.0, 580.0, behind));
                float wash = smoothstep(11.0, 0.0, abs(lat)) * (1.0 - smoothstep(60.0, 320.0, behind)) * 0.7;
                shipFoam = max(shipFoam, (wakeRim * 0.75 + wash) * (0.55 + 0.45 * foamNoise));
              }
            }
          }

          float foam = clamp((foamBand * smoothstep(0.36, 0.80, foamNoise) + crestFoam + shipFoam) * uWaveSpectrum, 0.0, 0.86);

          vec3 col = mix(waterBase, envReflect, fresnel * (0.42 + 0.48 * uReflectionStrength));
          col += specular * broadFade;
          col = mix(col, vec3(0.92, 0.97, 1.0) * (0.18 + 0.82 * skyLum), foam * 0.72);

          float fogFactor = smoothstep(16000.0, 62000.0, dist);
          col = mix(col, uSkyHorizon, fogFactor);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.position.set(WORLD_SIZE_M / 2, 0, WORLD_SIZE_M / 2);
    this.mesh.receiveShadow = false;
  }

  setFloatingOriginOffset(ox: number, oz: number): void {
    this.material.uniforms.uWorldOrigin.value.set(ox, oz);
  }

  setPlanarReflection(tex: THREE.Texture | null, reflMatrix: THREE.Matrix4 | null): void {
    this.material.uniforms.uReflMap.value = tex;
    this.material.uniforms.uHasReflMap.value = tex && reflMatrix ? 1.0 : 0.0;
    if (reflMatrix) {
      this.material.uniforms.uReflMatrix.value.copy(reflMatrix);
    }
  }

  setShipWakes(ships: readonly { x: number; z: number; yaw: number; speed: number }[]): void {
    for (let i = 0; i < MAX_SHIP_WAKES; i += 1) {
      const s = ships[i];
      if (s) {
        this.wakeUniforms[i].set(s.x, s.z, s.yaw, 1.0);
      } else {
        this.wakeUniforms[i].set(0, 0, 0, 0.0);
      }
    }
  }

  update(
    elapsed: number,
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    horizonColor: THREE.Color,
    zenithColor: THREE.Color,
    waveSpectrumEnabled: boolean,
    ssrEnabled: boolean,
    windIntensity = 0.3,
    rainAmount = 0.0,
    cloudShadowWindX = 0.0,
    cloudShadowWindZ = 0.0,
    cloudShadowStrength = 0.0,
  ): void {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uSunDir.value.copy(sunDir);
    this.material.uniforms.uSunColor.value.copy(sunColor);
    this.material.uniforms.uSkyHorizon.value.copy(horizonColor);
    this.material.uniforms.uSkyZenith.value.copy(zenithColor);
    this.material.uniforms.uWaveSpectrum.value = waveSpectrumEnabled ? 1.0 : 0.0;
    this.material.uniforms.uReflectionStrength.value = ssrEnabled ? 1.0 : 0.35;
    this.material.uniforms.uWindIntensity.value = windIntensity;
    this.material.uniforms.uRainAmount.value = rainAmount;
    this.material.uniforms.uCloudShadowWind.value.set(cloudShadowWindX, cloudShadowWindZ);
    this.material.uniforms.uCloudShadowStrength.value = cloudShadowStrength;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
