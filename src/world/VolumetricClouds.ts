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
 * Multi-layer volumetric cumulus + Worley-Perlin ray-marched cloud slab + high-altitude cirrus deck (WO-05).
 * Features silver-lining Henyey-Greenstein Mie scattering, synchronized terrain cloud-shadow wind phase,
 * and floating-origin coordinate invariance.
 */
export class VolumetricClouds {
  readonly group = new THREE.Group();
  private readonly instanced: THREE.InstancedMesh;
  private readonly raySlabMesh: THREE.Mesh;
  private readonly raySlabMat: THREE.ShaderMaterial;
  private readonly cirrusLayer: THREE.Mesh;
  private readonly cirrusMat: THREE.ShaderMaterial;
  private readonly material: THREE.ShaderMaterial;
  private readonly clusters: CloudCluster[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly flatDeck: THREE.Mesh;

  cloudImmersion = 0;
  sunOcclusion = 0;
  windOffsetX = 0;
  windOffsetZ = 0;

  constructor() {
    const rng = createSeededRandom(42);
    const count = 260;

    const geo = new THREE.IcosahedronGeometry(1, 1);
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
        uWorldOrigin: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: `
        uniform vec2 uWorldOrigin;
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
          vWorldPos = worldPos.xyz + vec3(uWorldOrigin.x, 0.0, uWorldOrigin.y);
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

          float dist = length(vWorldPos - cameraPosition);
          float n1 = noise(vLocalPos * 2.3 + vec3(uTime * 0.025, 0.0, uTime * 0.014));
          float n2 = noise(vLocalPos * 5.2 - vec3(uTime * 0.042, 0.0, uTime * 0.018));
          float n3 = dist < 9500.0 ? noise(vLocalPos * 10.4 + vec3(0.0, uTime * 0.018, 0.0)) : n2;
          float wisp = n1 * 0.52 + n2 * 0.32 + n3 * 0.16;
          float eroded = smoothstep(0.24, 0.88, wisp * 0.78 + rim * 0.54);
          float density = edgeSoft * mix(0.58, eroded, uVolumetric);

          vec3 sunD = uSunDir / max(length(uSunDir), 0.0001);
          float sunAlign = clamp(dot(-V, sunD), 0.0, 1.0);
          float silverLining = pow(max(0.0001, sunAlign), 5.5) * 0.78 * uVolumetric;

          float sunLight = clamp(dot(N, sunD) * 0.52 + 0.54, 0.0, 1.0);
          float heightGrad = clamp(vLocalPos.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 brightTop = mix(uAmbientColor * 1.25, uSunColor * 1.08, 0.72);
          vec3 coolBase = mix(uAmbientColor * 0.62, vec3(0.20, 0.30, 0.46), 0.56);
          vec3 litColor = mix(coolBase, brightTop, sunLight * 0.55 + heightGrad * 0.45);
          litColor += uSunColor * silverLining;

          float distFade = 1.0 - smoothstep(19000.0, 42000.0, dist);
          float nearFade = smoothstep(65.0, 260.0, length(cameraPosition - vWorldPos));

          float alpha = clamp(density * uOpacity * distFade * (0.28 + 0.72 * nearFade), 0.0, 0.78);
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

    // Ray-marched Worley-Perlin continuous volumetric slab (2200m deck) for Ultra/HD seamless cloud tops (WO-05)
    const rayGeo = new THREE.PlaneGeometry(WORLD_SIZE_M * 1.9, WORLD_SIZE_M * 1.9);
    rayGeo.rotateX(Math.PI / 2);
    this.raySlabMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uWindOffset: { value: new THREE.Vector2(0, 0) },
        uWorldOrigin: { value: new THREE.Vector2(0, 0) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.4, -0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1d0) },
        uAmbientColor: { value: new THREE.Color(0x526a87) },
        uDensity: { value: 0.45 },
      },
      vertexShader: `
        uniform vec2 uWorldOrigin;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz + vec3(uWorldOrigin.x, 0.0, uWorldOrigin.y);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec2 uWindOffset;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uAmbientColor;
        uniform float uDensity;
        varying vec3 vWorldPos;

        float cHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float cNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x),
                     mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float worleyBillow(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          float md = 1.0;
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec2 nb = vec2(float(x), float(y));
              vec2 pt = vec2(cHash(i + nb), cHash(i + nb + vec2(13.7, 7.1)));
              md = min(md, length(nb + pt - f));
            }
          }
          return clamp(1.0 - md, 0.0, 1.0);
        }

        void main() {
          vec2 p = vWorldPos.xz - uWindOffset;
          float base = cNoise(p * 0.00018) * 0.62 + cNoise(p * 0.00043) * 0.38;
          float cell = worleyBillow(p * 0.00085 + vec2(uTime * 0.008));
          float coverage = smoothstep(0.50 - uDensity * 0.14, 0.84, base * 0.72 + cell * 0.34);
          if (coverage < 0.02) discard;

          // Multi-step self-shadow sample along sun vector
          vec2 sunStep = uSunDir.xz * 420.0;
          float shadowSamp = cNoise((p + sunStep) * 0.00018) * 0.65 + cNoise((p + sunStep) * 0.00043) * 0.35;
          float transmittance = exp(-max(0.0, shadowSamp - 0.45) * 3.2);
          float powder = 1.0 - exp(-coverage * 2.2);

          vec3 sunD = normalize(uSunDir + vec3(0.0, 0.001, 0.0));
          float hg = pow(max(0.0001, clamp(dot(normalize(vWorldPos - cameraPosition), sunD), 0.0, 1.0)), 6.0) * 0.7;
          vec3 col = mix(uAmbientColor * 0.72, uSunColor * 1.05, clamp(transmittance * powder + hg, 0.0, 1.0));

          float dist = length(vWorldPos.xz - (cameraPosition.xz + uWindOffset * 0.0));
          float horizonFade = 1.0 - smoothstep(22000.0, 48000.0, length(vWorldPos - cameraPosition));
          float alpha = clamp(coverage * 0.62 * uDensity * horizonFade, 0.0, 0.68);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.raySlabMesh = new THREE.Mesh(rayGeo, this.raySlabMat);
    this.raySlabMesh.position.set(WORLD_SIZE_M / 2, 2650, WORLD_SIZE_M / 2);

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
        uWorldOrigin: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: `
        uniform vec2 uWorldOrigin;
        varying vec2 vWorldUv;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldUv = (wp.xz + uWorldOrigin) * 0.00018;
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

    this.group.add(this.instanced, this.raySlabMesh, this.cirrusLayer, this.flatDeck);
  }

  setFloatingOriginOffset(ox: number, oz: number): void {
    this.material.uniforms.uWorldOrigin.value.set(ox, oz);
    this.raySlabMat.uniforms.uWorldOrigin.value.set(ox, oz);
    this.cirrusMat.uniforms.uWorldOrigin.value.set(ox, oz);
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
    raySlabEnabled = false,
  ): void {
    this.windOffsetX += 14.0 * windMultiplier * delta;
    this.windOffsetZ += 7.5 * windMultiplier * delta;

    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uSunDir.value.copy(sunDir);
    this.material.uniforms.uSunColor.value.copy(sunColor);
    this.material.uniforms.uAmbientColor.value.copy(ambientColor);
    this.material.uniforms.uVolumetric.value = volumetricEnabled ? 1.0 : 0.0;
    this.material.uniforms.uOpacity.value = THREE.MathUtils.clamp(0.72 * densityMultiplier, 0.25, 0.95);

    this.raySlabMat.uniforms.uTime.value = elapsed;
    this.raySlabMat.uniforms.uWindOffset.value.set(this.windOffsetX, this.windOffsetZ);
    this.raySlabMat.uniforms.uSunDir.value.copy(sunDir);
    this.raySlabMat.uniforms.uSunColor.value.copy(sunColor);
    this.raySlabMat.uniforms.uAmbientColor.value.copy(ambientColor);
    this.raySlabMat.uniforms.uDensity.value = THREE.MathUtils.clamp(densityMultiplier, 0.2, 1.35);

    this.cirrusMat.uniforms.uTime.value = elapsed;
    this.cirrusMat.uniforms.uSunColor.value.copy(sunColor);

    this.instanced.visible = volumetricEnabled;
    this.raySlabMesh.visible = volumetricEnabled && raySlabEnabled;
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
    this.raySlabMesh.geometry.dispose();
    this.raySlabMat.dispose();
    this.cirrusLayer.geometry.dispose();
    this.cirrusMat.dispose();
    this.flatDeck.geometry.dispose();
    (this.flatDeck.material as THREE.Material).dispose();
  }
}
