import * as THREE from 'three';

/**
 * Procedural articulated Indian Air Force / SKYROOT fighter pilot character
 * standing beside VY-01 in the 3D Hangar Lobby: olive flight suit, parachute harness,
 * Indian tricolour shoulder patch, aviator sunglasses, and glossy helmet cradled under arm.
 */
export class PilotCharacter {
  readonly group = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  constructor() {
    const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const addMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const suitMat = addMat(new THREE.MeshStandardMaterial({ color: 0x3b4934, roughness: 0.78, metalness: 0.08 }));
    const harnessMat = addMat(new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.62, metalness: 0.25 }));
    const bootMat = addMat(new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.55, metalness: 0.2 }));
    const skinMat = addMat(new THREE.MeshStandardMaterial({ color: 0xc88a62, roughness: 0.64, metalness: 0.04 }));
    const hairMat = addMat(new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.82 }));
    const glassMat = addMat(new THREE.MeshPhysicalMaterial({ color: 0x0b1220, metalness: 0.78, roughness: 0.08, clearcoat: 1 }));
    const goldWingMat = addMat(new THREE.MeshStandardMaterial({ color: 0xf4c14e, metalness: 0.85, roughness: 0.24 }));
    const helmetMat = addMat(new THREE.MeshPhysicalMaterial({ color: 0x1b2432, metalness: 0.52, roughness: 0.22, clearcoat: 0.9 }));

    // Indian Tricolour shoulder patch texture
    const flagCanvas = document.createElement('canvas');
    flagCanvas.width = 64;
    flagCanvas.height = 42;
    const fctx = flagCanvas.getContext('2d')!;
    fctx.fillStyle = '#FF9933';
    fctx.fillRect(0, 0, 64, 14);
    fctx.fillStyle = '#FFFFFF';
    fctx.fillRect(0, 14, 64, 14);
    fctx.fillStyle = '#138808';
    fctx.fillRect(0, 28, 64, 14);
    fctx.strokeStyle = '#000080';
    fctx.lineWidth = 2;
    fctx.beginPath();
    fctx.arc(32, 21, 5, 0, Math.PI * 2);
    fctx.stroke();
    const flagTex = new THREE.CanvasTexture(flagCanvas);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(flagTex);
    const patchMat = addMat(new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.6 }));

    // Legs + Knee Pads + Boots (standing hero stance, sole at y = 0)
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.105, 0.68, 6, 10)), suitMat);
      leg.position.set(side * 0.16, 0.56, 0);
      leg.rotation.z = side * -0.05;
      leg.castShadow = true;
      this.group.add(leg);

      const kneePad = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.15, 0.18, 0.08)), harnessMat);
      kneePad.position.set(side * 0.15, 0.54, 0.11);
      this.group.add(kneePad);

      const boot = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.14, 0.19, 0.28)), bootMat);
      boot.position.set(side * 0.18, 0.10, 0.05);
      boot.castShadow = true;
      this.group.add(boot);
    }

    // Thigh map pocket
    const mapPad = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.12, 0.16, 0.04)), addMat(new THREE.MeshStandardMaterial({ color: 0xd6d3c9, roughness: 0.7 })));
    mapPad.position.set(-0.26, 0.78, 0.08);
    mapPad.rotation.z = 0.1;
    this.group.add(mapPad);

    // Torso & Parachute Harness
    this.torso.position.set(0, 1.0, 0);
    const chest = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.19, 0.44, 6, 12)), suitMat);
    chest.scale.set(1.18, 1.0, 0.74);
    chest.position.y = 0.26;
    chest.castShadow = true;
    this.torso.add(chest);

    const belt = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.45, 0.075, 0.3)), harnessMat);
    belt.position.y = -0.02;
    this.torso.add(belt);

    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.065, 0.56, 0.31)), harnessMat);
      strap.position.set(side * 0.13, 0.26, 0);
      this.torso.add(strap);

      const wingPin = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.09, 0.028, 0.02)), goldWingMat);
      wingPin.position.set(side * 0.12, 0.41, 0.16);
      this.torso.add(wingPin);
    }

    // Head, Aviator Sunglasses & Hair
    this.headGroup.position.set(0, 0.68, 0.01);
    const neck = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10)), skinMat);
    neck.position.y = -0.06;
    const head = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.125, 16, 14)), skinMat);
    head.scale.set(0.92, 1.08, 0.96);
    head.position.y = 0.08;
    head.castShadow = true;

    const hair = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)), hairMat);
    hair.position.set(0, 0.11, -0.01);
    hair.rotation.x = -0.18;

    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.055, 0.036, 0.02)), glassMat);
      lens.position.set(side * 0.044, 0.095, 0.118);
      this.headGroup.add(lens);
    }
    this.headGroup.add(neck, head, hair);
    this.torso.add(this.headGroup);

    // Right arm holding aviation helmet at hip
    this.rightArm.position.set(-0.27, 0.48, 0);
    const rUpper = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.065, 0.28, 5, 8)), suitMat);
    rUpper.position.set(-0.04, -0.15, 0.02);
    rUpper.rotation.z = 0.22;
    const rFore = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.058, 0.24, 5, 8)), suitMat);
    rFore.position.set(-0.09, -0.32, 0.12);
    rFore.rotation.x = -0.85;
    const rGlove = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.055, 8, 8)), bootMat);
    rGlove.position.set(-0.09, -0.36, 0.25);

    const patch = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(0.075, 0.05)), patchMat);
    patch.position.set(-0.088, -0.07, 0.02);
    patch.rotation.y = -Math.PI / 2;

    // Helmet carried under right arm
    const helm = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.155, 16, 12)), helmetMat);
    helm.position.set(-0.14, -0.27, 0.18);
    const visor = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.158, 12, 10, 0, Math.PI, 0.35, 0.65)), glassMat);
    visor.position.copy(helm.position);
    visor.rotation.y = -Math.PI / 2;

    this.rightArm.add(rUpper, rFore, rGlove, patch, helm, visor);
    this.torso.add(this.rightArm);

    // Left arm resting confidently on belt/hip
    this.leftArm.position.set(0.27, 0.48, 0);
    const lUpper = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.065, 0.28, 5, 8)), suitMat);
    lUpper.position.set(0.06, -0.14, 0.0);
    lUpper.rotation.z = -0.38;
    const lFore = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.058, 0.24, 5, 8)), suitMat);
    lFore.position.set(0.05, -0.32, 0.08);
    lFore.rotation.z = 0.45;
    lFore.rotation.x = -0.45;
    const lGlove = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.055, 8, 8)), bootMat);
    lGlove.position.set(0.01, -0.42, 0.13);
    this.leftArm.add(lUpper, lFore, lGlove);
    this.torso.add(this.leftArm);

    this.group.add(this.torso);

    // Contact shadow disc
    const shMat = addMat(new THREE.MeshBasicMaterial({ color: 0x02060c, transparent: true, opacity: 0.55, depthWrite: false }));
    const shGeo = addGeo(new THREE.CircleGeometry(0.55, 24));
    shGeo.rotateX(-Math.PI / 2);
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.position.y = 0.01;
    this.group.add(shMesh);
  }

  update(t: number, reducedMotion = false): void {
    if (reducedMotion) return;
    this.torso.position.y = 1.0 + Math.sin(t * 1.8) * 0.012;
    this.headGroup.rotation.y = Math.sin(t * 0.65) * 0.07;
    this.rightArm.rotation.x = Math.sin(t * 1.3) * 0.025;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
