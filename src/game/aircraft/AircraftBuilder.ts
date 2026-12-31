import * as THREE from 'three';
import { LIVERIES } from '../../data/gameCatalog';
import { AircraftPaint } from '../customization/AircraftPaint';
import { DecalManager } from '../customization/DecalManager';
import type { AircraftCustomizationConfig } from '../customization/types';
import { EngineExhaust } from '../effects/EngineExhaust';
import { ShockCone } from '../effects/ShockCone';
import type { LiveryId } from '../../types/game';
import {
  AIRCRAFT_BY_ID,
  getAnchorsForShape,
  WORLD_AIRCRAFT,
  type AircraftCatalogEntry,
} from './AircraftRegistry';
import { LandingGearSystem } from './LandingGearSystem';

function createFuselageTextures(): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const cAlb = document.createElement('canvas');
  cAlb.width = size;
  cAlb.height = size;
  const ctxA = cAlb.getContext('2d')!;
  ctxA.fillStyle = '#dde4ec';
  ctxA.fillRect(0, 0, size, size);

  // Subtle alternating machined alloy panel tonal variation
  for (let y = 0; y < size; y += 128) {
    for (let x = 0; x < size; x += 128) {
      const tone = 216 + (((x / 128) * 7 + (y / 128) * 13) % 18);
      ctxA.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 10})`;
      ctxA.fillRect(x, y, 128, 128);
    }
  }

  // Fine brushed directional aluminum micro-grain
  ctxA.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctxA.lineWidth = 1;
  for (let y = 0; y < size; y += 6) {
    ctxA.beginPath();
    ctxA.moveTo(0, y);
    ctxA.lineTo(size, y);
    ctxA.stroke();
  }

  // Crisp recessed aircraft panel seams (major & sub-panels)
  ctxA.strokeStyle = 'rgba(14, 24, 38, 0.36)';
  ctxA.lineWidth = 2.5;
  for (let p = 128; p < size; p += 128) {
    ctxA.beginPath();
    ctxA.moveTo(0, p);
    ctxA.lineTo(size, p);
    ctxA.stroke();
    ctxA.beginPath();
    ctxA.moveTo(p, 0);
    ctxA.lineTo(p, size);
    ctxA.stroke();
  }
  ctxA.strokeStyle = 'rgba(18, 30, 48, 0.20)';
  ctxA.lineWidth = 1.5;
  for (let p = 64; p < size; p += 128) {
    ctxA.beginPath();
    ctxA.moveTo(0, p);
    ctxA.lineTo(size, p);
    ctxA.stroke();
    ctxA.beginPath();
    ctxA.moveTo(p, 0);
    ctxA.lineTo(p, size);
    ctxA.stroke();
  }

  // Double-row precision micro-rivet lines along structural seams
  ctxA.fillStyle = 'rgba(20, 32, 48, 0.34)';
  for (let y = 128; y < size; y += 128) {
    for (let x = 10; x < size; x += 18) {
      ctxA.fillRect(x, y - 8, 2.5, 2.5);
      ctxA.fillRect(x, y + 6, 2.5, 2.5);
    }
  }
  for (let x = 128; x < size; x += 128) {
    for (let y = 10; y < size; y += 18) {
      ctxA.fillRect(x - 8, y, 2.5, 2.5);
      ctxA.fillRect(x + 6, y, 2.5, 2.5);
    }
  }

  // Detailed avionics access hatches & corner fasteners
  const hatches = [
    [156, 152, 86, 64],
    [544, 412, 96, 72],
    [288, 676, 82, 58],
    [796, 168, 72, 52],
  ];
  ctxA.strokeStyle = 'rgba(22, 36, 54, 0.44)';
  ctxA.lineWidth = 2;
  for (const [hx, hy, hw, hh] of hatches) {
    ctxA.strokeRect(hx, hy, hw, hh);
    ctxA.fillStyle = 'rgba(22, 36, 54, 0.45)';
    ctxA.fillRect(hx + 5, hy + 5, 3, 3);
    ctxA.fillRect(hx + hw - 8, hy + 5, 3, 3);
    ctxA.fillRect(hx + 5, hy + hh - 8, 3, 3);
    ctxA.fillRect(hx + hw - 8, hy + hh - 8, 3, 3);
  }
  // Restrained aviation maintenance stencils
  ctxA.fillStyle = 'rgba(218, 92, 28, 0.48)';
  ctxA.fillRect(190, 226, 24, 5);
  ctxA.fillRect(720, 580, 24, 5);
  ctxA.fillStyle = 'rgba(18, 32, 48, 0.36)';
  ctxA.fillRect(558, 496, 36, 4);

  const cNorm = document.createElement('canvas');
  cNorm.width = size;
  cNorm.height = size;
  const ctxN = cNorm.getContext('2d')!;
  ctxN.fillStyle = 'rgb(128, 128, 255)';
  ctxN.fillRect(0, 0, size, size);
  // Recessed bevel seams in normal map for sharp sun-grazing highlights
  ctxN.strokeStyle = 'rgb(84, 128, 240)';
  ctxN.lineWidth = 3.5;
  for (let p = 128; p < size; p += 128) {
    ctxN.strokeRect(3, p, size - 6, 122);
  }
  ctxN.strokeStyle = 'rgb(168, 128, 242)';
  ctxN.lineWidth = 1.5;
  for (let p = 128; p < size; p += 128) {
    ctxN.beginPath();
    ctxN.moveTo(0, p + 3);
    ctxN.lineTo(size, p + 3);
    ctxN.stroke();
  }
  ctxN.strokeStyle = 'rgb(88, 128, 240)';
  ctxN.lineWidth = 2.5;
  for (const [hx, hy, hw, hh] of hatches) {
    ctxN.strokeRect(hx, hy, hw, hh);
  }

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const ctxR = cRough.getContext('2d')!;
  ctxR.fillStyle = 'rgb(90, 90, 90)';
  ctxR.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 128) {
    for (let x = 0; x < size; x += 128) {
      const shade = 74 + ((x * 7 + y * 13) % 48);
      ctxR.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctxR.fillRect(x + 4, y + 4, 120, 120);
    }
  }
  // Restrained micro-scratches along leading seam lines
  ctxR.strokeStyle = 'rgba(195, 195, 195, 0.28)';
  ctxR.lineWidth = 1.5;
  for (let i = 0; i < 28; i += 1) {
    const sx = (i * 113) % (size - 60);
    const sy = (i * 197) % (size - 30);
    ctxR.beginPath();
    ctxR.moveTo(sx, sy);
    ctxR.lineTo(sx + 16, sy + 2);
    ctxR.stroke();
  }

  const albedo = new THREE.CanvasTexture(cAlb);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);

  const normal = new THREE.CanvasTexture(cNorm);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(2, 2);

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);

  return { albedo, normal, roughness };
}

/**
 * Unified runtime aircraft controller supporting all 38 international airframe archetypes
 * with distinct 3D geometry, dual-side non-mirrored decals, landing gear, canopy pivot,
 * control surface deflection, and turbofan vs afterburner exhausts.
 */
export class ProceduralAircraft {
  readonly spec: AircraftCatalogEntry;
  readonly group = new THREE.Group();
  readonly cockpitMount = new THREE.Object3D();
  readonly wingMount = new THREE.Object3D();
  readonly leftWingTipSocket = new THREE.Object3D();
  readonly rightWingTipSocket = new THREE.Object3D();

  readonly exhaust: EngineExhaust;
  readonly shockCone: ShockCone;
  readonly landingGear: LandingGearSystem;
  readonly decals: DecalManager;

  private readonly hullMat: THREE.MeshPhysicalMaterial;
  private readonly wingMat: THREE.MeshPhysicalMaterial;
  private readonly trimMat: THREE.MeshStandardMaterial;
  private readonly darkMetalMat: THREE.MeshStandardMaterial;
  private readonly verticalTailMat: THREE.MeshStandardMaterial;
  private readonly noseMat: THREE.MeshStandardMaterial;
  private readonly nozzleMat: THREE.MeshStandardMaterial;
  private readonly canopyMat: THREE.MeshPhysicalMaterial;
  private readonly hudGlassMat: THREE.MeshBasicMaterial;
  private readonly mfdMat: THREE.MeshStandardMaterial;
  private readonly navRedMat: THREE.MeshStandardMaterial;
  private readonly navGreenMat: THREE.MeshStandardMaterial;
  private readonly strobeMat: THREE.MeshStandardMaterial;
  private readonly overwingVapor: THREE.Mesh;
  private readonly vaporMat: THREE.ShaderMaterial;

  private readonly leftAileron: THREE.Mesh;
  private readonly rightAileron: THREE.Mesh;
  private readonly leftElevator: THREE.Mesh;
  private readonly rightElevator: THREE.Mesh;
  private readonly leftRudder: THREE.Mesh;
  private readonly rightRudder: THREE.Mesh;
  private readonly airbrakeFlap: THREE.Mesh;
  private readonly nozzleRings: THREE.Mesh[] = [];
  private readonly turbineRotors: THREE.Group[] = [];
  private readonly throttleLever: THREE.Mesh;
  private readonly controlStick: THREE.Mesh;
  private readonly canopyPivot = new THREE.Group();
  private readonly detailGroup = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private currentAirbrake = 0;
  private canopyOpenTarget = 0;
  private customConfigActive = false;
  private cockpitPower = 1;
  private cockpitAlertAmber = false;
  private navLightsEnabled = true;
  private turbineAngle = 0;

  constructor(aircraftId = 'vayu-mk1', isWingman = false) {
    this.spec = AIRCRAFT_BY_ID[aircraftId] ?? WORLD_AIRCRAFT[0];
    const shape = this.spec.shape;

    const { albedo, normal, roughness } = createFuselageTextures();
    this.textures.push(albedo, normal, roughness);

    this.hullMat = new THREE.MeshPhysicalMaterial({
      color: isWingman ? 0x8b99ab : 0x9aa6b4,
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: roughness,
      metalness: 0.62,
      roughness: 0.36,
      clearcoat: 0.42,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.78,
    });
    this.wingMat = this.hullMat.clone();
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0x3b4758, metalness: 0.7, roughness: 0.35 });
    this.darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1b212b, metalness: 0.85, roughness: 0.4 });
    this.verticalTailMat = new THREE.MeshStandardMaterial({ color: 0x354152, metalness: 0.62, roughness: 0.38 });
    this.noseMat = new THREE.MeshStandardMaterial({ color: 0x3b4758, metalness: 0.48, roughness: 0.34 });
    this.nozzleMat = new THREE.MeshStandardMaterial({
      color: 0x222730,
      emissive: new THREE.Color(this.spec.hasAfterburner ? 0x38bdf8 : 0x60a5fa),
      emissiveIntensity: 0.35,
      metalness: 0.9,
      roughness: 0.28,
    });
    this.canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x17324f,
      metalness: 0.16,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.60,
      envMapIntensity: 1.45,
    });
    this.canopyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uCanopyTime = { value: 0 };
      shader.uniforms.uCanopyRain = { value: 0 };
      shader.uniforms.uCanopySpeed = { value: 150 };
      this.canopyMat.userData.shader = shader;

      shader.vertexShader =
        'varying vec3 vCanopyLocal;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvCanopyLocal = position;',
        );

      shader.fragmentShader =
        `uniform float uCanopyTime;\nuniform float uCanopyRain;\nuniform float uCanopySpeed;\nvarying vec3 vCanopyLocal;
         float cpHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n` +
        shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           if (uCanopyRain > 0.02) {
             float streakSpeed = mix(0.8, 3.8, clamp(uCanopySpeed / 320.0, 0.0, 1.0));
             vec2 gUv = vec2(vCanopyLocal.x * 26.0, vCanopyLocal.z * 14.0 - uCanopyTime * streakSpeed);
             vec2 cell = floor(gUv);
             vec2 f = fract(gUv) - 0.5;
             float rnd = cpHash(cell);
             float drop = smoothstep(0.24, 0.03, length(vec2(f.x * 1.4, f.y * 0.55))) * step(0.55, rnd) * uCanopyRain;
             roughnessFactor = clamp(roughnessFactor + drop * 0.35, 0.04, 0.55);
             diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.90, 1.0), drop * 0.35);
           }`,
        );
    };
    this.canopyMat.customProgramCacheKey = () => 'nabhoyoddha-canopy-weather-v1';
    this.hudGlassMat = new THREE.MeshBasicMaterial({
      color: 0x55e6ff,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mfdMat = new THREE.MeshStandardMaterial({
      color: 0x071321,
      emissive: new THREE.Color(0x55e6ff),
      emissiveIntensity: 1.4,
    });
    this.navRedMat = new THREE.MeshStandardMaterial({ color: 0x220505, emissive: 0xff3333, emissiveIntensity: 2.2 });
    this.navGreenMat = new THREE.MeshStandardMaterial({ color: 0x052212, emissive: 0x36e68a, emissiveIntensity: 2.2 });
    this.strobeMat = new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xf8fafc, emissiveIntensity: 0 });
    this.vaporMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 }, uColor: { value: new THREE.Color(0xdbeafe) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uIntensity; uniform vec3 uColor; varying vec2 vUv;
        void main() {
          float fadeEdge = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
          float fadeLen = smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.12, 1.0, vUv.y));
          float alpha = fadeEdge * fadeLen * 0.55 * uIntensity;
          gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.6));
        }
      `,
    });

    this.materials.push(
      this.hullMat,
      this.wingMat,
      this.trimMat,
      this.darkMetalMat,
      this.verticalTailMat,
      this.noseMat,
      this.nozzleMat,
      this.canopyMat,
      this.hudGlassMat,
      this.mfdMat,
      this.navRedMat,
      this.navGreenMat,
      this.strobeMat,
      this.vaporMat,
    );

    const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    const isFlyingWing = shape === 'flying-wing';
    const isSixthDart = shape === 'sixth-gen-dart';
    const isAirliner = shape === 'airliner-wide';
    const isCargo = shape === 'cargo-highwing';
    const isBizjet = shape === 'bizjet-ttail';
    const isHeavyCivil = isAirliner || isCargo || isBizjet;
    const isForwardSwept = shape === 'forward-swept';
    const isSingleEng = this.spec.engineCount === 1;
    const isSingleTail =
      shape === 'compact-delta' || shape === 'trainer-tandem' || isHeavyCivil;

    // 1. Fuselage & Nose sculpting per archetype
    if (isFlyingWing) {
      // Sawtooth flying-wing stealth lifting body (R05)
      const fwShape = new THREE.Shape();
      fwShape.moveTo(0, -4.6);
      fwShape.lineTo(7.4, 2.2);
      fwShape.lineTo(6.8, 3.6);
      fwShape.lineTo(3.8, 2.1);
      fwShape.lineTo(1.8, 4.1);
      fwShape.lineTo(0, 2.6);
      fwShape.closePath();
      const fwGeo = addGeo(
        new THREE.ExtrudeGeometry(fwShape, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.18, bevelSegments: 2 }),
      );
      fwGeo.rotateX(Math.PI / 2);
      const wingR = new THREE.Mesh(fwGeo, this.wingMat);
      wingR.position.y = 0.24;
      wingR.castShadow = true;
      const wingL = new THREE.Mesh(fwGeo, this.wingMat);
      wingL.scale.x = -1;
      wingL.position.y = 0.24;
      wingL.castShadow = true;
      this.group.add(wingR, wingL);

      const ridge = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.68, 4.4, 8, 16)), this.hullMat);
      ridge.geometry.rotateX(Math.PI / 2);
      ridge.scale.set(1.5, 0.56, 1.0);
      ridge.position.set(0, 0.22, -0.6);
      this.group.add(ridge);
    } else if (isHeavyCivil) {
      const fLen = isAirliner ? 16.5 : isCargo ? 15.2 : 13.0;
      const fRad = isAirliner ? 1.02 : isCargo ? 1.32 : 0.72;
      const bodyGeo = addGeo(new THREE.CylinderGeometry(fRad, fRad, fLen, 22));
      bodyGeo.rotateX(Math.PI / 2);
      const body = new THREE.Mesh(bodyGeo, this.hullMat);
      body.scale.set(1, isCargo ? 1.05 : 1.0, 1);
      body.castShadow = true;
      this.group.add(body);

      const noseGeo = addGeo(new THREE.SphereGeometry(fRad, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55));
      noseGeo.rotateX(-Math.PI / 2);
      const nose = new THREE.Mesh(noseGeo, this.noseMat);
      nose.scale.set(1, 0.92, 2.3);
      nose.position.set(0, -0.05, -fLen * 0.5);
      this.group.add(nose);

      const tailConeGeo = addGeo(new THREE.ConeGeometry(fRad * 0.98, 4.2, 20));
      tailConeGeo.rotateX(Math.PI / 2);
      const tailCone = new THREE.Mesh(tailConeGeo, this.hullMat);
      tailCone.position.set(0, 0.15, fLen * 0.5 + 2.0);
      this.group.add(tailCone);
    } else {
      const bodyScaleX = shape === 'stealth-twin' || shape === 'garuda-stealth' ? 1.48 : 1.24;
      const bodyGeo = addGeo(new THREE.CylinderGeometry(0.64, 0.92, 11.4, 20));
      bodyGeo.rotateX(Math.PI / 2);
      const body = new THREE.Mesh(bodyGeo, this.hullMat);
      body.scale.set(bodyScaleX, 0.68, 1);
      body.castShadow = true;
      this.group.add(body);

      const noseLen = shape === 'flanker-heavy' ? 6.1 : 5.2;
      const noseGeo = addGeo(new THREE.ConeGeometry(0.76, noseLen, 20));
      noseGeo.rotateX(-Math.PI / 2);
      const nose = new THREE.Mesh(noseGeo, this.hullMat);
      nose.scale.set(1.12, 0.68, 1);
      nose.position.set(0, shape === 'flanker-heavy' ? -0.14 : -0.02, -8.2);
      nose.castShadow = true;
      this.group.add(nose);

      const radome = new THREE.Mesh(addGeo(new THREE.ConeGeometry(0.35, 1.9, 16)), this.noseMat);
      radome.geometry.rotateX(-Math.PI / 2);
      radome.scale.set(1.06, 0.72, 1);
      radome.position.set(0, shape === 'flanker-heavy' ? -0.18 : -0.03, -10.8);
      this.group.add(radome);
    }

    // 2. Cockpit & Hinged Canopy
    const ckZ = isHeavyCivil ? (isAirliner ? -8.6 : isCargo ? -7.8 : -6.6) : isFlyingWing ? -2.7 : -4.4;
    const ckY = isHeavyCivil ? (isAirliner ? 0.56 : isCargo ? 0.88 : 0.45) : 0.56;
    const canopyGeo = addGeo(new THREE.CapsuleGeometry(isHeavyCivil ? 0.54 : 0.5, isHeavyCivil ? 1.4 : 2.5, 8, 16));
    canopyGeo.rotateX(Math.PI / 2);
    const canopy = new THREE.Mesh(canopyGeo, this.canopyMat);
    canopy.scale.set(isHeavyCivil ? 1.1 : 0.96, 0.74, 1);
    canopy.position.set(0, 0.06, 1.0);
    this.canopyPivot.position.set(0, ckY, ckZ - 1.0);
    this.canopyPivot.add(canopy);
    this.group.add(this.canopyPivot);

    const pilotHelmet = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.16, 10, 10)), this.darkMetalMat);
    pilotHelmet.position.set(0, ckY + 0.16, ckZ + 0.3);
    const seatBack = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.42, 0.76, 0.14)), this.darkMetalMat);
    seatBack.position.set(0, ckY - 0.04, ckZ + 0.45);
    seatBack.rotation.x = -0.15;
    const mfdPanel = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.56, 0.22, 0.14)), this.mfdMat);
    mfdPanel.position.set(0, ckY - 0.04, ckZ - 0.72);
    const radarScreen = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(0.16, 0.14)), this.mfdMat);
    radarScreen.position.set(0.16, ckY + 0.02, ckZ - 0.64);
    const hudGlass = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(0.32, 0.24)), this.hudGlassMat);
    hudGlass.position.set(0, ckY + 0.16, ckZ - 0.75);
    hudGlass.rotation.x = -0.45;
    const leverGeo = addGeo(new THREE.BoxGeometry(0.055, 0.16, 0.055));
    leverGeo.translate(0, 0.08, 0);
    this.throttleLever = new THREE.Mesh(leverGeo, this.mfdMat);
    this.throttleLever.position.set(-0.28, ckY - 0.12, ckZ - 0.22);
    const stickGeo = addGeo(new THREE.CylinderGeometry(0.022, 0.03, 0.22, 8));
    stickGeo.translate(0, 0.11, 0);
    this.controlStick = new THREE.Mesh(stickGeo, this.darkMetalMat);
    this.controlStick.position.set(0, ckY - 0.22, ckZ - 0.36);
    this.detailGroup.add(pilotHelmet, seatBack, mfdPanel, radarScreen, hudGlass, this.throttleLever, this.controlStick);

    // 3. Wing Planform per Airframe Archetype
    if (!isFlyingWing) {
      const wingShape = new THREE.Shape();
      if (isHeavyCivil) {
        const span = isAirliner ? 9.8 : isCargo ? 10.2 : 7.6;
        wingShape.moveTo(0.85, -1.8);
        wingShape.lineTo(span, 3.2);
        wingShape.lineTo(span, 4.35);
        wingShape.lineTo(1.1, 1.8);
      } else if (isForwardSwept) {
        wingShape.moveTo(0.8, 0.5);
        wingShape.lineTo(5.6, -1.8);
        wingShape.lineTo(5.6, -0.5);
        wingShape.lineTo(1.1, 3.2);
      } else if (isSixthDart) {
        wingShape.moveTo(0.7, -4.2);
        wingShape.lineTo(6.4, 2.8);
        wingShape.lineTo(5.8, 4.5);
        wingShape.lineTo(0.8, 4.9);
      } else if (shape === 'stealth-twin' || shape === 'garuda-stealth' || shape === 'stealth-single') {
        wingShape.moveTo(0.9, -2.2);
        wingShape.lineTo(6.1, 2.1);
        wingShape.lineTo(6.1, 3.6);
        wingShape.lineTo(1.4, 4.65);
      } else {
        wingShape.moveTo(0.8, -2.4);
        wingShape.lineTo(5.9, 3.1);
        wingShape.lineTo(5.9, 4.4);
        wingShape.lineTo(1.1, 4.8);
      }
      wingShape.closePath();

      const wingGeo = addGeo(
        new THREE.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.04, bevelSegments: 2 }),
      );
      wingGeo.rotateX(Math.PI / 2);
      const wingY = isCargo ? 1.15 : isAirliner ? -0.35 : 0.02;
      const wingR = new THREE.Mesh(wingGeo, this.wingMat);
      wingR.position.set(0, wingY, 0.25);
      wingR.castShadow = true;
      const wingL = new THREE.Mesh(wingGeo, this.wingMat);
      wingL.scale.x = -1;
      wingL.position.set(0, wingY, 0.25);
      wingL.castShadow = true;
      this.group.add(wingR, wingL);

      // Winglets for commercial / business jets
      if (isAirliner || isBizjet) {
        const wSpan = isAirliner ? 9.8 : 7.6;
        const wlGeo = addGeo(new THREE.BoxGeometry(0.1, 1.15, 0.9));
        for (const s of [-1, 1]) {
          const wl = new THREE.Mesh(wlGeo, this.verticalTailMat);
          wl.position.set(s * wSpan, wingY + 0.55, 3.9);
          wl.rotation.z = -s * 0.22;
          this.group.add(wl);
        }
      }
    }

    // Canards for Vayu / Rafale / Typhoon / J-20 / Gripen / Vajra / Flanker-Heavy
    if (
      shape === 'vayu-canard' ||
      shape === 'garuda-stealth' ||
      shape === 'flanker-heavy' ||
      shape === 'forward-swept'
    ) {
      const cShape = new THREE.Shape();
      cShape.moveTo(0.65, -4.65);
      cShape.lineTo(2.35, -2.55);
      cShape.lineTo(2.1, -1.95);
      cShape.lineTo(0.65, -2.4);
      cShape.closePath();
      const cGeo = addGeo(new THREE.ExtrudeGeometry(cShape, { depth: 0.09, bevelEnabled: false }));
      cGeo.rotateX(Math.PI / 2);
      const cR = new THREE.Mesh(cGeo, this.wingMat);
      const cL = new THREE.Mesh(cGeo, this.wingMat);
      cL.scale.x = -1;
      this.group.add(cR, cL);
    }

    // 4. Engine Nacelles & Vector Nozzles (1, 2, or 4 engines)
    const nozRingGeo = addGeo(new THREE.TorusGeometry(isHeavyCivil ? 0.56 : 0.42, 0.06, 8, 16));
    const nacOffsets: Array<[number, number, number]> =
      isSingleEng
        ? [[0, -0.08, 6.6]]
        : isCargo
          ? [[-5.6, 0.55, -0.4], [-3.0, 0.65, -1.2], [3.0, 0.65, -1.2], [5.6, 0.55, -0.4]]
          : isAirliner
            ? [[-3.8, -0.95, -0.4], [3.8, -0.95, -0.4]]
            : isBizjet
              ? [[-1.05, 0.35, 5.2], [1.05, 0.35, 5.2]]
              : [[-0.92, -0.14, 6.4], [0.92, -0.14, 6.4]];

    const nacGeo = addGeo(new THREE.CylinderGeometry(isHeavyCivil ? 0.58 : 0.5, isHeavyCivil ? 0.52 : 0.45, isHeavyCivil ? 2.8 : 6.4, 16));
    nacGeo.rotateX(Math.PI / 2);
    const bladeGeo = addGeo(new THREE.BoxGeometry(isHeavyCivil ? 0.88 : 0.66, 0.045, 0.12));
    const hubGeo = addGeo(new THREE.CylinderGeometry(0.08, 0.12, 0.24, 10));
    hubGeo.rotateX(Math.PI / 2);
    for (const [nx, ny, nz] of nacOffsets) {
      const pod = new THREE.Mesh(nacGeo, this.trimMat);
      pod.position.set(nx, ny, isHeavyCivil ? nz : nz - 3.6);
      this.group.add(pod);

      const ring = new THREE.Mesh(nozRingGeo, this.nozzleMat);
      ring.position.set(nx, ny, nz + (isHeavyCivil ? 1.45 : 0.6));
      this.group.add(ring);
      this.nozzleRings.push(ring);

      const rotor = new THREE.Group();
      rotor.position.set(nx, ny, nz + (isHeavyCivil ? 1.38 : 0.46));
      rotor.add(new THREE.Mesh(hubGeo, this.nozzleMat));
      for (let b = 0; b < 5; b += 1) {
        const blade = new THREE.Mesh(bladeGeo, this.darkMetalMat);
        blade.rotation.z = (b * Math.PI) / 5;
        rotor.add(blade);
      }
      this.group.add(rotor);
      this.turbineRotors.push(rotor);
    }

    // 5. Control Surfaces & Tail Stabilizers
    const ailGeo = addGeo(new THREE.BoxGeometry(2.1, 0.08, 0.55));
    const elevGeo = addGeo(new THREE.BoxGeometry(1.4, 0.07, 0.85));
    const spanX = isAirliner || isCargo ? 6.2 : isFlyingWing ? 4.8 : 3.65;
    const elevZ = isHeavyCivil ? 8.8 : isFlyingWing ? 3.2 : 6.25;

    this.leftAileron = new THREE.Mesh(ailGeo, this.trimMat);
    this.leftAileron.position.set(-spanX, -0.04, isFlyingWing ? 2.4 : 4.7);
    this.rightAileron = new THREE.Mesh(ailGeo, this.trimMat);
    this.rightAileron.position.set(spanX, -0.04, isFlyingWing ? 2.4 : 4.7);

    this.leftElevator = new THREE.Mesh(elevGeo, this.trimMat);
    this.leftElevator.position.set(isHeavyCivil ? -2.2 : -1.9, isCargo || isBizjet ? 3.5 : -0.05, elevZ);
    this.rightElevator = new THREE.Mesh(elevGeo, this.trimMat);
    this.rightElevator.position.set(isHeavyCivil ? 2.2 : 1.9, isCargo || isBizjet ? 3.5 : -0.05, elevZ);
    this.group.add(this.leftAileron, this.rightAileron, this.leftElevator, this.rightElevator);

    const brakeGeo = addGeo(new THREE.BoxGeometry(0.95, 0.08, 1.6));
    brakeGeo.translate(0, 0, 0.8);
    this.airbrakeFlap = new THREE.Mesh(brakeGeo, this.trimMat);
    this.airbrakeFlap.position.set(0, 0.56, 1.4);
    this.group.add(this.airbrakeFlap);

    const rudderGeo = addGeo(new THREE.BoxGeometry(0.08, 1.75, 0.55));
    this.leftRudder = new THREE.Mesh(rudderGeo, this.trimMat);
    this.rightRudder = new THREE.Mesh(rudderGeo, this.trimMat);

    if (this.spec.hasVerticalTail) {
      const tailShape = new THREE.Shape();
      tailShape.moveTo(0, 0);
      tailShape.lineTo(2.45, 0);
      tailShape.lineTo(2.95, isHeavyCivil ? 3.2 : 2.15);
      tailShape.lineTo(1.75, isHeavyCivil ? 3.2 : 2.15);
      tailShape.closePath();
      const tailGeo = addGeo(new THREE.ExtrudeGeometry(tailShape, { depth: 0.1, bevelEnabled: false }));
      tailGeo.rotateY(Math.PI / 2);

      if (isSingleTail) {
        const fin = new THREE.Mesh(tailGeo, this.verticalTailMat);
        fin.position.set(0, isHeavyCivil ? 0.8 : 0.3, isHeavyCivil ? 8.8 : 6.2);
        fin.castShadow = true;
        this.group.add(fin);
        this.leftRudder.position.set(0, isHeavyCivil ? 2.2 : 1.25, isHeavyCivil ? 9.3 : 6.65);
        this.rightRudder.visible = false;
        this.group.add(this.leftRudder);
      } else {
        const cant = shape === 'eagle-shoulder' || shape === 'flanker-heavy' ? 0.08 : 0.28;
        const finX = shape === 'flanker-heavy' ? 1.38 : 1.15;
        const lTail = new THREE.Mesh(tailGeo, this.verticalTailMat);
        lTail.position.set(-finX, 0.25, 6.2);
        lTail.rotation.z = cant;
        lTail.castShadow = true;
        const rTail = new THREE.Mesh(tailGeo, this.verticalTailMat);
        rTail.position.set(finX, 0.25, 6.2);
        rTail.rotation.z = -cant;
        rTail.castShadow = true;
        this.group.add(lTail, rTail);

        this.leftRudder.position.set(-finX - 0.26, 1.25, 6.65);
        this.leftRudder.rotation.z = cant;
        this.rightRudder.position.set(finX + 0.26, 1.25, 6.65);
        this.rightRudder.rotation.z = -cant;
        this.group.add(this.leftRudder, this.rightRudder);
      }
    } else {
      this.leftRudder.visible = false;
      this.rightRudder.visible = false;
    }

    // Navigation Lights
    const navGeo = addGeo(new THREE.SphereGeometry(0.09, 8, 8));
    const navSpan = isAirliner ? 9.8 : isCargo ? 10.2 : isFlyingWing ? 7.2 : 5.95;
    const navRed = new THREE.Mesh(navGeo, this.navRedMat);
    navRed.position.set(-navSpan, 0.05, 3.2);
    const navGreen = new THREE.Mesh(navGeo, this.navGreenMat);
    navGreen.position.set(navSpan, 0.05, 3.2);
    const tailStrobe = new THREE.Mesh(navGeo, this.strobeMat);
    tailStrobe.position.set(0, 0.56, 6.4);
    this.group.add(navRed, navGreen, tailStrobe, this.detailGroup);

    // 6. Landing Gear, 3D Decals, Camera Sockets, Exhaust & Shock Cone
    this.landingGear = new LandingGearSystem(this.spec.gearScale);
    this.decals = new DecalManager(getAnchorsForShape(shape, this.spec.hasVerticalTail));
    this.exhaust = new EngineExhaust(isWingman);
    this.shockCone = new ShockCone();

    // Disable military afterburner cones for non-afterburner passenger/cargo aircraft
    if (!this.spec.hasAfterburner) {
      this.exhaust.group.scale.set(0.75, 0.75, 0.38);
    }

    const overGeo = addGeo(new THREE.PlaneGeometry(7.2, 4.2, 1, 4));
    overGeo.rotateX(-Math.PI / 2);
    this.overwingVapor = new THREE.Mesh(overGeo, this.vaporMat);
    this.overwingVapor.position.set(0, 0.24, 2.5);
    this.overwingVapor.userData.noMotionMask = true;

    this.cockpitMount.position.set(0, ckY + 0.36, ckZ);
    this.wingMount.position.set(navSpan - 0.5, 0.68, 3.6);
    this.leftWingTipSocket.position.set(-navSpan, 0.02, 4.0);
    this.rightWingTipSocket.position.set(navSpan, 0.02, 4.0);

    this.group.add(
      this.landingGear.group,
      this.decals.group,
      this.exhaust.group,
      this.shockCone.group,
      this.overwingVapor,
      this.cockpitMount,
      this.wingMount,
      this.leftWingTipSocket,
      this.rightWingTipSocket,
    );

    this.setLivery(this.spec.defaultSkinId);
  }

  setLivery(liveryId: LiveryId): void {
    if (this.customConfigActive) return;
    const liv = LIVERIES.find((l) => l.id === liveryId) ?? LIVERIES[0];
    const baseCol = new THREE.Color(liv.baseHex);
    baseCol.multiplyScalar(liv.id === 'arctic-white' ? 0.78 : 0.9);
    this.hullMat.color.copy(baseCol);
    this.wingMat.color.copy(baseCol);
    this.verticalTailMat.color.set(liv.stripeHex);
    this.noseMat.color.set(liv.accentHex);
  }

  applyCustomization(config: AircraftCustomizationConfig): void {
    this.customConfigActive = true;
    AircraftPaint.applyToMaterials(
      {
        mainBody: this.hullMat,
        upperFuselage: this.hullMat,
        lowerFuselage: this.trimMat,
        leftWing: this.wingMat,
        rightWing: this.wingMat,
        nose: this.noseMat,
        verticalTail: this.verticalTailMat,
        horizontalStab: this.trimMat,
        wingTips: this.trimMat,
        engineHousing: this.darkMetalMat,
        engineNozzles: this.nozzleMat,
        canopy: this.canopyMat,
      },
      config,
    );
    this.decals.applyConfig(config);
  }

  setPbrLevel(enabled: boolean): void {
    this.hullMat.metalness = enabled ? 0.62 : 0.05;
    this.hullMat.roughness = enabled ? 0.36 : 0.78;
    this.canopyMat.clearcoat = enabled ? 1.0 : 0.0;
  }

  setLodDistance(distanceToCamera: number): void {
    this.detailGroup.visible = distanceToCamera < 360;
  }

  setCanopyOpen(open: boolean): void {
    this.canopyOpenTarget = open ? 0.56 : 0.0;
  }

  /**
   * Trailer/cinematic override for cockpit systems, alert lighting, and nav lights.
   */
  setCinematicSystems(cockpitPower: number, alertAmber: boolean, navLightsEnabled: boolean): void {
    this.cockpitPower = THREE.MathUtils.clamp(cockpitPower, 0, 1);
    this.cockpitAlertAmber = alertAmber;
    this.navLightsEnabled = navLightsEnabled;
  }

  getNozzleWorldPos(out: THREE.Vector3): THREE.Vector3 {
    const first = this.nozzleRings[0];
    if (first) return first.getWorldPosition(out);
    return out.set(0, -0.14, 7.0).applyMatrix4(this.group.matrixWorld);
  }

  getCockpitWorldPos(out: THREE.Vector3): THREE.Vector3 {
    return this.cockpitMount.getWorldPosition(out);
  }

  updateVisuals(
    elapsed: number,
    throttle: number,
    afterburner: boolean,
    rollInput: number,
    pitchInput: number,
    yawInput: number,
    gLoad: number,
    vaporEnabled: boolean,
    options?: {
      afterburnerLevel?: number;
      transonicIntensity?: number;
      airbrakeActive?: boolean;
      flapsActive?: boolean;
      heatDistortion?: boolean;
      exhaustQuality?: 'low' | 'medium' | 'high' | 'ultra';
      rainAmount?: number;
      speedMs?: number;
    },
  ): void {
    const canopyShader = this.canopyMat.userData.shader as
      | { uniforms: { uCanopyTime: { value: number }; uCanopyRain: { value: number }; uCanopySpeed: { value: number } } }
      | undefined;
    if (canopyShader) {
      canopyShader.uniforms.uCanopyTime.value = elapsed;
      canopyShader.uniforms.uCanopyRain.value = options?.rainAmount ?? 0;
      canopyShader.uniforms.uCanopySpeed.value = options?.speedMs ?? 150;
    }
    const abLevel = this.spec.hasAfterburner ? (options?.afterburnerLevel ?? (afterburner ? 1.0 : 0.0)) : 0.0;
    const flapBias = options?.flapsActive ? 0.28 : 0;

    this.leftAileron.rotation.x = THREE.MathUtils.clamp((rollInput + pitchInput * 0.5) * 0.45 + flapBias, -0.55, 0.55);
    this.rightAileron.rotation.x = THREE.MathUtils.clamp((-rollInput + pitchInput * 0.5) * 0.45 + flapBias, -0.55, 0.55);
    this.leftElevator.rotation.x = THREE.MathUtils.clamp(pitchInput * 0.42, -0.45, 0.45);
    this.rightElevator.rotation.x = THREE.MathUtils.clamp(pitchInput * 0.42, -0.45, 0.45);
    this.leftRudder.rotation.y = THREE.MathUtils.clamp(yawInput * 0.34, -0.38, 0.38);
    this.rightRudder.rotation.y = THREE.MathUtils.clamp(yawInput * 0.34, -0.38, 0.38);

    this.canopyPivot.rotation.x = THREE.MathUtils.lerp(this.canopyPivot.rotation.x, this.canopyOpenTarget, 0.14);
    const targetBrake = options?.airbrakeActive ? 0.68 : 0.0;
    this.currentAirbrake = THREE.MathUtils.lerp(this.currentAirbrake, targetBrake, 0.16);
    this.airbrakeFlap.rotation.x = this.currentAirbrake;

    const nozzleScale = 0.86 + throttle * 0.14 + abLevel * 0.24;
    for (const r of this.nozzleRings) r.scale.set(nozzleScale, nozzleScale, 1);
    this.nozzleMat.emissive.setHex(abLevel > 0.25 ? 0xff9a3c : 0x38bdf8);
    this.nozzleMat.emissiveIntensity = (0.15 + throttle * 0.7 + abLevel * 1.4) * Math.max(0.15, this.cockpitPower);

    // Turbine fan spin & cockpit instrument / throttle lever animation
    this.turbineAngle = elapsed * (8 + throttle * 26 + abLevel * 18);
    for (let i = 0; i < this.turbineRotors.length; i += 1) {
      this.turbineRotors[i].rotation.z = this.turbineAngle * (i % 2 === 0 ? 1 : -1);
    }
    this.throttleLever.rotation.x = THREE.MathUtils.lerp(-0.45, 0.55, THREE.MathUtils.clamp(throttle + abLevel * 0.25, 0, 1));
    this.controlStick.rotation.x = THREE.MathUtils.lerp(this.controlStick.rotation.x, pitchInput * 0.28, 0.22);
    this.controlStick.rotation.z = THREE.MathUtils.lerp(this.controlStick.rotation.z, -rollInput * 0.32, 0.22);
    this.mfdMat.emissive.setHex(this.cockpitAlertAmber ? 0xff7b29 : 0x55e6ff);
    this.mfdMat.emissiveIntensity = this.cockpitPower * (this.cockpitAlertAmber ? 2.4 : 1.7);
    this.hudGlassMat.color.setHex(this.cockpitAlertAmber ? 0xffb341 : 0x55e6ff);
    this.hudGlassMat.opacity = 0.42 * this.cockpitPower;
    this.navRedMat.emissiveIntensity = this.navLightsEnabled ? 2.4 : 0.0;
    this.navGreenMat.emissiveIntensity = this.navLightsEnabled ? 2.4 : 0.0;

    const strobePhase = elapsed % 1.4;
    this.strobeMat.emissiveIntensity =
      this.navLightsEnabled && (strobePhase < 0.09 || (strobePhase > 0.18 && strobePhase < 0.25)) ? 3.2 : 0.0;

    this.exhaust.update(
      elapsed,
      throttle,
      abLevel,
      options?.heatDistortion ?? true,
      options?.exhaustQuality ?? 'high',
    );
    this.shockCone.update(elapsed, vaporEnabled && this.spec.hasAfterburner ? (options?.transonicIntensity ?? 0) : 0);

    this.vaporMat.uniforms.uTime.value = elapsed;
    const gRatio = THREE.MathUtils.clamp((Math.abs(gLoad) - 1.7) / 2.4, 0, 1);
    this.vaporMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(
      this.vaporMat.uniforms.uIntensity.value,
      vaporEnabled ? gRatio : 0,
      0.15,
    );
    this.overwingVapor.visible = this.vaporMat.uniforms.uIntensity.value > 0.04;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.exhaust.dispose();
    this.shockCone.dispose();
    this.landingGear.dispose();
    this.decals.dispose();
  }
}
