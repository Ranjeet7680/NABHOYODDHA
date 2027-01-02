import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD_ROADS, type RoadSegmentDef } from '../data/worldData';
import { getRoadAsphaltPbrSet } from './PbrTextureLibrary';
import { sampleTerrainHeight } from './TerrainHeight';

interface MovingAgent {
  points: [number, number][];
  progress: number;
  speed: number;
  kind: 'vehicle' | 'train' | 'ship';
  color: THREE.Color;
}

/**
 * Renders connected highways, mountain roads, and railway tracks from WORLD_ROADS
 * plus lightweight GPU-instanced animated cars, trucks, trains, and civilian ships.
 */
export class TransportNetwork {
  readonly group = new THREE.Group();
  readonly activeShips: { x: number; z: number; yaw: number; speed: number }[] = [];
  private readonly roadMesh: THREE.InstancedMesh;
  private readonly vehicleMesh: THREE.InstancedMesh;
  private readonly shipMesh: THREE.InstancedMesh;
  private readonly roadMat: THREE.MeshStandardMaterial;
  private readonly vehicleMat: THREE.MeshStandardMaterial;
  private readonly shipMat: THREE.MeshStandardMaterial;
  private readonly agents: MovingAgent[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor() {
    const roadSegments: {
      x: number;
      y: number;
      z: number;
      len: number;
      width: number;
      yaw: number;
      pitch: number;
      color: THREE.Color;
    }[] = [];

    for (const net of WORLD_ROADS) {
      const width = net.kind === 'highway' ? 38 : net.kind === 'railway' ? 20 : 26;
      const color = new THREE.Color(
        net.kind === 'railway' ? '#475569' : net.kind === 'mountain' ? '#52525b' : '#27272a',
      );
      for (let i = 0; i < net.points.length - 1; i += 1) {
        const [ax, az] = net.points[i];
        const [bx, bz] = net.points[i + 1];
        const totalDist = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(4, Math.ceil(totalDist / 450));
        for (let s = 0; s < steps; s += 1) {
          const t0 = s / steps;
          const t1 = (s + 1) / steps;
          const x0 = ax + (bx - ax) * t0;
          const z0 = az + (bz - az) * t0;
          const x1 = ax + (bx - ax) * t1;
          const z1 = az + (bz - az) * t1;
          const h0 = sampleTerrainHeight(x0, z0, true);
          const h1 = sampleTerrainHeight(x1, z1, true);
          const mx = (x0 + x1) * 0.5;
          const mz = (z0 + z1) * 0.5;
          const hm = sampleTerrainHeight(mx, mz, true);
          // Skip segments that cut across open ocean bay or conflict directly with airport runways
          if (Math.min(h0, h1, hm) < -2.5) continue;
          if (Math.hypot(mx - 11200, mz - 35680) < 1150) continue; // Keep Vayu Field runways clear
          const y0 = Math.max(2.0, h0) + 1.1;
          const y1 = Math.max(2.0, h1) + 1.1;
          const my = (y0 + y1) * 0.5;
          const dx = x1 - x0;
          const dz = z1 - z0;
          const horiz = Math.hypot(dx, dz) || 1;
          roadSegments.push({
            x: mx,
            y: my,
            z: mz,
            len: Math.hypot(dx, y1 - y0, dz) + 6,
            width,
            yaw: Math.atan2(dx, dz),
            pitch: -Math.atan2(y1 - y0, horiz),
            color,
          });
        }
      }
    }

    const roadPbr = getRoadAsphaltPbrSet(8);
    this.roadMat = new THREE.MeshStandardMaterial({
      map: roadPbr.map,
      normalMap: roadPbr.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: roadPbr.roughnessMap,
      roughness: 0.88,
      metalness: 0.08,
    });
    const roadGeo = new THREE.BoxGeometry(1, 2, 1);
    this.roadMesh = new THREE.InstancedMesh(roadGeo, this.roadMat, Math.max(1, roadSegments.length));
    this.roadMesh.receiveShadow = true;
    this.roadMesh.frustumCulled = true;

    roadSegments.forEach((seg, i) => {
      this.dummy.position.set(seg.x, seg.y, seg.z);
      this.dummy.rotation.set(seg.pitch, seg.yaw, 0, 'YXZ');
      this.dummy.scale.set(seg.width, 1, seg.len);
      this.dummy.updateMatrix();
      this.roadMesh.setMatrixAt(i, this.dummy.matrix);
      this.roadMesh.setColorAt(i, seg.color);
    });
    this.roadMesh.instanceMatrix.needsUpdate = true;
    if (this.roadMesh.instanceColor) this.roadMesh.instanceColor.needsUpdate = true;

    // Seed animated cars, trucks & trains along WORLD_ROADS
    WORLD_ROADS.forEach((net: RoadSegmentDef, idx) => {
      const count = net.kind === 'railway' ? 3 : 8;
      for (let i = 0; i < count; i += 1) {
        this.agents.push({
          points: net.points,
          progress: (i / count + idx * 0.13) % 1,
          speed: net.kind === 'railway' ? 0.0045 : 0.003 + (i % 3) * 0.0008,
          kind: net.kind === 'railway' ? 'train' : 'vehicle',
          color: new THREE.Color(
            net.kind === 'railway'
              ? '#f59e0b'
              : i % 3 === 0
                ? '#e2e8f0'
                : i % 3 === 1
                  ? '#38bdf8'
                  : '#fb7185',
          ),
        });
      }
    });

    // Seed civilian ships in Varna Bay, Nava Bandar & Tara Dweep sea lanes
    const seaLanes: [number, number][][] = [
      [[35000, 32000], [38500, 27600], [45000, 23500], [52000, 28000]],
      [[31000, 40500], [39500, 39500], [48000, 38000], [58000, 39500]],
    ];
    seaLanes.forEach((lane, lIdx) => {
      for (let i = 0; i < 4; i += 1) {
        this.agents.push({
          points: lane,
          progress: (i / 4 + lIdx * 0.2) % 1,
          speed: 0.0014,
          kind: 'ship',
          color: new THREE.Color(i % 2 === 0 ? '#f8fafc' : '#cbd5e1'),
        });
      }
    });

    const vehicles = this.agents.filter((a) => a.kind !== 'ship');
    const ships = this.agents.filter((a) => a.kind === 'ship');

    this.vehicleMat = new THREE.MeshStandardMaterial({
      roughness: 0.45,
      metalness: 0.4,
      emissive: new THREE.Color('#fde68a'),
      emissiveIntensity: 0.25,
    });
    this.shipMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 });

    // Sculpted 3D Vehicle geometry (chassis + tapered greenhouse cabin + wheel fenders)
    const vHull = new THREE.BoxGeometry(1.0, 0.44, 1.0);
    vHull.translate(0, -0.1, 0);
    const vCabin = new THREE.BoxGeometry(0.84, 0.36, 0.52);
    vCabin.translate(0, 0.28, -0.04);
    const vHood = new THREE.BoxGeometry(0.92, 0.18, 0.28);
    vHood.translate(0, 0.12, 0.32);
    const vehicleGeo = mergeGeometries([vHull, vCabin, vHood]) ?? new THREE.BoxGeometry(1, 1, 1);
    vHull.dispose();
    vCabin.dispose();
    vHood.dispose();

    this.vehicleMesh = new THREE.InstancedMesh(
      vehicleGeo,
      this.vehicleMat,
      Math.max(1, vehicles.length),
    );
    this.shipMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      this.shipMat,
      Math.max(1, ships.length),
    );
    this.vehicleMesh.frustumCulled = false;
    this.shipMesh.frustumCulled = false;

    this.group.add(this.roadMesh, this.vehicleMesh, this.shipMesh);
  }

  private samplePolyline(points: [number, number][], t: number): { x: number; z: number; yaw: number } {
    const segCount = points.length - 1;
    const scaled = Math.max(0, Math.min(segCount - 0.0001, t * segCount));
    const idx = Math.floor(scaled);
    const frac = scaled - idx;
    const [ax, az] = points[idx];
    const [bx, bz] = points[idx + 1];
    return {
      x: ax + (bx - ax) * frac,
      z: az + (bz - az) * frac,
      yaw: Math.atan2(bx - ax, bz - az),
    };
  }

  update(dt: number, visible: boolean, isNight: boolean): void {
    this.group.visible = visible;
    if (!visible) return;
    this.vehicleMat.emissiveIntensity = isNight ? 0.9 : 0.18;

    let vIdx = 0;
    let sIdx = 0;
    this.activeShips.length = 0;
    for (const agent of this.agents) {
      agent.progress = (agent.progress + agent.speed * dt) % 1;
      const pos = this.samplePolyline(agent.points, agent.progress);
      if (agent.kind === 'ship') {
        this.dummy.position.set(pos.x, 4, pos.z);
        this.dummy.rotation.set(0, pos.yaw, 0);
        this.dummy.scale.set(22, 12, 95);
        this.dummy.updateMatrix();
        this.shipMesh.setMatrixAt(sIdx, this.dummy.matrix);
        this.shipMesh.setColorAt(sIdx, agent.color);
        if (this.activeShips.length < 8) {
          this.activeShips.push({ x: pos.x, z: pos.z, yaw: pos.yaw, speed: agent.speed });
        }
        sIdx += 1;
      } else {
        const y = Math.max(3, sampleTerrainHeight(pos.x, pos.z, true)) + 4.5;
        this.dummy.position.set(pos.x, y, pos.z);
        this.dummy.rotation.set(0, pos.yaw, 0);
        if (agent.kind === 'train') {
          this.dummy.scale.set(11, 8, 90);
        } else {
          this.dummy.scale.set(7, 5, 16);
        }
        this.dummy.updateMatrix();
        this.vehicleMesh.setMatrixAt(vIdx, this.dummy.matrix);
        this.vehicleMesh.setColorAt(vIdx, agent.color);
        vIdx += 1;
      }
    }
    this.vehicleMesh.instanceMatrix.needsUpdate = true;
    this.shipMesh.instanceMatrix.needsUpdate = true;
    if (this.vehicleMesh.instanceColor) this.vehicleMesh.instanceColor.needsUpdate = true;
    if (this.shipMesh.instanceColor) this.shipMesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.roadMesh.geometry.dispose();
    this.vehicleMesh.geometry.dispose();
    this.shipMesh.geometry.dispose();
    this.roadMat.dispose();
    this.vehicleMat.dispose();
    this.shipMat.dispose();
  }
}
