import * as THREE from 'three';

export interface GearContacts {
  noseCompressed: number; // 0..1
  leftCompressed: number;
  rightCompressed: number;
  noseWheelWorld: THREE.Vector3;
  leftWheelWorld: THREE.Vector3;
  rightWheelWorld: THREE.Vector3;
}

/**
 * Reusable articulated 3-strut tricycle landing gear assembly (nose steering wheel,
 * twin main struts, oleo shock absorbers, rubber tires, and sequenced bay doors)
 * tuned against Visual Guide R08 & R09.
 */
export class LandingGearSystem {
  readonly group = new THREE.Group();

  private readonly noseStrutPivot = new THREE.Group();
  private readonly leftStrutPivot = new THREE.Group();
  private readonly rightStrutPivot = new THREE.Group();

  private readonly noseOleo = new THREE.Group();
  private readonly leftOleo = new THREE.Group();
  private readonly rightOleo = new THREE.Group();

  private readonly noseWheel = new THREE.Mesh();
  private readonly leftWheel = new THREE.Mesh();
  private readonly rightWheel = new THREE.Mesh();

  private readonly noseDoor = new THREE.Mesh();
  private readonly leftDoor = new THREE.Mesh();
  private readonly rightDoor = new THREE.Mesh();

  private readonly landingLightSpot: THREE.Mesh;
  private readonly landingLightMat: THREE.MeshBasicMaterial;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  deployFraction = 0; // 0 retracted .. 1 extended
  lightsOn = false;

  readonly noseWheelWorld = new THREE.Vector3();
  readonly leftWheelWorld = new THREE.Vector3();
  readonly rightWheelWorld = new THREE.Vector3();

  private wheelSpinRad = 0;
  private strutLenNose = 1.05;
  private strutLenMain = 1.12;

  constructor(scale = 1.0) {
    this.strutLenNose *= scale;
    this.strutLenMain *= scale;

    const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const addMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const strutMat = addMat(
      new THREE.MeshStandardMaterial({ color: 0xb8c2cf, metalness: 0.85, roughness: 0.25 }),
    );
    const actuatorMat = addMat(
      new THREE.MeshStandardMaterial({ color: 0x3b4454, metalness: 0.78, roughness: 0.36 }),
    );
    const tireMat = addMat(
      new THREE.MeshStandardMaterial({ color: 0x16191e, metalness: 0.08, roughness: 0.88 }),
    );
    const rimMat = addMat(
      new THREE.MeshStandardMaterial({ color: 0xd4dde8, metalness: 0.82, roughness: 0.26 }),
    );
    const doorMat = addMat(
      new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.55, roughness: 0.42 }),
    );
    this.landingLightMat = addMat(
      new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.0 }),
    );

    const buildWheelMesh = (radius: number, width: number, targetMesh: THREE.Mesh) => {
      const tireGeo = addGeo(new THREE.CylinderGeometry(radius, radius, width, 16));
      tireGeo.rotateZ(Math.PI / 2);
      targetMesh.geometry = tireGeo;
      targetMesh.material = tireMat;
      targetMesh.castShadow = true;

      const hub = new THREE.Mesh(
        addGeo(new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width * 1.04, 12)),
        rimMat,
      );
      hub.rotation.z = Math.PI / 2;
      targetMesh.add(hub);
    };

    // --- NOSE STRUT ---
    this.noseStrutPivot.position.set(0, -0.45 * scale, -5.25 * scale);
    const noseUpper = new THREE.Mesh(
      addGeo(new THREE.CylinderGeometry(0.065 * scale, 0.075 * scale, 0.65 * scale, 8)),
      actuatorMat,
    );
    noseUpper.position.y = -0.32 * scale;
    const noseBrace = new THREE.Mesh(
      addGeo(new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 0.68 * scale, 6)),
      strutMat,
    );
    noseBrace.position.set(0, -0.28 * scale, 0.24 * scale);
    noseBrace.rotation.x = 0.55;

    const noseLower = new THREE.Mesh(
      addGeo(new THREE.CylinderGeometry(0.048 * scale, 0.048 * scale, 0.52 * scale, 8)),
      strutMat,
    );
    noseLower.position.y = -0.22 * scale;
    buildWheelMesh(0.24 * scale, 0.17 * scale, this.noseWheel);
    this.noseWheel.position.y = -0.52 * scale;

    this.landingLightSpot = new THREE.Mesh(
      addGeo(new THREE.SphereGeometry(0.09 * scale, 10, 10)),
      this.landingLightMat,
    );
    this.landingLightSpot.position.set(0, -0.34 * scale, -0.1 * scale);

    this.noseOleo.position.y = -0.5 * scale;
    this.noseOleo.add(noseLower, this.noseWheel, this.landingLightSpot);
    this.noseStrutPivot.add(noseUpper, noseBrace, this.noseOleo);

    this.noseDoor.geometry = addGeo(new THREE.BoxGeometry(0.42 * scale, 0.05 * scale, 1.35 * scale));
    this.noseDoor.material = doorMat;
    this.noseDoor.position.set(0.24 * scale, -0.56 * scale, -5.25 * scale);

    // --- LEFT & RIGHT MAIN STRUTS ---
    const buildMainStrut = (
      side: -1 | 1,
      pivot: THREE.Group,
      oleo: THREE.Group,
      wheel: THREE.Mesh,
      door: THREE.Mesh,
    ) => {
      pivot.position.set(side * 1.18 * scale, -0.44 * scale, 0.68 * scale);
      const upper = new THREE.Mesh(
        addGeo(new THREE.CylinderGeometry(0.08 * scale, 0.095 * scale, 0.72 * scale, 8)),
        actuatorMat,
      );
      upper.position.y = -0.35 * scale;
      const brace = new THREE.Mesh(
        addGeo(new THREE.CylinderGeometry(0.04 * scale, 0.04 * scale, 0.78 * scale, 6)),
        strutMat,
      );
      brace.position.set(-side * 0.2 * scale, -0.32 * scale, -0.22 * scale);
      brace.rotation.z = side * 0.42;

      const lower = new THREE.Mesh(
        addGeo(new THREE.CylinderGeometry(0.06 * scale, 0.06 * scale, 0.56 * scale, 8)),
        strutMat,
      );
      lower.position.y = -0.22 * scale;
      buildWheelMesh(0.32 * scale, 0.24 * scale, wheel);
      wheel.position.set(side * 0.14 * scale, -0.56 * scale, 0);

      oleo.position.y = -0.5 * scale;
      oleo.add(lower, wheel);
      pivot.add(upper, brace, oleo);

      door.geometry = addGeo(new THREE.BoxGeometry(0.52 * scale, 0.055 * scale, 1.55 * scale));
      door.material = doorMat;
      door.position.set(side * 1.46 * scale, -0.58 * scale, 0.68 * scale);
    };

    buildMainStrut(-1, this.leftStrutPivot, this.leftOleo, this.leftWheel, this.leftDoor);
    buildMainStrut(1, this.rightStrutPivot, this.rightOleo, this.rightWheel, this.rightDoor);

    this.group.add(
      this.noseStrutPivot,
      this.leftStrutPivot,
      this.rightStrutPivot,
      this.noseDoor,
      this.leftDoor,
      this.rightDoor,
    );
    this.group.visible = false;
  }

  update(
    dt: number,
    targetDeploy: boolean,
    speedMs: number,
    steeringYaw: number,
    landingLights: boolean,
    compression: { nose: number; left: number; right: number },
    parentWorldUpdated = false,
  ): void {
    const target = targetDeploy ? 1 : 0;
    const rate = targetDeploy ? 1.45 : 1.85;
    this.deployFraction = THREE.MathUtils.lerp(
      this.deployFraction,
      target,
      1 - Math.exp(-Math.max(0.001, dt) * rate),
    );

    const visible = this.deployFraction > 0.02;
    this.group.visible = visible;
    if (!visible) return;

    // Doors swing open first (0..0.35), struts swing down smoothly after (0.15..1.0)
    const doorOpen = THREE.MathUtils.clamp(this.deployFraction / 0.35, 0, 1);
    const strutDeploy = THREE.MathUtils.clamp((this.deployFraction - 0.15) / 0.85, 0, 1);
    const easedStrut = strutDeploy * strutDeploy * (3 - 2 * strutDeploy);

    this.noseDoor.rotation.z = -doorOpen * 1.45;
    this.leftDoor.rotation.z = -doorOpen * 1.48;
    this.rightDoor.rotation.z = doorOpen * 1.48;

    // Nose swings forward/up to retract; main struts swing inward/up to clear bay doors
    this.noseStrutPivot.rotation.x = (1 - easedStrut) * 1.45;
    this.noseStrutPivot.rotation.y = easedStrut > 0.92 ? THREE.MathUtils.clamp(steeringYaw * 0.45, -0.5, 0.5) : 0;
    this.leftStrutPivot.rotation.z = -(1 - easedStrut) * 1.42;
    this.rightStrutPivot.rotation.z = (1 - easedStrut) * 1.42;

    // Suspension oleo compression on ground touchdown (0..0.28m travel)
    this.noseOleo.position.y = -0.5 + THREE.MathUtils.clamp(compression.nose, 0, 1) * 0.26;
    this.leftOleo.position.y = -0.5 + THREE.MathUtils.clamp(compression.left, 0, 1) * 0.28;
    this.rightOleo.position.y = -0.5 + THREE.MathUtils.clamp(compression.right, 0, 1) * 0.28;

    // Spin wheels proportionally to ground rolling contact
    const groundContact = compression.nose > 0.01 || compression.left > 0.01 || compression.right > 0.01;
    if (groundContact) {
      this.wheelSpinRad += (speedMs / 0.32) * dt;
    } else {
      this.wheelSpinRad += Math.max(0, 2.0 * (1 - Math.exp(-dt * 2))) * 0;
    }
    this.noseWheel.rotation.x = -this.wheelSpinRad * 1.3;
    this.leftWheel.rotation.x = -this.wheelSpinRad;
    this.rightWheel.rotation.x = -this.wheelSpinRad;

    this.lightsOn = landingLights && easedStrut > 0.7;
    this.landingLightMat.opacity = this.lightsOn ? 0.95 : 0.0;
    this.landingLightSpot.visible = this.lightsOn;

    if (parentWorldUpdated) {
      this.noseWheel.getWorldPosition(this.noseWheelWorld);
      this.leftWheel.getWorldPosition(this.leftWheelWorld);
      this.rightWheel.getWorldPosition(this.rightWheelWorld);
    }
  }

  getBottomClearanceM(): number {
    return 1.62 * this.deployFraction;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
