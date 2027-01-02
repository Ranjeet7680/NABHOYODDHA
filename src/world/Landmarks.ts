import * as THREE from 'three';
import { WAYPOINT_BY_ID, type WeatherId } from '../data/worldData';
import { createSeededRandom } from '../utils/random';
import { getCityFacadePbrSet, getRoadAsphaltPbrSet, getRunwayPbrSet } from './PbrTextureLibrary';
import { getWaypointWorldPos, sampleTerrainHeight } from './TerrainHeight';

export interface GateVisual {
  waypointId: string;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  innerMesh: THREE.Mesh;
  chevronGroup: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshBasicMaterial;
  position: THREE.Vector3;
  radius: number;
}

interface TrafficAgent {
  x: number;
  z: number;
  dir: number;
  axis: 'x' | 'z';
  speed: number;
}

interface BridgeCar {
  x: number;
  zOff: number;
  dir: number;
  speed: number;
}

export class Landmarks {
  readonly group = new THREE.Group();
  readonly cityGroup = new THREE.Group();
  readonly bridgeGroup = new THREE.Group();
  readonly gatesGroup = new THREE.Group();
  readonly gates: GateVisual[] = [];
  readonly colliderBoxes: { cx: number; baseY: number; cz: number; w: number; h: number; d: number }[] = [];

  private readonly cityWindowMat: THREE.MeshStandardMaterial;
  private readonly cityRoadMat: THREE.MeshStandardMaterial;
  private readonly trafficMesh: THREE.InstancedMesh;
  private readonly trafficAgents: TrafficAgent[] = [];
  private readonly bridgeTrafficMesh: THREE.InstancedMesh;
  private readonly bridgeCars: BridgeCar[] = [];
  private readonly dummy = new THREE.Object3D();

  private readonly atcRadar: THREE.Mesh;
  private readonly atcTowerCab: THREE.Mesh;
  private readonly windsock: THREE.Mesh;
  private readonly approachLights: THREE.Mesh[] = [];
  private readonly approachMat: THREE.MeshStandardMaterial;
  private readonly papiMats: THREE.MeshStandardMaterial[] = [];
  private readonly taxiChevrons: THREE.Mesh[] = [];
  private readonly taxiMat: THREE.MeshStandardMaterial;

  private readonly waterfallMat: THREE.ShaderMaterial;
  private readonly beaconBeam: THREE.Mesh;
  private readonly stuntBoxGroup = new THREE.Group();
  private readonly formationRing: THREE.Mesh;
  private readonly hotVolcanoCoreMat: THREE.MeshStandardMaterial;
  private readonly hotRadarMeshes: THREE.Mesh[] = [];
  private readonly hotSteamRings: THREE.Mesh[] = [];
  private readonly rooftopStrobeMat: THREE.MeshStandardMaterial;

  // Gate crossing burst ring
  private readonly gateBurstMesh: THREE.Mesh;
  private readonly gateBurstMat: THREE.MeshBasicMaterial;
  private gateBurstTime = -1;

  private readonly textures: THREE.Texture[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    const airport = this.buildVayuField();
    this.atcRadar = airport.radar;
    this.atcTowerCab = airport.towerCab;
    this.windsock = airport.windsock;
    this.approachLights = airport.approachLights;
    this.approachMat = airport.approachMat;
    this.papiMats = airport.papiMats;
    this.taxiChevrons = airport.taxiChevrons;
    this.taxiMat = airport.taxiMat;

    const bridge = this.buildSetuBridge();
    this.bridgeTrafficMesh = bridge.traffic;

    const city = this.buildMayaCity();
    this.cityWindowMat = city.windowMat;
    this.cityRoadMat = city.roadMat;
    this.trafficMesh = city.traffic;

    this.waterfallMat = this.buildJalFalls();
    this.beaconBeam = this.buildDeepBeacon();
    this.buildStuntZone();
    this.formationRing = this.buildFormationRing();

    const rooftop = this.buildMayaRooftopSpires(city.spireAnchors);
    this.rooftopStrobeMat = rooftop.strobeMat;

    const hot = this.buildHotLocations();
    this.hotVolcanoCoreMat = hot.volcanoCoreMat;
    this.hotRadarMeshes.push(...hot.radars);
    this.hotSteamRings.push(...hot.steamRings);

    const burstGeo = this.addGeo(new THREE.RingGeometry(110, 155, 42));
    this.gateBurstMat = this.addMat(
      new THREE.MeshBasicMaterial({
        color: 0xffb341,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.gateBurstMesh = new THREE.Mesh(burstGeo, this.gateBurstMat);
    this.gateBurstMesh.visible = false;

    this.group.add(
      this.cityGroup,
      this.bridgeGroup,
      this.gatesGroup,
      this.stuntBoxGroup,
      this.gateBurstMesh,
    );
  }

  private addGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private addMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildVayuField(): {
    radar: THREE.Mesh;
    towerCab: THREE.Mesh;
    windsock: THREE.Mesh;
    approachLights: THREE.Mesh[];
    approachMat: THREE.MeshStandardMaterial;
    papiMats: THREE.MeshStandardMaterial[];
    taxiChevrons: THREE.Mesh[];
    taxiMat: THREE.MeshStandardMaterial;
  } {
    const vayu = WAYPOINT_BY_ID['01'];
    const base = new THREE.Group();
    base.position.set(vayu.x, 34.4, vayu.z);
    base.rotation.y = THREE.MathUtils.degToRad(-52);

    const rwPbr = getRunwayPbrSet(8);
    const roadPbr = getRoadAsphaltPbrSet(8);

    const runwayMat = this.addMat(
      new THREE.MeshStandardMaterial({
        map: rwPbr.map,
        normalMap: rwPbr.normalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughnessMap: rwPbr.roughnessMap,
        roughness: 0.78,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    const asphaltMat = this.addMat(
      new THREE.MeshStandardMaterial({
        map: roadPbr.map,
        normalMap: roadPbr.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        roughnessMap: roadPbr.roughnessMap,
        color: 0x94a3b8,
        roughness: 0.85,
        metalness: 0.06,
      }),
    );
    const lightAmberMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x101010,
        emissive: 0xf5b642,
        emissiveIntensity: 2.6,
      }),
    );
    const lightCyanMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x101010,
        emissive: 0x55e6ff,
        emissiveIntensity: 2.2,
      }),
    );
    const approachMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x101010,
        emissive: 0xffffff,
        emissiveIntensity: 2.5,
      }),
    );

    const runwayGeo = this.addGeo(new THREE.BoxGeometry(2550, 1.2, 62));
    for (const offsetZ of [-115, 115]) {
      const rw = new THREE.Mesh(runwayGeo, runwayMat);
      rw.position.set(0, 0, offsetZ);
      rw.receiveShadow = true;
      base.add(rw);
    }

    // Taxiways & Hangar Apron
    const apron = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(1350, 1.0, 220)), asphaltMat);
    apron.position.set(0, -0.1, 275);
    apron.receiveShadow = true;
    base.add(apron);

    const taxiGeo = this.addGeo(new THREE.BoxGeometry(34, 1.0, 320));
    for (const tx of [-780, -240, 240, 780]) {
      const taxi = new THREE.Mesh(taxiGeo, asphaltMat);
      taxi.position.set(tx, -0.05, 85);
      base.add(taxi);
    }

    // 4-Box PAPI Precision Approach Path Indicator (WO-08) beside Runway 09 threshold
    const papiMats: THREE.MeshStandardMaterial[] = [];
    const papiGeo = this.addGeo(new THREE.BoxGeometry(6, 3.2, 5.5));
    for (let p = 0; p < 4; p += 1) {
      const pMat = this.addMat(
        new THREE.MeshStandardMaterial({
          color: 0x111827,
          emissive: p < 2 ? 0xf8fafc : 0xef4444,
          emissiveIntensity: 3.2,
        }),
      );
      const box = new THREE.Mesh(papiGeo, pMat);
      box.position.set(-1060, 2.2, -165 + p * 12);
      base.add(box);
      papiMats.push(pMat);
    }

    // Illuminated Taxiway Guidance Chevrons (WO-08) leading apron -> runway
    const taxiChevrons: THREE.Mesh[] = [];
    const taxiMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x08131f,
        emissive: 0x42e8ff,
        emissiveIntensity: 0.4,
      }),
    );
    const chevTaxiGeo = this.addGeo(new THREE.ConeGeometry(4.2, 10, 3));
    chevTaxiGeo.rotateX(-Math.PI / 2);
    chevTaxiGeo.scale(1, 0.25, 1);
    for (let c = 0; c < 6; c += 1) {
      const cm = new THREE.Mesh(chevTaxiGeo, taxiMat);
      cm.position.set(-240, 1.0, 220 - c * 42);
      base.add(cm);
      taxiChevrons.push(cm);
    }

    // Instanced Runway Edge Lights (amber/cyan)
    const edgeLightGeo = this.addGeo(new THREE.SphereGeometry(2.0, 6, 6));
    const edgeLights = new THREE.InstancedMesh(edgeLightGeo, lightAmberMat, 88);
    let elIdx = 0;
    for (const offsetZ of [-115, 115]) {
      for (let x = -1200; x <= 1200; x += 120) {
        for (const side of [-33, 33]) {
          if (elIdx >= 88) break;
          this.dummy.position.set(x, 1.4, offsetZ + side);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.setScalar(1);
          this.dummy.updateMatrix();
          edgeLights.setMatrixAt(elIdx++, this.dummy.matrix);
        }
      }
    }
    edgeLights.count = elIdx;
    edgeLights.instanceMatrix.needsUpdate = true;
    base.add(edgeLights);

    // Approach lights leading into runway 09
    const approachLights: THREE.Mesh[] = [];
    const appGeo = this.addGeo(new THREE.BoxGeometry(3.2, 2.2, 16));
    for (let i = 0; i < 8; i += 1) {
      const al = new THREE.Mesh(appGeo, approachMat);
      al.position.set(-1340 - i * 85, 1.8, -115);
      base.add(al);
      approachLights.push(al);
    }

    // 4 Arched Hangars + Maintenance Depot (instanced to minimize draw calls)
    const hangarBodyMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.55, roughness: 0.42 }),
    );
    const roofMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 }),
    );
    const hangarGeo = this.addGeo(new THREE.BoxGeometry(125, 24, 78));
    const hangarRoofGeo = this.addGeo(new THREE.CylinderGeometry(39, 39, 125, 10, 1, false, 0, Math.PI));
    hangarRoofGeo.rotateZ(Math.PI / 2);

    const hangarBodies = new THREE.InstancedMesh(hangarGeo, hangarBodyMat, 4);
    hangarBodies.castShadow = true;
    hangarBodies.receiveShadow = true;
    const hangarRoofs = new THREE.InstancedMesh(hangarRoofGeo, roofMat, 4);
    for (let i = 0; i < 4; i += 1) {
      const hx = -460 + i * 230;
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.position.set(hx, 12, 345);
      this.dummy.updateMatrix();
      hangarBodies.setMatrixAt(i, this.dummy.matrix);

      this.dummy.position.set(hx, 24, 345);
      this.dummy.scale.set(1, 0.36, 1);
      this.dummy.updateMatrix();
      hangarRoofs.setMatrixAt(i, this.dummy.matrix);

      const localP = new THREE.Vector3(hx, 0, 345).applyAxisAngle(new THREE.Vector3(0, 1, 0), base.rotation.y);
      this.colliderBoxes.push({
        cx: vayu.x + localP.x,
        baseY: 34.4,
        cz: vayu.z + localP.z,
        w: 135,
        h: 38,
        d: 135,
      });
    }
    hangarBodies.instanceMatrix.needsUpdate = true;
    hangarRoofs.instanceMatrix.needsUpdate = true;
    base.add(hangarBodies, hangarRoofs);

    // Maintenance building + Fuel tanks
    const maint = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(95, 18, 52)), roofMat);
    maint.position.set(510, 9, 340);
    base.add(maint);

    const tankGeo = this.addGeo(new THREE.CylinderGeometry(9, 9, 28, 10));
    tankGeo.rotateZ(Math.PI / 2);
    const tankMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.4 }));
    const tanks = new THREE.InstancedMesh(tankGeo, tankMat, 3);
    for (let t = 0; t < 3; t += 1) {
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.position.set(610, 9, 315 + t * 24);
      this.dummy.updateMatrix();
      tanks.setMatrixAt(t, this.dummy.matrix);
    }
    tanks.instanceMatrix.needsUpdate = true;
    base.add(tanks);

    // Parked static aircraft + service vehicles on apron
    const parkedJetMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0x8b99ab, metalness: 0.6, roughness: 0.38 }));
    const parkedBodyGeo = this.addGeo(new THREE.ConeGeometry(3.2, 17, 6));
    parkedBodyGeo.rotateX(-Math.PI / 2);
    const parkedWingGeo = this.addGeo(new THREE.BoxGeometry(12, 0.4, 5));
    const parkedBodies = new THREE.InstancedMesh(parkedBodyGeo, parkedJetMat, 4);
    const parkedWings = new THREE.InstancedMesh(parkedWingGeo, parkedJetMat, 4);
    for (let p = 0; p < 4; p += 1) {
      const px = -340 + p * 180;
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.position.set(px, 2.5, 250);
      this.dummy.updateMatrix();
      parkedBodies.setMatrixAt(p, this.dummy.matrix);
      this.dummy.position.set(px, 2.2, 252);
      this.dummy.updateMatrix();
      parkedWings.setMatrixAt(p, this.dummy.matrix);
    }
    parkedBodies.instanceMatrix.needsUpdate = true;
    parkedWings.instanceMatrix.needsUpdate = true;
    base.add(parkedBodies, parkedWings);

    // Detailed ATC Control Tower + Glass Cab + Rotating Radar
    const towerBase = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(9, 14, 56, 12)), hangarBodyMat);
    towerBase.position.set(420, 28, 285);
    const towerCab = new THREE.Mesh(
      this.addGeo(new THREE.CylinderGeometry(16, 11, 14, 12)),
      this.addMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e3a5f,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.72,
          roughness: 0.12,
          metalness: 0.35,
          envMapIntensity: 1.2,
        }),
      ),
    );
    towerCab.position.set(420, 61, 285);
    const towerRoof = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(17, 17, 3, 12)), roofMat);
    towerRoof.position.set(420, 69, 285);
    const radar = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(14, 3.5, 2.5)), lightCyanMat);
    radar.position.set(420, 74, 285);
    const towerBeacon = new THREE.Mesh(this.addGeo(new THREE.SphereGeometry(4, 10, 10)), lightAmberMat);
    towerBeacon.position.set(420, 78, 285);
    base.add(towerBase, towerCab, towerRoof, radar, towerBeacon);

    // Windsock pole near runway
    const pole = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(0.6, 0.9, 18, 6)), hangarBodyMat);
    pole.position.set(-1080, 9, 195);
    const sockGeo = this.addGeo(new THREE.ConeGeometry(2.2, 11, 8));
    sockGeo.rotateZ(-Math.PI / 2);
    sockGeo.translate(5.5, 0, 0);
    const windsock = new THREE.Mesh(
      sockGeo,
      this.addMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })),
    );
    windsock.position.set(-1080, 17.5, 195);
    base.add(pole, windsock);

    // Airport boundary fence posts
    const fencePostGeo = this.addGeo(new THREE.BoxGeometry(2.0, 5.5, 2.0));
    const fence = new THREE.InstancedMesh(fencePostGeo, hangarBodyMat, 60);
    let fIdx = 0;
    for (let x = -1260; x <= 1260; x += 86) {
      if (fIdx >= 60) break;
      this.dummy.position.set(x, 2.8, -210);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      fence.setMatrixAt(fIdx++, this.dummy.matrix);
    }
    fence.count = fIdx;
    fence.instanceMatrix.needsUpdate = true;
    base.add(fence);

    this.group.add(base);
    return { radar, towerCab, windsock, approachLights, approachMat, papiMats, taxiChevrons, taxiMat };
  }

  getVayuAtcTowerWorldPos(out: THREE.Vector3): THREE.Vector3 {
    this.atcTowerCab.updateWorldMatrix(true, false);
    return this.atcTowerCab.getWorldPosition(out);
  }

  private buildSetuBridge(): { traffic: THREE.InstancedMesh } {
    const setu = WAYPOINT_BY_ID['02'];
    this.bridgeGroup.position.set(setu.x, 0, setu.z);

    const concreteMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0xaab4c0, roughness: 0.68, metalness: 0.14 }),
    );
    const roadMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.54, metalness: 0.12 }),
    );
    const stripeMat = this.addMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    const cableMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0xd0dae6, metalness: 0.78, roughness: 0.28 }),
    );
    const beaconMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x101010,
        emissive: 0xff5a36,
        emissiveIntensity: 3.0,
      }),
    );

    const deckGeo = this.addGeo(new THREE.BoxGeometry(3800, 6.5, 36));
    const laneGeo = this.addGeo(new THREE.BoxGeometry(3750, 0.5, 1.8));
    const towerPillarGeo = this.addGeo(new THREE.BoxGeometry(18, 195, 18));
    const towerCrossGeo = this.addGeo(new THREE.BoxGeometry(14, 15, 185));
    const pierGeo = this.addGeo(new THREE.CylinderGeometry(10, 14, 62, 10));

    // Twin spans + lane markings
    for (const zOff of [-72, 72]) {
      const deck = new THREE.Mesh(deckGeo, roadMat);
      deck.position.set(0, 48, zOff);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.bridgeGroup.add(deck);

      const lane = new THREE.Mesh(laneGeo, stripeMat);
      lane.position.set(0, 51.4, zOff);
      this.bridgeGroup.add(lane);
    }

    // Approach piers under deck (instanced)
    const pierX = [-1450, -1000, -560, 560, 1000, 1450];
    const piers = new THREE.InstancedMesh(pierGeo, concreteMat, pierX.length * 2);
    let pIdx = 0;
    for (const px of pierX) {
      for (const zOff of [-72, 72]) {
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.position.set(px, 19, zOff);
        this.dummy.updateMatrix();
        piers.setMatrixAt(pIdx++, this.dummy.matrix);
      }
    }
    piers.instanceMatrix.needsUpdate = true;
    this.bridgeGroup.add(piers);

    // Two monumental twin-pylon towers flanking center channel (instanced)
    const pylons = new THREE.InstancedMesh(towerPillarGeo, concreteMat, 6);
    pylons.castShadow = true;
    const crosses = new THREE.InstancedMesh(towerCrossGeo, concreteMat, 4);
    const beacons = new THREE.InstancedMesh(this.addGeo(new THREE.SphereGeometry(6.5, 8, 8)), beaconMat, 4);
    let pyIdx = 0;
    let crIdx = 0;
    let bcIdx = 0;
    for (const xTower of [-560, 560]) {
      for (const zPylon of [-96, 0, 96]) {
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.position.set(xTower, 96, zPylon);
        this.dummy.updateMatrix();
        pylons.setMatrixAt(pyIdx++, this.dummy.matrix);
      }
      for (const crossY of [118, 172]) {
        this.dummy.position.set(xTower, crossY, 0);
        this.dummy.updateMatrix();
        crosses.setMatrixAt(crIdx++, this.dummy.matrix);
      }
      for (const zPylon of [-96, 96]) {
        this.dummy.position.set(xTower, 196, zPylon);
        this.dummy.updateMatrix();
        beacons.setMatrixAt(bcIdx++, this.dummy.matrix);
      }
    }
    pylons.instanceMatrix.needsUpdate = true;
    crosses.instanceMatrix.needsUpdate = true;
    beacons.instanceMatrix.needsUpdate = true;
    this.bridgeGroup.add(pylons, crosses, beacons);

    // True parabolic catenary suspension cables + vertical suspender cables
    const cableCurveAtX = (x: number): number => {
      if (Math.abs(x) <= 560) {
        const u = x / 560;
        return 62 + 128 * (u * u);
      }
      const u = (Math.abs(x) - 560) / 1140;
      return 190 - 138 * Math.min(1, u);
    };

    for (const zCable of [-94, 0, 94]) {
      const pts: THREE.Vector3[] = [];
      for (let x = -1700; x <= 1700; x += 100) {
        pts.push(new THREE.Vector3(x, cableCurveAtX(x), zCable));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = this.addGeo(new THREE.TubeGeometry(curve, 52, 2.2, 6, false));
      const cableMesh = new THREE.Mesh(tubeGeo, cableMat);
      this.bridgeGroup.add(cableMesh);
    }

    // Vertical suspender hangers
    const hangerGeo = this.addGeo(new THREE.CylinderGeometry(0.9, 0.9, 1, 5));
    const hangerMesh = new THREE.InstancedMesh(hangerGeo, cableMat, 140);
    let hIdx = 0;
    for (let x = -1520; x <= 1520; x += 95) {
      if (Math.abs(Math.abs(x) - 560) < 40) continue;
      const topY = cableCurveAtX(x);
      const h = Math.max(4, topY - 50);
      for (const zOff of [-72, 72]) {
        if (hIdx >= 140) break;
        this.dummy.position.set(x, 50 + h * 0.5, zOff);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, h, 1);
        this.dummy.updateMatrix();
        hangerMesh.setMatrixAt(hIdx++, this.dummy.matrix);
      }
    }
    hangerMesh.count = hIdx;
    hangerMesh.instanceMatrix.needsUpdate = true;
    this.bridgeGroup.add(hangerMesh);

    // Moving vehicles across Setu Bridge
    const carCount = 36;
    const carGeo = this.addGeo(new THREE.BoxGeometry(14, 4.2, 7));
    const carMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffc069,
        emissiveIntensity: 1.8,
      }),
    );
    const traffic = new THREE.InstancedMesh(carGeo, carMat, carCount);
    const rng = createSeededRandom(202);
    for (let i = 0; i < carCount; i += 1) {
      const zOff = i % 2 === 0 ? -72 : 72;
      this.bridgeCars.push({
        x: (rng() - 0.5) * 3400,
        zOff: zOff + (rng() > 0.5 ? 7 : -7),
        dir: i % 2 === 0 ? 1 : -1,
        speed: 55 + rng() * 35,
      });
    }
    traffic.frustumCulled = false;
    this.bridgeGroup.add(traffic);
    return { traffic };
  }

  private buildMayaCity(): {
    buildings: THREE.InstancedMesh;
    windows: THREE.InstancedMesh;
    windowMat: THREE.MeshStandardMaterial;
    roadMat: THREE.MeshStandardMaterial;
    traffic: THREE.InstancedMesh;
    spireAnchors: { x: number; topY: number; z: number }[];
  } {
    const maya = WAYPOINT_BY_ID['03'];
    const rng = createSeededRandom(303);
    const maxBld = 280;

    const cityRoadTex = getRoadAsphaltPbrSet(8);
    const roadMap = cityRoadTex.map.clone();
    roadMap.repeat.set(20, 20);
    roadMap.needsUpdate = true;
    this.textures.push(roadMap);

    const roadMat = this.addMat(
      new THREE.MeshStandardMaterial({
        map: roadMap,
        normalMap: cityRoadTex.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughnessMap: cityRoadTex.roughnessMap,
        color: 0x3b424c,
        roughness: 0.85,
        metalness: 0.05,
        envMapIntensity: 0.45,
      }),
    );
    // Terrain-conforming Maya City avenues (replaces floating 3.3km rectangular box over ocean/hills)
    const aveGeo = this.addGeo(new THREE.BoxGeometry(1, 1.4, 1));
    const maxAveSegs = 220;
    const aveMesh = new THREE.InstancedMesh(aveGeo, roadMat, maxAveSegs);
    let aveIdx = 0;
    for (let gx = -1200; gx <= 1200; gx += 400) {
      for (let gz = -1000; gz < 1000; gz += 250) {
        if (aveIdx >= maxAveSegs) break;
        const wx = maya.x + gx;
        const wz = maya.z + gz + 125;
        const h = sampleTerrainHeight(wx, wz, true);
        if (h < 3.5) continue;
        this.dummy.position.set(wx, h + 0.4, wz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(22, 1, 255);
        this.dummy.updateMatrix();
        aveMesh.setMatrixAt(aveIdx++, this.dummy.matrix);
      }
    }
    for (let gz = -1000; gz <= 1000; gz += 400) {
      for (let gx = -1200; gx < 1200; gx += 250) {
        if (aveIdx >= maxAveSegs) break;
        const wx = maya.x + gx + 125;
        const wz = maya.z + gz;
        const h = sampleTerrainHeight(wx, wz, true);
        if (h < 3.5) continue;
        this.dummy.position.set(wx, h + 0.4, wz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(255, 1, 22);
        this.dummy.updateMatrix();
        aveMesh.setMatrixAt(aveIdx++, this.dummy.matrix);
      }
    }
    aveMesh.count = aveIdx;
    aveMesh.instanceMatrix.needsUpdate = true;
    aveMesh.receiveShadow = true;
    this.cityGroup.add(aveMesh);

    // City Park greenbelt grounded onto terrain elevation
    const parkMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0x2c5c34, roughness: 0.9 }));
    const parkX = maya.x - 420;
    const parkZ = maya.z + 420;
    const parkH = Math.max(4, sampleTerrainHeight(parkX, parkZ, true));
    const park = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(360, 2.2, 320)), parkMat);
    park.position.set(parkX, parkH + 0.6, parkZ);
    this.cityGroup.add(park);

    // Coastal Flyover overpass anchored above avenue elevation
    const flyoverH = Math.max(28, sampleTerrainHeight(maya.x, maya.z - 420, true) + 14);
    const flyover = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(2000, 4.5, 36)), roadMat);
    flyover.position.set(maya.x, flyoverH, maya.z - 420);
    this.cityGroup.add(flyover);

    // Industrial Harbor Piers + Container Cranes + Anchored Ships
    const pierGeo = this.addGeo(new THREE.BoxGeometry(520, 5, 56));
    const pierMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0x5d6470, roughness: 0.7 }));
    const craneMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0xd94626, roughness: 0.45, metalness: 0.4 }));
    const craneMastGeo = this.addGeo(new THREE.BoxGeometry(14, 72, 14));
    const craneArmGeo = this.addGeo(new THREE.BoxGeometry(85, 8, 12));
    const shipHullMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }));
    const shipHullGeo = this.addGeo(new THREE.BoxGeometry(150, 18, 34));
    const shipBridgeGeo = this.addGeo(new THREE.BoxGeometry(26, 20, 28));

    for (let p = 0; p < 4; p += 1) {
      const pz = maya.z - 680 + p * 440;
      const pier = new THREE.Mesh(pierGeo, pierMat);
      pier.position.set(maya.x + 1620, 2.5, pz);
      this.cityGroup.add(pier);

      const mast = new THREE.Mesh(craneMastGeo, craneMat);
      mast.position.set(maya.x + 1740, 38, pz);
      const arm = new THREE.Mesh(craneArmGeo, craneMat);
      arm.position.set(maya.x + 1775, 72, pz);
      this.cityGroup.add(mast, arm);

      if (p % 2 === 0) {
        const ship = new THREE.Mesh(shipHullGeo, shipHullMat);
        ship.position.set(maya.x + 2060 + p * 120, 5, pz + 70);
        const bridge = new THREE.Mesh(shipBridgeGeo, concreteMatFallback());
        bridge.position.set(maya.x + 2010 + p * 120, 22, pz + 70);
        this.cityGroup.add(ship, bridge);
      }
    }

    function concreteMatFallback() {
      return new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.5 });
    }

    const facadePbr = getCityFacadePbrSet(8);
    const bldGeo = this.addGeo(new THREE.BoxGeometry(1, 1, 1));
    bldGeo.translate(0, 0.5, 0);
    const bldMat = this.addMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: facadePbr.map,
        normalMap: facadePbr.normalMap,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughnessMap: facadePbr.roughnessMap,
        emissiveMap: facadePbr.emissiveMap,
        emissive: new THREE.Color(0xffd27d),
        emissiveIntensity: 0.08,
        metalness: 0.35,
        roughness: 0.65,
        clearcoat: 0.35,
        envMapIntensity: 1.0,
      }),
    );

    const winGeo = this.addGeo(new THREE.BoxGeometry(1, 1, 1));
    const windowMat = bldMat as unknown as THREE.MeshStandardMaterial;

    const buildings = new THREE.InstancedMesh(bldGeo, bldMat, maxBld);
    const windows = new THREE.InstancedMesh(winGeo, windowMat, 1);
    windows.visible = false;
    const c = new THREE.Color();
    const spireAnchors: { x: number; topY: number; z: number }[] = [];

    let count = 0;
    for (let gx = -7; gx <= 7; gx += 1) {
      for (let gz = -6; gz <= 6; gz += 1) {
        if (count >= maxBld) break;
        if (Math.abs(gx) % 2 === 0 && Math.abs(gz) % 2 === 0) continue;
        // Leave park open
        if (gx === -2 && gz === 2) continue;

        const wx = maya.x + gx * 205 + (rng() - 0.5) * 42;
        const wz = maya.z + gz * 205 + (rng() - 0.5) * 42;
        const ground = sampleTerrainHeight(wx, wz, true);
        if (ground < 6) continue;

        const distCore = Math.hypot(gx, gz);
        const h = Math.max(26, (215 - distCore * 21) * (0.55 + rng() * 0.98));
        const w = 42 + rng() * 52;
        const d = 42 + rng() * 52;

        this.dummy.position.set(wx, ground - 1, wz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(w, h, d);
        this.dummy.updateMatrix();
        buildings.setMatrixAt(count, this.dummy.matrix);

        const styleRoll = rng();
        if (styleRoll < 0.35) {
          // Glass curtain tower
          c.setRGB(0.68, 0.82, 0.96);
        } else if (styleRoll < 0.7) {
          // Concrete & steel high-rise
          const tone = 0.62 + rng() * 0.28;
          c.setRGB(tone * 0.92, tone * 0.95, tone);
        } else {
          // Sandstone / warm architectural facade
          c.setRGB(0.86, 0.78, 0.66);
        }
        buildings.setColorAt(count, c);
        this.colliderBoxes.push({ cx: wx, baseY: ground - 1, cz: wz, w, h, d });
        if (h > 135 && spireAnchors.length < 24) {
          spireAnchors.push({ x: wx, topY: ground - 1 + h, z: wz });
        }
        count += 1;
      }
    }
    buildings.count = count;
    windows.count = 0;
    buildings.instanceMatrix.needsUpdate = true;
    if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
    buildings.castShadow = true;
    buildings.receiveShadow = true;
    buildings.frustumCulled = true;

    const trafficCount = 100;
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
      const lane = (Math.floor(rng() * 5) - 2) * 410;
      this.trafficAgents.push({
        x: axis === 'x' ? maya.x + (rng() - 0.5) * 2700 : maya.x + lane,
        z: axis === 'z' ? maya.z + (rng() - 0.5) * 2300 : maya.z + lane,
        dir: rng() > 0.5 ? 1 : -1,
        axis,
        speed: 45 + rng() * 45,
      });
    }
    traffic.frustumCulled = false;

    this.cityGroup.add(buildings, windows, traffic);
    return { buildings, windows, windowMat, roadMat, traffic, spireAnchors };
  }

  private buildMayaRooftopSpires(anchors: { x: number; topY: number; z: number }[]): {
    strobeMat: THREE.MeshStandardMaterial;
  } {
    const crownMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.34 }),
    );
    const helipadMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.28, roughness: 0.6 }),
    );
    const strobeMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xff3b30, emissiveIntensity: 2.8 }),
    );

    const tierGeo = this.addGeo(new THREE.BoxGeometry(24, 16, 24));
    const antennaGeo = this.addGeo(new THREE.CylinderGeometry(0.6, 1.4, 34, 6));
    const beaconGeo = this.addGeo(new THREE.SphereGeometry(2.2, 6, 6));
    const padGeo = this.addGeo(new THREE.CylinderGeometry(11, 11, 1.6, 12));

    const padAnchors = anchors.filter((_, i) => i % 3 === 0);
    const mastAnchors = anchors.filter((_, i) => i % 3 !== 0);

    if (anchors.length > 0) {
      const tiers = new THREE.InstancedMesh(tierGeo, crownMat, anchors.length);
      for (let i = 0; i < anchors.length; i += 1) {
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.position.set(anchors[i].x, anchors[i].topY + 8, anchors[i].z);
        this.dummy.updateMatrix();
        tiers.setMatrixAt(i, this.dummy.matrix);
      }
      tiers.instanceMatrix.needsUpdate = true;
      this.cityGroup.add(tiers);
    }

    if (padAnchors.length > 0) {
      const pads = new THREE.InstancedMesh(padGeo, helipadMat, padAnchors.length);
      for (let i = 0; i < padAnchors.length; i += 1) {
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.position.set(padAnchors[i].x, padAnchors[i].topY + 16.8, padAnchors[i].z);
        this.dummy.updateMatrix();
        pads.setMatrixAt(i, this.dummy.matrix);
      }
      pads.instanceMatrix.needsUpdate = true;
      this.cityGroup.add(pads);
    }

    if (mastAnchors.length > 0) {
      const masts = new THREE.InstancedMesh(antennaGeo, crownMat, mastAnchors.length);
      const beacons = new THREE.InstancedMesh(beaconGeo, strobeMat, mastAnchors.length);
      for (let i = 0; i < mastAnchors.length; i += 1) {
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.position.set(mastAnchors[i].x, mastAnchors[i].topY + 33, mastAnchors[i].z);
        this.dummy.updateMatrix();
        masts.setMatrixAt(i, this.dummy.matrix);

        this.dummy.position.set(mastAnchors[i].x, mastAnchors[i].topY + 51, mastAnchors[i].z);
        this.dummy.updateMatrix();
        beacons.setMatrixAt(i, this.dummy.matrix);
      }
      masts.instanceMatrix.needsUpdate = true;
      beacons.instanceMatrix.needsUpdate = true;
      this.cityGroup.add(masts, beacons);
    }

    return { strobeMat };
  }

  private buildHotLocations(): {
    volcanoCoreMat: THREE.MeshStandardMaterial;
    radars: THREE.Mesh[];
    steamRings: THREE.Mesh[];
  } {
    const radars: THREE.Mesh[] = [];
    const steamRings: THREE.Mesh[] = [];

    // 1. Kaalgarh Island Volcanic Caldera Rim & Black Vortex Pylons (WP 38)
    const kaal = WAYPOINT_BY_ID['38'];
    const kaalGroup = new THREE.Group();
    const kBaseY = Math.max(24, sampleTerrainHeight(kaal.x, kaal.z, true));
    kaalGroup.position.set(kaal.x, kBaseY - 14, kaal.z);

    const obsidianMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0x18181f, roughness: 0.78, metalness: 0.25 }),
    );
    const volcanoCoreMat = this.addMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        emissive: 0xff4500,
        emissiveIntensity: 2.8,
        roughness: 0.35,
      }),
    );
    const craterRim = new THREE.Mesh(this.addGeo(new THREE.TorusGeometry(235, 28, 10, 24)), obsidianMat);
    craterRim.rotation.x = Math.PI / 2;
    craterRim.position.y = 148;
    const lavaPool = new THREE.Mesh(this.addGeo(new THREE.CircleGeometry(212, 20)), volcanoCoreMat);
    lavaPool.rotation.x = -Math.PI / 2;
    lavaPool.position.y = 142;
    kaalGroup.add(craterRim, lavaPool);

    const pylonGeo = this.addGeo(new THREE.BoxGeometry(26, 170, 26));
    const pylons = new THREE.InstancedMesh(pylonGeo, obsidianMat, 4);
    const orbs = new THREE.InstancedMesh(this.addGeo(new THREE.SphereGeometry(14, 8, 8)), volcanoCoreMat, 4);
    for (let p = 0; p < 4; p += 1) {
      const ang = (p / 4) * Math.PI * 2 + Math.PI / 4;
      this.dummy.rotation.set(0, ang, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.position.set(Math.cos(ang) * 480, 92, Math.sin(ang) * 480);
      this.dummy.updateMatrix();
      pylons.setMatrixAt(p, this.dummy.matrix);

      this.dummy.position.set(Math.cos(ang) * 480, 186, Math.sin(ang) * 480);
      this.dummy.updateMatrix();
      orbs.setMatrixAt(p, this.dummy.matrix);
    }
    pylons.instanceMatrix.needsUpdate = true;
    orbs.instanceMatrix.needsUpdate = true;
    kaalGroup.add(pylons, orbs);
    this.group.add(kaalGroup);

    // 2. INS Vikrant-Class Aircraft Carrier Strike Group in open sea off Tara Isles (WP 05)
    const carrierGroup = new THREE.Group();
    carrierGroup.position.set(48200, 0, 33800);
    carrierGroup.rotation.y = 0.42;

    const hullMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.6 }));
    const deckMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.85 }));
    const stripMat = this.addMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.9 }),
    );
    const carrierHull = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(74, 22, 340)), hullMat);
    carrierHull.position.y = 10;
    const carrierDeck = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(88, 4, 328)), deckMat);
    carrierDeck.position.y = 22.5;
    const runwayStrip = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(3.2, 0.6, 290)), stripMat);
    runwayStrip.position.set(-8, 24.8, 0);
    runwayStrip.rotation.y = 0.14;
    const island = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(16, 36, 54)), hullMat);
    island.position.set(30, 40, -18);
    const radarDome = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(14, 3, 4)), stripMat);
    radarDome.position.set(30, 62, -18);
    radars.push(radarDome);
    carrierGroup.add(carrierHull, carrierDeck, runwayStrip, island, radarDome);
    this.colliderBoxes.push({
      cx: carrierGroup.position.x,
      baseY: 0,
      cz: carrierGroup.position.z,
      w: 110,
      h: 48,
      d: 340,
    });
    this.group.add(carrierGroup);

    // 3. Vayu Hydroelectric Arch Dam (WP 42)
    const damWp = WAYPOINT_BY_ID['42'];
    const damY = Math.max(40, sampleTerrainHeight(damWp.x, damWp.z, true));
    const damGroup = new THREE.Group();
    damGroup.position.set(damWp.x, damY - 25, damWp.z);
    damGroup.rotation.y = -0.35;
    const concreteMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0x8b95a3, roughness: 0.82 }));
    const damWall = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(460, 128, 38)), concreteMat);
    damWall.position.y = 64;
    damGroup.add(damWall);
    const spill = new THREE.Mesh(this.addGeo(new THREE.PlaneGeometry(240, 118)), this.waterfallMat);
    spill.position.set(0, 60, 21);
    damGroup.add(spill);
    this.group.add(damGroup);
    this.colliderBoxes.push({ cx: damWp.x, baseY: damY - 25, cz: damWp.z, w: 460, h: 128, d: 60 });

    // 4. Shakti Thermal Cooling Towers & Steam Plumes (WP 43 / Maya West corridor)
    const shakti = WAYPOINT_BY_ID['43'];
    const sGround = Math.max(12, sampleTerrainHeight(shakti.x, shakti.z, true));
    const towerGeo = this.addGeo(new THREE.CylinderGeometry(34, 52, 124, 14, 1, true));
    const steamMat = this.addMat(
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    const steamGeo = this.addGeo(new THREE.SphereGeometry(28, 10, 8));
    for (let t = 0; t < 3; t += 1) {
      const tx = shakti.x + (t - 1) * 145;
      const tz = shakti.z + (t % 2) * 85;
      const cooling = new THREE.Mesh(towerGeo, concreteMat);
      cooling.position.set(tx, sGround + 60, tz);
      this.group.add(cooling);
      const steam = new THREE.Mesh(steamGeo, steamMat);
      steam.position.set(tx, sGround + 148, tz);
      steam.userData.baseY = sGround + 132;
      steam.userData.phase = t * 2.1;
      steamRings.push(steam);
      this.group.add(steam);
    }

    return { volcanoCoreMat, radars, steamRings };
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
          void main() {
            float flowA = fract(vUv.y * 5.2 + uTime * 2.15);
            float flowB = fract(vUv.y * 9.5 + uTime * 3.4 + sin(vUv.x * 18.0) * 0.12);
            float streak = sin(vUv.x * 46.0 + sin(vUv.y * 8.0 + uTime)) * 0.5 + 0.5;
            float baseSplash = (1.0 - smoothstep(0.0, 0.28, vUv.y));
            float foam = clamp(flowA * 0.45 + flowB * 0.35 + baseSplash * 0.72, 0.0, 1.0);
            float alpha = (0.48 + 0.44 * streak + baseSplash * 0.35) * smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
            vec3 col = mix(vec3(0.32, 0.74, 0.92), vec3(0.95, 0.99, 1.0), foam * 0.85);
            gl_FragColor = vec4(col, clamp(alpha * 0.88, 0.0, 0.95));
          }
        `,
      }),
    );

    const mesh = new THREE.Mesh(this.addGeo(new THREE.PlaneGeometry(340, 240)), mat);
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

    const towerMat = this.addMat(new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.45 }));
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
        emissive: 0x55e6ff,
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
        emissive: 0x55e6ff,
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

  triggerGateBurst(pos: THREE.Vector3, colorHex: string, lookTarget?: THREE.Vector3): void {
    this.gateBurstMesh.position.copy(pos);
    if (lookTarget) this.gateBurstMesh.lookAt(lookTarget);
    this.gateBurstMat.color.set(colorHex);
    this.gateBurstMesh.scale.setScalar(1.0);
    this.gateBurstMesh.visible = true;
    this.gateBurstTime = 0;
  }

  setRouteGates(waypointIds: string[], colorHex: string): void {
    while (this.gatesGroup.children.length > 0) {
      this.gatesGroup.remove(this.gatesGroup.children[0]);
    }
    this.gates.length = 0;

    // Segmented outer aviation ring + inner beacon ring + 4 directional chevrons
    const segGeo = this.addGeo(new THREE.TorusGeometry(142, 6.2, 10, 18, Math.PI * 0.36));
    const innerGeo = this.addGeo(new THREE.TorusGeometry(122, 2.4, 8, 42));
    const chevGeo = this.addGeo(new THREE.ConeGeometry(11, 28, 4));
    chevGeo.rotateX(Math.PI / 2);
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
      } else if (i > 0) {
        const prevPos = getWaypointWorldPos(waypointIds[i - 1]);
        g.lookAt(pos.x * 2 - prevPos.x, pos.y * 2 - prevPos.y, pos.z * 2 - prevPos.z);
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

      const coreMat = this.addMat(
        new THREE.MeshBasicMaterial({
          color: baseColor.clone(),
          transparent: true,
          opacity: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );

      const chevronGroup = new THREE.Group();
      for (let s = 0; s < 4; s += 1) {
        const seg = new THREE.Mesh(segGeo, ringMat);
        seg.rotation.z = s * (Math.PI / 2) + 0.22;
        chevronGroup.add(seg);

        const chev = new THREE.Mesh(chevGeo, ringMat);
        const angle = s * (Math.PI / 2);
        chev.position.set(Math.cos(angle) * 148, Math.sin(angle) * 148, 8);
        chevronGroup.add(chev);
      }

      const innerMesh = new THREE.Mesh(innerGeo, ringMat);
      const ringMesh = new THREE.Mesh(this.addGeo(new THREE.CircleGeometry(118, 32)), coreMat);
      g.add(chevronGroup, innerMesh, ringMesh);

      this.gatesGroup.add(g);
      this.gates.push({
        waypointId: id,
        group: g,
        ringMesh,
        innerMesh,
        chevronGroup,
        ringMat,
        coreMat,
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
    weather: WeatherId = 'clear',
    windIntensity = 0.25,
    jetPos?: THREE.Vector3,
    taxiGuidanceActive = false,
  ): void {
    this.gatesGroup.visible = showGates;
    for (let i = 0; i < this.gates.length; i += 1) {
      const gate = this.gates[i];
      const isCurrent = i === activeGateIndex;
      const isNext = i === activeGateIndex + 1;
      const isPassed = i < activeGateIndex;
      gate.group.visible = showGates && !isPassed && (isCurrent || isNext);
      gate.chevronGroup.visible = isCurrent;
      if (isCurrent) {
        const pulse = 1 + 0.055 * Math.sin(elapsed * 5.0);
        gate.group.scale.setScalar(pulse);
        gate.chevronGroup.rotation.z = elapsed * 0.45;
        gate.ringMat.emissiveIntensity = isNight ? 3.4 : 2.75;
        gate.coreMat.opacity = 0.1;
      } else {
        gate.group.scale.setScalar(0.84);
        gate.chevronGroup.rotation.z = elapsed * 0.18;
        gate.ringMat.emissiveIntensity = isNext ? 1.25 : 0.65;
        gate.coreMat.opacity = 0.03;
      }
    }

    // Gate crossing burst animation
    if (this.gateBurstTime >= 0) {
      this.gateBurstTime += delta;
      const t = this.gateBurstTime / 0.55;
      if (t >= 1) {
        this.gateBurstTime = -1;
        this.gateBurstMesh.visible = false;
      } else {
        this.gateBurstMesh.scale.setScalar(1 + t * 2.2);
        this.gateBurstMat.opacity = (1 - t) * 0.85;
      }
    }

    // Airport animations (ATC radar, windsock, PAPI 3.0 deg glide slope, taxiway chevrons, rabbit strobes)
    this.atcRadar.rotation.y = elapsed * 1.4;
    this.windsock.rotation.y = Math.sin(elapsed * 2.1) * 0.2 * (0.5 + windIntensity);
    const activeRabbit = Math.floor(elapsed * 10) % this.approachLights.length;
    for (let i = 0; i < this.approachLights.length; i += 1) {
      this.approachLights[i].scale.setScalar(i === activeRabbit ? 1.45 : 0.9);
    }
    this.approachMat.emissiveIntensity = isNight ? 3.6 : 2.1;

    if (jetPos && this.papiMats.length === 4) {
      const vayu = WAYPOINT_BY_ID['01'];
      const horizDist = Math.max(120, Math.hypot(jetPos.x - vayu.x, jetPos.z - vayu.z));
      const glideDeg = THREE.MathUtils.radToDeg(Math.atan2(Math.max(0, jetPos.y - 35), horizDist));
      const thresholds = [2.5, 2.8, 3.2, 3.5];
      for (let i = 0; i < 4; i += 1) {
        const isWhite = glideDeg >= thresholds[i];
        this.papiMats[i].emissive.setHex(isWhite ? 0xf8fafc : 0xef4444);
        this.papiMats[i].emissiveIntensity = isNight ? 3.8 : 2.8;
      }
    }

    const activeTaxiPulse = Math.floor(elapsed * 5) % Math.max(1, this.taxiChevrons.length);
    this.taxiMat.emissiveIntensity = taxiGuidanceActive ? 2.4 : isNight ? 0.65 : 0.15;
    for (let i = 0; i < this.taxiChevrons.length; i += 1) {
      this.taxiChevrons[i].scale.setScalar(taxiGuidanceActive && i === activeTaxiPulse ? 1.45 : 1.0);
    }

    // Setu Bridge moving traffic
    for (let i = 0; i < this.bridgeCars.length; i += 1) {
      const bc = this.bridgeCars[i];
      bc.x += bc.dir * bc.speed * delta;
      if (bc.x > 1800) bc.x = -1800;
      if (bc.x < -1800) bc.x = 1800;
      this.dummy.position.set(bc.x, 53.5, bc.zOff);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.bridgeTrafficMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.bridgeTrafficMesh.instanceMatrix.needsUpdate = true;

    // Maya City + Traffic + Wet Road SSR
    this.cityGroup.visible = cityEnabled;
    this.cityWindowMat.emissiveIntensity = isNight ? 1.35 : 0.08;
    const isWet = weather.includes('rain') || weather.includes('storm');
    this.cityRoadMat.roughness = isWet ? 0.14 : ssrEnabled ? 0.22 : 0.72;
    this.cityRoadMat.metalness = isWet || ssrEnabled ? 0.52 : 0.08;
    this.cityRoadMat.envMapIntensity = isWet || ssrEnabled ? 1.6 : 0.5;

    if (cityEnabled) {
      const maya = WAYPOINT_BY_ID['03'];
      for (let i = 0; i < this.trafficAgents.length; i += 1) {
        const car = this.trafficAgents[i];
        if (car.axis === 'x') {
          car.x += car.dir * car.speed * delta;
          if (car.x > maya.x + 1500) car.x = maya.x - 1500;
          if (car.x < maya.x - 1500) car.x = maya.x + 1500;
        } else {
          car.z += car.dir * car.speed * delta;
          if (car.z > maya.z + 1250) car.z = maya.z - 1250;
          if (car.z < maya.z - 1250) car.z = maya.z + 1250;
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

    // Hot locations animation (volcanic magma glow, rooftop strobes, carrier radar, cooling tower steam)
    this.hotVolcanoCoreMat.emissiveIntensity = 2.1 + Math.sin(elapsed * 2.4) * 0.75;
    this.rooftopStrobeMat.emissiveIntensity =
      Math.sin(elapsed * 4.5) > 0.35 ? (isNight ? 3.8 : 2.2) : 0.25;
    for (const r of this.hotRadarMeshes) {
      r.rotation.y = elapsed * 1.8;
    }
    for (const s of this.hotSteamRings) {
      const baseY = Number(s.userData.baseY ?? 150);
      const phase = Number(s.userData.phase ?? 0);
      const cycle = ((elapsed * 0.35 + phase) % 1);
      s.position.y = baseY + cycle * 95;
      s.scale.setScalar(0.8 + cycle * 1.45);
    }

    if (formationTargetPos && formationTargetQuat) {
      this.formationRing.visible = true;
      this.formationRing.position.copy(formationTargetPos);
      this.formationRing.quaternion.copy(formationTargetQuat);
    } else {
      this.formationRing.visible = false;
    }
  }

  getGateFrame(index: number): {
    center: THREE.Vector3;
    forward: THREE.Vector3;
    right: THREE.Vector3;
    up: THREE.Vector3;
    radius: number;
  } | null {
    const g = this.gates[index];
    if (!g) return null;
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(g.group.quaternion).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(g.group.quaternion).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(g.group.quaternion).normalize();
    return { center: g.position, forward, right, up, radius: g.radius };
  }

  dispose(): void {
    for (const t of this.textures) t.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
