import * as THREE from 'three';
import type { TimeOfDayId } from '../../data/worldData';

export interface LightingPalette {
  sunElevDeg: number;
  sunAzimuthDeg: number;
  sunColor: number;
  skyTop: number;
  skyHorizon: number;
  ambientSky: number;
  ambientGround: number;
  sunIntensity: number;
  hemiIntensity: number;
  exposure: number;
  isNight: boolean;
  starVisibility: number;
  mieStrength: number;
}

export const LIGHTING_PALETTES: Record<TimeOfDayId, LightingPalette> = {
  'pre-dawn': {
    sunElevDeg: -2,
    sunAzimuthDeg: 62,
    sunColor: 0x8ea8e8,
    skyTop: 0x071024,
    skyHorizon: 0x3b426b,
    ambientSky: 0x5c72a8,
    ambientGround: 0x101827,
    sunIntensity: 1.05,
    hemiIntensity: 0.72,
    exposure: 1.05,
    isNight: true,
    starVisibility: 0.68,
    mieStrength: 0.28,
  },
  'early-morning': {
    sunElevDeg: 9,
    sunAzimuthDeg: 78,
    sunColor: 0xffb37a,
    skyTop: 0x1a3f73,
    skyHorizon: 0xebaa78,
    ambientSky: 0xfed7aa,
    ambientGround: 0x26323a,
    sunIntensity: 2.35,
    hemiIntensity: 1.2,
    exposure: 1.0,
    isNight: false,
    starVisibility: 0.08,
    mieStrength: 0.45,
  },
  sunrise: {
    sunElevDeg: 8,
    sunAzimuthDeg: 75,
    sunColor: 0xffa45b,
    skyTop: 0x1e3a5f,
    skyHorizon: 0xf4a261,
    ambientSky: 0xfec89a,
    ambientGround: 0x263238,
    sunIntensity: 2.3,
    hemiIntensity: 1.2,
    exposure: 1.0,
    isNight: false,
    starVisibility: 0.08,
    mieStrength: 0.48,
  },
  morning: {
    sunElevDeg: 36,
    sunAzimuthDeg: 105,
    sunColor: 0xfff7e6,
    skyTop: 0x14559e,
    skyHorizon: 0x8cc8ec,
    ambientSky: 0xcbe8ff,
    ambientGround: 0x2b3e36,
    sunIntensity: 2.75,
    hemiIntensity: 1.35,
    exposure: 1.02,
    isNight: false,
    starVisibility: 0.0,
    mieStrength: 0.25,
  },
  noon: {
    sunElevDeg: 68,
    sunAzimuthDeg: 175,
    sunColor: 0xffffff,
    skyTop: 0x12549c,
    skyHorizon: 0x97cef0,
    ambientSky: 0xe0f2fe,
    ambientGround: 0x344638,
    sunIntensity: 2.95,
    hemiIntensity: 1.42,
    exposure: 0.98,
    isNight: false,
    starVisibility: 0.0,
    mieStrength: 0.18,
  },
  afternoon: {
    sunElevDeg: 52,
    sunAzimuthDeg: 145,
    sunColor: 0xfffaf0,
    skyTop: 0x155293,
    skyHorizon: 0x8cc8ec,
    ambientSky: 0xdbeafe,
    ambientGround: 0x32453a,
    sunIntensity: 2.85,
    hemiIntensity: 1.38,
    exposure: 1.0,
    isNight: false,
    starVisibility: 0.0,
    mieStrength: 0.22,
  },
  'golden-hour': {
    sunElevDeg: 14,
    sunAzimuthDeg: 242,
    sunColor: 0xffc675,
    skyTop: 0x0f3b78,
    skyHorizon: 0xc49c74,
    ambientSky: 0xfde2ba,
    ambientGround: 0x2b333d,
    sunIntensity: 2.55,
    hemiIntensity: 1.28,
    exposure: 1.02,
    isNight: false,
    starVisibility: 0.0,
    mieStrength: 0.36,
  },
  sunset: {
    sunElevDeg: 5,
    sunAzimuthDeg: 270,
    sunColor: 0xff7847,
    skyTop: 0x152248,
    skyHorizon: 0xd86b4f,
    ambientSky: 0xfb923c,
    ambientGround: 0x1e2430,
    sunIntensity: 2.1,
    hemiIntensity: 1.05,
    exposure: 1.0,
    isNight: false,
    starVisibility: 0.22,
    mieStrength: 0.55,
  },
  'blue-hour': {
    sunElevDeg: 2,
    sunAzimuthDeg: 282,
    sunColor: 0x9bbcff,
    skyTop: 0x0b1836,
    skyHorizon: 0x365b8c,
    ambientSky: 0x6b92d6,
    ambientGround: 0x131b2b,
    sunIntensity: 1.25,
    hemiIntensity: 0.9,
    exposure: 1.08,
    isNight: true,
    starVisibility: 0.52,
    mieStrength: 0.25,
  },
  night: {
    sunElevDeg: 24,
    sunAzimuthDeg: 210,
    sunColor: 0x93c5fd,
    skyTop: 0x040a18,
    skyHorizon: 0x0e1d3b,
    ambientSky: 0x3b5998,
    ambientGround: 0x0a101d,
    sunIntensity: 0.92,
    hemiIntensity: 0.68,
    exposure: 1.12,
    isNight: true,
    starVisibility: 0.95,
    mieStrength: 0.14,
  },
  midnight: {
    sunElevDeg: 32,
    sunAzimuthDeg: 240,
    sunColor: 0x7da4e0,
    skyTop: 0x020612,
    skyHorizon: 0x08132b,
    ambientSky: 0x2a4272,
    ambientGround: 0x060b14,
    sunIntensity: 0.74,
    hemiIntensity: 0.56,
    exposure: 1.14,
    isNight: true,
    starVisibility: 1.0,
    mieStrength: 0.1,
  },
  'storm-sky': {
    sunElevDeg: 22,
    sunAzimuthDeg: 185,
    sunColor: 0x94a3b8,
    skyTop: 0x1e293b,
    skyHorizon: 0x475569,
    ambientSky: 0x7c8ea6,
    ambientGround: 0x1e2631,
    sunIntensity: 1.35,
    hemiIntensity: 0.95,
    exposure: 0.98,
    isNight: false,
    starVisibility: 0.0,
    mieStrength: 0.18,
  },
  cinematic: {
    sunElevDeg: 11,
    sunAzimuthDeg: 250,
    sunColor: 0xffba63,
    skyTop: 0x0e315c,
    skyHorizon: 0xc2936b,
    ambientSky: 0xfad7a8,
    ambientGround: 0x1e2631,
    sunIntensity: 2.75,
    hemiIntensity: 1.25,
    exposure: 1.06,
    isNight: false,
    starVisibility: 0.06,
    mieStrength: 0.52,
  },
};

/**
 * Physically-inspired Rayleigh + Mie atmospheric sky dome with high-altitude
 * darkening, horizon haze band, sun disc, and night starfield.
 */
export class Atmosphere {
  readonly skyDome: THREE.Mesh;
  readonly uniforms: {
    uTop: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uMieStrength: { value: number };
    uStarVisibility: { value: number };
    uAltitudeFactor: { value: number };
    uScattering: { value: number };
  };

  constructor() {
    this.uniforms = {
      uTop: { value: new THREE.Color(0x17447a) },
      uHorizon: { value: new THREE.Color(0xd9a773) },
      uSunColor: { value: new THREE.Color(0xffc675) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.3, -0.4).normalize() },
      uMieStrength: { value: 0.42 },
      uStarVisibility: { value: 0.0 },
      uAltitudeFactor: { value: 0.0 },
      uScattering: { value: 1.0 },
    };

    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.uniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uMieStrength;
        uniform float uStarVisibility;
        uniform float uAltitudeFactor;
        uniform float uScattering;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        void main() {
          vec3 dir = normalize(vDir + vec3(0.0, 0.0001, 0.0));
          float h = clamp(dir.y, 0.0, 1.0);

          // Rayleigh vertical sky gradient: crisp deep azure upper sky + warm horizon belt
          vec3 deepZenith = uTop * mix(1.0, 0.62, uAltitudeFactor);
          float rayleighExp = mix(0.32, 0.38, uScattering);
          vec3 col = mix(uHorizon, deepZenith, pow(max(0.0001, h), rayleighExp));

          // Tight atmospheric horizon scattering belt (keeps upper sky rich blue)
          float horizonBand = exp(-abs(dir.y) * 18.0) * uScattering;
          col = mix(col, uHorizon * 1.06, horizonBand * 0.38);

          // Mie forward scattering corona + crisp solar disc
          vec3 sunD = normalize(uSunDir + vec3(0.0, 0.0001, 0.0));
          float mu = clamp(dot(dir, sunD), 0.0, 1.0);
          float mieHalo = pow(max(0.0001, mu), 12.0) * (0.20 + uMieStrength * 0.42) * uScattering;
          float mieTight = pow(max(0.0001, mu), 110.0) * 0.45;
          float sunDisc = smoothstep(0.99935, 0.99975, mu) * 2.2;
          col += uSunColor * (mieHalo + mieTight + sunDisc);

          // Procedural stars at dusk / night / high altitude
          if (uStarVisibility > 0.01 && h > 0.05) {
            vec3 cell = floor(dir * 240.0);
            float rnd = hash31(cell);
            float star = step(0.9965, rnd) * smoothstep(0.05, 0.35, h);
            col += vec3(0.85, 0.92, 1.0) * star * uStarVisibility * (0.6 + 0.4 * fract(rnd * 97.0));
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(52000, 36, 22), mat);
    this.skyDome.frustumCulled = false;
  }

  update(
    cameraPos: THREE.Vector3,
    altitudeM: number,
    scatteringEnabled: boolean,
    zenith: THREE.Color,
    horizon: THREE.Color,
    sunColor: THREE.Color,
    sunDir: THREE.Vector3,
    mieStrength: number,
    starVisibility: number,
  ): void {
    this.skyDome.position.copy(cameraPos);
    this.uniforms.uTop.value.copy(zenith);
    this.uniforms.uHorizon.value.copy(horizon);
    this.uniforms.uSunColor.value.copy(sunColor);
    this.uniforms.uSunDir.value.copy(sunDir);
    this.uniforms.uMieStrength.value = mieStrength;
    this.uniforms.uStarVisibility.value = starVisibility;
    this.uniforms.uAltitudeFactor.value = THREE.MathUtils.clamp(altitudeM / 7000, 0, 1);
    this.uniforms.uScattering.value = scatteringEnabled ? 1.0 : 0.25;
  }

  dispose(): void {
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
  }
}
