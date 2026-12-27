import * as THREE from 'three';
import { LIVERIES } from '../data/gameCatalog';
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

  drawCircle(60, '#ff7b1c'); // Saffron outer
  drawCircle(41, '#f4f6f8'); // Crisp white middle
  drawCircle(22, '#138808'); // Green inner
  drawCircle(7, '#0b1e3b');  // Navy center

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFuselageTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cfd7e2';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle metallic panel variation
  ctx.strokeStyle = 'rgba(42, 55, 74, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 32; y < 512; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 32; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  // Saffron/gold intake accent stripes
  ctx.fillStyle = '#e08b22';
  ctx.fillRect(0, 118, 512, 8);
  ctx.fillStyle = '#1d2d44';
  ctx.fillRect(0, 128, 512, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class VayuJet {
  readonly group = new THREE.Group();
  readonly cockpitMount = new THREE.Object3D();
  readonly wingMount = new THREE.Object3D();

  private readonly hullMat: THREE.MeshPhysicalMaterial;
  private readonly darkMetalMat: THREE.MeshStandardMaterial;
  private readonly canopyMat: THREE.MeshPhysicalMaterial;
  private readonly glowMat: THREE.MeshStandardMaterial;
  private readonly burnerL: THREE.Mesh;
  private readonly burnerR: THREE.Mesh;
  private readonly leftVaporMesh: THREE.Mesh;
  private readonly rightVaporMesh: THREE.Mesh;
  private readonly overwingVapor: THREE.Mesh;
  private readonly vaporMat: THREE.ShaderMaterial;

  private readonly leftAileron: THREE.Mesh;
  private readonly rightAileron: THREE.Mesh;
  private readonly leftTail: THREE.Mesh;
  private readonly rightTail: THREE.Mesh;

  private readonly textures: THREE.Texture[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];

  constructor(isWingman = false) {
    const roundelTex = createRoundelTexture();
    const fuselageTex = createFuselageTexture();
    this.textures.push(roundelTex, fuselageTex);

    this.hullMat = new THREE.MeshPhysicalMaterial({
      color: isWingman ? 0xaab8c9 : 0xc4cfdc,
      map: fuselageTex,
      metalness: 0.68,
      roughness: 0.3,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.95,
    });

    this.darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x262d38,
      metalness: 0.85,
      roughness: 0.36,
      envMapIntensity: 1.1,
    });

    this.canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x204b7a,
      metalness: 0.12,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.58,
      envMapIntensity: 1.8,
    });

    this.glowMat = new THREE.MeshStandardMaterial({
      color: 0x101010,
      emissive: new THREE.Color(isWingman ? 0x2dd4ef : 0xff7c24),
      emissiveIntensity: 1.65,
      roughness: 0.3,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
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
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        void main() {
          float fadeEdge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
          float fadeLen = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
          float wisp = noise(vec2(vUv.x * 5.0, vUv.y * 9.0 + uTime * 7.5));
          float alpha = fadeEdge * fadeLen * (0.45 + 0.55 * wisp) * uIntensity;
          gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.72));
        }
      `,
    });

    this.materials.push(this.hullMat, this.darkMetalMat, this.canopyMat, this.glowMat, this.vaporMat);

    const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    // Scale: ~17.5m long, ~11.8m wingspan
    // Central fuselage spine
    const bodyGeo = addGeo(new THREE.CylinderGeometry(0.68, 0.92, 11.2, 16));
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, this.hullMat);
    body.scale.set(1.25, 0.72, 1);
    body.castShadow = true;
    this.group.add(body);

    // Sleek nose radome (-Z forward)
    const noseGeo = addGeo(new THREE.ConeGeometry(0.75, 5.2, 16));
    noseGeo.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, this.hullMat);
    nose.scale.set(1.12, 0.7, 1);
    nose.position.set(0, -0.02, -8.1);
    nose.castShadow = true;
    this.group.add(nose);

    const noseTipGeo = addGeo(new THREE.ConeGeometry(0.24, 1.4, 12));
    noseTipGeo.rotateX(-Math.PI / 2);
    const noseTip = new THREE.Mesh(noseTipGeo, this.darkMetalMat);
    noseTip.position.set(0, -0.04, -11.0);
    this.group.add(noseTip);

    // Twin lateral engine nacelles
    const nacelleGeo = addGeo(new THREE.CylinderGeometry(0.55, 0.62, 7.6, 14));
    nacelleGeo.rotateX(Math.PI / 2);
    for (const side of [-1, 1]) {
      const nac = new THREE.Mesh(nacelleGeo, this.hullMat);
      nac.position.set(side * 0.92, -0.14, 2.1);
      nac.castShadow = true;
      this.group.add(nac);

      // Intake lip
      const intakeGeo = addGeo(new THREE.BoxGeometry(0.9, 0.65, 1.4));
      const intake = new THREE.Mesh(intakeGeo, this.darkMetalMat);
      intake.position.set(side * 1.0, -0.18, -1.7);
      this.group.add(intake);

      // Exhaust nozzle
      const nozGeo = addGeo(new THREE.CylinderGeometry(0.54, 0.44, 1.25, 16));
      nozGeo.rotateX(Math.PI / 2);
      const noz = new THREE.Mesh(nozGeo, this.darkMetalMat);
      noz.position.set(side * 0.92, -0.14, 6.4);
      this.group.add(noz);
    }

    // Afterburner plumes
    const flameGeo = addGeo(new THREE.ConeGeometry(0.32, 3.6, 14, 1, true));
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 1.8);
    this.burnerL = new THREE.Mesh(flameGeo, this.glowMat);
    this.burnerL.position.set(-0.92, -0.14, 6.9);
    this.burnerR = new THREE.Mesh(flameGeo, this.glowMat);
    this.burnerR.position.set(0.92, -0.14, 6.9);
    this.group.add(this.burnerL, this.burnerR);

    // Bubble cockpit canopy + interior pilot silhouette
    const canopyGeo = addGeo(new THREE.CapsuleGeometry(0.52, 2.5, 8, 16));
    canopyGeo.rotateX(Math.PI / 2);
    const canopy = new THREE.Mesh(canopyGeo, this.canopyMat);
    canopy.scale.set(1.0, 0.78, 1.0);
    canopy.position.set(0, 0.62, -4.4);
    this.group.add(canopy);

    const cockpitTub = new THREE.Mesh(
      addGeo(new THREE.BoxGeometry(0.75, 0.3, 2.2)),
      this.darkMetalMat,
    );
    cockpitTub.position.set(0, 0.35, -4.4);
    this.group.add(cockpitTub);

    //Swept delta main wings (extruded custom shape for authentic fighter silhouette)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.8, -2.5);
    wingShape.lineTo(5.85, 3.2);
    wingShape.lineTo(5.85, 4.4);
    wingShape.lineTo(1.2, 4.8);
    wingShape.lineTo(0.8, 4.8);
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

    const rightWing = new THREE.Mesh(wingGeo, this.hullMat);
    rightWing.position.set(0, 0.02, 0.3);
    rightWing.castShadow = true;
    rightWing.receiveShadow = true;

    const leftWing = new THREE.Mesh(wingGeo, this.hullMat);
    leftWing.scale.x = -1;
    leftWing.position.set(0, 0.02, 0.3);
    leftWing.castShadow = true;
    leftWing.receiveShadow = true;
    this.group.add(rightWing, leftWing);

    // Forward LERX / canards
    const canardShape = new THREE.Shape();
    canardShape.moveTo(0.65, -4.6);
    canardShape.lineTo(2.25, -2.6);
    canardShape.lineTo(2.05, -2.0);
    canardShape.lineTo(0.65, -2.4);
    canardShape.closePath();
    const canardGeo = addGeo(new THREE.ExtrudeGeometry(canardShape, { depth: 0.09, bevelEnabled: false }));
    canardGeo.rotateX(Math.PI / 2);
    const canardR = new THREE.Mesh(canardGeo, this.hullMat);
    const canardL = new THREE.Mesh(canardGeo, this.hullMat);
    canardL.scale.x = -1;
    this.group.add(canardR, canardL);

    // Roundel decals on upper wings
    const decalGeo = addGeo(new THREE.PlaneGeometry(1.55, 1.55));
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
    }

    // Animated control surfaces: ailerons
    const ailGeo = addGeo(new THREE.BoxGeometry(2.1, 0.08, 0.55));
    this.leftAileron = new THREE.Mesh(ailGeo, this.darkMetalMat);
    this.leftAileron.position.set(-3.6, -0.04, 4.9);
    this.rightAileron = new THREE.Mesh(ailGeo, this.darkMetalMat);
    this.rightAileron.position.set(3.6, -0.04, 4.9);
    this.group.add(this.leftAileron, this.rightAileron);

    // Canted twin vertical stabilizers
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(2.4, 0);
    tailShape.lineTo(2.9, 2.1);
    tailShape.lineTo(1.75, 2.1);
    tailShape.closePath();
    const tailGeo = addGeo(new THREE.ExtrudeGeometry(tailShape, { depth: 0.1, bevelEnabled: false }));
    tailGeo.rotateY(Math.PI / 2);

    this.leftTail = new THREE.Mesh(tailGeo, this.hullMat);
    this.leftTail.position.set(-1.15, 0.25, 6.2);
    this.leftTail.rotation.z = 0.26;
    this.leftTail.castShadow = true;

    this.rightTail = new THREE.Mesh(tailGeo, this.hullMat);
    this.rightTail.position.set(1.15, 0.25, 6.2);
    this.rightTail.rotation.z = -0.26;
    this.rightTail.castShadow = true;
    this.group.add(this.leftTail, this.rightTail);

    // Camera mounts
    this.cockpitMount.position.set(0, 0.85, -4.65);
    this.wingMount.position.set(5.4, 0.65, 3.6);
    this.group.add(this.cockpitMount, this.wingMount);

    // Wingtip & overwing condensation vapor shaders (Upgrade 08)
    const ribbonGeo = addGeo(new THREE.PlaneGeometry(0.95, 16, 1, 8));
    ribbonGeo.rotateX(-Math.PI / 2);
    ribbonGeo.translate(0, 0, 8);
    this.leftVaporMesh = new THREE.Mesh(ribbonGeo, this.vaporMat);
    this.leftVaporMesh.position.set(-5.85, 0.02, 4.1);
    this.rightVaporMesh = new THREE.Mesh(ribbonGeo, this.vaporMat);
    this.rightVaporMesh.position.set(5.85, 0.02, 4.1);

    const overGeo = addGeo(new THREE.PlaneGeometry(7.2, 4.2, 1, 4));
    overGeo.rotateX(-Math.PI / 2);
    this.overwingVapor = new THREE.Mesh(overGeo, this.vaporMat);
    this.overwingVapor.position.set(0, 0.24, 2.5);
    this.group.add(this.leftVaporMesh, this.rightVaporMesh, this.overwingVapor);
  }

  setLivery(liveryId: LiveryId): void {
    const liv = LIVERIES.find((l) => l.id === liveryId) ?? LIVERIES[0];
    this.hullMat.color.set(liv.baseHex);
    this.hullMat.metalness = liv.metalness;
    this.hullMat.roughness = liv.roughness;
    this.hullMat.clearcoat = liv.clearcoat;
    this.hullMat.needsUpdate = true;
  }

  setPbrLevel(enabled: boolean): void {
    this.hullMat.metalness = enabled ? 0.62 : 0.05;
    this.hullMat.roughness = enabled ? 0.34 : 0.75;
    this.hullMat.clearcoat = enabled ? 0.52 : 0.0;
    this.hullMat.envMapIntensity = enabled ? 0.85 : 0.2;
    this.canopyMat.clearcoat = enabled ? 0.9 : 0.0;
    this.canopyMat.envMapIntensity = enabled ? 1.3 : 0.2;
    this.hullMat.needsUpdate = true;
    this.canopyMat.needsUpdate = true;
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
  ): void {
    // Control surface deflection
    this.leftAileron.rotation.x = THREE.MathUtils.clamp((rollInput + pitchInput * 0.6) * 0.45, -0.5, 0.5);
    this.rightAileron.rotation.x = THREE.MathUtils.clamp((-rollInput + pitchInput * 0.6) * 0.45, -0.5, 0.5);
    this.leftTail.rotation.y = yawInput * 0.28;
    this.rightTail.rotation.y = yawInput * 0.28;

    // Afterburner plume scaling + flicker
    const flicker = 0.92 + 0.14 * Math.sin(elapsed * 48);
    const scaleZ = (afterburner ? 1.45 : 0.22 + throttle * 0.5) * flicker;
    const scaleXY = afterburner ? 1.05 : 0.55 + throttle * 0.3;
    this.burnerL.scale.set(scaleXY, scaleXY, scaleZ);
    this.burnerR.scale.set(scaleXY, scaleXY, scaleZ);
    this.glowMat.emissive.setHex(afterburner ? 0xff8a2b : 0x38bdf8);
    this.glowMat.emissiveIntensity = afterburner ? 2.15 : 0.9 + throttle * 0.7;

    // Wingtip & high-G vapor condensation (Upgrade 08)
    this.vaporMat.uniforms.uTime.value = elapsed;
    const gRatio = THREE.MathUtils.clamp((Math.abs(gLoad) - 1.55) / 2.5, 0, 1);
    const targetVapor = vaporEnabled ? Math.max(0.14, gRatio) : 0;
    this.vaporMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(
      this.vaporMat.uniforms.uIntensity.value,
      targetVapor,
      0.15,
    );
    const showVapor = this.vaporMat.uniforms.uIntensity.value > 0.02;
    this.leftVaporMesh.visible = showVapor;
    this.rightVaporMesh.visible = showVapor;
    this.overwingVapor.visible = showVapor && gRatio > 0.2;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
