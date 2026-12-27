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

export class VolumetricClouds {
  readonly group = new THREE.Group();
  private readonly instanced: THREE.InstancedMesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly clusters: CloudCluster[] = [];
  private readonly dummy = new THREE.Object3D();

  // Base flat deck for Low / Basic preview
  private readonly flatDeck: THREE.Mesh;

  cloudImmersion = 0; // 0..1 when jet enters a cloud (Upgrade 09)

  constructor() {
    const rng = createSeededRandom(42);
    const count = 260;

    // Soft spherical-billboarded volume puff geometry
    const geo = new THREE.IcosahedronGeometry(1, 2);
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.5, 0.4, -0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1d0) },
        uAmbientColor: { value: new THREE.Color(0x526a87) },
        uOpacity: { value: 0.82 },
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
          vNormalWorld = normalize(nMat * normal + vec3(1e-5));
          vViewDir = normalize(cameraPosition - worldPos.xyz + vec3(1e-5));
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
          vec3 N = normalize(vNormalWorld + vec3(1e-5));
          vec3 V = normalize(vViewDir + vec3(1e-5));
          float rim = abs(dot(N, V));
          float edgeSoft = pow(max(0.0001, rim), mix(0.85, 2.1, uVolumetric));

          float n1 = noise(vLocalPos * 2.1 + vec3(uTime * 0.03, 0.0, uTime * 0.015));
          float n2 = noise(vLocalPos * 4.8 - vec3(uTime * 0.05, 0.0, uTime * 0.02));
          float wisp = n1 * 0.65 + n2 * 0.35;
          float eroded = smoothstep(0.22, 0.82, wisp * 0.75 + rim * 0.55);
          float density = edgeSoft * mix(0.7, eroded, uVolumetric);

          // Forward Henyey-Greenstein silver lining toward sun
          float sunAlign = clamp(dot(-V, normalize(uSunDir + vec3(1e-5))), 0.0, 1.0);
          float silverLining = pow(max(0.0001, sunAlign), 7.0) * 0.55 * uVolumetric;

          float sunLight = clamp(dot(N, uSunDir) * 0.5 + 0.55, 0.0, 1.0);
          float heightGrad = clamp(vLocalPos.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 brightTop = mix(vec3(0.95, 0.97, 1.0), uSunColor, 0.35);
          vec3 coolBase = mix(uAmbientColor * 0.72, vec3(0.28, 0.38, 0.52), 0.5);
          vec3 litColor = mix(coolBase, brightTop, sunLight * 0.55 + heightGrad * 0.45);
          litColor += uSunColor * silverLining;

          float dist = length(cameraPosition - vWorldPos);
          float distFade = 1.0 - smoothstep(18000.0, 40000.0, dist);
          float nearFade = smoothstep(40.0, 180.0, dist);

          float alpha = clamp(density * uOpacity * distFade * (0.35 + 0.65 * nearFade), 0.0, 0.84);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(litColor, alpha);
        }
      `,
    });

    this.instanced = new THREE.InstancedMesh(geo, this.material, count);
    this.instanced.frustumCulled = false;

    for (let i = 0; i < count; i += 1) {
      const x = rng() * WORLD_SIZE_M;
      const z = rng() * WORLD_SIZE_M;
      const y = 1850 + rng() * 1450;
      const sx = 650 + rng() * 1400;
      const sy = 190 + rng() * 340;
      const sz = 600 + rng() * 1250;

      this.clusters.push({
        x,
        y,
        z,
        radius: Math.max(sx, sz) * 0.7,
        speed: 6 + rng() * 10,
      });

      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.instanced.instanceMatrix.needsUpdate = true;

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

    this.group.add(this.instanced, this.flatDeck);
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
  ): void {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uSunDir.value.copy(sunDir);
    this.material.uniforms.uSunColor.value.copy(sunColor);
    this.material.uniforms.uAmbientColor.value.copy(ambientColor);
    this.material.uniforms.uVolumetric.value = volumetricEnabled ? 1.0 : 0.0;
    this.material.uniforms.uOpacity.value = THREE.MathUtils.clamp(0.72 * densityMultiplier, 0.25, 0.95);

    this.instanced.visible = volumetricEnabled;
    this.flatDeck.visible = !volumetricEnabled;

    // Measure cloud immersion when jet flies through a cloud puff
    let immersion = 0;
    if (volumetricEnabled) {
      for (let i = 0; i < this.clusters.length; i += 1) {
        const c = this.clusters[i];
        c.x = (c.x + c.speed * delta) % WORLD_SIZE_M;
        const dx = jetPos.x - c.x;
        const dy = (jetPos.y - c.y) * 3.0;
        const dz = jetPos.z - c.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < c.radius) {
          immersion = Math.max(immersion, 1.0 - dist / c.radius);
        }
      }
    }
    this.cloudImmersion = THREE.MathUtils.lerp(this.cloudImmersion, immersion, Math.min(1, delta * 4.5));
  }

  dispose(): void {
    this.instanced.geometry.dispose();
    this.material.dispose();
    this.flatDeck.geometry.dispose();
    (this.flatDeck.material as THREE.Material).dispose();
  }
}
