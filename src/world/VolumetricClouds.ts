import * as THREE from 'three';
import { WORLD_SIZE_M } from '../data/worldData';
import { createSeededRandom } from '../utils/random';

interface CloudCluster {
  x: number;
  y: number;
  z: number;
  radius: number;
  speed: number;
}

/**
 * Multi-layer cumulus + high-altitude cirrus cloud system with volumetric erosion,
 * silver-lining Mie sunlight penetration, and smooth aircraft entry immersion.
 */
export class VolumetricClouds {
  readonly group = new THREE.Group();
  private readonly instanced: THREE.InstancedMesh;
  private readonly cirrusLayer: THREE.Mesh;
  private readonly cirrusMat: THREE.ShaderMaterial;
  private readonly material: THREE.ShaderMaterial;
  private readonly clusters: CloudCluster[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly flatDeck: THREE.Mesh;

  cloudImmersion = 0;
  sunOcclusion = 0;

  constructor() {
    const rng = createSeededRandom(42);
    const count = 320;

    const geo = new THREE.IcosahedronGeometry(1, 2);
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.5, 0.4, -0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1d0) },
        uAmbientColor: { value: new THREE.Color(0x526a87) },
        uOpacity: { value: 0.8 },
        uVolumetric: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        void main() {
          vLocalPos = position;
          #ifdef USE_INSTANCING
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            mat3 nMat = mat3(modelMatrix * instanceMatrix);
          #else
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            mat3 nMat = mat3(modelMatrix);
          #endif
          vWorldPos = worldPos.xyz;
          vec3 n = nMat * normal;
          vNormalWorld = n / max(length(n), 0.0001);
          vec3 vd = cameraPosition - worldPos.xyz;
          vViewDir = vd / max(length(vd), 0.0001);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uAmbientColor;
        uniform float uOpacity;
        uniform float uVolumetric;

        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float noise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        void main() {
          vec3 N = vNormalWorld;
          vec3 V = vViewDir;
          float rim = abs(dot(N, V));
          float edgeSoft = pow(max(0.0001, rim), mix(1.4, 3.1, uVolumetric));

          float n1 = noise(vLocalPos * 2.3 + vec3(uTime * 0.025, 0.0, uTime * 0.014));
          float n2 = noise(vLocalPos * 5.2 - vec3(uTime * 0.042, 0.0, uTime * 0.018));
          float n3 = noise(vLocalPos * 10.4 + vec3(0.0, uTime * 0.018, 0.0));
          float wisp = n1 * 0.52 + n2 * 0.32 + n3 * 0.16;
          float eroded = smoothstep(0.24, 0.88, wisp * 0.78 + rim * 0.54);
          float density = edgeSoft * mix(0.58, eroded, uVolumetric);

          vec3 sunD = uSunDir / max(length(uSunDir), 0.0001);
          float sunAlign = clamp(dot(-V, sunD), 0.0, 1.0);
          float silverLining = pow(max(0.0001, sunAlign), 5.5) * 0.78 * uVolumetric;

          float sunLight = clamp(dot(N, sunD) * 0.52 + 0.54, 0.0, 1.0);
          float heightGrad = clamp(vLocalPos.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 brightTop = mix(vec3(0.96, 0.98, 1.0), uSunColor, 0.42);
          vec3 coolBase = mix(uAmbientColor * 0.62, vec3(0.20, 0.30, 0.46), 0.56);
          vec3 litColor = mix(coolBase, brightTop, sunLight * 0.55 + heightGrad * 0.45);
          litColor += uSunColor * silverLining;

          float dist = length(cameraPosition - vWorldPos);
          float distFade = 1.0 - smoothstep(19000.0, 42000.0, dist);
          float nearFade = smoothstep(65.0, 260.0, dist);

          float alpha = clamp(density * uOpacity * distFade * (0.28 + 0.72 * nearFade), 0.0, 0.82);
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(litColor, alpha);
        }
      `,
    });

    this.instanced = new THREE.InstancedMesh(geo, this.material, count);
    this.instanced.frustumCulled = false;

    for (let i = 0; i < count; i += 1) {
      const x = rng() * WORLD_SIZE_M;
      const z = rng() * WORLD_SIZE_M;
      // Four atmospheric cloud layers:
      // Ground/mountain fog 150-350m, Low cumulus 650-2000m, Mid deck 2100-5600m, High ice 6000-9600m
      const band = i % 7;
      let y = 2100 + rng() * 3400;
      let sx = 780 + rng() * 1500;
      let sy = 220 + rng() * 380;
      let sz = 680 + rng() * 1400;
      if (band === 0) {
        y = 180 + rng() * 170;
        sx = 460 + rng() * 720;
        sy = 75 + rng() * 110;
        sz = 460 + rng() * 720;
      } else if (band === 1) {
        y = 750 + rng() * 1200;
        sx = 520 + rng() * 920;
        sy = 160 + rng() * 240;
        sz = 520 + rng() * 880;
      } else if (band === 6) {
        y = 6000 + rng() * 3500;
        sx = 1200 + rng() * 2100;
        sy = 180 + rng() * 260;
        sz = 1100 + rng() * 1900;
      }

      this.clusters.push({
        x,
        y,
        z,
        radius: Math.max(sx, sz) * 0.7,
        speed: 6 + rng() * 11,
      });

      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.instanced.instanceMatrix.needsUpdate = true;

    // High-altitude wispy cirrus sheet
    const cirrusGeo = new THREE.PlaneGeometry(WORLD_SIZE_M * 1.6, WORLD_SIZE_M * 1.6);
    cirrusGeo.rotateX(Math.PI / 2);
    this.cirrusMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uSunColor: { value: new THREE.Color(0xfff1d0) },
      },
      vertexShader: `
        varying vec2 vWorldUv;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldUv = wp.xz * 0.00018;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunColor;
        varying vec2 vWorldUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
        }

        void main() {
          vec2 uv = vWorldUv + vec2(uTime * 0.0025, uTime * 0.001);
          float n1 = noise(uv * 3.5);
          float n2 = noise(uv * 7.8 + vec2(1.7, 3.1));
          float wisp = n1 * 0.65 + n2 * 0.35;
          float alpha = smoothstep(0.56, 0.86, wisp) * 0.16;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(mix(vec3(0.92, 0.95, 1.0), uSunColor, 0.25), alpha);
        }
      `,
    });
    this.cirrusLayer = new THREE.Mesh(cirrusGeo, this.cirrusMat);
    this.cirrusLayer.position.set(WORLD_SIZE_M / 2, 5400, WORLD_SIZE_M / 2);

    // Flat basic cloud deck for Basic / Low mode
    const flatGeo = new THREE.PlaneGeometry(WORLD_SIZE_M * 1.4, WORLD_SIZE_M * 1.4);
    flatGeo.rotateX(Math.PI / 2);
    const flatMat = new THREE.MeshBasicMaterial({
      color: 0xdbe6f2,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.flatDeck = new THREE.Mesh(flatGeo, flatMat);
    this.flatDeck.position.set(WORLD_SIZE_M / 2, 2200, WORLD_SIZE_M / 2);

    this.group.add(this.instanced, this.cirrusLayer, this.flatDeck);
  }

  update(
    delta: number,
    elapsed: number,
    jetPos: THREE.Vector3,
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    ambientColor: THREE.Color,
    volumetricEnabled: boolean,
    densityMultiplier: number,
    windMultiplier = 1.0,
  ): void {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uSunDir.value.copy(sunDir);
    this.material.uniforms.uSunColor.value.copy(sunColor);
    this.material.uniforms.uAmbientColor.value.copy(ambientColor);
    this.material.uniforms.uVolumetric.value = volumetricEnabled ? 1.0 : 0.0;
    this.material.uniforms.uOpacity.value = THREE.MathUtils.clamp(0.72 * densityMultiplier, 0.25, 0.95);

    this.cirrusMat.uniforms.uTime.value = elapsed;
    this.cirrusMat.uniforms.uSunColor.value.copy(sunColor);

    this.instanced.visible = volumetricEnabled;
    this.cirrusLayer.visible = volumetricEnabled;
    this.flatDeck.visible = !volumetricEnabled;

    let immersion = 0;
    let occlusion = 0;
    if (volumetricEnabled) {
      for (let i = 0; i < this.clusters.length; i += 1) {
        const c = this.clusters[i];
        c.x = (c.x + c.speed * windMultiplier * delta) % WORLD_SIZE_M;
        const dx = c.x - jetPos.x;
        const dy = c.y - jetPos.y;
        const dz = c.z - jetPos.z;
        const dist = Math.hypot(dx, dy * 3.0, dz);
        if (dist < c.radius) {
          immersion = Math.max(immersion, 1.0 - dist / c.radius);
        }
        const proj = dx * sunDir.x + dy * sunDir.y + dz * sunDir.z;
        if (proj > 40 && proj < 12000) {
          const perpSq = dx * dx + dy * dy + dz * dz - proj * proj;
          const rEff = c.radius * 0.72;
          if (perpSq < rEff * rEff) {
            occlusion = Math.max(occlusion, (1 - Math.sqrt(perpSq) / rEff) * densityMultiplier);
          }
        }
      }
    }
    this.cloudImmersion = THREE.MathUtils.lerp(this.cloudImmersion, immersion, Math.min(1, delta * 4.5));
    this.sunOcclusion = THREE.MathUtils.lerp(
      this.sunOcclusion,
      THREE.MathUtils.clamp(Math.max(immersion, occlusion), 0, 1),
      Math.min(1, delta * 5.0),
    );
  }

  dispose(): void {
    this.instanced.geometry.dispose();
    this.material.dispose();
    this.cirrusLayer.geometry.dispose();
    this.cirrusMat.dispose();
    this.flatDeck.geometry.dispose();
    (this.flatDeck.material as THREE.Material).dispose();
  }
}
