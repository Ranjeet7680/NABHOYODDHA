import * as THREE from 'three';
import { createSeededRandom } from '../utils/random';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

export class ParticleEffects {
  readonly group = new THREE.Group();
  private readonly instanced: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly weatherMesh: THREE.Points;
  private readonly weatherGeo: THREE.BufferGeometry;
  private readonly weatherMat: THREE.PointsMaterial;
  private cursor = 0;
  private readonly maxParticles = 360;
  private spawnTimer = 0;

  constructor() {
    const geo = new THREE.SphereGeometry(1, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.instanced = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.instanced.frustumCulled = false;

    for (let i = 0; i < this.maxParticles; i += 1) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(0xffffff),
      });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
      this.instanced.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.group.add(this.instanced);

    // Rain / Snow weather particle volume around camera
    const rng = createSeededRandom(777);
    const weatherCount = 1200;
    const positions = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i += 1) {
      positions[i * 3] = (rng() - 0.5) * 320;
      positions[i * 3 + 1] = (rng() - 0.5) * 200;
      positions[i * 3 + 2] = (rng() - 0.5) * 320;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.weatherMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 1.5,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.weatherMesh = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherMesh.frustumCulled = false;
    this.weatherMesh.visible = false;
    this.group.add(this.weatherMesh);
  }

  private emit(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    maxLife: number,
    size: number,
    colorHex: number,
  ): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxParticles;
    p.active = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.life = 0;
    p.maxLife = maxLife;
    p.size = size;
    p.color.setHex(colorHex);
  }

  update(
    delta: number,
    jetPos: THREE.Vector3,
    jetQuat: THREE.Quaternion,
    jetSpeed: number,
    aglM: number,
    terrainY: number,
    afterburner: boolean,
    particlesEnabled: boolean,
    weather: 'clear' | 'rain' | 'snow' | 'storm',
    cameraPos: THREE.Vector3,
  ): void {
    this.instanced.visible = particlesEnabled;

    if (particlesEnabled) {
      this.spawnTimer += delta;
      if (this.spawnTimer >= 0.032) {
        this.spawnTimer = 0;
        const back = new THREE.Vector3(0, 0, 1).applyQuaternion(jetQuat);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(jetQuat);

        // Twin exhaust trails
        for (const side of [-0.95, 0.95]) {
          const emitPos = jetPos
            .clone()
            .addScaledVector(right, side)
            .addScaledVector(back, 7.2);
          const vel = back.clone().multiplyScalar(22 + jetSpeed * 0.12);
          this.emit(
            emitPos,
            vel,
            afterburner ? 0.65 : 0.95,
            afterburner ? 1.8 : 1.15,
            afterburner ? 0xfdba74 : 0xe2e8f0,
          );
        }

        // Sea spray when skimming low over Nila Sea / East Sound
        if (terrainY <= 0 && aglM < 75) {
          const sprayPos = new THREE.Vector3(jetPos.x, 2.5, jetPos.z).addScaledVector(back, 8);
          const sprayVel = new THREE.Vector3((back.x) * 18, 12 + (75 - aglM) * 0.35, back.z * 18);
          this.emit(sprayPos, sprayVel, 0.9, 4.5, 0xe0f2fe);
        }
      }

      for (let i = 0; i < this.maxParticles; i += 1) {
        const p = this.particles[i];
        if (!p.active) {
          this.dummy.scale.setScalar(0);
          this.dummy.updateMatrix();
          this.instanced.setMatrixAt(i, this.dummy.matrix);
          continue;
        }
        p.life += delta;
        if (p.life >= p.maxLife) {
          p.active = false;
          this.dummy.scale.setScalar(0);
          this.dummy.updateMatrix();
          this.instanced.setMatrixAt(i, this.dummy.matrix);
          continue;
        }
        p.pos.addScaledVector(p.vel, delta);
        const t = p.life / p.maxLife;
        const s = p.size * (1.0 + t * 2.4) * (1.0 - t * 0.7);
        this.dummy.position.copy(p.pos);
        this.dummy.scale.setScalar(s);
        this.dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this.dummy.matrix);
        this.instanced.setColorAt(i, p.color);
      }
      this.instanced.instanceMatrix.needsUpdate = true;
      if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    }

    // Weather precipitation particles
    const showWeather = weather !== 'clear';
    this.weatherMesh.visible = showWeather;
    if (showWeather) {
      this.weatherMesh.position.copy(cameraPos);
      const isSnow = weather === 'snow';
      this.weatherMat.color.setHex(isSnow ? 0xffffff : 0xbae6fd);
      this.weatherMat.size = isSnow ? 2.4 : 1.3;
      this.weatherMat.opacity = weather === 'storm' ? 0.78 : 0.55;

      const attr = this.weatherGeo.attributes.position as THREE.BufferAttribute;
      const fallSpeed = isSnow ? 24 : 145;
      for (let i = 0; i < attr.count; i += 1) {
        let y = attr.getY(i) - fallSpeed * delta;
        if (y < -100) y += 200;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  }

  dispose(): void {
    this.instanced.geometry.dispose();
    (this.instanced.material as THREE.Material).dispose();
    this.weatherGeo.dispose();
    this.weatherMat.dispose();
  }
}
