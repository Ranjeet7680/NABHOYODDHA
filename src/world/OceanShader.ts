import * as THREE from 'three';
import { WORLD_SIZE_M } from '../data/worldData';

export class OceanSimulation {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;

  constructor(heightTex: THREE.DataTexture) {
    const geometry = new THREE.PlaneGeometry(WORLD_SIZE_M * 1.45, WORLD_SIZE_M * 1.45, 160, 160);
    geometry.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.5, 0.35, -0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xfff0cc) },
        uSkyHorizon: { value: new THREE.Color(0x8ec5e8) },
        uSkyZenith: { value: new THREE.Color(0x1f568d) },
        uDeepColor: { value: new THREE.Color(0x062840) },
        uShallowColor: { value: new THREE.Color(0x16808f) },
        uWaveSpectrum: { value: 1.0 }, // 0 = basic flat water, 1 = full Gerstner + capillary + foam
        uReflectionStrength: { value: 0.9 },
        uHeightMap: { value: heightTex },
        uWorldSize: { value: WORLD_SIZE_M },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uWaveSpectrum;
        varying vec3 vWorldPos;
        varying vec2 vWorldUv;
        varying float vWaveHeight;

        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vec2 p = worldPosition.xz * 0.0045;
          float swell1 = sin(p.x * 1.7 + p.y * 0.8 + uTime * 0.85) * 2.1;
          float swell2 = cos(p.x * 0.9 - p.y * 2.2 + uTime * 1.15) * 1.3;
          float h = (swell1 + swell2) * uWaveSpectrum;
          worldPosition.y += h;
          vWorldPos = worldPosition.xyz;
          vWorldUv = worldPosition.xz / 48000.0;
          vWaveHeight = h;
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
        uniform vec3 uShallowColor;
        uniform float uWaveSpectrum;
        uniform float uReflectionStrength;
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

        float waveSurface(vec2 pos, float t) {
          float w1 = sin(pos.x * 0.012 + pos.y * 0.008 + t * 1.1) * 0.5;
          float w2 = cos(pos.x * 0.023 - pos.y * 0.019 + t * 1.55) * 0.35;
          float r1 = noise(pos * 0.045 + vec2(t * 0.5, -t * 0.35));
          float r2 = noise(pos * 0.13 - vec2(t * 0.85, t * 0.6));
          return (w1 + w2 + r1 * 0.65 + r2 * 0.35) * uWaveSpectrum;
        }

        void main() {
          vec3 viewVec = cameraPosition - vWorldPos;
          float dist = length(viewVec);
          vec3 V = normalize(viewVec + vec3(1e-5));

          // Analytical finite-difference wave normal (fades smoothly in far distance to prevent aliasing)
          float detailFade = 1.0 - smoothstep(2500.0, 16000.0, dist);
          float eps = 3.5;
          float hC = waveSurface(vWorldPos.xz, uTime);
          float hX = waveSurface(vWorldPos.xz + vec2(eps, 0.0), uTime);
          float hZ = waveSurface(vWorldPos.xz + vec2(0.0, eps), uTime);
          vec3 N = normalize(vec3((hC - hX) * 0.42 * detailFade, 1.0, (hC - hZ) * 0.42 * detailFade));

          // Sample terrain height from pre-baked normalized map (0..1 -> -60..2000m)
          vec2 clampedUv = clamp(vWorldUv, 0.0, 1.0);
          float encodedH = texture2D(uHeightMap, clampedUv).r;
          float terrainY = encodedH * 2060.0 - 60.0;
          float depth = max(0.0, -terrainY);

          // Shallow turquoise reefs -> deep oceanic blue
          float shallowMix = 1.0 - smoothstep(1.0, 42.0, depth);
          vec3 waterBase = mix(uDeepColor, uShallowColor, shallowMix * (0.45 + 0.55 * uWaveSpectrum));

          // Fresnel sky reflection
          float NdotV = max(0.001, dot(N, V));
          float fresnel = 0.04 + 0.96 * pow(max(0.0001, 1.0 - NdotV), 4.2);
          vec3 R = reflect(-V, N);
          float skyPitch = clamp(R.y, 0.0, 1.0);
          vec3 envReflect = mix(uSkyHorizon, uSkyZenith, pow(max(0.0001, skyPitch), 0.65));

          // Sun specular glitter
          vec3 H = normalize(V + normalize(uSunDir + vec3(1e-5)));
          float spec = pow(max(0.0001, dot(N, H)), mix(64.0, 260.0, uWaveSpectrum)) * (0.55 + 1.45 * uReflectionStrength);
          vec3 specular = uSunColor * spec;

          // Shoreline surf foam
          float foamBand = smoothstep(11.0, 0.5, depth) * step(-18.0, terrainY);
          float foamNoise = noise(vWorldPos.xz * 0.06 + vec2(uTime * 0.4, -uTime * 0.3));
          float crestFoam = smoothstep(1.85, 3.1, vWaveHeight + hC * 0.5) * 0.35;
          float foam = clamp((foamBand * (0.5 + 0.7 * sin(depth * 0.75 - uTime * 2.4) * 0.5 + foamNoise * 0.5) + crestFoam) * uWaveSpectrum, 0.0, 0.9);

          vec3 col = mix(waterBase, envReflect, fresnel * (0.45 + 0.45 * uReflectionStrength));
          col += specular;
          col = mix(col, vec3(0.92, 0.97, 1.0) * (0.4 + 0.6 * max(0.25, uSunDir.y + 0.3)), foam * 0.85);

          // Atmospheric distance fog blend toward horizon
          float fogFactor = smoothstep(10000.0, 42000.0, dist);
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
  ): void {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uSunDir.value.copy(sunDir);
    this.material.uniforms.uSunColor.value.copy(sunColor);
    this.material.uniforms.uSkyHorizon.value.copy(horizonColor);
    this.material.uniforms.uSkyZenith.value.copy(zenithColor);
    this.material.uniforms.uWaveSpectrum.value = waveSpectrumEnabled ? 1.0 : 0.0;
    this.material.uniforms.uReflectionStrength.value = ssrEnabled ? 1.0 : 0.35;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
