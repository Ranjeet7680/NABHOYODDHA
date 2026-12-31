import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WAYPOINT_BY_ID, WORLD_SIZE_M } from '../data/worldData';
import { createSeededRandom } from '../utils/random';
import { ChunkTerrainStreamer } from './ChunkTerrainStreamer';
import {
  distanceToMajorRoads,
  distanceToRiver,
  distanceToRunways,
  sampleTerrainHeight,
} from './TerrainHeight';

function sampleGridHeight(pos: Float32Array, segs: number, x: number, z: number): number {
  const cols = segs + 1;
  const u = Math.max(0, Math.min(segs - 0.0001, (x / WORLD_SIZE_M) * segs));
  const v = Math.max(0, Math.min(segs - 0.0001, (z / WORLD_SIZE_M) * segs));
  const ix = Math.floor(u);
  const iz = Math.floor(v);
  const fx = u - ix;
  const fz = v - iz;
  const i00 = (iz * cols + ix) * 3 + 1;
  const i10 = (iz * cols + ix + 1) * 3 + 1;
  const i01 = ((iz + 1) * cols + ix) * 3 + 1;
  const i11 = ((iz + 1) * cols + ix + 1) * 3 + 1;
  const h0 = pos[i00] + (pos[i10] - pos[i00]) * fx;
  const h1 = pos[i01] + (pos[i11] - pos[i01]) * fx;
  return h0 + (h1 - h0) * fz;
}

function sampleGridNy(pos: Float32Array, segs: number, x: number, z: number): number {
  const step = 120;
  const hx = sampleGridHeight(pos, segs, x + step, z) - sampleGridHeight(pos, segs, x - step, z);
  const hz = sampleGridHeight(pos, segs, x, z + step) - sampleGridHeight(pos, segs, x, z - step);
  const len = Math.hypot(hx, 2 * step, hz);
  return (2 * step) / Math.max(1, len);
}

// Deterministic terrain & minimap cache so StrictMode / page re-entry mounts instantaneously
let cachedTerrain: {
  segs: number;
  baseGridXZ: Float32Array;
  ridgedPositions: Float32Array;
  ridgedColors: Float32Array;
  ridgedNormals: Float32Array;
  heightData: Uint8Array;
  heightSize: number;
  miniMapDataUrl: string;
} | null = null;

export class NilaCoastWorld {
  readonly group = new THREE.Group();
  readonly terrainMesh: THREE.Mesh;
  readonly terrainMat: THREE.MeshStandardMaterial;
  readonly heightTexture: THREE.DataTexture;
  readonly miniMapDataUrl: string;

  private readonly pineMesh: THREE.InstancedMesh;
  private readonly chunkStreamer: ChunkTerrainStreamer;
  private readonly broadleafMesh: THREE.InstancedMesh;
  private readonly palmMesh: THREE.InstancedMesh;
  private readonly rockMesh: THREE.InstancedMesh;
  private readonly foliageLowMesh: THREE.InstancedMesh;

  private readonly pinePlaced: number;
  private readonly broadleafPlaced: number;
  private readonly palmPlaced: number;
  private readonly rockPlaced: number;

  private readonly foliageMat: THREE.MeshStandardMaterial;
  private readonly rockMat: THREE.MeshStandardMaterial;

  private basicPositions: Float32Array | null = null;
  private readonly ridgedPositions: Float32Array;
  private basicColors: Float32Array | null = null;
  private readonly ridgedColors: Float32Array;
  private basicNormals: Float32Array | null = null;
  private readonly ridgedNormals: Float32Array;
  private readonly baseGridXZ: Float32Array;
  private currentRidged = true;

  constructor() {
    const segs = 180;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE_M, WORLD_SIZE_M, segs, segs);
    geo.rotateX(-Math.PI / 2);
    geo.translate(WORLD_SIZE_M / 2, 0, WORLD_SIZE_M / 2);

    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const count = posAttr.count;

    const cSand = new THREE.Color('#c7b285');
    const cMeadow = new THREE.Color('#3e6835');
    const cField = new THREE.Color('#5a7538');
    const cForest = new THREE.Color('#214228');
    const cSoil = new THREE.Color('#594c3c');
    const cRock = new THREE.Color('#585d64');
    const cCliff = new THREE.Color('#464a52');
    const cSnow = new THREE.Color('#e6eef7');
    const cRiver = new THREE.Color('#1f6b7a');
    const cTmp = new THREE.Color();

    const vayu = WAYPOINT_BY_ID['01'];
    const maya = WAYPOINT_BY_ID['03'];

    const computeTerrainPass = (
      ridged: boolean,
      outPos: Float32Array,
      outCol: Float32Array,
      gridXZ: Float32Array,
    ) => {
      const cols = segs + 1;
      const cellStep = WORLD_SIZE_M / segs;
      for (let i = 0; i < count; i += 1) {
        const x = gridXZ[i * 2];
        const z = gridXZ[i * 2 + 1];
        outPos[i * 3] = x;
        outPos[i * 3 + 1] = sampleTerrainHeight(x, z, ridged);
        outPos[i * 3 + 2] = z;
      }

      for (let i = 0; i < count; i += 1) {
        const x = outPos[i * 3];
        const h = outPos[i * 3 + 1];
        const z = outPos[i * 3 + 2];

        const dRiver = distanceToRiver(x, z);
        const dPlains = Math.min(Math.hypot(x - vayu.x, z - vayu.z), Math.hypot(x - maya.x, z - maya.z));
        const macroPatch = Math.sin(x * 0.00045) * Math.cos(z * 0.00045) * 0.5 + 0.5;

        if (h < 5.5) {
          cTmp.copy(cSand);
        } else if (dRiver < 340 && h < 210) {
          cTmp.copy(cRiver).lerp(cMeadow, THREE.MathUtils.clamp((dRiver - 150) / 190, 0, 1));
        } else if (h < 220) {
          cTmp.copy(cMeadow).lerp(cForest, THREE.MathUtils.clamp((h - 35) / 185, 0, 1));
          if (dPlains < 8500 && h > 16 && h < 110) {
            cTmp.lerp(cField, macroPatch * 0.48);
          }
          // Arid canyon & sandstone desert biome in western/northwestern arid basin
          if (x < 10500 && z < 16500 && dRiver > 1200) {
            const desertBlend =
              THREE.MathUtils.clamp((10500 - x) / 4500, 0, 1) *
              THREE.MathUtils.clamp((16500 - z) / 5000, 0, 1);
            cTmp.lerp(cSand, desertBlend * 0.72).lerp(cSoil, desertBlend * macroPatch * 0.35);
          }
          cTmp.lerp(cSoil, (1 - macroPatch) * 0.16);
        } else if (h < 780) {
          cTmp.copy(cForest).lerp(cRock, THREE.MathUtils.clamp((h - 220) / 380, 0, 1));
        } else {
          cTmp.copy(cRock).lerp(cSnow, THREE.MathUtils.clamp((h - 780) / 260, 0, 1));
        }

        if (ridged && h > 12) {
          const ix = i % cols;
          const iz = (i / cols) | 0;
          const il = iz * cols + Math.max(0, ix - 1);
          const ir = iz * cols + Math.min(segs, ix + 1);
          const id = Math.max(0, iz - 1) * cols + ix;
          const iu = Math.min(segs, iz + 1) * cols + ix;
          const dhx = (outPos[ir * 3 + 1] - outPos[il * 3 + 1]) / (Math.max(1, (ix < segs && ix > 0 ? 2 : 1)) * cellStep);
          const dhz = (outPos[iu * 3 + 1] - outPos[id * 3 + 1]) / (Math.max(1, (iz < segs && iz > 0 ? 2 : 1)) * cellStep);
          const ny = 1 / Math.hypot(dhx, 1, dhz);
          if (ny < 0.89) {
            cTmp.lerp(cCliff, THREE.MathUtils.clamp((0.89 - ny) * 3.8, 0, 0.88));
          }
        }

        outCol[i * 3] = cTmp.r;
        outCol[i * 3 + 1] = cTmp.g;
        outCol[i * 3 + 2] = cTmp.b;
      }
    };

    if (!cachedTerrain || cachedTerrain.segs !== segs) {
      const baseGridXZ = new Float32Array(count * 2);
      for (let i = 0; i < count; i += 1) {
        baseGridXZ[i * 2] = posAttr.getX(i);
        baseGridXZ[i * 2 + 1] = posAttr.getZ(i);
      }
      const ridgedPositions = new Float32Array(count * 3);
      const ridgedColors = new Float32Array(count * 3);
      computeTerrainPass(true, ridgedPositions, ridgedColors, baseGridXZ);
      geo.setAttribute('position', new THREE.BufferAttribute(ridgedPositions.slice(), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(ridgedColors.slice(), 3));
      geo.computeVertexNormals();
      const ridgedNormals = new Float32Array((geo.attributes.normal as THREE.BufferAttribute).array as Float32Array);

      const baked = this.bakeMapTextures(ridgedPositions, segs);
      cachedTerrain = {
        segs,
        baseGridXZ,
        ridgedPositions,
        ridgedColors,
        ridgedNormals,
        heightData: baked.heightTex.image.data as Uint8Array,
        heightSize: baked.heightTex.image.width,
        miniMapDataUrl: baked.miniMapDataUrl,
      };
      baked.heightTex.dispose();
    } else {
      geo.setAttribute('position', new THREE.BufferAttribute(cachedTerrain.ridgedPositions.slice(), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cachedTerrain.ridgedColors.slice(), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(cachedTerrain.ridgedNormals.slice(), 3));
    }

    this.baseGridXZ = cachedTerrain.baseGridXZ;
    this.ridgedPositions = cachedTerrain.ridgedPositions;
    this.ridgedColors = cachedTerrain.ridgedColors;
    this.ridgedNormals = cachedTerrain.ridgedNormals;
    this.terrainPassBuilder = (ridged, outPos, outCol) =>
      computeTerrainPass(ridged, outPos, outCol, this.baseGridXZ);

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.03,
      envMapIntensity: 0.48,
    });

    // Multi-scale triplanar rock striations, agricultural patch variation, and derivative bump shading
    this.terrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWetness = { value: 0.0 };
      shader.uniforms.uDetail = { value: 1.0 };
      shader.uniforms.uWorldOrigin = { value: new THREE.Vector3(0, 0, 0) };
      shader.uniforms.uCloudShadowWind = { value: new THREE.Vector2(0, 0) };
      shader.uniforms.uCloudShadowStrength = { value: 0.0 };
      this.terrainMat.userData.shader = shader;

      shader.vertexShader =
        'uniform vec3 uWorldOrigin;\nvarying vec3 vWorldTerrainPos;\nvarying vec3 vWorldTerrainNorm;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vWorldTerrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz + uWorldOrigin;
           vWorldTerrainNorm = normalize(mat3(modelMatrix) * objectNormal);`,
        );

      shader.fragmentShader =
        `uniform float uWetness;\nuniform float uDetail;\nuniform vec2 uCloudShadowWind;\nuniform float uCloudShadowStrength;\nvarying vec3 vWorldTerrainPos;\nvarying vec3 vWorldTerrainNorm;
         float tHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
         float tNoise(vec2 p){
           vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
           return mix(mix(tHash(i), tHash(i+vec2(1,0)), u.x), mix(tHash(i+vec2(0,1)), tHash(i+vec2(1,1)), u.x), u.y);
         }
         float tFbm(vec2 p){
           return 0.65 * tNoise(p) + 0.35 * tNoise(p * 2.13);
         }\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float macroPatch = tFbm(vWorldTerrainPos.xz * 0.0014);
           float midDetail = tNoise(vWorldTerrainPos.xz * 0.0095);
           float microGrain = tNoise(vWorldTerrainPos.xz * 0.075);
           float slope = 1.0 - clamp(vWorldTerrainNorm.y, 0.0, 1.0);

           // Triplanar cliff strata bands on steep slopes
           float rockStrata = tNoise(vec2(vWorldTerrainPos.x * 0.018 + vWorldTerrainPos.z * 0.018, vWorldTerrainPos.y * 0.055));
           vec3 cliffColor = mix(vec3(0.24, 0.26, 0.30), vec3(0.45, 0.43, 0.40), rockStrata);

           // Organic domain-warped countryside variation (breaks up flat plains naturally)
           vec2 warpedPos = vWorldTerrainPos.xz + vec2(macroPatch, 1.0 - macroPatch) * 240.0;
           float flatMask = (1.0 - smoothstep(0.03, 0.14, slope)) * smoothstep(14.0, 32.0, vWorldTerrainPos.y) * (1.0 - smoothstep(65.0, 140.0, vWorldTerrainPos.y));
           float patchKind = tHash(floor(warpedPos * 0.0014));
           vec3 cropTint = mix(vec3(0.20, 0.37, 0.16), vec3(0.42, 0.43, 0.22), patchKind);

           vec3 patchTint = mix(vec3(0.72, 0.85, 0.68), vec3(1.12, 1.03, 0.82), macroPatch);
           float detailShade = 0.72 + midDetail * 0.36 + microGrain * 0.18 - slope * 0.22;
           vec3 detailAlbedo = diffuseColor.rgb * patchTint * detailShade;
           detailAlbedo = mix(detailAlbedo, cropTint * detailShade, flatMask * 0.34);
           detailAlbedo = mix(detailAlbedo, cliffColor * (0.78 + 0.35 * microGrain), smoothstep(0.18, 0.48, slope));

           // Slope-based alpine snow accumulation (flatter high-altitude valleys retain snow, steep faces reveal rock)
           float snowAlt = smoothstep(640.0, 960.0, vWorldTerrainPos.y + macroPatch * 110.0);
           float snowFlat = 1.0 - smoothstep(0.20, 0.48, slope);
           float snowMask = snowAlt * snowFlat;
           vec3 snowAlbedo = vec3(0.84, 0.89, 0.95) * (0.86 + 0.14 * microGrain);
           detailAlbedo = mix(detailAlbedo, snowAlbedo, snowMask * 0.92);

           // Cloud shadow field synchronized with VolumetricClouds weather cells (WO-05)
           float c1 = tNoise((vWorldTerrainPos.xz - uCloudShadowWind) * 0.00018);
           float c2 = tNoise((vWorldTerrainPos.xz - uCloudShadowWind * 0.7) * 0.00043);
           float cloudCov = smoothstep(0.54, 0.80, c1 * 0.65 + c2 * 0.35);
           detailAlbedo *= mix(1.0, 0.44, cloudCov * uCloudShadowStrength);

           diffuseColor.rgb = mix(diffuseColor.rgb, detailAlbedo, uDetail);`,
        ).replace(
          `#include <roughnessmap_fragment>`,
          `#include <roughnessmap_fragment>
           roughnessFactor = mix(roughnessFactor, 0.16, uWetness * (1.0 - smoothstep(20.0, 350.0, vWorldTerrainPos.y)));`,
        );
    };
    this.terrainMat.customProgramCacheKey = () => 'nila-terrain-v3';

    this.terrainMesh = new THREE.Mesh(geo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.castShadow = false;
    this.group.add(this.terrainMesh);

    const heightTex = new THREE.DataTexture(
      cachedTerrain.heightData,
      cachedTerrain.heightSize,
      cachedTerrain.heightSize,
      THREE.RGBAFormat,
    );
    heightTex.needsUpdate = true;
    heightTex.minFilter = THREE.LinearFilter;
    heightTex.magFilter = THREE.LinearFilter;
    this.heightTexture = heightTex;
    this.miniMapDataUrl = cachedTerrain.miniMapDataUrl;

    const veg = this.createProceduralVegetation(segs);
    this.pineMesh = veg.pineMesh;
    this.broadleafMesh = veg.broadleafMesh;
    this.palmMesh = veg.palmMesh;
    this.rockMesh = veg.rockMesh;
    this.foliageLowMesh = veg.lowMesh;
    this.pinePlaced = veg.pinePlaced;
    this.broadleafPlaced = veg.broadleafPlaced;
    this.palmPlaced = veg.palmPlaced;
    this.rockPlaced = veg.rockPlaced;
    this.foliageMat = veg.foliageMat;
    this.rockMat = veg.rockMat;

    this.group.add(
      this.pineMesh,
      this.broadleafMesh,
      this.palmMesh,
      this.rockMesh,
      this.foliageLowMesh,
    );

    this.chunkStreamer = new ChunkTerrainStreamer(this.terrainMat);
    this.chunkStreamer.update(WAYPOINT_BY_ID['01'].x, WAYPOINT_BY_ID['01'].z);
    this.group.add(this.chunkStreamer.group);
  }

  private bakeMapTextures(ridgedPositions: Float32Array, segs: number): { heightTex: THREE.DataTexture; miniMapDataUrl: string } {
    const texSize = 192;
    const data = new Uint8Array(texSize * texSize * 4);

    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = texSize;
    mapCanvas.height = texSize;
    const ctx = mapCanvas.getContext('2d')!;
    const imgData = ctx.createImageData(texSize, texSize);

    for (let j = 0; j < texSize; j += 1) {
      for (let i = 0; i < texSize; i += 1) {
        const x = (i / (texSize - 1)) * WORLD_SIZE_M;
        const z = (j / (texSize - 1)) * WORLD_SIZE_M;
        const h = sampleGridHeight(ridgedPositions, segs, x, z);
        const norm = Math.max(0, Math.min(255, Math.round(((h + 60) / 2060) * 255)));

        const dataIdx = ((texSize - 1 - j) * texSize + i) * 4;
        data[dataIdx] = norm;
        data[dataIdx + 1] = norm;
        data[dataIdx + 2] = norm;
        data[dataIdx + 3] = 255;

        const pxIdx = (j * texSize + i) * 4;
        let r = 10, g = 42, b = 68;
        const dRiver = distanceToRiver(x, z);
        if (h < -14) {
          r = 9; g = 37; b = 59;
        } else if (h < 0) {
          r = 19; g = 98; b = 114;
        } else if (dRiver < 340 && h < 220) {
          r = 38; g = 148; b = 166;
        } else if (h < 220) {
          r = 45; g = 94; b = 58;
        } else if (h < 760) {
          r = 82; g = 96; b = 78;
        } else {
          r = 212; g = 224; b = 236;
        }
        imgData.data[pxIdx] = r;
        imgData.data[pxIdx + 1] = g;
        imgData.data[pxIdx + 2] = b;
        imgData.data[pxIdx + 3] = 255;
      }
    }

    const heightTex = new THREE.DataTexture(data, texSize, texSize, THREE.RGBAFormat);
    heightTex.needsUpdate = true;
    heightTex.minFilter = THREE.LinearFilter;
    heightTex.magFilter = THREE.LinearFilter;

    ctx.putImageData(imgData, 0, 0);
    return { heightTex, miniMapDataUrl: mapCanvas.toDataURL('image/png') };
  }

  private createProceduralVegetation(segs: number): {
    pineMesh: THREE.InstancedMesh;
    broadleafMesh: THREE.InstancedMesh;
    palmMesh: THREE.InstancedMesh;
    rockMesh: THREE.InstancedMesh;
    lowMesh: THREE.InstancedMesh;
    pinePlaced: number;
    broadleafPlaced: number;
    palmPlaced: number;
    rockPlaced: number;
    foliageMat: THREE.MeshStandardMaterial;
    rockMat: THREE.MeshStandardMaterial;
  } {
    const rng = createSeededRandom(101);

    const nonIdx = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

    // 1. Multi-tier pine geometry (trunk + 2 stacked canopy tiers)
    const pTrunk = nonIdx(new THREE.CylinderGeometry(1.6, 2.5, 14, 4));
    pTrunk.translate(0, 7, 0);
    const pTier1 = nonIdx(new THREE.ConeGeometry(13, 24, 5));
    pTier1.translate(0, 20, 0);
    const pTier2 = nonIdx(new THREE.ConeGeometry(9.5, 22, 5));
    pTier2.translate(0, 32, 0);
    const pineGeo = mergeGeometries([pTrunk, pTier1, pTier2])!;
    pTrunk.dispose();
    pTier1.dispose();
    pTier2.dispose();

    // 2. Broadleaf tree geometry (trunk + dual overlapping crown domes, detail=0 keeps triangles crisp & lean)
    const bTrunk = nonIdx(new THREE.CylinderGeometry(1.8, 2.8, 16, 4));
    bTrunk.translate(0, 8, 0);
    const bCrown1 = nonIdx(new THREE.DodecahedronGeometry(11, 0));
    bCrown1.scale(1.1, 0.85, 1.1);
    bCrown1.translate(0, 22, 0);
    const bCrown2 = nonIdx(new THREE.DodecahedronGeometry(8, 0));
    bCrown2.translate(4, 26, -3);
    const broadleafGeo = mergeGeometries([bTrunk, bCrown1, bCrown2])!;
    bTrunk.dispose();
    bCrown1.dispose();
    bCrown2.dispose();

    // 3. Coastal palm geometry (slender curved trunk + radiating frond cones)
    const palmParts: THREE.BufferGeometry[] = [];
    const palmTrunk = nonIdx(new THREE.CylinderGeometry(1.0, 1.7, 24, 4));
    palmTrunk.translate(0, 12, 0);
    palmParts.push(palmTrunk);
    for (let f = 0; f < 4; f += 1) {
      const frond = nonIdx(new THREE.ConeGeometry(2.6, 12, 3));
      frond.rotateZ(Math.PI * 0.42);
      frond.rotateY((f / 4) * Math.PI * 2);
      frond.translate(0, 23, 0);
      palmParts.push(frond);
    }
    const palmGeo = mergeGeometries(palmParts)!;
    for (const g of palmParts) g.dispose();

    // 4. Boulder / cliff rock
    const rockGeo = new THREE.DodecahedronGeometry(9, 0);
    rockGeo.scale(1.3, 0.72, 1.1);
    rockGeo.translate(0, 3, 0);

    // 5. Simple low-detail fallback cones
    const loGeo = new THREE.ConeGeometry(13, 34, 4);
    loGeo.translate(0, 17, 0);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.42,
    });

    foliageMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      foliageMat.userData.shader = shader;
      shader.vertexShader =
        'uniform float uTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             float phase = instanceMatrix[3].x * 0.008 + instanceMatrix[3].z * 0.008;
           #else
             float phase = 0.0;
           #endif
           float h = max(position.y, 0.0) / 40.0;
           transformed.x += sin(uTime * 1.4 + phase) * 1.3 * h;`,
        );
    };
    foliageMat.customProgramCacheKey = () => 'nila-foliage-sway-v2';

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.38,
    });

    const maxPine = 2000;
    const maxBroadleaf = 1400;
    const maxPalm = 600;
    const maxRock = 750;

    const pineMesh = new THREE.InstancedMesh(pineGeo, foliageMat, maxPine);
    const broadleafMesh = new THREE.InstancedMesh(broadleafGeo, foliageMat, maxBroadleaf);
    const palmMesh = new THREE.InstancedMesh(palmGeo, foliageMat, maxPalm);
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, maxRock);
    const lowMesh = new THREE.InstancedMesh(loGeo, foliageMat, maxPine);

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    let pinePlaced = 0;
    let broadleafPlaced = 0;
    let palmPlaced = 0;
    let rockPlaced = 0;

    const isBlockedZone = (x: number, z: number): boolean => {
      if (distanceToRunways(x, z) < 260) return true; // Vayu Field / Surya Airbase / Garuda runways
      if (Math.hypot(x - 11200, z - 35680) < 2550) return true; // Vayu Field airport perimeter
      if (Math.hypot(x - 28400, z - 29120) < 2600) return true; // Maya City core
      if (Math.abs(x - 19680) < 2100 && Math.abs(z - 35680) < 420) return true; // Setu approach roads
      if (distanceToMajorRoads(x, z) < 32) return true; // Highway shoulder SDF exclusion
      if (distanceToRiver(x, z) < 360) return true;
      return false;
    };

    let attempts = 0;
    while (
      (pinePlaced < maxPine || broadleafPlaced < maxBroadleaf || palmPlaced < maxPalm || rockPlaced < maxRock) &&
      attempts < 10500
    ) {
      attempts += 1;
      const x = 1800 + rng() * (WORLD_SIZE_M - 3600);
      const z = 1800 + rng() * (WORLD_SIZE_M - 3600);
      if (isBlockedZone(x, z)) continue;

      const h = sampleGridHeight(this.ridgedPositions, segs, x, z);
      if (h < 3.5) continue;

      const ny = sampleGridNy(this.ridgedPositions, segs, x, z);

      // Rocks on cliffs, beaches, and high ridges
      if (rockPlaced < maxRock && (ny < 0.84 || (h > 480 && rng() < 0.35) || (h < 18 && rng() < 0.25))) {
        const s = 0.6 + rng() * 1.4;
        dummy.position.set(x, h - 1.5, z);
        dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
        dummy.scale.set(s, s * (0.7 + rng() * 0.6), s);
        dummy.updateMatrix();
        rockMesh.setMatrixAt(rockPlaced, dummy.matrix);
        const gShade = 0.32 + rng() * 0.22;
        color.setRGB(gShade * 1.02, gShade, gShade * 0.96);
        rockMesh.setColorAt(rockPlaced, color);
        rockPlaced += 1;
        continue;
      }

      if (ny < 0.86) continue;

      // Coastal palms (low elevation near sea / Tara Isles / Varna Bay)
      if (h >= 4 && h <= 34 && palmPlaced < maxPalm) {
        const s = 0.75 + rng() * 0.65;
        dummy.position.set(x, h - 1, z);
        dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        palmMesh.setMatrixAt(palmPlaced, dummy.matrix);
        const shade = 0.78 + rng() * 0.35;
        color.setRGB(0.16 * shade, 0.42 * shade, 0.16 * shade);
        palmMesh.setColorAt(palmPlaced, color);
        palmPlaced += 1;
      } else if (h > 26 && h <= 240 && broadleafPlaced < maxBroadleaf) {
        const s = 0.75 + rng() * 0.85;
        dummy.position.set(x, h - 1.5, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(s, s * (0.85 + rng() * 0.35), s);
        dummy.updateMatrix();
        broadleafMesh.setMatrixAt(broadleafPlaced, dummy.matrix);
        const shade = 0.7 + rng() * 0.45;
        color.setRGB(0.15 * shade, 0.37 * shade, 0.14 * shade);
        broadleafMesh.setColorAt(broadleafPlaced, color);
        broadleafPlaced += 1;
      } else if (h > 110 && h <= 760 && pinePlaced < maxPine) {
        const s = 0.7 + rng() * 0.9;
        dummy.position.set(x, h - 1.5, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(s, s * (0.9 + rng() * 0.4), s);
        dummy.updateMatrix();
        pineMesh.setMatrixAt(pinePlaced, dummy.matrix);
        lowMesh.setMatrixAt(pinePlaced, dummy.matrix);
        const shade = 0.68 + rng() * 0.42;
        color.setRGB(0.09 * shade, 0.28 * shade, 0.14 * shade);
        pineMesh.setColorAt(pinePlaced, color);
        lowMesh.setColorAt(pinePlaced, color);
        pinePlaced += 1;
      }
    }

    for (const [mesh, cnt] of [
      [pineMesh, pinePlaced],
      [broadleafMesh, broadleafPlaced],
      [palmMesh, palmPlaced],
      [rockMesh, rockPlaced],
      [lowMesh, pinePlaced],
    ] as [THREE.InstancedMesh, number][]) {
      mesh.count = cnt;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.frustumCulled = false;
    }

    return {
      pineMesh,
      broadleafMesh,
      palmMesh,
      rockMesh,
      lowMesh,
      pinePlaced,
      broadleafPlaced,
      palmPlaced,
      rockPlaced,
      foliageMat,
      rockMat,
    };
  }

  private readonly terrainPassBuilder: (
    ridged: boolean,
    outPos: Float32Array,
    outCol: Float32Array,
  ) => void;

  setRidgedTerrain(enabled: boolean): void {
    if (this.currentRidged === enabled) return;
    this.currentRidged = enabled;
    const geo = this.terrainMesh.geometry;
    if (!enabled && !this.basicPositions) {
      const len = this.ridgedPositions.length;
      this.basicPositions = new Float32Array(len);
      this.basicColors = new Float32Array(len);
      this.terrainPassBuilder(false, this.basicPositions, this.basicColors);
      (geo.attributes.position as THREE.BufferAttribute).set(this.basicPositions);
      geo.computeVertexNormals();
      this.basicNormals = new Float32Array((geo.attributes.normal as THREE.BufferAttribute).array as Float32Array);
    }
    (geo.attributes.position as THREE.BufferAttribute).set(
      enabled ? this.ridgedPositions : this.basicPositions!,
    );
    (geo.attributes.color as THREE.BufferAttribute).set(
      enabled ? this.ridgedColors : this.basicColors!,
    );
    (geo.attributes.normal as THREE.BufferAttribute).set(
      enabled ? this.ridgedNormals : this.basicNormals!,
    );
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    if (this.terrainMat.userData.shader) {
      this.terrainMat.userData.shader.uniforms.uDetail.value = enabled ? 1.0 : 0.0;
    }
  }

  update(
    elapsed: number,
    foliageEnabled: boolean,
    lowFoliage: boolean,
    wetness: number,
    density = 1.0,
  ): void {
    const d = THREE.MathUtils.clamp(density, 0, 1);
    const showRich = foliageEnabled && !lowFoliage;
    this.pineMesh.visible = showRich;
    this.broadleafMesh.visible = showRich;
    this.palmMesh.visible = showRich;
    this.rockMesh.visible = showRich;
    this.foliageLowMesh.visible = foliageEnabled && lowFoliage;

    if (showRich) {
      this.pineMesh.count = Math.floor(this.pinePlaced * d);
      this.broadleafMesh.count = Math.floor(this.broadleafPlaced * d);
      this.palmMesh.count = Math.floor(this.palmPlaced * d);
      this.rockMesh.count = Math.floor(this.rockPlaced * Math.max(0.35, d));
    } else if (this.foliageLowMesh.visible) {
      this.foliageLowMesh.count = Math.floor(this.pinePlaced * Math.min(0.6, d));
    }

    if (this.foliageMat.userData.shader) {
      this.foliageMat.userData.shader.uniforms.uTime.value = elapsed;
    }
    if (this.terrainMat.userData.shader) {
      this.terrainMat.userData.shader.uniforms.uWetness.value = wetness;
    }
  }

  setFloatingOriginOffset(ox: number, oz: number): void {
    if (this.terrainMat.userData.shader) {
      this.terrainMat.userData.shader.uniforms.uWorldOrigin.value.set(ox, 0, oz);
    }
  }

  setCloudShadowParams(windX: number, windZ: number, strength: number): void {
    if (this.terrainMat.userData.shader) {
      this.terrainMat.userData.shader.uniforms.uCloudShadowWind.value.set(windX, windZ);
      this.terrainMat.userData.shader.uniforms.uCloudShadowStrength.value = strength;
    }
  }

  updateStreaming(
    jetX: number,
    jetZ: number,
    drawDistanceM = 42_000,
    velX = 0,
    velZ = 0,
  ): void {
    this.chunkStreamer.update(jetX, jetZ, drawDistanceM, velX, velZ);
  }

  dispose(): void {
    this.chunkStreamer.dispose();
    this.terrainMesh.geometry.dispose();
    this.terrainMat.dispose();
    this.heightTexture.dispose();
    this.pineMesh.geometry.dispose();
    this.broadleafMesh.geometry.dispose();
    this.palmMesh.geometry.dispose();
    this.rockMesh.geometry.dispose();
    this.foliageLowMesh.geometry.dispose();
    this.foliageMat.dispose();
    this.rockMat.dispose();
  }
}
