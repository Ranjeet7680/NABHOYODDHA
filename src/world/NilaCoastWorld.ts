import * as THREE from 'three';
import { WORLD_SIZE_M } from '../data/worldData';
import { createSeededRandom } from '../utils/random';
import { distanceToRiver, sampleTerrainHeight, sampleTerrainNormal } from './TerrainHeight';

export class NilaCoastWorld {
  readonly group = new THREE.Group();
  readonly terrainMesh: THREE.Mesh;
  readonly terrainMat: THREE.MeshStandardMaterial;
  readonly heightTexture: THREE.DataTexture;
  readonly miniMapDataUrl: string;

  private readonly foliageMesh: THREE.InstancedMesh;
  private readonly foliageMat: THREE.MeshStandardMaterial;
  private readonly foliageLowMesh: THREE.InstancedMesh;

  private readonly basicPositions: Float32Array;
  private readonly ridgedPositions: Float32Array;
  private readonly basicColors: Float32Array;
  private readonly ridgedColors: Float32Array;
  private readonly basicNormals: Float32Array;
  private readonly ridgedNormals: Float32Array;
  private currentRidged = true;

  constructor() {
    const segs = 220;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE_M, WORLD_SIZE_M, segs, segs);
    geo.rotateX(-Math.PI / 2);
    geo.translate(WORLD_SIZE_M / 2, 0, WORLD_SIZE_M / 2);

    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const count = posAttr.count;
    this.basicPositions = new Float32Array(count * 3);
    this.ridgedPositions = new Float32Array(count * 3);
    this.basicColors = new Float32Array(count * 3);
    this.ridgedColors = new Float32Array(count * 3);

    const cSand = new THREE.Color('#c2b280');
    const cGrass = new THREE.Color('#2d5a34');
    const cForest = new THREE.Color('#1d4226');
    const cRock = new THREE.Color('#5a5b60');
    const cSnow = new THREE.Color('#eef4fb');
    const cRiver = new THREE.Color('#1a6f7e');
    const cTmp = new THREE.Color();

    const computeTerrainPass = (
      ridged: boolean,
      outPos: Float32Array,
      outCol: Float32Array,
    ) => {
      for (let i = 0; i < count; i += 1) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const h = sampleTerrainHeight(x, z, ridged);
        outPos[i * 3] = x;
        outPos[i * 3 + 1] = h;
        outPos[i * 3 + 2] = z;

        const dRiver = distanceToRiver(x, z);
        if (h < 3.5) {
          cTmp.copy(cSand);
        } else if (dRiver < 360 && h < 220) {
          cTmp.copy(cRiver).lerp(cGrass, THREE.MathUtils.clamp((dRiver - 160) / 200, 0, 1));
        } else if (h < 280) {
          cTmp.copy(cGrass).lerp(cForest, THREE.MathUtils.clamp((h - 40) / 240, 0, 1));
        } else if (h < 820) {
          cTmp.copy(cForest).lerp(cRock, THREE.MathUtils.clamp((h - 280) / 380, 0, 1));
        } else {
          cTmp.copy(cRock).lerp(cSnow, THREE.MathUtils.clamp((h - 820) / 240, 0, 1));
        }

        // Darken steep slopes on ridged pass for natural rock cliff contrast
        if (ridged && h > 15) {
          const [, ny] = sampleTerrainNormal(x, z, 90);
          if (ny < 0.88) {
            cTmp.lerp(cRock, THREE.MathUtils.clamp((0.88 - ny) * 3.5, 0, 0.85));
          }
        }

        outCol[i * 3] = cTmp.r;
        outCol[i * 3 + 1] = cTmp.g;
        outCol[i * 3 + 2] = cTmp.b;
      }
    };

    computeTerrainPass(false, this.basicPositions, this.basicColors);
    geo.setAttribute('position', new THREE.BufferAttribute(this.basicPositions.slice(), 3));
    geo.computeVertexNormals();
    this.basicNormals = new Float32Array((geo.attributes.normal as THREE.BufferAttribute).array as Float32Array);

    computeTerrainPass(true, this.ridgedPositions, this.ridgedColors);
    geo.setAttribute('position', new THREE.BufferAttribute(this.ridgedPositions.slice(), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.ridgedColors.slice(), 3));
    geo.computeVertexNormals();
    this.ridgedNormals = new Float32Array((geo.attributes.normal as THREE.BufferAttribute).array as Float32Array);

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.04,
      envMapIntensity: 0.55,
    });

    this.terrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWetness = { value: 0.0 };
      shader.uniforms.uDetail = { value: 1.0 };
      this.terrainMat.userData.shader = shader;

      shader.vertexShader =
        'varying vec3 vWorldTerrainPos;\nvarying vec3 vWorldTerrainNorm;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vWorldTerrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           vWorldTerrainNorm = normalize(mat3(modelMatrix) * objectNormal);`,
        );

      shader.fragmentShader =
        `uniform float uWetness;\nuniform float uDetail;\nvarying vec3 vWorldTerrainPos;\nvarying vec3 vWorldTerrainNorm;
         float tHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
         float tNoise(vec2 p){
           vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
           return mix(mix(tHash(i), tHash(i+vec2(1,0)), u.x), mix(tHash(i+vec2(0,1)), tHash(i+vec2(1,1)), u.x), u.y);
         }
         float tFbm(vec2 p){
           float v = 0.0; float a = 0.5;
           for(int i=0;i<3;i++){ v += a*tNoise(p); p *= 2.13; a *= 0.5; }
           return v;
         }\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float macroPatch = tFbm(vWorldTerrainPos.xz * 0.0018);
           float midDetail = tFbm(vWorldTerrainPos.xz * 0.011);
           float microGrain = tNoise(vWorldTerrainPos.xz * 0.065);
           float slope = 1.0 - clamp(vWorldTerrainNorm.y, 0.0, 1.0);
           vec3 patchTint = mix(vec3(0.76, 0.88, 0.72), vec3(1.12, 1.06, 0.86), macroPatch);
           float detailShade = 0.78 + midDetail * 0.34 + microGrain * 0.12 - slope * 0.28;
           diffuseColor.rgb *= mix(vec3(1.0), patchTint * detailShade, uDetail);`,
        ).replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           roughnessFactor = mix(roughnessFactor, 0.18, uWetness * (1.0 - smoothstep(20.0, 350.0, vWorldTerrainPos.y)));`,
        );
    };
    this.terrainMat.customProgramCacheKey = () => 'nila-terrain-v1';

    this.terrainMesh = new THREE.Mesh(geo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.castShadow = false;
    this.group.add(this.terrainMesh);

    // Bake 256x256 height texture for ocean foam/depth + 512x512 minimap image
    const { heightTex, miniMapDataUrl } = this.bakeMapTextures();
    this.heightTexture = heightTex;
    this.miniMapDataUrl = miniMapDataUrl;

    // Procedural foliage (Upgrade 03)
    const { hiMesh, loMesh, mat } = this.createProceduralFoliage();
    this.foliageMesh = hiMesh;
    this.foliageLowMesh = loMesh;
    this.foliageMat = mat;
    this.group.add(this.foliageMesh, this.foliageLowMesh);
  }

  private bakeMapTextures(): { heightTex: THREE.DataTexture; miniMapDataUrl: string } {
    const texSize = 256;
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
        const h = sampleTerrainHeight(x, z, true);
        const norm = Math.max(0, Math.min(255, Math.round(((h + 60) / 2060) * 255)));

        // Flip Y for DataTexture UV orientation (v=0 is north / z=0)
        const dataIdx = ((texSize - 1 - j) * texSize + i) * 4;
        data[dataIdx] = norm;
        data[dataIdx + 1] = norm;
        data[dataIdx + 2] = norm;
        data[dataIdx + 3] = 255;

        // Topographic color for circular Mini-map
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

  private createProceduralFoliage(): {
    hiMesh: THREE.InstancedMesh;
    loMesh: THREE.InstancedMesh;
    mat: THREE.MeshStandardMaterial;
  } {
    const rng = createSeededRandom(101);
    const maxTrees = 3200;

    // Stylized multi-tier pine/canopy silhouette
    const treeGeo = new THREE.ConeGeometry(14, 42, 6);
    treeGeo.translate(0, 21, 0);

    const loGeo = new THREE.ConeGeometry(14, 34, 4);
    loGeo.translate(0, 17, 0);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.45,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      mat.userData.shader = shader;
      shader.vertexShader =
        'uniform float uTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             float phase = instanceMatrix[3].x * 0.01 + instanceMatrix[3].z * 0.01;
           #else
             float phase = 0.0;
           #endif
           float h = max(position.y, 0.0) / 42.0;
           transformed.x += sin(uTime * 1.4 + phase) * 1.4 * h;`,
        );
    };
    mat.customProgramCacheKey = () => 'nila-foliage-sway';

    const hiMesh = new THREE.InstancedMesh(treeGeo, mat, maxTrees);
    const loMesh = new THREE.InstancedMesh(loGeo, mat, maxTrees);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    let placed = 0;
    let attempts = 0;
    while (placed < maxTrees && attempts < maxTrees * 8) {
      attempts += 1;
      // Bias placement around Aranya Wood, river valley, and island hills
      const x = 3500 + rng() * (WORLD_SIZE_M - 7000);
      const z = 3500 + rng() * (WORLD_SIZE_M - 7000);

      // Keep clear of Vayu Field runway, Setu channel, and Maya City core
      if (Math.hypot(x - 11200, z - 35680) < 2300) continue;
      if (Math.hypot(x - 28400, z - 29120) < 2500) continue;
      if (distanceToRiver(x, z) < 380) continue;

      const h = sampleTerrainHeight(x, z, true);
      if (h < 18 || h > 720) continue; // Below snowline, above beach

      const [, ny] = sampleTerrainNormal(x, z, 60);
      if (ny < 0.87) continue; // Thin out on steep cliffs

      const scale = 0.65 + rng() * 0.85;
      dummy.position.set(x, h - 2, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(scale, scale * (0.85 + rng() * 0.4), scale);
      dummy.updateMatrix();
      hiMesh.setMatrixAt(placed, dummy.matrix);
      loMesh.setMatrixAt(placed, dummy.matrix);

      const shade = 0.72 + rng() * 0.45;
      color.setRGB(0.11 * shade, 0.34 * shade, 0.16 * shade);
      hiMesh.setColorAt(placed, color);
      loMesh.setColorAt(placed, color);
      placed += 1;
    }

    hiMesh.count = placed;
    loMesh.count = placed;
    hiMesh.instanceMatrix.needsUpdate = true;
    loMesh.instanceMatrix.needsUpdate = true;
    if (hiMesh.instanceColor) hiMesh.instanceColor.needsUpdate = true;
    if (loMesh.instanceColor) loMesh.instanceColor.needsUpdate = true;
    hiMesh.frustumCulled = false;
    loMesh.frustumCulled = false;

    return { hiMesh, loMesh, mat };
  }

  setRidgedTerrain(enabled: boolean): void {
    if (this.currentRidged === enabled) return;
    this.currentRidged = enabled;
    const geo = this.terrainMesh.geometry;
    (geo.attributes.position as THREE.BufferAttribute).set(
      enabled ? this.ridgedPositions : this.basicPositions,
    );
    (geo.attributes.color as THREE.BufferAttribute).set(
      enabled ? this.ridgedColors : this.basicColors,
    );
    (geo.attributes.normal as THREE.BufferAttribute).set(
      enabled ? this.ridgedNormals : this.basicNormals,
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
  ): void {
    this.foliageMesh.visible = foliageEnabled && !lowFoliage;
    this.foliageLowMesh.visible = foliageEnabled && lowFoliage;
    if (this.foliageMat.userData.shader) {
      this.foliageMat.userData.shader.uniforms.uTime.value = elapsed;
    }
    if (this.terrainMat.userData.shader) {
      this.terrainMat.userData.shader.uniforms.uWetness.value = wetness;
    }
  }

  dispose(): void {
    this.terrainMesh.geometry.dispose();
    this.terrainMat.dispose();
    this.heightTexture.dispose();
    this.foliageMesh.geometry.dispose();
    this.foliageLowMesh.geometry.dispose();
    this.foliageMat.dispose();
  }
}
