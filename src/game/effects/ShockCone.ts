import * as THREE from 'three';

/**
 * Temporary Prandtl-Glauert transonic condensation cone + pressure-wave halo
 * displayed briefly when crossing Mach 0.96 - 1.05.
 */
export class ShockCone {
  readonly group = new THREE.Group();
  private readonly coneMesh: THREE.Mesh;
  private readonly ringMesh: THREE.Mesh;
  private readonly coneMat: THREE.ShaderMaterial;
  private readonly ringMat: THREE.ShaderMaterial;

  constructor() {
    const coneGeo = new THREE.ConeGeometry(4.8, 7.2, 32, 8, true);
    coneGeo.rotateX(Math.PI / 2);

    this.coneMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
        }

        void main() {
          float band = smoothstep(0.03, 0.28, vUv.y) * (1.0 - smoothstep(0.42, 0.96, vUv.y));
          float wisp = noise(vec2(vUv.x * 18.0 + uTime * 3.8, vUv.y * 10.0 + uTime * 12.0));
          float alpha = band * (0.52 + 0.48 * wisp) * uIntensity * 0.72;
          gl_FragColor = vec4(vec3(0.95, 0.98, 1.0), clamp(alpha, 0.0, 0.80));
        }
      `,
    });

    this.coneMesh = new THREE.Mesh(coneGeo, this.coneMat);
    this.coneMesh.position.set(0, 0.08, 1.8);
    this.coneMesh.userData.noMotionMask = true;

    const ringGeo = new THREE.RingGeometry(4.4, 6.8, 40);
    this.ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uIntensity: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float rim = smoothstep(0.55, 0.78, d) * (1.0 - smoothstep(0.78, 1.0, d));
          gl_FragColor = vec4(vec3(0.82, 0.94, 1.0), rim * uIntensity * 0.34);
        }
      `,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, this.ringMat);
    this.ringMesh.position.set(0, 0.08, 2.2);
    this.ringMesh.userData.noMotionMask = true;

    this.group.add(this.coneMesh, this.ringMesh);
    this.group.visible = false;
  }

  update(elapsed: number, intensity: number): void {
    const visible = intensity > 0.02;
    this.group.visible = visible;
    if (!visible) return;
    this.coneMat.uniforms.uTime.value = elapsed;
    this.coneMat.uniforms.uIntensity.value = intensity;
    this.ringMat.uniforms.uIntensity.value = intensity;
    const pulseScale = 0.85 + intensity * 0.35;
    this.group.scale.set(pulseScale, pulseScale, 1);
  }

  dispose(): void {
    this.coneMesh.geometry.dispose();
    this.coneMat.dispose();
    this.ringMesh.geometry.dispose();
    this.ringMat.dispose();
  }
}
