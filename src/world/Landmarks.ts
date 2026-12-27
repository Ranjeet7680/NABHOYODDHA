import * as THREE from 'three';
import { WAYPOINT_BY_ID } from '../data/worldData';
import { createSeededRandom } from '../utils/random';
import { getWaypointWorldPos, sampleTerrainHeight } from './TerrainHeight';

export interface GateVisual {
  waypointId: string;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  position: THREE.Vector3;
  radius: number;
}

interface TrafficAgent {
  x: number;
  z: number;
  dir: number; // +1 or -1 along Z or X
  axis: 'x' | 'z';
  speed: number;
}

export class Landmarks {
  readonly group = new THREE.Group();
  readonly cityGroup = new THREE.Group();
  readonly bridgeGroup = new THREE.Group();
  readonly gatesGroup = new THREE.Group();
  readonly gates: GateVisual[] = [];

  private readonly cityWindowMat: THREE.MeshStandardMaterial;
  private readonly cityRoadMat: THREE.MeshStandardMaterial;
  private readonly trafficMesh: THREE.InstancedMesh;
  private readonly trafficAgents: TrafficAgent[] = [];
  private readonly dummy = new THREE.Object3D();

  private readonly waterfallMat: THREE.ShaderMaterial;
  private readonly beaconBeam: THREE.Mesh;
  private readonly stuntBoxGroup = new THREE.Group();
  private readonly formationRing: THREE.Mesh;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    this.buildVayuField();
    this.buildSetuBridge();
    const city = this.buildMayaCity();
    this.cityWindowMat = city.windowMat;
    this.cityRoadMat = city.roadMat;
    this.trafficMesh = city.traffic;

    this.waterfallMat = this.buildJalFalls();
    this.beaconBeam = this.buildDeepBeacon();
    this.buildStuntZone();
    this.formationRing = this.buildFormationRing();

    this.group.add(this.cityGroup, this.bridgeGroup, this.gatesGroup, this.stuntBoxGroup);
  }

  private addGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private addMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildVayuField(): void {
    const vayu = WAYPOINT_BY_ID['01'];
    const base = new THREE.Group();
    base.position.set(vayu.x, 34.4, vayu.z);
    // Twin runway strips oriented NE-SW matching World Map (~38 deg)
    base.rotation.y = THREE.MathUtils.degToRad(-52);

    const asphaltMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e2228,
        roughness: 0.78,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    const stripeMat = this.addMat(
      new THREE.MeshBasicMaterial({
        color: 0xf4f6f8,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    const lightMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x101010,
        emissive: 0xf5b642,
        emissiveIntensity: 2.6,
      }),
    );

    const runwayGeo = this.addGeo(new THREE.BoxGeometry(2500, 1.2, 54));
    const centerLineGeo = this.addGeo(new THREE.BoxGeometry(2300, 1.4, 2.5));

    for (const offsetZ of [-110, 110]) {
      const rw = new THREE.Mesh(runwayGeo, asphaltMat);
      rw.position.set(0, 0, offsetZ);
      rw.receiveShadow = true;
      base.add(rw);

      const line = new THREE.Mesh(centerLineGeo, stripeMat);
      line.position.set(0, 0.2, offsetZ);
      base.add(line);
    }

    // Hangar & ATC Tower
    const hangarMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.5, roughness: 0.45 }),
    );
    const hangarGeo = this.addGeo(new THREE.BoxGeometry(110, 26, 70));
    for (let i = 0; i < 3; i += 1) {
      const h = new THREE.Mesh(hangarGeo, hangarMat);
      h.position.set(-450 + i * 240, 13, 240);
      h.castShadow = true;
      base.add(h);
    }

    const tower = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(12, 16, 62, 12)), hangarMat);
    tower.position.set(320, 31, 240);
    base.add(tower);

    const towerBeacon = new THREE.Mesh(this.addGeo(new THREE.SphereGeometry(7, 10, 10)), lightMat);
    towerBeacon.position.set(320, 66, 240);
    base.add(towerBeacon);

    this.group.add(base);
  }

  private buildSetuBridge(): void {
    const setu = WAYPOINT_BY_ID['02'];
    this.bridgeGroup.position.set(setu.x, 0, setu.z);

    const concreteMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0xb6bec8, roughness: 0.65, metalness: 0.15 }),
    );
    const roadMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.5, metalness: 0.1 }),
    );
    const cableMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0xd9e2ec, metalness: 0.8, roughness: 0.25 }),
    );
    const beaconMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x101010,
        emissive: 0xffa733,
        emissiveIntensity: 2.8,
      }),
    );

    const deckGeo = this.addGeo(new THREE.BoxGeometry(3600, 6, 32));
    const towerPillarGeo = this.addGeo(new THREE.BoxGeometry(16, 175, 16));
    const towerCrossGeo = this.addGeo(new THREE.BoxGeometry(14, 14, 82));

    // Twin spans (north & south parallel decks, Handbook p.04: "Keep the two bridge towers equally far from the centre")
    for (const zOff of [-68, 68]) {
      const deck = new THREE.Mesh(deckGeo, roadMat);
      deck.position.set(0, 48, zOff);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.bridgeGroup.add(deck);
    }

    // Two monumental twin-pylon towers flanking center channel
    for (const xTower of [-560, 560]) {
      for (const zPylon of [-96, 0, 96]) {
        const pylon = new THREE.Mesh(towerPillarGeo, concreteMat);
        pylon.position.set(xTower, 87, zPylon);
        pylon.castShadow = true;
        this.bridgeGroup.add(pylon);
      }
      const cross = new THREE.Mesh(towerCrossGeo, concreteMat);
      cross.position.set(xTower, 152, 0);
      this.bridgeGroup.add(cross);

      const beacon = new THREE.Mesh(this.addGeo(new THREE.SphereGeometry(6, 10, 10)), beaconMat);
      beacon.position.set(xTower, 178, 0);
      this.bridgeGroup.add(beacon);

      // Fan of stay cables
      const cableGeo = this.addGeo(new THREE.CylinderGeometry(1.1, 1.1, 520, 6));
      for (const dir of [-1, 1]) {
        for (const zOff of [-68, 68]) {
          const cable = new THREE.Mesh(cableGeo, cableMat);
          cable.position.set(xTower + dir * 230, 110, zOff);
          cable.rotation.z = dir * 1.14;
          this.bridgeGroup.add(cable);
        }
      }
    }
  }

  private buildMayaCity(): {
    buildings: THREE.InstancedMesh;
    windows: THREE.InstancedMesh;
    windowMat: THREE.MeshStandardMaterial;
    roadMat: THREE.MeshStandardMaterial;
    traffic: THREE.InstancedMesh;
  } {
    const maya = WAYPOINT_BY_ID['03'];
    const rng = createSeededRandom(303);
    const maxBld = 220;

    // Road grid slab
    const roadMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x20242c,
        roughness: 0.72,
        metalness: 0.08,
        envMapIntensity: 0.8,
      }),
    );
    const gridSlab = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(3100, 2.2, 2600)), roadMat);
    gridSlab.position.set(maya.x, 26.8, maya.z);
    gridSlab.receiveShadow = true;
    this.cityGroup.add(gridSlab);

    // Harbor piers extending into East Sound
    const pierGeo = this.addGeo(new THREE.BoxGeometry(460, 4, 48));
    const pierMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0x5d6470, roughness: 0.7 }));
    for (let p = 0; p < 4; p += 1) {
      const pier = new THREE.Mesh(pierGeo, pierMat);
      pier.position.set(maya.x + 1580, 2, maya.z - 650 + p * 420);
      this.cityGroup.add(pier);
    }

    const bldGeo = this.addGeo(new THREE.BoxGeometry(1, 1, 1));
    bldGeo.translate(0, 0.5, 0);
    const bldMat = this.addMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.45,
        roughness: 0.35,
        clearcoat: 0.4,
        envMapIntensity: 1.1,
      }),
    );

    const winGeo = this.addGeo(new THREE.BoxGeometry(1.02, 0.86, 1.02));
    winGeo.translate(0, 0.5, 0);
    const windowMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: 0xfde68a,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.8,
      }),
    );

    const buildings = new THREE.InstancedMesh(bldGeo, bldMat, maxBld);
    const windows = new THREE.InstancedMesh(winGeo, windowMat, maxBld);
    const c = new THREE.Color();

    let count = 0;
    for (let gx = -6; gx <= 6; gx += 1) {
      for (let gz = -5; gz <= 5; gz += 1) {
        if (count >= maxBld) break;
        if (Math.abs(gx) % 2 === 0 && Math.abs(gz) % 2 === 0) continue; // road avenues
        const wx = maya.x + gx * 210 + (rng() - 0.5) * 45;
        const wz = maya.z + gz * 210 + (rng() - 0.5) * 45;
        const ground = sampleTerrainHeight(wx, wz, true);
        if (ground < 6) continue;

        const distCore = Math.hypot(gx, gz);
        const h = Math.max(24, (195 - distCore * 22) * (0.55 + rng() * 0.95));
        const w = 44 + rng() * 52;
        const d = 44 + rng() * 52;

        this.dummy.position.set(wx, ground - 1, wz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(w, h, d);
        this.dummy.updateMatrix();
        buildings.setMatrixAt(count, this.dummy.matrix);
        windows.setMatrixAt(count, this.dummy.matrix);

        const tone = 0.45 + rng() * 0.45;
        c.setRGB(tone * 0.88, tone * 0.93, tone);
        buildings.setColorAt(count, c);
        count += 1;
      }
    }
    buildings.count = count;
    windows.count = count;
    buildings.instanceMatrix.needsUpdate = true;
    windows.instanceMatrix.needsUpdate = true;
    if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
    buildings.castShadow = true;
    buildings.receiveShadow = true;
    buildings.frustumCulled = false;
    windows.frustumCulled = false;

    // Animated traffic dots on Maya City avenues
    const trafficCount = 90;
    const carGeo = this.addGeo(new THREE.BoxGeometry(10, 4, 18));
    const carMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffb347,
        emissiveIntensity: 2.0,
      }),
    );
    const traffic = new THREE.InstancedMesh(carGeo, carMat, trafficCount);
    for (let i = 0; i < trafficCount; i += 1) {
      const axis = i % 2 === 0 ? 'x' : 'z';
      const lane = (Math.floor(rng() * 5) - 2) * 420;
      this.trafficAgents.push({
        x: axis === 'x' ? maya.x + (rng() - 0.5) * 2600 : maya.x + lane,
        z: axis === 'z' ? maya.z + (rng() - 0.5) * 2200 : maya.z + lane,
        dir: rng() > 0.5 ? 1 : -1,
        axis,
        speed: 45 + rng() * 40,
      });
    }
    traffic.frustumCulled = false;

    this.cityGroup.add(buildings, windows, traffic);
    return { buildings, windows, windowMat, roadMat, traffic };
  }

  private buildJalFalls(): THREE.ShaderMaterial {
    const jal = WAYPOINT_BY_ID['09'];
    const mat = this.addMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            float flow = fract(vUv.y * 4.0 + uTime * 1.6);
            float streak = sin(vUv.x * 38.0) * 0.5 + 0.5;
            float alpha = (0.45 + 0.45 * streak) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
            vec3 col = mix(vec3(0.55, 0.84, 0.96), vec3(0.95, 0.98, 1.0), flow * 0.65);
            gl_FragColor = vec4(col, alpha * 0.82);
          }
        `,
      }),
    );

    const mesh = new THREE.Mesh(this.addGeo(new THREE.PlaneGeometry(340, 220)), mat);
    const ground = sampleTerrainHeight(jal.x, jal.z, true);
    mesh.position.set(jal.x - 160, Math.max(40, ground) + 55, jal.z - 120);
    mesh.rotation.y = Math.PI * 0.22;
    this.group.add(mesh);
    return mat;
  }

  private buildDeepBeacon(): THREE.Mesh {
    const db = WAYPOINT_BY_ID['06'];
    const ground = Math.max(0, sampleTerrainHeight(db.x, db.z, true));
    const towerGroup = new THREE.Group();
    towerGroup.position.set(db.x, ground, db.z);

    const towerMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }));
    const redMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
    const lampMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x101010, emissive: 0xfde047, emissiveIntensity: 3.5 }),
    );
    const beamMat = this.addMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    const base = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(16, 26, 95, 14)), towerMat);
    base.position.y = 47;
    const band = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(18, 21, 30, 14)), redMat);
    band.position.y = 58;
    const lantern = new THREE.Mesh(this.addGeo(new THREE.SphereGeometry(12, 12, 12)), lampMat);
    lantern.position.y = 102;

    const beamGeo = this.addGeo(new THREE.ConeGeometry(240, 2200, 16, 1, true));
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 1100);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 102;

    towerGroup.add(base, band, lantern, beam);
    this.group.add(towerGroup);
    return beam;
  }

  private buildStuntZone(): void {
    const varna = WAYPOINT_BY_ID['04'];
    this.stuntBoxGroup.position.set(varna.x, 220, varna.z);
    const pylonMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x2dd4ef,
        emissiveIntensity: 2.2,
      }),
    );
    const pylonGeo = this.addGeo(new THREE.CylinderGeometry(6, 10, 420, 8));
    for (const [dx, dz] of [[-900, -900], [900, -900], [-900, 900], [900, 900]]) {
      const m = new THREE.Mesh(pylonGeo, pylonMat);
      m.position.set(dx, 0, dz);
      this.stuntBoxGroup.add(m);
    }
    this.stuntBoxGroup.visible = false;
  }

  private buildFormationRing(): THREE.Mesh {
    const ringGeo = this.addGeo(new THREE.TorusGeometry(32, 2.6, 12, 40));
    const ringMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x2dd4ef,
        emissiveIntensity: 2.6,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  setRouteGates(waypointIds: string[], colorHex: string): void {
    while (this.gatesGroup.children.length > 0) {
      this.gatesGroup.remove(this.gatesGroup.children[0]);
    }
    this.gates.length = 0;

    const ringGeo = this.addGeo(new THREE.TorusGeometry(135, 7.5, 12, 42));
    const innerGeo = this.addGeo(new THREE.TorusGeometry(118, 2.2, 8, 36));
    const baseColor = new THREE.Color(colorHex);

    for (let i = 0; i < waypointIds.length; i += 1) {
      const id = waypointIds[i];
      const pos = getWaypointWorldPos(id);
      const nextId = waypointIds[Math.min(i + 1, waypointIds.length - 1)];
      const nextPos = getWaypointWorldPos(nextId);

      const g = new THREE.Group();
      g.position.set(pos.x, pos.y, pos.z);
      if (i < waypointIds.length - 1) {
        g.lookAt(nextPos.x, nextPos.y, nextPos.z);
      }

      const ringMat = this.addMat(
        new THREE.MeshStandardMaterial({
          color: 0x111827,
          emissive: baseColor.clone(),
          emissiveIntensity: 2.2,
          roughness: 0.25,
          metalness: 0.6,
        }),
      );
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      const innerMesh = new THREE.Mesh(innerGeo, ringMat);
      g.add(ringMesh, innerMesh);

      this.gatesGroup.add(g);
      this.gates.push({
        waypointId: id,
        group: g,
        ringMesh,
        ringMat,
        position: g.position.clone(),
        radius: WAYPOINT_BY_ID[id].gateRadius,
      });
    }
  }

  update(
    delta: number,
    elapsed: number,
    activeGateIndex: number,
    showGates: boolean,
    cityEnabled: boolean,
    ssrEnabled: boolean,
    isNight: boolean,
    stuntModeActive: boolean,
    formationTargetPos: THREE.Vector3 | null,
    formationTargetQuat: THREE.Quaternion | null,
  ): void {
    this.gatesGroup.visible = showGates;
    for (let i = 0; i < this.gates.length; i += 1) {
      const gate = this.gates[i];
      const isCurrent = i === activeGateIndex;
      const isPassed = i < activeGateIndex;
      gate.group.visible = showGates && !isPassed;
      if (isCurrent) {
        const pulse = 1 + 0.06 * Math.sin(elapsed * 5.2);
        gate.group.scale.setScalar(pulse);
        gate.ringMat.emissiveIntensity = 3.2;
      } else {
        gate.group.scale.setScalar(0.86);
        gate.ringMat.emissiveIntensity = 1.2;
      }
    }

    // Procedural City + Traffic (Upgrade 05) + Wet Road SSR (Upgrade 06)
    this.cityGroup.visible = cityEnabled;
    this.cityWindowMat.emissiveIntensity = isNight ? 2.8 : 0.4;
    this.cityRoadMat.roughness = ssrEnabled ? 0.16 : 0.72;
    this.cityRoadMat.metalness = ssrEnabled ? 0.55 : 0.08;
    this.cityRoadMat.envMapIntensity = ssrEnabled ? 1.8 : 0.5;

    if (cityEnabled) {
      const maya = WAYPOINT_BY_ID['03'];
      for (let i = 0; i < this.trafficAgents.length; i += 1) {
        const car = this.trafficAgents[i];
        if (car.axis === 'x') {
          car.x += car.dir * car.speed * delta;
          if (car.x > maya.x + 1450) car.x = maya.x - 1450;
          if (car.x < maya.x - 1450) car.x = maya.x + 1450;
        } else {
          car.z += car.dir * car.speed * delta;
          if (car.z > maya.z + 1200) car.z = maya.z - 1200;
          if (car.z < maya.z - 1200) car.z = maya.z + 1200;
        }
        this.dummy.position.set(car.x, 29.5, car.z);
        this.dummy.rotation.set(0, car.axis === 'x' ? Math.PI / 2 : 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.trafficMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.trafficMesh.instanceMatrix.needsUpdate = true;
    }

    this.waterfallMat.uniforms.uTime.value = elapsed;
    this.beaconBeam.rotation.y = elapsed * 0.65;
    this.stuntBoxGroup.visible = stuntModeActive;

    if (formationTargetPos && formationTargetQuat) {
      this.formationRing.visible = true;
      this.formationRing.position.copy(formationTargetPos);
      this.formationRing.quaternion.copy(formationTargetQuat);
    } else {
      this.formationRing.visible = false;
    }
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
