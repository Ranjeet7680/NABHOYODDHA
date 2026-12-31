import * as THREE from 'three';
import { WAYPOINT_BY_ID } from '../data/worldData';

export interface ShieldCrystalTarget {
  id: string;
  mesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  worldPos: THREE.Vector3;
  hp: number;
  maxHp: number;
  destroyed: boolean;
}

export interface VortexDroneTarget {
  id: string;
  mesh: THREE.Group;
  worldPos: THREE.Vector3;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  orbitAngle: number;
  orbitRadius: number;
  orbitHeight: number;
}

/**
 * Kaalgarh Island — Black Vortex automated volcanic fortress (Waypoint 38).
 * Features dark basalt spires, robotic hangars, power conduits, animated energy barrier,
 * 3 floating Energy Shield Crystals, and the central Black Vortex Reactor Core.
 */
export class KaalgarhFortress {
  readonly group = new THREE.Group();
  readonly origin = new THREE.Vector3();
  readonly crystals: ShieldCrystalTarget[] = [];
  readonly drones: VortexDroneTarget[] = [];
  readonly coreMesh: THREE.Mesh;
  readonly coreShield: THREE.Mesh;
  readonly coreWorldPos = new THREE.Vector3();

  coreHp = 100;
  coreDestroyed = false;
  shieldActive = true;

  private readonly rotatingRings: THREE.Mesh[] = [];
  private readonly conduitMat: THREE.MeshStandardMaterial;
  private readonly barrierMat: THREE.MeshBasicMaterial;
  private readonly coreMat: THREE.MeshStandardMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    const wp = WAYPOINT_BY_ID['38'];
    this.origin.set(wp.x, 0, wp.z);
    this.group.position.copy(this.origin);

    const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const addMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const basaltMat = addMat(new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.9, metalness: 0.1 }));
    const metalMat = addMat(new THREE.MeshStandardMaterial({ color: 0x121822, roughness: 0.42, metalness: 0.78 }));
    this.conduitMat = addMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b0a0a,
        emissive: 0xff2a2a,
        emissiveIntensity: 2.2,
        roughness: 0.3,
      }),
    );

    // Volcanic island landmass & coastal cliffs
    const islandGeo = addGeo(new THREE.ConeGeometry(920, 165, 16));
    const island = new THREE.Mesh(islandGeo, basaltMat);
    island.position.y = 78;
    this.group.add(island);

    // Citadel fortress ring & perimeter spires
    const basePlatform = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(360, 440, 46, 12)), metalMat);
    basePlatform.position.y = 148;
    this.group.add(basePlatform);

    const spireGeo = addGeo(new THREE.BoxGeometry(56, 210, 56));
    const hangarGeo = addGeo(new THREE.BoxGeometry(110, 48, 84));
    const conduitGeo = addGeo(new THREE.BoxGeometry(12, 8, 320));
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI * 2) / 6;
      const sx = Math.cos(a) * 280;
      const sz = Math.sin(a) * 280;
      const spire = new THREE.Mesh(spireGeo, metalMat);
      spire.position.set(sx, 220, sz);
      spire.rotation.y = -a;
      this.group.add(spire);

      const conduit = new THREE.Mesh(conduitGeo, this.conduitMat);
      conduit.position.set(Math.cos(a) * 145, 174, Math.sin(a) * 145);
      conduit.rotation.y = -a + Math.PI / 2;
      this.group.add(conduit);

      if (i % 2 === 0) {
        const hangar = new THREE.Mesh(hangarGeo, metalMat);
        hangar.position.set(Math.cos(a + 0.5) * 340, 170, Math.sin(a + 0.5) * 340);
        hangar.rotation.y = -(a + 0.5);
        this.group.add(hangar);
      }
    }

    // Rotating turbine/radar rings around core
    const ringGeo = addGeo(new THREE.TorusGeometry(92, 6, 8, 28));
    for (let r = 0; r < 2; r += 1) {
      const ring = new THREE.Mesh(ringGeo, metalMat);
      ring.position.y = 265;
      ring.rotation.x = r === 0 ? 0.5 : -0.5;
      this.group.add(ring);
      this.rotatingRings.push(ring);
    }

    // Central Black Vortex Reactor Core
    this.coreMat = addMat(
      new THREE.MeshStandardMaterial({
        color: 0x450a0a,
        emissive: 0xff3b1f,
        emissiveIntensity: 3.0,
        metalness: 0.7,
        roughness: 0.2,
      }),
    );
    this.coreMesh = new THREE.Mesh(addGeo(new THREE.OctahedronGeometry(46, 1)), this.coreMat);
    this.coreMesh.position.set(0, 265, 0);
    this.coreWorldPos.set(this.origin.x, 265, this.origin.z);
    this.group.add(this.coreMesh);

    this.barrierMat = addMat(
      new THREE.MeshBasicMaterial({
        color: 0xff3333,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
      }),
    );
    this.coreShield = new THREE.Mesh(addGeo(new THREE.IcosahedronGeometry(118, 2)), this.barrierMat);
    this.coreShield.position.set(0, 265, 0);
    this.group.add(this.coreShield);

    // 3 Floating Energy Shield Crystals
    const crysGeo = addGeo(new THREE.OctahedronGeometry(26, 0));
    const crysMat = addMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0xff4141,
        emissiveIntensity: 2.6,
        metalness: 0.6,
        roughness: 0.2,
      }),
    );
    const crysShieldGeo = addGeo(new THREE.SphereGeometry(42, 14, 12));
    for (let c = 0; c < 3; c += 1) {
      const ang = (c * Math.PI * 2) / 3 + 0.4;
      const cx = Math.cos(ang) * 320;
      const cz = Math.sin(ang) * 320;
      const cy = 285 + c * 22;
      const mesh = new THREE.Mesh(crysGeo, crysMat);
      mesh.position.set(cx, cy, cz);
      const shieldMesh = new THREE.Mesh(crysShieldGeo, this.barrierMat);
      shieldMesh.position.set(cx, cy, cz);
      this.group.add(mesh, shieldMesh);
      this.crystals.push({
        id: `crystal-${c + 1}`,
        mesh,
        shieldMesh,
        worldPos: new THREE.Vector3(this.origin.x + cx, cy, this.origin.z + cz),
        hp: 100,
        maxHp: 100,
        destroyed: false,
      });
    }

    // 4 Automated Black Vortex Patrol Drones
    const droneBodyGeo = addGeo(new THREE.ConeGeometry(8, 26, 6));
    droneBodyGeo.rotateX(-Math.PI / 2);
    const droneWingGeo = addGeo(new THREE.BoxGeometry(28, 1.5, 7));
    const droneMat = addMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0xff4141,
        emissiveIntensity: 0.9,
        metalness: 0.75,
        roughness: 0.3,
      }),
    );
    for (let d = 0; d < 4; d += 1) {
      const dg = new THREE.Group();
      dg.add(new THREE.Mesh(droneBodyGeo, droneMat), new THREE.Mesh(droneWingGeo, droneMat));
      const orbitAngle = (d * Math.PI * 2) / 4;
      const orbitRadius = 560 + d * 80;
      const orbitHeight = 320 + d * 35;
      dg.position.set(Math.cos(orbitAngle) * orbitRadius, orbitHeight, Math.sin(orbitAngle) * orbitRadius);
      this.group.add(dg);
      this.drones.push({
        id: `bv-drone-${d + 1}`,
        mesh: dg,
        worldPos: new THREE.Vector3(
          this.origin.x + dg.position.x,
          orbitHeight,
          this.origin.z + dg.position.z,
        ),
        hp: 100,
        maxHp: 100,
        destroyed: false,
        orbitAngle,
        orbitRadius,
        orbitHeight,
      });
    }
  }

  resetMission(): void {
    this.coreHp = 100;
    this.coreDestroyed = false;
    this.shieldActive = true;
    this.coreMesh.visible = true;
    this.coreShield.visible = true;
    this.coreMat.emissiveIntensity = 3.0;
    for (const c of this.crystals) {
      c.hp = 100;
      c.destroyed = false;
      c.mesh.visible = true;
      c.shieldMesh.visible = true;
    }
    for (let i = 0; i < this.drones.length; i += 1) {
      const d = this.drones[i];
      d.hp = 100;
      d.destroyed = false;
      d.mesh.visible = true;
    }
  }

  update(dt: number, elapsed: number): void {
    for (let i = 0; i < this.rotatingRings.length; i += 1) {
      this.rotatingRings[i].rotation.y += (i === 0 ? 0.65 : -0.85) * dt;
      this.rotatingRings[i].rotation.z += 0.25 * dt;
    }

    if (!this.coreDestroyed) {
      this.coreMesh.rotation.y += 0.9 * dt;
      const pulse = 0.85 + 0.25 * Math.sin(elapsed * 4.5);
      const damageBoost = this.coreHp < 50 ? 1.5 : 1.0;
      this.coreMat.emissiveIntensity = 2.6 * pulse * damageBoost;
    }
    this.coreShield.visible = this.shieldActive && !this.coreDestroyed;
    this.coreShield.rotation.y -= 0.4 * dt;

    for (let i = 0; i < this.crystals.length; i += 1) {
      const c = this.crystals[i];
      if (c.destroyed) continue;
      c.mesh.rotation.y += 1.2 * dt;
      c.mesh.position.y = 285 + i * 22 + Math.sin(elapsed * 2.1 + i) * 8;
      c.shieldMesh.position.y = c.mesh.position.y;
      c.worldPos.set(this.origin.x + c.mesh.position.x, c.mesh.position.y, this.origin.z + c.mesh.position.z);
    }

    for (const d of this.drones) {
      if (d.destroyed) continue;
      d.orbitAngle += 0.28 * dt;
      const x = Math.cos(d.orbitAngle) * d.orbitRadius;
      const z = Math.sin(d.orbitAngle) * d.orbitRadius;
      d.mesh.position.set(x, d.orbitHeight + Math.sin(elapsed * 1.8 + d.orbitAngle) * 14, z);
      d.mesh.rotation.y = -d.orbitAngle;
      d.worldPos.set(this.origin.x + x, d.mesh.position.y, this.origin.z + z);
    }
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
