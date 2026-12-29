import * as THREE from 'three';

const STREAK_COUNT = 48;

/**
 * Peripheral world-aligned airflow streaks around the camera perimeter during
 * high-speed / afterburner / low-altitude flight. Keeps the center view clear.
 */
export class SpeedLines {
  readonly group = new THREE.Group();
  private readonly lines: THREE.LineSegments;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.LineBasicMaterial;
  private readonly seeds: { angle: number; radius: number; zOff: number; speed: number; len: number }[] = [];
  private readonly forward = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private intensity = 0;

  constructor() {
    const positions = new Float32Array(STREAK_COUNT * 2 * 3);
    this.geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', posAttr);

    this.mat = new THREE.LineBasicMaterial({
      color: 0xd8f3ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    for (let i = 0; i < STREAK_COUNT; i += 1) {
      const a = (i / STREAK_COUNT) * Math.PI * 2 + (i % 3) * 0.21;
      const r = 7.5 + ((i * 37) % 100) * 0.085; // outer perimeter ring
      const zOff = ((i * 53) % 100) * 0.32;
      this.seeds.push({
        angle: a,
        radius: r,
        zOff,
        speed: 45 + (i % 7) * 9,
        len: 2.2 + (i % 5) * 0.9,
      });
    }

    this.lines = new THREE.LineSegments(this.geo, this.mat);
    this.lines.frustumCulled = false;
    this.group.add(this.lines);
    this.group.visible = false;
  }

  update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    speedKmh: number,
    afterburnerLevel: number,
    groundProximity: number,
    enabled: boolean,
    reducedMotion: boolean,
  ): void {
    const speedTrigger = THREE.MathUtils.clamp((speedKmh - 780) / 850, 0, 1);
    const target =
      enabled && !reducedMotion
        ? THREE.MathUtils.clamp(
            speedTrigger * 0.55 + afterburnerLevel * 0.45 + groundProximity * speedTrigger * 0.25,
            0,
            1,
          )
        : 0;

    this.intensity = THREE.MathUtils.lerp(this.intensity, target, 1 - Math.exp(-Math.max(0.001, dt) * 6));
    this.group.visible = this.intensity > 0.03;
    if (!this.group.visible) return;

    this.mat.opacity = this.intensity * 0.32;

    this.forward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();

    const attr = this.geo.attributes.position as THREE.BufferAttribute;
    const speedScale = 1 + afterburnerLevel * 1.4;

    for (let i = 0; i < STREAK_COUNT; i += 1) {
      const s = this.seeds[i];
      s.zOff -= s.speed * speedScale * dt;
      if (s.zOff < -4) s.zOff += 34;

      const rx = Math.cos(s.angle) * s.radius;
      const ry = Math.sin(s.angle) * s.radius * 0.65;
      const zFront = 6 + s.zOff;
      const zBack = zFront - s.len * (1 + afterburnerLevel * 1.5);

      const bx = camera.position.x + this.right.x * rx + this.up.x * ry;
      const by = camera.position.y + this.right.y * rx + this.up.y * ry;
      const bz = camera.position.z + this.right.z * rx + this.up.z * ry;

      attr.setXYZ(
        i * 2,
        bx + this.forward.x * zFront,
        by + this.forward.y * zFront,
        bz + this.forward.z * zFront,
      );
      attr.setXYZ(
        i * 2 + 1,
        bx + this.forward.x * zBack,
        by + this.forward.y * zBack,
        bz + this.forward.z * zBack,
      );
    }
    attr.needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
