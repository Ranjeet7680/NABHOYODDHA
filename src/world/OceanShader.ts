import * as THREE from 'three';
import { WORLD_SIZE_M } from '../data/worldData';

export class OceanSimulation {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;

  constructor(heightTex: THREE.DataTexture) {
    const geometry = new THREE.PlaneGeometry(WORLD_SIZE_M * 2.6, WORLD_SIZE_M * 2.6, 144, 144);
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
        uHeightMap: { value: heightTex },
        uWorldSize: { value: WORLD_SIZE_M },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uWaveSpectrum;
        uniform float uWindIntensity;
        varying vec3 vWorldPos;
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
          float ampScale = (0.75 + uWindIntensity * 0.85) * uWaveSpectrum;
          vec3 g1 = gerstner(worldPosition.xz, normalize(vec2(0.85, 0.52)), 0.19 * ampScale, 340.0, 26.0, uTime);
          vec3 g2 = gerstner(worldPosition.xz, normalize(vec2(-0.42, 0.91)), 0.15 * ampScale, 200.0, 20.0, uTime);
          vec3 g3 = gerstner(worldPosition.xz, normalize(vec2(0.65, -0.76)), 0.11 * ampScale, 118.0, 15.0, uTime);
          vec3 g4 = gerstner(worldPosition.xz, normalize(vec2(-0.78, -0.62)), 0.08 * ampScale, 72.0, 11.0, uTime);
          vec3 disp = g1 + g2 + g3 + g4;
          worldPosition.xyz += disp;
          vWorldPos = worldPosition.xyz;
          vWorldUv = worldPosition.xz / 48000.0;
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
        uniform sampler2D uHeightMap;

        varying vec3 vWorldPos;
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

        // Band-limited dual-layer wave height so far ocean fades smoothly without horizon stripes
        float waveSurface(vec2 pos, float t, float detailWeight) {
          float wBroad = noise(pos * 0.0085 + vec2(t * 0.14, t * 0.09)) * 0.95;
          float wMed = noise(pos * 0.024 - vec2(t * 0.28, -t * 0.22)) * 0.62;
          float wFine = (noise(pos * 0.072 + vec2(t * 0.52, -t * 0.44)) * 0.45
                       + noise(pos * 0.155 - vec2(t * 0.78, t * 0.62)) * 0.24) * detailWeight;
          return (wBroad + wMed + wFine) * (0.75 + uWindIntensity * 0.65) * uWaveSpectrum;
        }

        void main() {
          vec3 viewVec = cameraPosition - vWorldPos;
          float dist = length(viewVec);
          vec3 V = viewVec / max(dist, 0.001);

          // Anti-alias wave normals smoothly as distance increases toward horizon
          float nearRippleFade = 1.0 - smoothstep(1400.0, 9500.0, dist);
          float broadFade = 1.0 - smoothstep(6000.0, 26000.0, dist);
          float eps = mix(8.0, 2.6, nearRippleFade);
          float hC = waveSurface(vWorldPos.xz, uTime, nearRippleFade);
          float hX = waveSurface(vWorldPos.xz + vec2(eps, 0.0), uTime, nearRippleFade);
          float hZ = waveSurface(vWorldPos.xz + vec2(0.0, eps), uTime, nearRippleFade);
          vec3 N = normalize(vec3((hC - hX) * 0.42 * broadFade, 1.0, (hC - hZ) * 0.42 * broadFade));

          vec2 clampedUv = clamp(vWorldUv, 0.0, 1.0);
          float encodedH = texture2D(uHeightMap, clampedUv).r;
          float terrainY = encodedH * 2060.0 - 60.0;
          float depth = max(0.0, -terrainY);

          float colorPatch = noise(vWorldPos.xz * 0.0012);
          float reefCaustics = noise(vWorldPos.xz * 0.032 + vec2(uTime * 0.16, -uTime * 0.12));
          float shallowMix = 1.0 - smoothstep(1.0, 26.0, depth);
          float coastalMix = 1.0 - smoothstep(8.0, 48.0, depth);
          float reefSandMix = 1.0 - smoothstep(0.0, 9.0, depth);
          vec3 deepTint = mix(uDeepColor, uMediumColor, colorPatch * 0.55 + (1.0 - smoothstep(32.0, 75.0, depth)) * 0.45);
          vec3 coastalTint = mix(deepTint, uCoastalColor, coastalMix * 0.78);
          vec3 turquoiseShallow = mix(uCoastalColor, uShallowColor, reefSandMix * 0.65 + reefCaustics * 0.18 * reefSandMix);
          vec3 waterBase = mix(coastalTint, turquoiseShallow, shallowMix * (0.48 + 0.52 * uWaveSpectrum));

          float NdotV = max(0.001, dot(N, V));
          float fresnel = 0.04 + 0.94 * pow(max(0.0001, 1.0 - NdotV), 4.6);
          vec3 R = reflect(-V, N);
          float skyPitch = clamp(R.y, 0.0, 1.0);
          vec3 envReflect = mix(uSkyHorizon, uSkyZenith, pow(max(0.0001, skyPitch), 0.65));

          vec3 sunD = normalize(uSunDir + vec3(0.0, 0.0001, 0.0));
          vec3 H = normalize(V + sunD);
          float specPow = mix(48.0, 220.0, nearRippleFade);
          float spec = pow(max(0.0001, dot(N, H)), specPow) * (0.45 + 0.95 * uReflectionStrength) * (0.4 + 0.6 * nearRippleFade);
          vec3 specular = uSunColor * spec;

          // Organic shoreline surf + whitecaps attenuated by distance so far bays never stipple
          float foamBand = (1.0 - smoothstep(0.5, 13.0, depth)) * step(-16.0, terrainY) * nearRippleFade;
          float foamNoise = noise(vWorldPos.xz * 0.048 + vec2(uTime * 0.32, -uTime * 0.24)) * 0.65
                          + noise(vWorldPos.xz * 0.11 - vec2(uTime * 0.38, uTime * 0.28)) * 0.35;
          float crestFoam = smoothstep(1.45, 2.5, hC) * nearRippleFade * (0.14 + uWindIntensity * 0.3);
          float foam = clamp((foamBand * smoothstep(0.36, 0.80, foamNoise) + crestFoam) * uWaveSpectrum, 0.0, 0.82);

          vec3 col = mix(waterBase, envReflect, fresnel * (0.42 + 0.48 * uReflectionStrength));
          col += specular * broadFade;
          col = mix(col, vec3(0.92, 0.97, 1.0) * (0.45 + 0.55 * max(0.25, sunD.y + 0.3)), foam * 0.72);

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

  update(
    elapsed: number,
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    horizonColor: THREE.Color,
    zenithColor: THREE.Color,
    waveSpectrumEnabled: boolean,
    ssrEnabled: boolean,
    windIntensity = 0.3,
  ): void {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uSunDir.value.copy(sunDir);
    this.material.uniforms.uSunColor.value.copy(sunColor);
    this.material.uniforms.uSkyHorizon.value.copy(horizonColor);
    this.material.uniforms.uSkyZenith.value.copy(zenithColor);
    this.material.uniforms.uWaveSpectrum.value = waveSpectrumEnabled ? 1.0 : 0.0;
    this.material.uniforms.uReflectionStrength.value = ssrEnabled ? 1.0 : 0.35;
    this.material.uniforms.uWindIntensity.value = windIntensity;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
