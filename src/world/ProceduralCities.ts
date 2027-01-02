import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WAYPOINT_BY_ID, type CityStyleId } from '../data/worldData';
import { createSeededRandom } from '../utils/random';
import { getCityFacadePbrSet } from './PbrTextureLibrary';
import { sampleTerrainHeight } from './TerrainHeight';

interface CityBuildingPlacement {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  color: THREE.Color;
  kind: 'tower' | 'dome' | 'industrial' | 'hangar';
}

/**
 * Procedural 3D city generator for Indraprastha, Vajrapura, Garuda Nagar, Ratnapura,
 * and Chandrapura (complementing Maya City in Landmarks.ts) using GPU-instanced meshes.
 */
export class ProceduralCities {
  readonly group = new THREE.Group();
  readonly colliderBoxes: { cx: number; baseY: number; cz: number; w: number; h: number; d: number }[] = [];
  private readonly boxMesh: THREE.InstancedMesh;
  private readonly domeMesh: THREE.InstancedMesh;
  private readonly boxMat: THREE.MeshStandardMaterial;
  private readonly domeMat: THREE.MeshStandardMaterial;

  constructor() {
    const placements: CityBuildingPlacement[] = [];
    const rand = createSeededRandom(9601);

    const citySpecs: { wpId: string; style: CityStyleId; count: number; radius: number }[] = [
      { wpId: '13', style: 'indraprastha', count: 140, radius: 2200 },
      { wpId: '14', style: 'vajrapura', count: 110, radius: 2000 },
      { wpId: '15', style: 'garuda-nagar', count: 75, radius: 1800 },
      { wpId: '16', style: 'ratnapura', count: 95, radius: 1650 },
      { wpId: '17', style: 'chandrapura', count: 105, radius: 1750 },
    ];

    for (const spec of citySpecs) {
      const wp = WAYPOINT_BY_ID[spec.wpId];
      if (!wp) continue;

      // Central monument / landmark per city
      const centerH = Math.max(2, sampleTerrainHeight(wp.x, wp.z, true));
      if (spec.style === 'indraprastha') {
        // Capital dome & ceremonial plaza
        placements.push({
          x: wp.x,
          y: centerH,
          z: wp.z,
          w: 140,
          h: 65,
          d: 140,
          rotY: 0,
          color: new THREE.Color('#e4c89b'),
          kind: 'dome',
        });
      } else if (spec.style === 'garuda-nagar') {
        // Large aviation museum & terminal concourse
        placements.push({
          x: wp.x,
          y: centerH,
          z: wp.z,
          w: 220,
          h: 36,
          d: 110,
          rotY: 0.35,
          color: new THREE.Color('#cbd5e1'),
          kind: 'hangar',
        });
      }

      for (let i = 0; i < spec.count; i += 1) {
        const angle = rand() * Math.PI * 2;
        const dist = 180 + Math.sqrt(rand()) * spec.radius;
        const x = wp.x + Math.cos(angle) * dist;
        const z = wp.z + Math.sin(angle) * dist;
        const ground = sampleTerrainHeight(x, z, true);
        if (ground < 3) continue;

        let w = 40 + rand() * 55;
        let d = 40 + rand() * 55;
        let h = 24 + rand() * 75;
        let kind: CityBuildingPlacement['kind'] = 'tower';
        const col = new THREE.Color('#64748b');

        if (spec.style === 'indraprastha') {
          const isMonument = rand() < 0.16;
          kind = isMonument ? 'dome' : 'tower';
          h = isMonument ? 32 + rand() * 35 : 28 + rand() * 65;
          col.set(isMonument ? '#e7cfa6' : rand() < 0.5 ? '#c49b76' : '#94a3b8');
        } else if (spec.style === 'vajrapura') {
          kind = 'industrial';
          w = 70 + rand() * 90;
          d = 55 + rand() * 80;
          h = 18 + rand() * 42;
          col.set(rand() < 0.4 ? '#475569' : rand() < 0.7 ? '#78716c' : '#b45309');
        } else if (spec.style === 'garuda-nagar') {
          kind = rand() < 0.45 ? 'hangar' : 'tower';
          w = kind === 'hangar' ? 95 + rand() * 80 : 42 + rand() * 45;
          h = kind === 'hangar' ? 22 + rand() * 18 : 26 + rand() * 55;
          col.set(kind === 'hangar' ? '#cbd5e1' : '#334155');
        } else if (spec.style === 'ratnapura') {
          h = 14 + rand() * 38;
          col.set(rand() < 0.5 ? '#f1f5f9' : rand() < 0.8 ? '#e2c9a6' : '#38bdf8');
        } else if (spec.style === 'chandrapura') {
          h = 18 + rand() * 55;
          col.set(rand() < 0.5 ? '#cbd5e1' : '#64748b');
        }

        placements.push({
          x,
          y: ground,
          z,
          w,
          h,
          d,
          rotY: rand() * Math.PI,
          color: col,
          kind,
        });
      }
    }

    const boxes = placements.filter((p) => p.kind !== 'dome');
    const domes = placements.filter((p) => p.kind === 'dome');

    const facadePbr = getCityFacadePbrSet(8);
    this.boxMat = new THREE.MeshStandardMaterial({
      map: facadePbr.map,
      normalMap: facadePbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: facadePbr.roughnessMap,
      emissiveMap: facadePbr.emissiveMap,
      roughness: 0.72,
      metalness: 0.28,
      emissive: new THREE.Color('#ffcf75'),
      emissiveIntensity: 0.06,
    });
    this.domeMat = new THREE.MeshStandardMaterial({
      roughness: 0.5,
      metalness: 0.2,
      emissive: new THREE.Color('#ffdca8'),
      emissiveIntensity: 0.04,
    });

    // Stepped 3D architectural skyscraper (podium + main tower + setback crown + rooftop HVAC plinth)
    const pPodium = new THREE.BoxGeometry(1.04, 0.22, 1.04);
    pPodium.translate(0, 0.11, 0);
    const pShaft = new THREE.BoxGeometry(0.86, 0.64, 0.86);
    pShaft.translate(0, 0.54, 0);
    const pCrown = new THREE.BoxGeometry(0.62, 0.14, 0.62);
    pCrown.translate(0, 0.93, 0);
    const pMast = new THREE.BoxGeometry(0.14, 0.10, 0.14);
    pMast.translate(0.1, 1.03, -0.08);
    const boxGeo = mergeGeometries([pPodium, pShaft, pCrown, pMast]) ?? new THREE.BoxGeometry(1, 1, 1);
    pPodium.dispose();
    pShaft.dispose();
    pCrown.dispose();
    pMast.dispose();
    this.boxMesh = new THREE.InstancedMesh(boxGeo, this.boxMat, Math.max(1, boxes.length));
    this.boxMesh.castShadow = false;
    this.boxMesh.receiveShadow = true;
    this.boxMesh.frustumCulled = true;

    const domeGeo = new THREE.CylinderGeometry(0.45, 0.6, 1, 12);
    domeGeo.translate(0, 0.5, 0);
    this.domeMesh = new THREE.InstancedMesh(domeGeo, this.domeMat, Math.max(1, domes.length));
    this.domeMesh.castShadow = false;
    this.domeMesh.receiveShadow = true;
    this.domeMesh.frustumCulled = true;

    const dummy = new THREE.Object3D();
    boxes.forEach((b, i) => {
      dummy.position.set(b.x, b.y - 2, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      this.boxMesh.setMatrixAt(i, dummy.matrix);
      this.boxMesh.setColorAt(i, b.color);
      const maxSpan = Math.max(b.w, b.d);
      this.colliderBoxes.push({ cx: b.x, baseY: b.y - 2, cz: b.z, w: maxSpan, h: b.h, d: maxSpan });
    });
    this.boxMesh.instanceMatrix.needsUpdate = true;
    if (this.boxMesh.instanceColor) this.boxMesh.instanceColor.needsUpdate = true;

    domes.forEach((d, i) => {
      dummy.position.set(d.x, d.y - 2, d.z);
      dummy.rotation.set(0, d.rotY, 0);
      dummy.scale.set(d.w, d.h, d.d);
      dummy.updateMatrix();
      this.domeMesh.setMatrixAt(i, dummy.matrix);
      this.domeMesh.setColorAt(i, d.color);
    });
    this.domeMesh.instanceMatrix.needsUpdate = true;
    if (this.domeMesh.instanceColor) this.domeMesh.instanceColor.needsUpdate = true;

    this.group.add(this.boxMesh, this.domeMesh);
  }

  update(visible: boolean, isNight: boolean): void {
    this.group.visible = visible;
    if (!visible) return;
    const targetEmissive = isNight ? 0.52 : 0.04;
    this.boxMat.emissiveIntensity = targetEmissive;
    this.domeMat.emissiveIntensity = isNight ? 0.35 : 0.03;
  }

  dispose(): void {
    this.boxMesh.geometry.dispose();
    this.domeMesh.geometry.dispose();
    this.boxMat.dispose();
    this.domeMat.dispose();
  }
}
