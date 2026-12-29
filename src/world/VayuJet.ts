import * as THREE from 'three';
import { LIVERIES } from '../data/gameCatalog';
import { LandingGearSystem } from '../game/aircraft/LandingGearSystem';
import { AircraftPaint } from '../game/customization/AircraftPaint';
import { DecalManager, DEFAULT_FIGHTER_ANCHORS } from '../game/customization/DecalManager';
import type { AircraftCustomizationConfig } from '../game/customization/types';
import { EngineExhaust } from '../game/effects/EngineExhaust';
import { ShockCone } from '../game/effects/ShockCone';
import type { LiveryId } from '../types/game';

function createRoundelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const cx = 64;
  const cy = 64;
  const drawCircle = (r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  drawCircle(60, '#f97316'); // Saffron
  drawCircle(41, '#e5e9f0'); // Balanced off-white (non-blooming)
  drawCircle(22, '#15803d'); // Deep Indian green
  drawCircle(7, '#0f172a');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFinFlashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#dce2ea';
  ctx.fillRect(32, 0, 32, 64);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(64, 0, 32, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFuselageTextures(): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const cAlb = document.createElement('canvas');
  cAlb.width = size;
  cAlb.height = size;
  const ctxA = cAlb.getContext('2d')!;

  // Calibrated titanium base (not pure white — preserves surface detail in direct sunlight)
  ctxA.fillStyle = '#9aa7b8';
  ctxA.fillRect(0, 0, size, size);

  // Subtle panel variation & weathering gradients
  for (let y = 0; y < size; y += 64) {
    for (let x = 0; x < size; x += 64) {
      const idx = ((x / 64) * 7 + (y / 64) * 13) % 5;
      const shade = 148 + idx * 5;
      ctxA.fillStyle = `rgb(${shade - 8}, ${shade}, ${shade + 12})`;
      ctxA.fillRect(x + 2, y + 2, 60, 60);
    }
  }

  // Crisp panel seam lines & rivet ticks
  ctxA.strokeStyle = 'rgba(28, 38, 52, 0.42)';
  ctxA.lineWidth = 2;
  for (let y = 0; y < size; y += 64) {
    ctxA.beginPath();
    ctxA.moveTo(0, y);
    ctxA.lineTo(size, y);
    ctxA.stroke();
  }
  for (let x = 0; x < size; x += 64) {
    ctxA.beginPath();
    ctxA.moveTo(x, 0);
    ctxA.lineTo(x, size);
    ctxA.stroke();
  }

  // Subtle rivets along panel seams
  ctxA.fillStyle = 'rgba(22, 30, 42, 0.38)';
  for (let y = 6; y < size; y += 64) {
    for (let x = 10; x < size; x += 16) {
      ctxA.fillRect(x, y, 2, 2);
    }
  }

  // Indian-inspired tricolour accent stripe band
  ctxA.fillStyle = '#ea7b1c';
  ctxA.fillRect(0, 120, size, 6);
  ctxA.fillStyle = '#dce3ec';
  ctxA.fillRect(0, 126, size, 5);
  ctxA.fillStyle = '#157a3c';
  ctxA.fillRect(0, 131, size, 6);

  // Normal map for panel bevel grooves
  const cNorm = document.createElement('canvas');
  cNorm.width = size;
  cNorm.height = size;
  const ctxN = cNorm.getContext('2d')!;
  ctxN.fillStyle = 'rgb(128, 128, 255)';
  ctxN.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 64) {
    ctxN.fillStyle = 'rgb(128, 102, 255)';
    ctxN.fillRect(0, y, size, 2);
    ctxN.fillStyle = 'rgb(128, 152, 255)';
    ctxN.fillRect(0, y + 2, size, 2);
  }
  for (let x = 0; x < size; x += 64) {
    ctxN.fillStyle = 'rgb(102, 128, 255)';
    ctxN.fillRect(x, 0, 2, size);
    ctxN.fillStyle = 'rgb(152, 128, 255)';
    ctxN.fillRect(x + 2, 0, 2, size);
  }

  // Roughness / AO map (darker seams = slightly higher roughness & AO feel)
  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const ctxR = cRough.getContext('2d')!;
  ctxR.fillStyle = 'rgb(112, 112, 112)';
  ctxR.fillRect(0, 0, size, size);
  ctxR.strokeStyle = 'rgb(185, 185, 185)';
  ctxR.lineWidth = 3;
  for (let i = 0; i < size; i += 64) {
    ctxR.strokeRect(i, 0, 64, size);
    ctxR.strokeRect(0, i, size, 64);
  }

  const albedo = new THREE.CanvasTexture(cAlb);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;

  const normal = new THREE.CanvasTexture(cNorm);
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.RepeatWrapping;

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;

  return { albedo, normal, roughness };
}

export class VayuJet {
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
  private readonly trimMat: THREE.MeshStandardMaterial;
  private readonly darkMetalMat: THREE.MeshStandardMaterial;
  private readonly nozzleMat: THREE.MeshStandardMaterial;
  private readonly canopyMat: THREE.MeshPhysicalMaterial;
  private readonly verticalTailMat: THREE.MeshStandardMaterial;
  private readonly wingMat: THREE.MeshPhysicalMaterial;
  private readonly noseMat: THREE.MeshStandardMaterial;
  private readonly legacyDecalMeshes: THREE.Mesh[] = [];
  private customConfigActive = false;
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
  private readonly nozzleRingL: THREE.Mesh;
  private readonly nozzleRingR: THREE.Mesh;
  private readonly canopyPivot = new THREE.Group();
  private readonly detailGroup = new THREE.Group();
  private canopyOpenTarget = 0;

  private readonly textures: THREE.Texture[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];

  private currentAirbrake = 0;

  constructor(isWingman = false) {
    const roundelTex = createRoundelTexture();
    const finFlashTex = createFinFlashTexture();
    const { albedo, normal, roughness } = createFuselageTextures();
    this.textures.push(roundelTex, finFlashTex, albedo, normal, roughness);

    // Calibrated metallic titanium PBR — never blows out to flat white under sunlight
    this.hullMat = new THREE.MeshPhysicalMaterial({
      color: isWingman ? 0x8b99ab : 0xaab6c4,
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: roughness,
      metalness: 0.62,
      roughness: 0.38,
      clearcoat: 0.42,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.72,
    });

    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0x3b4758,
      metalness: 0.74,
      roughness: 0.34,
      envMapIntensity: 0.8,
    });

    this.darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1b212b,
      metalness: 0.85,
      roughness: 0.42,
      envMapIntensity: 0.9,
    });

    this.nozzleMat = new THREE.MeshStandardMaterial({
      color: 0x222730,
      emissive: new THREE.Color(0x1f6feb),
      emissiveIntensity: 0.4,
      metalness: 0.9,
      roughness: 0.28,
    });

    this.wingMat = this.hullMat.clone();
    this.verticalTailMat = new THREE.MeshStandardMaterial({
      color: isWingman ? 0x8b99ab : 0x354152,
      metalness: 0.62,
      roughness: 0.38,
      envMapIntensity: 0.72,
    });
    this.noseMat = new THREE.MeshStandardMaterial({
      color: 0x3b4758,
      metalness: 0.45,
      roughness: 0.36,
      envMapIntensity: 0.72,
    });

    this.canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x17324f,
      metalness: 0.14,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.56,
      envMapIntensity: 1.45,
    });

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
      emissiveIntensity: 1.5,
    });

    this.navRedMat = new THREE.MeshStandardMaterial({
      color: 0x220505,
      emissive: new THREE.Color(0xff3333),
      emissiveIntensity: 2.2,
    });

    this.navGreenMat = new THREE.MeshStandardMaterial({
      color: 0x052212,
      emissive: new THREE.Color(0x36e68a),
      emissiveIntensity: 2.2,
    });

    this.strobeMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      emissive: new THREE.Color(0xf8fafc),
      emissiveIntensity: 0.0,
    });

    this.vaporMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uColor: { value: new THREE.Color(0xeef6ff) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
        }
        void main() {
          float fadeEdge = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
          float fadeLen = smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.12, 1.0, vUv.y));
          float wisp = noise(vec2(vUv.x * 5.0, vUv.y * 8.0 + uTime * 8.0));
          float alpha = fadeEdge * fadeLen * (0.4 + 0.6 * wisp) * uIntensity;
          gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.64));
        }
      `,
    });

    this.materials.push(
      this.hullMat,
      this.wingMat,
      this.verticalTailMat,
      this.noseMat,
      this.trimMat,
      this.darkMetalMat,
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

    // 1. Sculpted Main Fuselage Spine (Lathe/tapered fuselage + dorsal ridge)
    const bodyGeo = addGeo(new THREE.CylinderGeometry(0.66, 0.94, 11.4, 20));
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, this.hullMat);
    body.scale.set(1.28, 0.72, 1);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    const spineGeo = addGeo(new THREE.CylinderGeometry(0.32, 0.52, 8.6, 12));
    spineGeo.rotateX(Math.PI / 2);
    const spine = new THREE.Mesh(spineGeo, this.hullMat);
    spine.scale.set(1.15, 0.65, 1);
    spine.position.set(0, 0.42, 0.6);
    this.group.add(spine);

    // 2. Aerodynamic Nose Radome + Pitot + IRST sensor pod
    const noseGeo = addGeo(new THREE.ConeGeometry(0.76, 5.4, 20));
    noseGeo.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, this.hullMat);
    nose.scale.set(1.12, 0.7, 1);
    nose.position.set(0, -0.02, -8.2);
    nose.castShadow = true;
    this.group.add(nose);

    const radomeCap = new THREE.Mesh(
      addGeo(new THREE.ConeGeometry(0.34, 1.9, 16)),
      this.noseMat,
    );
    radomeCap.geometry.rotateX(-Math.PI / 2);
    radomeCap.scale.set(1.06, 0.74, 1);
    radomeCap.position.set(0, -0.03, -10.8);
    this.group.add(radomeCap);

    const pitot = new THREE.Mesh(
      addGeo(new THREE.CylinderGeometry(0.025, 0.045, 0.9, 8)),
      this.darkMetalMat,
    );
    pitot.geometry.rotateX(Math.PI / 2);
    pitot.position.set(0, -0.04, -12.0);
    this.group.add(pitot);

    // IRST optical sensor ball ahead of canopy
    const irst = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.14, 10, 10)), this.canopyMat);
    irst.position.set(0.22, 0.36, -6.2);
    this.detailGroup.add(irst);

    // 3. Detailed Cockpit: tub, seat, pilot silhouette, MFD console, HUD glass, smoked canopy
    const cockpitTub = new THREE.Mesh(
      addGeo(new THREE.BoxGeometry(0.78, 0.28, 2.5)),
      this.darkMetalMat,
    );
    cockpitTub.position.set(0, 0.36, -4.4);
    this.group.add(cockpitTub);

    const seatBack = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.42, 0.65, 0.16)), this.trimMat);
    seatBack.position.set(0, 0.62, -3.75);
    seatBack.rotation.x = -0.18;
    const pilotTorso = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.18, 0.28, 6, 8)), this.trimMat);
    pilotTorso.position.set(0, 0.58, -4.05);
    const pilotHelmet = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.16, 12, 12)), this.darkMetalMat);
    pilotHelmet.position.set(0, 0.86, -4.05);
    const mfdPanel = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.52, 0.22, 0.14)), this.mfdMat);
    mfdPanel.position.set(0, 0.52, -5.25);
    mfdPanel.rotation.x = -0.35;
    const hudGlass = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(0.32, 0.24)), this.hudGlassMat);
    hudGlass.position.set(0, 0.72, -5.32);
    hudGlass.rotation.x = -0.45;
    this.detailGroup.add(seatBack, pilotTorso, pilotHelmet, mfdPanel, hudGlass);

    const canopyGeo = addGeo(new THREE.CapsuleGeometry(0.52, 2.65, 10, 18));
    canopyGeo.rotateX(Math.PI / 2);
    const canopy = new THREE.Mesh(canopyGeo, this.canopyMat);
    canopy.scale.set(0.98, 0.78, 1.0);
    canopy.position.set(0, 0.08, 1.15);
    this.canopyPivot.position.set(0, 0.54, -5.6);
    this.canopyPivot.add(canopy);
    this.group.add(this.canopyPivot);

    // Canopy arch frame
    const canopyFrame = new THREE.Mesh(
      addGeo(new THREE.TorusGeometry(0.49, 0.045, 8, 18, Math.PI)),
      this.trimMat,
    );
    canopyFrame.position.set(0, 0.55, -5.15);
    this.detailGroup.add(canopyFrame);

    // 4. Twin Engine Nacelles, Splitter Intakes & Variable Vectoring Nozzles
    const nacelleGeo = addGeo(new THREE.CylinderGeometry(0.56, 0.64, 7.8, 16));
    nacelleGeo.rotateX(Math.PI / 2);
    const intakeGeo = addGeo(new THREE.BoxGeometry(0.94, 0.68, 1.65));
    const fanGeo = addGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.2, 12));
    fanGeo.rotateX(Math.PI / 2);
    const nozOuterGeo = addGeo(new THREE.CylinderGeometry(0.56, 0.45, 1.25, 18));
    nozOuterGeo.rotateX(Math.PI / 2);
    const nozRingGeo = addGeo(new THREE.TorusGeometry(0.42, 0.06, 8, 18));

    const rings: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const nac = new THREE.Mesh(nacelleGeo, this.hullMat);
      nac.position.set(side * 0.92, -0.14, 2.1);
      nac.castShadow = true;
      this.group.add(nac);

      const intake = new THREE.Mesh(intakeGeo, this.trimMat);
      intake.position.set(side * 1.0, -0.18, -1.75);
      this.group.add(intake);

      const splitter = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.08, 0.62, 1.85)), this.darkMetalMat);
      splitter.position.set(side * 0.54, -0.18, -1.8);
      this.detailGroup.add(splitter);

      const fan = new THREE.Mesh(fanGeo, this.darkMetalMat);
      fan.position.set(side * 0.98, -0.18, -1.3);
      this.detailGroup.add(fan);

      const noz = new THREE.Mesh(nozOuterGeo, this.darkMetalMat);
      noz.position.set(side * 0.92, -0.14, 6.42);
      this.group.add(noz);

      const ring = new THREE.Mesh(nozRingGeo, this.nozzleMat);
      ring.position.set(side * 0.92, -0.14, 7.0);
      this.group.add(ring);
      rings.push(ring);

      // Underside landing gear bay doors
      const gearDoor = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.55, 0.06, 1.9)), this.trimMat);
      gearDoor.position.set(side * 0.85, -0.66, 0.4);
      this.detailGroup.add(gearDoor);
    }
    this.nozzleRingL = rings[0];
    this.nozzleRingR = rings[1];

    // Underside nose gear door + twin ventral fins
    const noseGearDoor = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.45, 0.06, 1.7)), this.trimMat);
    noseGearDoor.position.set(0, -0.58, -5.2);
    this.detailGroup.add(noseGearDoor);

    for (const side of [-1, 1]) {
      const vFin = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.06, 0.42, 1.5)), this.trimMat);
      vFin.position.set(side * 0.92, -0.68, 5.2);
      vFin.rotation.z = side * 0.35;
      this.detailGroup.add(vFin);
    }

    // 5. Swept Delta Main Wings + LERX Canards + Wingtip Rails
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.8, -2.5);
    wingShape.lineTo(5.9, 3.2);
    wingShape.lineTo(5.9, 4.45);
    wingShape.lineTo(1.2, 4.85);
    wingShape.lineTo(0.8, 4.85);
    wingShape.closePath();

    const wingGeo = addGeo(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.04,
        bevelSegments: 2,
      }),
    );
    wingGeo.rotateX(Math.PI / 2);

    const rightWing = new THREE.Mesh(wingGeo, this.wingMat);
    rightWing.position.set(0, 0.02, 0.3);
    rightWing.castShadow = true;
    rightWing.receiveShadow = true;

    const leftWing = new THREE.Mesh(wingGeo, this.wingMat);
    leftWing.scale.x = -1;
    leftWing.position.set(0, 0.02, 0.3);
    leftWing.castShadow = true;
    leftWing.receiveShadow = true;
    this.group.add(rightWing, leftWing);

    // Wingtip pylons + navigation lights (red port, green starboard)
    const railGeo = addGeo(new THREE.BoxGeometry(0.14, 0.14, 1.8));
    const navGeo = addGeo(new THREE.SphereGeometry(0.09, 8, 8));
    const leftRail = new THREE.Mesh(railGeo, this.trimMat);
    leftRail.position.set(-5.92, 0.0, 4.15);
    const rightRail = new THREE.Mesh(railGeo, this.trimMat);
    rightRail.position.set(5.92, 0.0, 4.15);
    const navRed = new THREE.Mesh(navGeo, this.navRedMat);
    navRed.position.set(-5.95, 0.03, 3.35);
    const navGreen = new THREE.Mesh(navGeo, this.navGreenMat);
    navGreen.position.set(5.95, 0.03, 3.35);
    const tailStrobe = new THREE.Mesh(navGeo, this.strobeMat);
    tailStrobe.position.set(0, 0.56, 6.4);
    this.group.add(leftRail, rightRail, navRed, navGreen, tailStrobe);

    // Forward LERX / canards
    const canardShape = new THREE.Shape();
    canardShape.moveTo(0.65, -4.65);
    canardShape.lineTo(2.35, -2.55);
    canardShape.lineTo(2.1, -1.95);
    canardShape.lineTo(0.65, -2.4);
    canardShape.closePath();
    const canardGeo = addGeo(new THREE.ExtrudeGeometry(canardShape, { depth: 0.09, bevelEnabled: false }));
    canardGeo.rotateX(Math.PI / 2);
    const canardR = new THREE.Mesh(canardGeo, this.hullMat);
    const canardL = new THREE.Mesh(canardGeo, this.hullMat);
    canardL.scale.x = -1;
    this.group.add(canardR, canardL);

    // Roundel decals on upper wings
    const decalGeo = addGeo(new THREE.PlaneGeometry(1.5, 1.5));
    decalGeo.rotateX(-Math.PI / 2);
    const decalMat = new THREE.MeshBasicMaterial({
      map: roundelTex,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.materials.push(decalMat);
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(decalGeo, decalMat);
      decal.position.set(side * 3.45, 0.14, 2.75);
      this.group.add(decal);
      this.legacyDecalMeshes.push(decal);
    }

    // 6. Animated Control Surfaces: Ailerons, Elevators, Rudders, Airbrake
    const ailGeo = addGeo(new THREE.BoxGeometry(2.15, 0.08, 0.58));
    this.leftAileron = new THREE.Mesh(ailGeo, this.trimMat);
    this.leftAileron.position.set(-3.65, -0.04, 4.92);
    this.rightAileron = new THREE.Mesh(ailGeo, this.trimMat);
    this.rightAileron.position.set(3.65, -0.04, 4.92);
    this.group.add(this.leftAileron, this.rightAileron);

    const elevGeo = addGeo(new THREE.BoxGeometry(1.35, 0.07, 0.9));
    this.leftElevator = new THREE.Mesh(elevGeo, this.trimMat);
    this.leftElevator.position.set(-1.95, -0.06, 6.25);
    this.rightElevator = new THREE.Mesh(elevGeo, this.trimMat);
    this.rightElevator.position.set(1.95, -0.06, 6.25);
    this.group.add(this.leftElevator, this.rightElevator);

    // Dorsal Airbrake flap
    const brakeGeo = addGeo(new THREE.BoxGeometry(0.95, 0.08, 1.6));
    brakeGeo.translate(0, 0, 0.8);
    this.airbrakeFlap = new THREE.Mesh(brakeGeo, this.trimMat);
    this.airbrakeFlap.position.set(0, 0.56, 1.4);
    this.group.add(this.airbrakeFlap);

    // Twin Canted Vertical Stabilizers + Hinged Rudders + Tricolour Fin Flash
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(2.45, 0);
    tailShape.lineTo(2.95, 2.15);
    tailShape.lineTo(1.75, 2.15);
    tailShape.closePath();
    const tailGeo = addGeo(new THREE.ExtrudeGeometry(tailShape, { depth: 0.1, bevelEnabled: false }));
    tailGeo.rotateY(Math.PI / 2);

    const leftTail = new THREE.Mesh(tailGeo, this.verticalTailMat);
    leftTail.position.set(-1.15, 0.25, 6.2);
    leftTail.rotation.z = 0.26;
    leftTail.castShadow = true;

    const rightTail = new THREE.Mesh(tailGeo, this.verticalTailMat);
    rightTail.position.set(1.15, 0.25, 6.2);
    rightTail.rotation.z = -0.26;
    rightTail.castShadow = true;
    this.group.add(leftTail, rightTail);

    const rudderGeo = addGeo(new THREE.BoxGeometry(0.08, 1.75, 0.55));
    this.leftRudder = new THREE.Mesh(rudderGeo, this.trimMat);
    this.leftRudder.position.set(-1.42, 1.25, 6.65);
    this.leftRudder.rotation.z = 0.26;
    this.rightRudder = new THREE.Mesh(rudderGeo, this.trimMat);
    this.rightRudder.position.set(1.42, 1.25, 6.65);
    this.rightRudder.rotation.z = -0.26;
    this.group.add(this.leftRudder, this.rightRudder);

    const flashGeo = addGeo(new THREE.PlaneGeometry(0.75, 0.45));
    const flashMat = new THREE.MeshBasicMaterial({ map: finFlashTex, side: THREE.DoubleSide });
    this.materials.push(flashMat);
    for (const side of [-1, 1]) {
      const flash = new THREE.Mesh(flashGeo, flashMat);
      flash.position.set(side * 1.48, 1.45, 5.55);
      flash.rotation.y = Math.PI / 2;
      flash.rotation.x = -side * 0.26;
      this.detailGroup.add(flash);
      this.legacyDecalMeshes.push(flash);
    }

    this.group.add(this.detailGroup);

    // 7. Landing Gear & 3D Flag/Text Decals
    this.landingGear = new LandingGearSystem(1.0);
    this.decals = new DecalManager(DEFAULT_FIGHTER_ANCHORS);
    this.group.add(this.landingGear.group, this.decals.group);

    // 7. Camera & VFX Sockets
    this.cockpitMount.position.set(0, 0.92, -4.45);
    this.wingMount.position.set(5.45, 0.68, 3.6);
    this.leftWingTipSocket.position.set(-5.9, 0.02, 4.3);
    this.rightWingTipSocket.position.set(5.9, 0.02, 4.3);
    this.group.add(
      this.cockpitMount,
      this.wingMount,
      this.leftWingTipSocket,
      this.rightWingTipSocket,
    );

    // 8. 6-Layer Afterburner & Transonic Shock Cone
    this.exhaust = new EngineExhaust(isWingman);
    this.shockCone = new ShockCone();
    this.group.add(this.exhaust.group, this.shockCone.group);

    // Overwing high-G vapor sheet
    const overGeo = addGeo(new THREE.PlaneGeometry(7.2, 4.2, 1, 4));
    overGeo.rotateX(-Math.PI / 2);
    this.overwingVapor = new THREE.Mesh(overGeo, this.vaporMat);
    this.overwingVapor.position.set(0, 0.24, 2.5);
    this.overwingVapor.userData.noMotionMask = true;
    this.group.add(this.overwingVapor);
  }

  setLivery(liveryId: LiveryId): void {
    if (this.customConfigActive) return;
    const liv = LIVERIES.find((l) => l.id === liveryId) ?? LIVERIES[0];
    // Cap brightness on bright liveries like Arctic White so sunlight never blows out panel lines
    const baseCol = new THREE.Color(liv.baseHex);
    baseCol.multiplyScalar(liv.id === 'arctic-white' ? 0.78 : 0.9);
    this.hullMat.color.copy(baseCol);
    this.hullMat.metalness = liv.metalness;
    this.hullMat.roughness = Math.max(0.28, liv.roughness);
    this.hullMat.clearcoat = Math.min(0.65, liv.clearcoat);
    this.hullMat.needsUpdate = true;
    this.wingMat.color.copy(baseCol);
    this.wingMat.metalness = liv.metalness;
    this.wingMat.roughness = Math.max(0.28, liv.roughness);
    this.wingMat.clearcoat = Math.min(0.65, liv.clearcoat);
    this.verticalTailMat.color.set(liv.stripeHex);
    this.noseMat.color.set(liv.accentHex);
  }

  applyCustomization(config: AircraftCustomizationConfig): void {
    this.customConfigActive = true;
    for (const m of this.legacyDecalMeshes) {
      m.visible = false;
    }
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
    this.hullMat.roughness = enabled ? 0.38 : 0.78;
    this.hullMat.clearcoat = enabled ? 0.42 : 0.0;
    this.hullMat.envMapIntensity = enabled ? 0.72 : 0.2;
    this.canopyMat.clearcoat = enabled ? 1.0 : 0.0;
    this.canopyMat.envMapIntensity = enabled ? 1.45 : 0.2;
    this.hullMat.needsUpdate = true;
    this.canopyMat.needsUpdate = true;
  }

  setLodDistance(distanceToCamera: number): void {
    this.detailGroup.visible = distanceToCamera < 360;
  }

  setCanopyOpen(open: boolean): void {
    this.canopyOpenTarget = open ? 0.58 : 0.0;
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
    },
  ): void {
    const abLevel = options?.afterburnerLevel ?? (afterburner ? 1.0 : 0.0);
    const flapBias = options?.flapsActive ? 0.28 : 0;

    // Control surface deflection + flap droop
    this.leftAileron.rotation.x = THREE.MathUtils.clamp((rollInput + pitchInput * 0.5) * 0.45 + flapBias, -0.55, 0.55);
    this.rightAileron.rotation.x = THREE.MathUtils.clamp((-rollInput + pitchInput * 0.5) * 0.45 + flapBias, -0.55, 0.55);
    this.leftElevator.rotation.x = THREE.MathUtils.clamp(pitchInput * 0.42, -0.45, 0.45);
    this.rightElevator.rotation.x = THREE.MathUtils.clamp(pitchInput * 0.42, -0.45, 0.45);
    this.leftRudder.rotation.y = THREE.MathUtils.clamp(yawInput * 0.34, -0.38, 0.38);
    this.rightRudder.rotation.y = THREE.MathUtils.clamp(yawInput * 0.34, -0.38, 0.38);

    // Canopy hinge animation
    this.canopyPivot.rotation.x = THREE.MathUtils.lerp(
      this.canopyPivot.rotation.x,
      this.canopyOpenTarget,
      0.14,
    );

    // Dorsal airbrake hinge
    const targetBrake = options?.airbrakeActive ? 0.68 : 0.0;
    this.currentAirbrake = THREE.MathUtils.lerp(this.currentAirbrake, targetBrake, 0.16);
    this.airbrakeFlap.rotation.x = this.currentAirbrake;

    // Variable-geometry exhaust nozzle constriction/expansion
    const nozzleScale = 0.86 + throttle * 0.14 + abLevel * 0.24;
    this.nozzleRingL.scale.set(nozzleScale, nozzleScale, 1);
    this.nozzleRingR.scale.set(nozzleScale, nozzleScale, 1);
    this.nozzleMat.emissive.setHex(abLevel > 0.25 ? 0xff9a3c : 0x38bdf8);
    this.nozzleMat.emissiveIntensity = 0.35 + throttle * 0.6 + abLevel * 1.6;

    // Navigation & anti-collision strobe lights
    const strobePhase = elapsed % 1.4;
    const strobeOn = strobePhase < 0.09 || (strobePhase > 0.18 && strobePhase < 0.25);
    this.strobeMat.emissiveIntensity = strobeOn ? 3.2 : 0.0;

    // 6-layer Afterburner exhaust & transonic shock cone
    this.exhaust.update(
      elapsed,
      throttle,
      abLevel,
      options?.heatDistortion ?? true,
      options?.exhaustQuality ?? 'high',
    );
    this.shockCone.update(elapsed, vaporEnabled ? (options?.transonicIntensity ?? 0) : 0);

    // High-G overwing condensation vapor
    this.vaporMat.uniforms.uTime.value = elapsed;
    const gRatio = THREE.MathUtils.clamp((Math.abs(gLoad) - 1.7) / 2.4, 0, 1);
    const targetVapor = vaporEnabled ? gRatio : 0;
    this.vaporMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(
      this.vaporMat.uniforms.uIntensity.value,
      targetVapor,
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
