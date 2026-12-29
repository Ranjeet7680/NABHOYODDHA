import * as THREE from 'three';

const TRAIL_POINTS = 32;

/**
 * World-space wingtip vortex ribbon trails that follow the aircraft's actual
 * 3D trajectory rather than staying rigidly attached to the wings.
 */
export class WingVapor {
  readonly group = new THREE.Group();
  private readonly leftMesh: THREE.Mesh;
  private readonly rightMesh: THREE.Mesh;
  private readonly leftGeo: THREE.BufferGeometry;
  private readonly rightGeo: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly leftHistory: THREE.Vector3[] = [];
  private readonly rightHistory: THREE.Vector3[] = [];
  private readonly leftRightVecs: THREE.Vector3[] = [];
  private readonly rightRightVecs: THREE.Vector3[] = [];
  private sampleTimer = 0;
  private initialized = false;
  private currentIntensity = 0;

  constructor() {
    for (let i = 0; i < TRAIL_POINTS; i += 1) {
      this.leftHistory.push(new THREE.Vector3());
      this.rightHistory.push(new THREE.Vector3());
      this.leftRightVecs.push(new THREE.Vector3(1, 0, 0));
      this.rightRightVecs.push(new THREE.Vector3(1, 0, 0));
    }

    const createRibbonGeo = () => {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(TRAIL_POINTS * 2 * 3);
      const uvs = new Float32Array(TRAIL_POINTS * 2 * 2);
      const indices: number[] = [];

      for (let i = 0; i < TRAIL_POINTS; i += 1) {
        const u = i / (TRAIL_POINTS - 1);
        uvs[i * 4 + 0] = 0;
        uvs[i * 4 + 1] = u;
        uvs[i * 4 + 2] = 1;
        uvs[i * 4 + 3] = u;
        if (i < TRAIL_POINTS - 1) {
          const a = i * 2;
          const b = i * 2 + 1;
          const c = (i + 1) * 2;
          const d = (i + 1) * 2 + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      const posAttr = new THREE.BufferAttribute(positions, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', posAttr);
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      return geo;
    };

    this.leftGeo = createRibbonGeo();
    this.rightGeo = createRibbonGeo();

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uIntensity: { value: 0 },
        uColor: { value: new THREE.Color(0xeef6ff) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float crossFade = sin(vUv.x * 3.14159);
          float tailFade = smoothstep(0.0, 0.06, vUv.y) * pow(max(0.0001, 1.0 - vUv.y), 1.25);
          float alpha = crossFade * tailFade * uIntensity * 0.76;
          gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.82));
        }
      `,
    });

    this.leftMesh = new THREE.Mesh(this.leftGeo, this.material);
    this.rightMesh = new THREE.Mesh(this.rightGeo, this.material);
    this.leftMesh.frustumCulled = false;
    this.rightMesh.frustumCulled = false;
    this.group.add(this.leftMesh, this.rightMesh);
  }

  reset(leftTipWorld: THREE.Vector3, rightTipWorld: THREE.Vector3, rightAxis: THREE.Vector3): void {
    for (let i = 0; i < TRAIL_POINTS; i += 1) {
      this.leftHistory[i].copy(leftTipWorld);
      this.rightHistory[i].copy(rightTipWorld);
      this.leftRightVecs[i].copy(rightAxis);
      this.rightRightVecs[i].copy(rightAxis);
    }
    this.initialized = true;
    this.updateGeometry();
  }

  private updateGeometry(): void {
    const updateSide = (
      geo: THREE.BufferGeometry,
      pts: THREE.Vector3[],
      axes: THREE.Vector3[],
    ) => {
      const attr = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < TRAIL_POINTS; i += 1) {
        const t = i / (TRAIL_POINTS - 1);
        const halfW = (0.18 + t * 0.62) * (0.6 + 0.5 * this.currentIntensity);
        const p = pts[i];
        const r = axes[i];
        attr.setXYZ(i * 2, p.x - r.x * halfW, p.y - r.y * halfW, p.z - r.z * halfW);
        attr.setXYZ(i * 2 + 1, p.x + r.x * halfW, p.y + r.y * halfW, p.z + r.z * halfW);
      }
      attr.needsUpdate = true;
    };

    updateSide(this.leftGeo, this.leftHistory, this.leftRightVecs);
    updateSide(this.rightGeo, this.rightHistory, this.rightRightVecs);
  }

  update(
    dt: number,
    leftTipWorld: THREE.Vector3,
    rightTipWorld: THREE.Vector3,
    rightAxis: THREE.Vector3,
    speedMs: number,
    gLoad: number,
    aoaDeg: number,
    humidity: number,
    enabled: boolean,
  ): void {
    if (!enabled) {
      this.group.visible = false;
      return;
    }

    if (!this.initialized) {
      this.reset(leftTipWorld, rightTipWorld, rightAxis);
    }

    // Condensation intensity driven by G-load, angle of attack, speed, and humidity
    const gFactor = THREE.MathUtils.clamp((Math.abs(gLoad) - 1.4) / 2.8, 0, 1);
    const aoaFactor = THREE.MathUtils.clamp((aoaDeg - 3.5) / 10, 0, 1);
    const speedFactor = THREE.MathUtils.clamp((speedMs - 125) / 200, 0, 1);
    const target = THREE.MathUtils.clamp(
      (gFactor * 0.65 + aoaFactor * 0.35) * speedFactor * (0.7 + humidity * 0.5) + speedFactor * 0.14,
      0,
      1,
    );

    this.currentIntensity = THREE.MathUtils.lerp(
      this.currentIntensity,
      target,
      1 - Math.exp(-Math.max(0.001, dt) * 6.5),
    );
    this.material.uniforms.uIntensity.value = this.currentIntensity;
    this.group.visible = this.currentIntensity > 0.03;

    if (!this.group.visible) return;

    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.022) {
      this.sampleTimer = 0;
      for (let i = TRAIL_POINTS - 1; i > 0; i -= 1) {
        this.leftHistory[i].copy(this.leftHistory[i - 1]);
        this.rightHistory[i].copy(this.rightHistory[i - 1]);
        this.leftRightVecs[i].copy(this.leftRightVecs[i - 1]);
        this.rightRightVecs[i].copy(this.rightRightVecs[i - 1]);
      }
    }

    this.leftHistory[0].copy(leftTipWorld);
    this.rightHistory[0].copy(rightTipWorld);
    this.leftRightVecs[0].copy(rightAxis);
    this.rightRightVecs[0].copy(rightAxis);
    this.updateGeometry();
  }

  dispose(): void {
    this.leftGeo.dispose();
    this.rightGeo.dispose();
    this.material.dispose();
  }
}
