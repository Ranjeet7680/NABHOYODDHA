import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WAYPOINT_BY_ID, WORLD_SIZE_M } from '../data/worldData';
import { createSeededRandom } from '../utils/random';
import { ChunkTerrainStreamer } from './ChunkTerrainStreamer';
import { getFoliagePbrSet, getRockPbrSet, getTerrainDetailPbrSet } from './PbrTextureLibrary';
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
    const segs = 192;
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
    const cSnow = new THREE.Color('#cbd6e2');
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
        } else if (h < 1080) {
          cTmp.copy(cForest).lerp(cRock, THREE.MathUtils.clamp((h - 240) / 460, 0, 1));
        } else {
          cTmp.copy(cRock).lerp(cSnow, THREE.MathUtils.clamp((h - 1080) / 360, 0, 1));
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
          if (ny < 0.90) {
            cTmp.lerp(cCliff, THREE.MathUtils.clamp((0.90 - ny) * 4.4, 0, 0.94));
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

    const terrainPbr = getTerrainDetailPbrSet(8);
    const terrainNorm = terrainPbr.normalMap.clone();
    terrainNorm.repeat.set(96, 96);
    terrainNorm.needsUpdate = true;
    const terrainRough = terrainPbr.roughnessMap.clone();
    terrainRough.repeat.set(96, 96);
    terrainRough.needsUpdate = true;

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: terrainNorm,
      normalScale: new THREE.Vector2(0.015, 0.015),
      roughnessMap: terrainRough,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.28,
    });

    // Multi-scale distance-attenuated terrain PBR & satellite macro-biome blending
    this.terrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWetness = { value: 0.0 };
      shader.uniforms.uDetail = { value: 1.0 };
      shader.uniforms.uDetailDist = { value: 2400.0 };
      shader.uniforms.uTerrainQuality = { value: 2.0 };
      shader.uniforms.uWorldOrigin = { value: new THREE.Vector3(0, 0, 0) };
      shader.uniforms.uCloudShadowWind = { value: new THREE.Vector2(0, 0) };
      shader.uniforms.uCloudShadowStrength = { value: 0.0 };
      this.terrainMat.userData.shader = shader;

      shader.vertexShader =
        'uniform vec3 uWorldOrigin;\nvarying vec3 vWorldTerrainPos;\nvarying vec3 vWorldTerrainNorm;\nvarying vec3 vTerrainViewPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vWorldTerrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz + uWorldOrigin;
           vWorldTerrainNorm = normalize(mat3(modelMatrix) * objectNormal);
           vTerrainViewPos = (modelViewMatrix * vec4(transformed, 1.0)).xyz;`,
        );

      shader.fragmentShader =
        `uniform float uWetness;\nuniform float uDetail;\nuniform float uDetailDist;\nuniform float uTerrainQuality;\nuniform vec2 uCloudShadowWind;\nuniform float uCloudShadowStrength;\nvarying vec3 vWorldTerrainPos;\nvarying vec3 vWorldTerrainNorm;\nvarying vec3 vTerrainViewPos;
         float tHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
         float tNoise(vec2 p){
           vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
           return mix(mix(tHash(i), tHash(i+vec2(1,0)), u.x), mix(tHash(i+vec2(0,1)), tHash(i+vec2(1,1)), u.x), u.y);
         }
         float tFbm(vec2 p){
           return 0.62 * tNoise(p) + 0.26 * tNoise(p * 2.13) + 0.12 * tNoise(p * 4.47);
         }
         vec3 tVoronoiField(vec2 p){
           vec2 n = floor(p);
           vec2 f = fract(p);
           float md1 = 8.0;
           float md2 = 8.0;
           float cid = 0.0;
           for (int j = -1; j <= 1; j++) {
             for (int i = -1; i <= 1; i++) {
               vec2 g = vec2(float(i), float(j));
               vec2 o = vec2(tHash(n + g), tHash(n + g + vec2(37.2, 91.7)));
               vec2 r = g + (0.15 + 0.72 * o) - f;
               float d = dot(r, r);
               if (d < md1) {
                 md2 = md1;
                 md1 = d;
                 cid = tHash(n + g + vec2(17.1, 53.9));
               } else if (d < md2) {
                 md2 = d;
               }
             }
           }
           return vec3(cid, sqrt(md1), sqrt(md2) - sqrt(md1));
         }\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float camDist = length(vTerrainViewPos);
           float detailScale = clamp(uDetailDist / 2400.0, 0.45, 2.2);
           float nearW = (1.0 - smoothstep(140.0 * detailScale, 820.0 * detailScale, camDist)) * step(0.5, uTerrainQuality);
           float midW = 1.0 - smoothstep(950.0 * detailScale, 4600.0 * detailScale, camDist);
           float satW = smoothstep(550.0, 2600.0, camDist);

           float macroPatch = tNoise(vWorldTerrainPos.xz * 0.0011) * 0.68 + tNoise(vWorldTerrainPos.xz * 0.0024) * 0.32;
           float slope = 1.0 - clamp(vWorldTerrainNorm.y, 0.0, 1.0);

           float microGrain = nearW > 0.02 ? tNoise(vWorldTerrainPos.xz * 0.075) : 0.5;
           float ultraGrain = nearW > 0.04 ? tNoise(vWorldTerrainPos.xz * 0.24) : 0.5;
           float midDetail = midW > 0.02 ? tNoise(vWorldTerrainPos.xz * 0.009) : 0.5;

           // Biome-coherent forest pockets synchronized with 3D tree groves (satellite canopy green when trees fade)
           float g1 = sin(vWorldTerrainPos.x * 0.00055 + cos(vWorldTerrainPos.z * 0.00048) * 1.7);
           float g2 = cos(vWorldTerrainPos.z * 0.00062 - sin(vWorldTerrainPos.x * 0.00051) * 1.4);
           float groveMask = smoothstep(0.06, 0.34, g1 * 0.55 + g2 * 0.45);
           float forestElevation = smoothstep(12.0, 42.0, vWorldTerrainPos.y) * (1.0 - smoothstep(520.0, 820.0, vWorldTerrainPos.y));
           float forestCov = groveMask * forestElevation * (1.0 - smoothstep(0.24, 0.48, slope));

           // Triplanar cliff strata & granite fissures on steep slopes
           float strataScale = mix(0.012, 0.022, midW);
           float rockStrata = tNoise(vec2((vWorldTerrainPos.x + vWorldTerrainPos.z) * strataScale, vWorldTerrainPos.y * 0.052));
           vec3 cliffColor = mix(vec3(0.14, 0.15, 0.18), vec3(0.29, 0.27, 0.24), rockStrata);
           if (nearW > 0.02) {
             float cliffCracks = smoothstep(0.68, 0.88, tNoise(vec2(vWorldTerrainPos.x * 0.025, vWorldTerrainPos.y * 0.032)));
             cliffColor *= mix(1.0, 0.64, cliffCracks * nearW);
           }

           // Organic domain-warped Voronoi agricultural plots & hedgerows (zero axis-aligned grid squares)
           float ca = 0.9135; float sa = 0.4067;
           vec2 rotXZ = vec2(vWorldTerrainPos.x * ca - vWorldTerrainPos.z * sa, vWorldTerrainPos.x * sa + vWorldTerrainPos.z * ca);
           vec2 warpedPos = rotXZ + vec2(macroPatch - 0.5, midDetail - 0.5) * 190.0;
           float flatMask = (1.0 - smoothstep(0.03, 0.13, slope)) * smoothstep(11.0, 26.0, vWorldTerrainPos.y) * (1.0 - smoothstep(75.0, 165.0, vWorldTerrainPos.y));
           vec3 vor = (flatMask > 0.02) ? tVoronoiField(warpedPos * 0.0028) : vec3(0.5, 0.2, 0.5);
           float patchKind = vor.x;
           float borderShadow = smoothstep(0.0, 0.17, vor.z);
           float furrow = nearW > 0.02 ? (sin((rotXZ.x * 0.065 + rotXZ.y * 0.045) + patchKind * 6.28) * 0.5 + 0.5) * nearW : 0.5;
           vec3 cropPaletteA = mix(vec3(0.095, 0.175, 0.075), vec3(0.16, 0.23, 0.095), fract(patchKind * 3.7));
           vec3 cropPaletteB = mix(vec3(0.24, 0.21, 0.095), vec3(0.15, 0.13, 0.085), fract(patchKind * 7.1));
           vec3 cropTint = mix(cropPaletteA, cropPaletteB, smoothstep(0.45, 0.85, patchKind)) * (0.90 + 0.12 * furrow) * mix(0.87, 1.0, borderShadow);

           // Distance-clean meadow grass, soil variation & canopy blending (zero moire striping at >900m)
           float grassTufts = nearW > 0.03 ? smoothstep(0.34, 0.84, tNoise(vWorldTerrainPos.xz * 0.14)) : 0.5;
           vec3 patchTint = mix(vec3(0.76, 0.90, 0.72), vec3(1.04, 0.98, 0.78), macroPatch);
           patchTint *= mix(1.0, mix(0.92, 1.12, grassTufts), nearW);
           float detailShade = 0.82
             + (midDetail - 0.5) * 0.22 * (0.35 + 0.65 * midW)
             + (microGrain - 0.5) * 0.16 * nearW
             + (ultraGrain - 0.5) * 0.08 * nearW
             - slope * 0.22;

           vec3 detailAlbedo = diffuseColor.rgb * patchTint * detailShade;
           detailAlbedo = mix(detailAlbedo, cropTint * (0.85 + 0.18 * midDetail), flatMask * (1.0 - forestCov * 0.75) * 0.58);
           vec3 canopyTex = mix(vec3(0.055, 0.135, 0.065), vec3(0.11, 0.19, 0.08), macroPatch);
           detailAlbedo = mix(detailAlbedo, canopyTex * (0.88 + 0.22 * midDetail), forestCov * mix(0.38, 0.72, satW));
           detailAlbedo = mix(detailAlbedo, cliffColor * (0.84 + 0.24 * (microGrain - 0.5) * nearW), smoothstep(0.16, 0.44, slope));

           // Smooth curved coastal beach sand & tidal wet shoreline transition
           float beachBand = smoothstep(-0.8, 2.2, vWorldTerrainPos.y) * (1.0 - smoothstep(6.0, 12.5, vWorldTerrainPos.y)) * (1.0 - smoothstep(0.12, 0.34, slope));
           vec3 sandColor = mix(vec3(0.56, 0.49, 0.34), vec3(0.68, 0.60, 0.44), mix(0.5, ultraGrain, nearW));
           detailAlbedo = mix(detailAlbedo, sandColor, beachBand * 0.80);
           float shoreWet = (1.0 - smoothstep(0.4, 6.2, vWorldTerrainPos.y)) * smoothstep(-2.0, 1.4, vWorldTerrainPos.y);
           detailAlbedo *= mix(1.0, 0.68, shoreWet);

           // Realistic alpine snowline above 1080m with jagged granite rock ridges exposed
           float ridgeNoise = tNoise(vWorldTerrainPos.xz * 0.0095) * 0.65 + tNoise(vWorldTerrainPos.xz * 0.024) * 0.35;
           float snowAlt = smoothstep(1060.0, 1460.0, vWorldTerrainPos.y + (macroPatch - 0.5) * 180.0 + (ridgeNoise - 0.5) * 210.0 - slope * 420.0);
           float snowFlat = 1.0 - smoothstep(0.14, 0.35, slope);
           float snowMask = snowAlt * snowFlat * smoothstep(0.28, 0.62, ridgeNoise + snowAlt * 0.35);
           vec3 snowAlbedo = vec3(0.58, 0.63, 0.70) * (0.88 + 0.12 * mix(0.5, ultraGrain, nearW));
           vec3 glacierIce = vec3(0.32, 0.46, 0.58);
           vec3 alpineMix = mix(snowAlbedo, glacierIce, smoothstep(0.12, 0.32, slope) * 0.48);
           detailAlbedo = mix(detailAlbedo, alpineMix, snowMask * 0.86);

           // Kaalgarh volcanic island scorched basalt & glowing magma cracks (61.2km, 51.8km)
           float dKaal = length(vWorldTerrainPos.xz - vec2(61200.0, 51800.0));
           if (dKaal < 2800.0) {
             float kMask = 1.0 - smoothstep(1400.0, 2800.0, dKaal);
             float lavaVein = smoothstep(0.76, 0.93, tNoise(vWorldTerrainPos.xz * 0.008));
             vec3 obsidian = vec3(0.08, 0.075, 0.09) * (0.85 + 0.3 * nearW * microGrain);
             vec3 magma = vec3(0.95, 0.28, 0.05) * lavaVein;
             detailAlbedo = mix(detailAlbedo, obsidian + magma * 0.75, kMask * 0.86);
           }

           // Cloud shadow field synchronized with VolumetricClouds weather cells (WO-05)
           if (uCloudShadowStrength > 0.01) {
             float c1 = tNoise((vWorldTerrainPos.xz - uCloudShadowWind) * 0.00018);
             float c2 = tNoise((vWorldTerrainPos.xz - uCloudShadowWind * 0.7) * 0.00043);
             float cloudCov = smoothstep(0.54, 0.80, c1 * 0.65 + c2 * 0.35);
             detailAlbedo *= mix(1.0, 0.52, cloudCov * uCloudShadowStrength);
           }

           diffuseColor.rgb = mix(diffuseColor.rgb, detailAlbedo, uDetail);`,
        ).replace(
          `#include <normal_fragment_maps>`,
          `#include <normal_fragment_maps>
           if (uDetail > 0.25 && nearW > 0.025 && uTerrainQuality >= 1.5) {
             float hC = tNoise(vWorldTerrainPos.xz * 0.032) + 0.32 * tNoise(vWorldTerrainPos.xz * 0.11);
             vec3 dPdx = dFdx(vViewPosition);
             vec3 dPdy = dFdy(vViewPosition);
             float dHdx = dFdx(hC);
             float dHdy = dFdy(hC);
             vec3 r1 = cross(dPdy, normal);
             vec3 r2 = cross(normal, dPdx);
             float det = dot(dPdx, r1);
             if (abs(det) > 1e-6) {
               vec3 surfGrad = sign(det) * (dHdx * r1 + dHdy * r2);
               normal = normalize(normal - surfGrad * nearW * (0.14 + slope * 0.28));
             }
           }`,
        ).replace(
          `#include <roughnessmap_fragment>`,
          `#include <roughnessmap_fragment>
           float camRoughFade = smoothstep(250.0, 1400.0, length(vTerrainViewPos));
           roughnessFactor = mix(roughnessFactor, 0.94, camRoughFade * 0.82);
           float shoreWetR = (1.0 - smoothstep(1.0, 8.5, vWorldTerrainPos.y));
           roughnessFactor = mix(roughnessFactor, 0.22, max(uWetness * (1.0 - smoothstep(20.0, 350.0, vWorldTerrainPos.y)), shoreWetR * 0.60));`,
        );
    };
    this.terrainMat.customProgramCacheKey = () => 'nila-terrain-v5-lod';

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
    const texSize = 512;
    const rawGrid = new Float32Array(texSize * texSize);
    for (let pz = 0; pz < texSize; pz += 1) {
      const wz = (pz / (texSize - 1)) * WORLD_SIZE_M;
      for (let px = 0; px < texSize; px += 1) {
        const wx = (px / (texSize - 1)) * WORLD_SIZE_M;
        rawGrid[pz * texSize + px] = sampleGridHeight(ridgedPositions, segs, wx, wz);
      }
    }
    // Smooth shallow coastal transition band (-42m..+32m) to eliminate staircase coastline edges in ocean shader
    const smoothGrid = new Float32Array(rawGrid);
    for (let pass = 0; pass < 3; pass += 1) {
      const src = pass === 0 ? rawGrid : smoothGrid;
      const dst = new Float32Array(src);
      for (let pz = 1; pz < texSize - 1; pz += 1) {
        for (let px = 1; px < texSize - 1; px += 1) {
          const idx = pz * texSize + px;
          const h = src[idx];
          if (h > -42 && h < 32) {
            dst[idx] =
              (src[idx - texSize - 1] +
                src[idx - texSize] * 2 +
                src[idx - texSize + 1] +
                src[idx - 1] * 2 +
                h * 4 +
                src[idx + 1] * 2 +
                src[idx + texSize - 1] +
                src[idx + texSize] * 2 +
                src[idx + texSize + 1]) /
              16;
          }
        }
      }
      smoothGrid.set(dst);
    }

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
        const h = smoothGrid[j * texSize + i];
        const hDx = sampleGridHeight(ridgedPositions, segs, x + 220, z) - h;
        const hDz = sampleGridHeight(ridgedPositions, segs, x, z + 220) - h;
        const shade = Math.max(0.76, Math.min(1.22, 1.0 - (hDx * 0.0014 + hDz * 0.001)));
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
        } else if (h < 5.5) {
          r = 192; g = 172; b = 128;
        } else if (x < 10500 && z < 16500 && dRiver > 1200) {
          r = 178; g = 136; b = 88;
        } else if (h < 220) {
          r = 45; g = 94; b = 58;
        } else if (h < 1080) {
          r = 82; g = 96; b = 78;
        } else {
          r = 205; g = 216; b = 228;
        }
        imgData.data[pxIdx] = Math.min(255, Math.round(r * shade));
        imgData.data[pxIdx + 1] = Math.min(255, Math.round(g * shade));
        imgData.data[pxIdx + 2] = Math.min(255, Math.round(b * shade));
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

    // 1. Multi-tier sculpted pine geometry (trunk + 3 asymmetric spruce bough layers)
    const pTrunk = nonIdx(new THREE.CylinderGeometry(1.4, 2.7, 16, 5));
    pTrunk.translate(0, 8, 0);
    const pTier1 = nonIdx(new THREE.ConeGeometry(13.5, 22, 7));
    pTier1.translate(0, 18, 0);
    const pTier2 = nonIdx(new THREE.ConeGeometry(10.2, 20, 7));
    pTier2.rotateY(0.45);
    pTier2.translate(0.4, 28, -0.3);
    const pTier3 = nonIdx(new THREE.ConeGeometry(6.8, 17, 7));
    pTier3.rotateY(1.0);
    pTier3.translate(-0.2, 37, 0.2);
    const pineGeo = mergeGeometries([pTrunk, pTier1, pTier2, pTier3])!;
    pTrunk.dispose();
    pTier1.dispose();
    pTier2.dispose();
    pTier3.dispose();

    // 2. Sculpted broadleaf/banyan tree geometry (gnarled trunk + 4 overlapping organic crown clusters)
    const bTrunk = nonIdx(new THREE.CylinderGeometry(2.0, 3.4, 17, 5));
    bTrunk.translate(0, 8.5, 0);
    const displaceLumpy = (geo: THREE.BufferGeometry, seedOff: number, amp = 0.14) => {
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i += 1) {
        const vx = p.getX(i);
        const vy = p.getY(i);
        const vz = p.getZ(i);
        const f = 1 + amp * Math.sin(vx * 0.7 + seedOff) * Math.cos(vy * 0.6 - vz * 0.8);
        p.setXYZ(i, vx * f, vy * (0.9 + amp * 0.4), vz * f);
      }
      geo.computeVertexNormals();
      return nonIdx(geo);
    };
    const bCrown1 = displaceLumpy(new THREE.IcosahedronGeometry(10.5, 0), 1.2, 0.18);
    bCrown1.scale(1.15, 0.82, 1.12);
    bCrown1.translate(0, 21, 0);
    const bCrown2 = displaceLumpy(new THREE.IcosahedronGeometry(7.8, 0), 3.7, 0.2);
    bCrown2.translate(4.8, 25, -3.4);
    const bCrown3 = displaceLumpy(new THREE.IcosahedronGeometry(7.2, 0), 5.9, 0.18);
    bCrown3.translate(-4.6, 23, 3.2);
    const bCrown4 = displaceLumpy(new THREE.IcosahedronGeometry(6.0, 0), 8.1, 0.16);
    bCrown4.translate(0.5, 29, 1.2);
    const broadleafGeo = mergeGeometries([bTrunk, bCrown1, bCrown2, bCrown3, bCrown4])!;
    bTrunk.dispose();
    bCrown1.dispose();
    bCrown2.dispose();
    bCrown3.dispose();
    bCrown4.dispose();

    // 3. Coastal coconut palm geometry (curved leaning segmented trunk + 7 arched palm fronds)
    const palmParts: THREE.BufferGeometry[] = [];
    const palmTrunkLower = nonIdx(new THREE.CylinderGeometry(1.1, 1.85, 13, 5));
    palmTrunkLower.translate(0, 6.5, 0);
    palmParts.push(palmTrunkLower);
    const palmTrunkUpper = nonIdx(new THREE.CylinderGeometry(0.8, 1.12, 12, 5));
    palmTrunkUpper.rotateZ(-0.14);
    palmTrunkUpper.translate(0.9, 18.2, 0);
    palmParts.push(palmTrunkUpper);
    for (let f = 0; f < 7; f += 1) {
      const frond = nonIdx(new THREE.ConeGeometry(2.3, 13.5, 4));
      frond.scale(1.3, 1.0, 0.45);
      frond.rotateZ(Math.PI * 0.44);
      frond.rotateY((f / 7) * Math.PI * 2);
      frond.translate(1.7, 24.0, 0);
      palmParts.push(frond);
    }
    const palmGeo = mergeGeometries(palmParts)!;
    for (const g of palmParts) g.dispose();

    // 4. Multi-crag sculpted granite / basalt cliff boulder cluster
    const crag1 = displaceLumpy(new THREE.IcosahedronGeometry(8.5, 0), 2.4, 0.28);
    crag1.scale(1.35, 0.78, 1.05);
    crag1.translate(0, 3.2, 0);
    const crag2 = displaceLumpy(new THREE.IcosahedronGeometry(5.6, 0), 6.1, 0.32);
    crag2.scale(1.1, 0.92, 0.95);
    crag2.translate(6.2, 2.4, -3.5);
    const crag3 = displaceLumpy(new THREE.IcosahedronGeometry(4.8, 0), 9.4, 0.3);
    crag3.translate(-5.4, 1.8, 4.1);
    const rockGeo = mergeGeometries([crag1, crag2, crag3])!;
    crag1.dispose();
    crag2.dispose();
    crag3.dispose();

    // 5. Simple low-detail fallback cones
    const loGeo = new THREE.ConeGeometry(13, 34, 4);
    loGeo.translate(0, 17, 0);

    const foliagePbr = getFoliagePbrSet(4);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: foliagePbr.map,
      normalMap: foliagePbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: foliagePbr.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.48,
    });

    foliageMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uFadeDist = { value: 6200.0 };
      foliageMat.userData.shader = shader;
      shader.vertexShader =
        'uniform float uTime;\nuniform float uFadeDist;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             float phase = instanceMatrix[3].x * 0.008 + instanceMatrix[3].z * 0.008;
             vec3 instView = (modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
             float distScale = 1.0 - smoothstep(uFadeDist * 0.62, uFadeDist, length(instView));
           #else
             float phase = 0.0;
             float distScale = 1.0;
           #endif
           float h = max(position.y, 0.0) / 40.0;
           transformed *= distScale;
           if (distScale > 0.02) {
             transformed.x += (sin(uTime * 1.45 + phase) + 0.35 * sin(uTime * 3.1 + position.y * 0.25)) * 1.25 * h * distScale;
             transformed.z += cos(uTime * 1.2 + phase * 1.3) * 0.6 * h * distScale;
           }`,
        );
    };
    foliageMat.customProgramCacheKey = () => 'nila-foliage-sway-v4-lod';

    const rockPbr = getRockPbrSet(4);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockPbr.map,
      normalMap: rockPbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: rockPbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.05,
      envMapIntensity: 0.38,
    });

    const maxPine = 1400;
    const maxBroadleaf = 1050;
    const maxPalm = 450;
    const maxRock = 520;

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
      if (distanceToRunways(x, z) < 360) return true; // Vayu Field / Surya Airbase / Garuda runways
      if (Math.hypot(x - 11200, z - 35680) < 2650) return true; // Vayu Field airport perimeter
      if (Math.hypot(x - 28400, z - 29120) < 2650) return true; // Maya City core
      if (Math.abs(x - 19680) < 2100 && Math.abs(z - 35680) < 420) return true; // Setu approach roads
      if (distanceToMajorRoads(x, z) < 65) return true; // Highway shoulder SDF exclusion
      if (distanceToRiver(x, z) < 360) return true;
      if (x < 10500 && z < 16500 && distanceToRiver(x, z) > 1200) return true; // Arid desert dunes
      return false;
    };

    let attempts = 0;
    while (
      (pinePlaced < maxPine || broadleafPlaced < maxBroadleaf || palmPlaced < maxPalm || rockPlaced < maxRock) &&
      attempts < 18000
    ) {
      attempts += 1;
      const x = 1800 + rng() * (WORLD_SIZE_M - 3600);
      const z = 1800 + rng() * (WORLD_SIZE_M - 3600);
      if (isBlockedZone(x, z)) continue;

      const h = sampleGridHeight(this.ridgedPositions, segs, x, z);
      if (h < 3.5) continue;

      const ny = sampleGridNy(this.ridgedPositions, segs, x, z);

      // Clustered granite rocks on cliffs, beaches, and high ridges
      if (rockPlaced < maxRock && (ny < 0.85 || (h > 440 && rng() < 0.38) || (h < 18 && rng() < 0.28))) {
        const s = 0.65 + rng() * 1.55;
        dummy.position.set(x, h - 1.8, z);
        dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
        dummy.scale.set(s, s * (0.72 + rng() * 0.65), s);
        dummy.updateMatrix();
        rockMesh.setMatrixAt(rockPlaced, dummy.matrix);
        const gShade = 0.38 + rng() * 0.28;
        const warmShift = h < 22 ? 1.12 : 0.98;
        color.setRGB(gShade * warmShift, gShade, gShade * (h > 600 ? 1.05 : 0.94));
        rockMesh.setColorAt(rockPlaced, color);
        rockPlaced += 1;
        continue;
      }

      if (ny < 0.86) continue;

      // Cohesive natural biome forest clusters separated by open farmland & meadows (eliminates dotted hill fuzz)
      const g1 = Math.sin(x * 0.00055 + Math.cos(z * 0.00048) * 1.7);
      const g2 = Math.cos(z * 0.00062 - Math.sin(x * 0.00051) * 1.4);
      const groveFactor = g1 * 0.55 + g2 * 0.45;
      const inGrove = groveFactor > 0.14;
      const nearShorePalm = h >= 4.0 && h <= 16.5 && groveFactor > -0.25;
      if (!inGrove && !nearShorePalm) continue;
      if (inGrove && h > 16 && h < 740 && rng() > 0.88) continue;

      // Coastal palms (low elevation near sea / Tara Isles / Varna Bay)
      if (h >= 4 && h <= 36 && palmPlaced < maxPalm) {
        const s = 0.78 + rng() * 0.7;
        dummy.position.set(x, h - 1, z);
        dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        palmMesh.setMatrixAt(palmPlaced, dummy.matrix);
        const shade = 0.76 + rng() * 0.36;
        color.setRGB(0.18 * shade, 0.46 * shade, 0.17 * shade);
        palmMesh.setColorAt(palmPlaced, color);
        palmPlaced += 1;
      } else if (h > 26 && h <= 250 && broadleafPlaced < maxBroadleaf) {
        const s = 0.78 + rng() * 0.92;
        dummy.position.set(x, h - 1.5, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(s, s * (0.85 + rng() * 0.38), s);
        dummy.updateMatrix();
        broadleafMesh.setMatrixAt(broadleafPlaced, dummy.matrix);
        const shade = 0.72 + rng() * 0.44;
        const autumnTint = rng() > 0.82 ? 1.32 : 1.0;
        color.setRGB(0.16 * shade * autumnTint, 0.39 * shade, 0.13 * shade);
        broadleafMesh.setColorAt(broadleafPlaced, color);
        broadleafPlaced += 1;
      } else if (h > 105 && h <= 780 && pinePlaced < maxPine) {
        const s = 0.72 + rng() * 0.95;
        dummy.position.set(x, h - 1.5, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(s, s * (0.9 + rng() * 0.45), s);
        dummy.updateMatrix();
        pineMesh.setMatrixAt(pinePlaced, dummy.matrix);
        lowMesh.setMatrixAt(pinePlaced, dummy.matrix);
        const shade = 0.70 + rng() * 0.42;
        color.setRGB(0.09 * shade, 0.30 * shade, 0.15 * shade);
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

  setTerrainSettings(opts: {
    terrainQuality?: 'low' | 'medium' | 'high' | 'ultra';
    detailDistanceM?: number;
    anisotropy?: number;
  }): void {
    const u = this.terrainMat.userData.shader?.uniforms;
    if (u) {
      if (opts.terrainQuality !== undefined) {
        const qVal =
          opts.terrainQuality === 'low'
            ? 0.0
            : opts.terrainQuality === 'medium'
              ? 1.0
              : opts.terrainQuality === 'ultra'
                ? 3.0
                : 2.0;
        u.uTerrainQuality.value = qVal;
      }
      if (opts.detailDistanceM !== undefined) {
        u.uDetailDist.value = THREE.MathUtils.clamp(opts.detailDistanceM, 600, 6500);
        if (this.foliageMat.userData.shader) {
          this.foliageMat.userData.shader.uniforms.uFadeDist.value = Math.max(
            3200,
            opts.detailDistanceM * 2.4,
          );
        }
      }
    }
    if (opts.anisotropy !== undefined) {
      const a = Math.max(1, Math.min(16, opts.anisotropy));
      if (this.terrainMat.normalMap) this.terrainMat.normalMap.anisotropy = a;
      if (this.terrainMat.roughnessMap) this.terrainMat.roughnessMap.anisotropy = a;
    }
  }

  setVegetationVisibility(visible: boolean): void {
    this.pineMesh.visible = visible;
    this.broadleafMesh.visible = visible;
    this.palmMesh.visible = visible;
    this.rockMesh.visible = visible;
    this.foliageLowMesh.visible = false;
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
    this.terrainMat.map?.dispose();
    this.terrainMat.normalMap?.dispose();
    this.terrainMat.roughnessMap?.dispose();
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
