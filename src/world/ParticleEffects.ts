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

const _back = new THREE.Vector3();
const _right = new THREE.Vector3();
const _emitPos = new THREE.Vector3();
const _emitVel = new THREE.Vector3();
const _sprayPos = new THREE.Vector3();
const _sprayVel = new THREE.Vector3();
const _tmpCol = new THREE.Color();

export class ParticleEffects {
  readonly group = new THREE.Group();
  private readonly instanced: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly weatherMesh: THREE.Points;
  private readonly weatherGeo: THREE.BufferGeometry;
  private readonly weatherMat: THREE.PointsMaterial;
  private readonly weatherTex: THREE.CanvasTexture;
  private cursor = 0;
  private readonly maxParticles = 420;
  private spawnTimer = 0;

  constructor() {
    const geo = new THREE.SphereGeometry(1, 14, 10);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vColor;
        varying float vCamDist;
        void main() {
          #ifdef USE_INSTANCING
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
            mat3 nMat = mat3(modelMatrix * instanceMatrix);
          #else
            vec4 wp = modelMatrix * vec4(position, 1.0);
            mat3 nMat = mat3(modelMatrix);
          #endif
          vNorm = normalize(nMat * normal);
          vec3 vd = cameraPosition - wp.xyz;
          vCamDist = length(vd);
          vView = normalize(vd);
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(0.85, 0.90, 0.95);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vColor;
        varying float vCamDist;
        void main() {
          float ndv = clamp(dot(normalize(vNorm), normalize(vView)), 0.0, 1.0);
          float nearFade = smoothstep(3.5, 11.5, vCamDist);
          float alpha = pow(ndv, 3.0) * 0.22 * nearFade;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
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
      this.instanced.setColorAt(i, _tmpCol.setHex(0xffffff));
    }
    this.group.add(this.instanced);

    const rng = createSeededRandom(777);
    const weatherCount = 1500;
    const positions = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i += 1) {
      positions[i * 3] = (rng() - 0.5) * 340;
      positions[i * 3 + 1] = (rng() - 0.5) * 210;
      positions[i * 3 + 2] = (rng() - 0.5) * 340;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 32;
    spriteCanvas.height = 32;
    const sctx = spriteCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(16, 16, 1, 16, 16, 15);
      grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
      grad.addColorStop(0.45, 'rgba(224,242,254,0.65)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 32, 32);
    }
    this.weatherTex = new THREE.CanvasTexture(spriteCanvas);
    this.weatherMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      map: this.weatherTex,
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
    rainAmount: number,
    snowAmount: number,
    windIntensity: number,
    cameraPos: THREE.Vector3,
    particleScale = 1.0,
  ): void {
    this.instanced.visible = particlesEnabled;

    if (particlesEnabled) {
      this.spawnTimer += delta;
      const interval = 0.028 / Math.max(0.4, particleScale);
      if (this.spawnTimer >= interval) {
        this.spawnTimer = 0;
        _back.set(0, 0, 1).applyQuaternion(jetQuat);
        _right.set(1, 0, 0).applyQuaternion(jetQuat);

        // Twin exhaust smoke / contrail particles
        const isHighAlt = jetPos.y > 2350;
        for (const side of [-0.92, 0.92]) {
          _emitPos
            .copy(jetPos)
            .addScaledVector(_right, side)
            .addScaledVector(_back, 7.6);
          _emitVel.copy(_back).multiplyScalar(18 + jetSpeed * 0.1);
          this.emit(
            _emitPos,
            _emitVel,
            isHighAlt ? 1.35 : afterburner ? 0.34 : 0.48,
            afterburner ? 0.32 : isHighAlt ? 0.65 : 0.24,
            afterburner ? 0xfdba74 : isHighAlt ? 0xf1f5f9 : 0xcbd5e1,
          );
        }

        // Sea spray when skimming low over Nila Sea / East Sound
        if (terrainY <= 0 && aglM < 75) {
          _sprayPos.set(jetPos.x, 2.5, jetPos.z).addScaledVector(_back, 8);
          _sprayVel.set(_back.x * 18, 13 + (75 - aglM) * 0.38, _back.z * 18);
          this.emit(_sprayPos, _sprayVel, 0.95, 4.6, 0xe0f2fe);
        }

        // Low-altitude ground dust wake over dirt/desert terrain (not on paved Vayu Field runways)
        const onVayuRunway =
          jetPos.x >= 9800 && jetPos.x <= 12600 && Math.abs(jetPos.z - 35680) < 220;
        if (!onVayuRunway && terrainY > 0 && aglM < 32 && jetSpeed > 140) {
          _sprayPos.set(jetPos.x, terrainY + 1.4, jetPos.z).addScaledVector(_back, 16);
          _sprayVel.set(_back.x * 12, 4 + (32 - aglM) * 0.18, _back.z * 12);
          this.emit(_sprayPos, _sprayVel, 0.65, 1.35, 0xb8a586);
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
    const precipIntensity = Math.max(rainAmount, snowAmount);
    const showWeather = precipIntensity > 0.04;
    this.weatherMesh.visible = showWeather;
    if (showWeather) {
      this.weatherMesh.position.copy(cameraPos);
      const isSnow = snowAmount > rainAmount;
      this.weatherMat.color.setHex(isSnow ? 0xffffff : 0xbae6fd);
      this.weatherMat.size = isSnow ? 2.4 : 1.35;
      this.weatherMat.opacity = Math.min(0.85, precipIntensity * 0.75);

      const attr = this.weatherGeo.attributes.position as THREE.BufferAttribute;
      const fallSpeed = isSnow ? 24 : 155;
      const windX = windIntensity * 35 * delta;
      for (let i = 0; i < attr.count; i += 1) {
        let x = attr.getX(i) + windX;
        let y = attr.getY(i) - fallSpeed * delta;
        if (y < -105) y += 210;
        if (x > 170) x -= 340;
        attr.setX(i, x);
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
    this.weatherTex.dispose();
  }
}
