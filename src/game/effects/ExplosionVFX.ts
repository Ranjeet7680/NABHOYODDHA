import * as THREE from 'three';

interface ActiveExplosion {
  active: boolean;
  age: number;
  duration: number;
  pos: THREE.Vector3;
  scale: number;
}

interface DebrisPiece {
  active: boolean;
  age: number;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
}

interface SmokePuff {
  active: boolean;
  age: number;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  isSpark: boolean;
}

const MAX_EXPLOSIONS = 12;
const MAX_DEBRIS = 96;
const MAX_SMOKE = 96;

/**
 * 6-layer AAA pooled explosion system:
 * 1. Initial warm flash + dynamic PointLight
 * 2. Expanding turbulent fireball shader
 * 3. Shockwave distortion ring
 * 4. Rotating gravity-driven mechanical debris
 * 5. Rising wind-driven smoke plumes
 * 6. Lingering embers & electrical sparks
 */
export class ExplosionVFX {
  readonly group = new THREE.Group();
  private readonly flashLight: THREE.PointLight;
  private readonly fireballInst: THREE.InstancedMesh;
  private readonly fireballMat: THREE.ShaderMaterial;
  private readonly ringInst: THREE.InstancedMesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly debrisInst: THREE.InstancedMesh;
  private readonly smokeInst: THREE.InstancedMesh;

  private readonly explosions: ActiveExplosion[] = [];
  private readonly debris: DebrisPiece[] = [];
  private readonly smoke: SmokePuff[] = [];
  private readonly dummy = new THREE.Object3D();

  private expCursor = 0;
  private debCursor = 0;
  private smkCursor = 0;
  private lightTimer = 0;

  constructor() {
    this.flashLight = new THREE.PointLight(0xffa94d, 0, 1200, 1.5);
    this.group.add(this.flashLight);

    const fbGeo = new THREE.SphereGeometry(1, 18, 14);
    this.fireballMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          #ifdef USE_INSTANCING
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
            mat3 nMat = mat3(modelMatrix * instanceMatrix);
          #else
            vec4 wp = modelMatrix * vec4(position, 1.0);
            mat3 nMat = mat3(modelMatrix);
          #endif
          vNorm = normalize(nMat * normal);
          vView = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vLocal;
        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1) * 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        void main() {
          float ndv = clamp(dot(normalize(vNorm), normalize(vView)), 0.0, 1.0);
          float turb = hash(floor(vLocal * 4.5 + vec3(uTime * 4.0)));
          float core = pow(ndv, 2.2) * (0.75 + 0.25 * turb);
          vec3 col = mix(vec3(0.95, 0.28, 0.04), vec3(1.0, 0.94, 0.72), core);
          float alpha = pow(ndv, 1.6) * 0.86;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col * 1.4, alpha);
        }
      `,
    });
    this.fireballInst = new THREE.InstancedMesh(fbGeo, this.fireballMat, MAX_EXPLOSIONS);
    this.fireballInst.frustumCulled = false;

    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd180,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ringInst = new THREE.InstancedMesh(ringGeo, this.ringMat, MAX_EXPLOSIONS);
    this.ringInst.frustumCulled = false;

    const debGeo = new THREE.BoxGeometry(1.6, 0.45, 2.2);
    const debMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.4 });
    this.debrisInst = new THREE.InstancedMesh(debGeo, debMat, MAX_DEBRIS);
    this.debrisInst.frustumCulled = false;

    const smkGeo = new THREE.SphereGeometry(1, 12, 10);
    const smkMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vColor;
        void main() {
          #ifdef USE_INSTANCING
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
            mat3 nMat = mat3(modelMatrix * instanceMatrix);
          #else
            vec4 wp = modelMatrix * vec4(position, 1.0);
            mat3 nMat = mat3(modelMatrix);
          #endif
          vNorm = normalize(nMat * normal);
          vView = normalize(cameraPosition - wp.xyz);
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(0.22, 0.24, 0.28);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vColor;
        void main() {
          float ndv = clamp(dot(normalize(vNorm), normalize(vView)), 0.0, 1.0);
          float alpha = pow(ndv, 2.4) * 0.42;
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
    });
    this.smokeInst = new THREE.InstancedMesh(smkGeo, smkMat, MAX_SMOKE);
    this.smokeInst.frustumCulled = false;

    for (let i = 0; i < MAX_EXPLOSIONS; i += 1) {
      this.explosions.push({ active: false, age: 0, duration: 1.4, pos: new THREE.Vector3(), scale: 20 });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.fireballInst.setMatrixAt(i, this.dummy.matrix);
      this.ringInst.setMatrixAt(i, this.dummy.matrix);
    }
    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      this.debris.push({
        active: false,
        age: 0,
        life: 2.4,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        scale: 1,
      });
      this.debrisInst.setMatrixAt(i, this.dummy.matrix);
    }
    for (let i = 0; i < MAX_SMOKE; i += 1) {
      this.smoke.push({
        active: false,
        age: 0,
        life: 3.2,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 8,
        isSpark: false,
      });
      this.smokeInst.setMatrixAt(i, this.dummy.matrix);
      this.smokeInst.setColorAt(i, new THREE.Color(0x282d36));
    }

    this.group.add(this.fireballInst, this.ringInst, this.debrisInst, this.smokeInst);
  }

  trigger(pos: THREE.Vector3, scale = 32, reducedFlash = false): void {
    const exp = this.explosions[this.expCursor];
    this.expCursor = (this.expCursor + 1) % MAX_EXPLOSIONS;
    exp.active = true;
    exp.age = 0;
    exp.duration = 1.45;
    exp.pos.copy(pos);
    exp.scale = scale;

    if (!reducedFlash) {
      this.flashLight.position.copy(pos);
      this.flashLight.intensity = 6.5;
      this.lightTimer = 0.28;
    }

    for (let i = 0; i < 10; i += 1) {
      const d = this.debris[this.debCursor];
      this.debCursor = (this.debCursor + 1) % MAX_DEBRIS;
      d.active = true;
      d.age = 0;
      d.life = 2.2 + Math.random() * 1.4;
      d.pos.copy(pos);
      d.vel.set(
        (Math.random() - 0.5) * scale * 2.2,
        scale * (0.6 + Math.random() * 1.4),
        (Math.random() - 0.5) * scale * 2.2,
      );
      d.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      d.rotVel.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
      d.scale = 0.7 + Math.random() * 1.3;
    }

    const colSmoke = new THREE.Color(0x282c34);
    const colEmber = new THREE.Color(0xff7b29);
    for (let i = 0; i < 10; i += 1) {
      const s = this.smoke[this.smkCursor];
      this.smkCursor = (this.smkCursor + 1) % MAX_SMOKE;
      s.active = true;
      s.age = 0;
      s.isSpark = i >= 7;
      s.life = s.isSpark ? 1.6 : 3.4 + Math.random() * 1.2;
      s.pos.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * scale * 0.5, 0, (Math.random() - 0.5) * scale * 0.5));
      s.vel.set((Math.random() - 0.5) * 14 + 6, 12 + Math.random() * 18, (Math.random() - 0.5) * 14);
      s.scale = s.isSpark ? 2.2 : scale * (0.35 + Math.random() * 0.35);
      this.smokeInst.setColorAt(this.smkCursor === 0 ? MAX_SMOKE - 1 : this.smkCursor - 1, s.isSpark ? colEmber : colSmoke);
    }
    if (this.smokeInst.instanceColor) this.smokeInst.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    this.fireballMat.uniforms.uTime.value += dt;
    if (this.lightTimer > 0) {
      this.lightTimer -= dt;
      this.flashLight.intensity = Math.max(0, (this.lightTimer / 0.28) * 6.5);
    }

    for (let i = 0; i < MAX_EXPLOSIONS; i += 1) {
      const e = this.explosions[i];
      if (!e.active) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.fireballInst.setMatrixAt(i, this.dummy.matrix);
        this.ringInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      e.age += dt;
      if (e.age >= e.duration) {
        e.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.fireballInst.setMatrixAt(i, this.dummy.matrix);
        this.ringInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const t = e.age / e.duration;
      const fbScale = e.scale * Math.sin(Math.min(1, t * 1.4) * Math.PI) * (1 - t * 0.35);
      this.dummy.position.copy(e.pos);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(Math.max(0.01, fbScale));
      this.dummy.updateMatrix();
      this.fireballInst.setMatrixAt(i, this.dummy.matrix);

      const ringScale = e.scale * (0.6 + t * 3.8);
      this.dummy.scale.set(ringScale, 1, ringScale);
      this.dummy.updateMatrix();
      this.ringInst.setMatrixAt(i, this.dummy.matrix);
    }

    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      const d = this.debris[i];
      if (!d.active) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.debrisInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.debrisInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      d.vel.y -= 22 * dt;
      d.pos.addScaledVector(d.vel, dt);
      d.rot.x += d.rotVel.x * dt;
      d.rot.y += d.rotVel.y * dt;
      d.rot.z += d.rotVel.z * dt;
      const fade = 1 - d.age / d.life;
      this.dummy.position.copy(d.pos);
      this.dummy.rotation.copy(d.rot);
      this.dummy.scale.setScalar(d.scale * fade);
      this.dummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, this.dummy.matrix);
    }

    for (let i = 0; i < MAX_SMOKE; i += 1) {
      const s = this.smoke[i];
      if (!s.active) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.smokeInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.smokeInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const t = s.age / s.life;
      s.pos.addScaledVector(s.vel, dt);
      const curScale = s.isSpark ? s.scale * (1 - t) : s.scale * (0.65 + t * 1.6) * (1 - t * 0.45);
      this.dummy.position.copy(s.pos);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(Math.max(0.01, curScale));
      this.dummy.updateMatrix();
      this.smokeInst.setMatrixAt(i, this.dummy.matrix);
    }

    this.fireballInst.instanceMatrix.needsUpdate = true;
    this.ringInst.instanceMatrix.needsUpdate = true;
    this.debrisInst.instanceMatrix.needsUpdate = true;
    this.smokeInst.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.fireballInst.geometry.dispose();
    this.fireballMat.dispose();
    this.ringInst.geometry.dispose();
    this.ringMat.dispose();
    this.debrisInst.geometry.dispose();
    (this.debrisInst.material as THREE.Material).dispose();
    this.smokeInst.geometry.dispose();
    (this.smokeInst.material as THREE.Material).dispose();
  }
}
