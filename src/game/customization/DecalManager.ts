import * as THREE from 'three';
import { FlagManager } from './FlagManager';
import type { AircraftCustomizationConfig, FlagPositionId } from './types';

export interface DecalAnchorTransform {
  pos: [number, number, number];
  rot: [number, number, number];
  size: [number, number];
}

export interface AircraftDecalAnchors {
  hasVerticalTail: boolean;
  leftTail: DecalAnchorTransform;
  rightTail: DecalAnchorTransform;
  leftFuselage: DecalAnchorTransform;
  rightFuselage: DecalAnchorTransform;
  leftWing: DecalAnchorTransform;
  rightWing: DecalAnchorTransform;
  upperWing: DecalAnchorTransform;
  lowerWing: DecalAnchorTransform;
  nose: DecalAnchorTransform;
  engineHousing: DecalAnchorTransform;
  tailNumberLeft: DecalAnchorTransform;
  tailNumberRight: DecalAnchorTransform;
  emblemTop: DecalAnchorTransform;
}

export const DEFAULT_FIGHTER_ANCHORS: AircraftDecalAnchors = {
  hasVerticalTail: true,
  leftTail: { pos: [-1.42, 1.48, 4.95], rot: [0.05, -Math.PI / 2, 0], size: [1.18, 0.86] },
  rightTail: { pos: [1.42, 1.48, 4.95], rot: [0.05, Math.PI / 2, 0], size: [1.18, 0.86] },
  leftFuselage: { pos: [-1.24, 0.12, -1.65], rot: [0, -Math.PI / 2, 0], size: [1.3, 0.92] },
  rightFuselage: { pos: [1.24, 0.12, -1.65], rot: [0, Math.PI / 2, 0], size: [1.3, 0.92] },
  leftWing: { pos: [-3.9, 0.16, 2.05], rot: [-Math.PI / 2, 0, 0], size: [1.7, 1.25] },
  rightWing: { pos: [3.9, 0.16, 2.05], rot: [-Math.PI / 2, 0, 0], size: [1.7, 1.25] },
  upperWing: { pos: [-2.6, 0.24, 1.8], rot: [-Math.PI / 2, 0, 0], size: [1.9, 1.38] },
  lowerWing: { pos: [-3.5, -0.22, 2.1], rot: [Math.PI / 2, 0, 0], size: [1.7, 1.25] },
  nose: { pos: [-0.74, 0.04, -5.05], rot: [0, -Math.PI / 2 + 0.18, 0], size: [0.95, 0.68] },
  engineHousing: { pos: [-1.32, 0.24, 3.9], rot: [0, -Math.PI / 2, 0], size: [1.1, 0.78] },
  tailNumberLeft: { pos: [-1.32, 0.76, 4.82], rot: [0.04, -Math.PI / 2, 0], size: [1.65, 0.58] },
  tailNumberRight: { pos: [1.32, 0.76, 4.82], rot: [0.04, Math.PI / 2, 0], size: [1.65, 0.58] },
  emblemTop: { pos: [0, 0.54, 0.85], rot: [-Math.PI / 2, 0, 0], size: [4.2, 2.8] },
};

/**
 * Manages live 3D aircraft decals: dual-sided non-mirrored national flags,
 * dynamic tail numbers / pilot markings (English & Devanagari), and Bharat / Garuda insignia.
 */
export class DecalManager {
  readonly group = new THREE.Group();
  readonly anchors: AircraftDecalAnchors;
  fallbackNotice: string | null = null;

  private readonly leftFlagMgr = new FlagManager();
  private readonly rightFlagMgr = new FlagManager();

  private readonly leftFlagMat: THREE.MeshBasicMaterial;
  private readonly rightFlagMat: THREE.MeshBasicMaterial;
  private readonly leftFlagMesh: THREE.Mesh;
  private readonly rightFlagMesh: THREE.Mesh;

  private readonly tailCanvas: HTMLCanvasElement;
  private readonly tailCtx: CanvasRenderingContext2D;
  private readonly tailTexture: THREE.CanvasTexture;
  private readonly tailMat: THREE.MeshBasicMaterial;
  private readonly tailMeshLeft: THREE.Mesh;
  private readonly tailMeshRight: THREE.Mesh;

  private readonly emblemCanvas: HTMLCanvasElement;
  private readonly emblemCtx: CanvasRenderingContext2D;
  private readonly emblemTexture: THREE.CanvasTexture;
  private readonly emblemMat: THREE.MeshBasicMaterial;
  private readonly emblemMesh: THREE.Mesh;

  private readonly unitGeo = new THREE.PlaneGeometry(1, 1);
  private lastMarkingsKey = '';
  private lastEmblemKey = '';

  constructor(anchors: AircraftDecalAnchors = DEFAULT_FIGHTER_ANCHORS) {
    this.anchors = anchors;

    const makeDecalMat = (tex: THREE.Texture) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });

    this.leftFlagMat = makeDecalMat(this.leftFlagMgr.texture);
    this.rightFlagMat = makeDecalMat(this.rightFlagMgr.texture);
    this.leftFlagMesh = new THREE.Mesh(this.unitGeo, this.leftFlagMat);
    this.rightFlagMesh = new THREE.Mesh(this.unitGeo, this.rightFlagMat);

    this.tailCanvas = document.createElement('canvas');
    this.tailCanvas.width = 512;
    this.tailCanvas.height = 192;
    this.tailCtx = this.tailCanvas.getContext('2d')!;
    this.tailTexture = new THREE.CanvasTexture(this.tailCanvas);
    this.tailTexture.colorSpace = THREE.SRGBColorSpace;
    this.tailTexture.anisotropy = 4;
    this.tailMat = makeDecalMat(this.tailTexture);
    this.tailMeshLeft = new THREE.Mesh(this.unitGeo, this.tailMat);
    this.tailMeshRight = new THREE.Mesh(this.unitGeo, this.tailMat);

    this.emblemCanvas = document.createElement('canvas');
    this.emblemCanvas.width = 512;
    this.emblemCanvas.height = 384;
    this.emblemCtx = this.emblemCanvas.getContext('2d')!;
    this.emblemTexture = new THREE.CanvasTexture(this.emblemCanvas);
    this.emblemTexture.colorSpace = THREE.SRGBColorSpace;
    this.emblemTexture.anisotropy = 4;
    this.emblemMat = makeDecalMat(this.emblemTexture);
    this.emblemMesh = new THREE.Mesh(this.unitGeo, this.emblemMat);

    this.group.add(
      this.leftFlagMesh,
      this.rightFlagMesh,
      this.tailMeshLeft,
      this.tailMeshRight,
      this.emblemMesh,
    );
  }

  private resolveFlagPositions(pos: FlagPositionId): {
    effective: FlagPositionId;
    left?: DecalAnchorTransform;
    right?: DecalAnchorTransform;
  } {
    this.fallbackNotice = null;
    if (!this.anchors.hasVerticalTail && (pos === 'dual-tail' || pos === 'left-tail' || pos === 'right-tail')) {
      this.fallbackNotice =
        'No vertical stabilizer on flying wing — flag mounted on Upper Wing surface.';
      return { effective: 'upper-wing', left: this.anchors.upperWing };
    }

    switch (pos) {
      case 'dual-tail':
        return { effective: pos, left: this.anchors.leftTail, right: this.anchors.rightTail };
      case 'left-tail':
        return { effective: pos, left: this.anchors.leftTail };
      case 'right-tail':
        return { effective: pos, right: this.anchors.rightTail };
      case 'left-fuselage':
        return { effective: pos, left: this.anchors.leftFuselage };
      case 'right-fuselage':
        return { effective: pos, right: this.anchors.rightFuselage };
      case 'left-wing':
        return { effective: pos, left: this.anchors.leftWing };
      case 'right-wing':
        return { effective: pos, right: this.anchors.rightWing };
      case 'upper-wing':
        return { effective: pos, left: this.anchors.upperWing };
      case 'lower-wing':
        return { effective: pos, left: this.anchors.lowerWing };
      case 'nose':
        return { effective: pos, left: this.anchors.nose };
      case 'engine-housing':
        return { effective: pos, left: this.anchors.engineHousing };
      default:
        return { effective: 'dual-tail', left: this.anchors.leftTail, right: this.anchors.rightTail };
    }
  }

  private applyAnchor(
    mesh: THREE.Mesh,
    anchor: DecalAnchorTransform | undefined,
    scale: number,
    offX: number,
    offY: number,
    rotDeg: number,
  ): void {
    if (!anchor) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.set(
      anchor.pos[0],
      anchor.pos[1] + offY * 0.45,
      anchor.pos[2] + offX * 0.55,
    );
    mesh.rotation.set(
      anchor.rot[0],
      anchor.rot[1],
      anchor.rot[2] + THREE.MathUtils.degToRad(rotDeg),
    );
    mesh.scale.set(anchor.size[0] * scale, anchor.size[1] * scale, 1);
  }

  applyConfig(config: AircraftCustomizationConfig): void {
    // 1. Flag decals
    const showFlag = config.flagEnabled && Boolean(config.countryCode);
    const resolved = this.resolveFlagPositions(config.flagPosition);

    if (showFlag) {
      this.leftFlagMgr.updateFlagTexture({
        countryCode: config.countryCode,
        variant: config.flagVariant,
        border: config.flagBorder,
        flipped: config.leftFlagFlipped,
        showCountryName: config.showCountryName,
        showCountryCode: config.showCountryCode,
      });
      this.rightFlagMgr.updateFlagTexture({
        countryCode: config.countryCode,
        variant: config.flagVariant,
        border: config.flagBorder,
        flipped: config.rightFlagFlipped,
        showCountryName: config.showCountryName,
        showCountryCode: config.showCountryCode,
      });
      this.leftFlagMat.opacity = config.flagOpacity;
      this.rightFlagMat.opacity = config.flagOpacity;

      this.applyAnchor(
        this.leftFlagMesh,
        resolved.left,
        config.flagScale,
        config.flagOffsetX,
        config.flagOffsetY,
        config.flagRotationDeg,
      );
      this.applyAnchor(
        this.rightFlagMesh,
        resolved.right,
        config.flagScale,
        config.flagSymmetry ? -config.flagOffsetX : config.flagOffsetX,
        config.flagOffsetY,
        config.flagSymmetry ? -config.flagRotationDeg : config.flagRotationDeg,
      );
      if (!resolved.left) this.leftFlagMesh.visible = false;
      if (!resolved.right) this.rightFlagMesh.visible = false;
    } else {
      this.leftFlagMesh.visible = false;
      this.rightFlagMesh.visible = false;
    }

    // 2. Tail number / Pilot / Squadron markings
    if (config.showMarkings) {
      this.updateMarkingsTexture(config);
      this.applyAnchor(
        this.tailMeshLeft,
        this.anchors.tailNumberLeft,
        config.fontSize,
        0,
        0,
        config.textRotation,
      );
      this.applyAnchor(
        this.tailMeshRight,
        this.anchors.tailNumberRight,
        config.fontSize,
        0,
        0,
        -config.textRotation,
      );
    } else {
      this.tailMeshLeft.visible = false;
      this.tailMeshRight.visible = false;
    }

    // 3. Dorsal / Wing Emblem (Garuda Gold / Bharat / SKYROOT)
    if (config.showEmblem && (config.skinId === 'golden-garuda' || config.skinId === 'bharat-edition' || config.skinId === 'skyroot-special' || config.skinId === 'nabhoyoddha-founder')) {
      this.updateEmblemTexture(config.skinId);
      this.applyAnchor(this.emblemMesh, this.anchors.emblemTop, 1, 0, 0, 0);
    } else {
      this.emblemMesh.visible = false;
    }
  }

  private updateMarkingsTexture(config: AircraftCustomizationConfig): void {
    const key = [
      config.tailNumber,
      config.pilotName,
      config.squadron,
      config.fontFamily,
      config.fontColor,
      config.fontOutline,
      config.letterSpacing,
    ].join('|');
    if (key === this.lastMarkingsKey) return;
    this.lastMarkingsKey = key;

    const { tailCanvas: c, tailCtx: ctx } = this;
    ctx.clearRect(0, 0, c.width, c.height);

    const tailTxt = (config.tailNumber || 'IN-076').slice(0, 12).toUpperCase();
    const pilotTxt = (config.pilotName || 'RANJEET').slice(0, 16).toUpperCase();
    const sqTxt = (config.squadron || 'SKYROOT').slice(0, 16).toUpperCase();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const spacedTail = tailTxt.split('').join(' '.repeat(Math.max(0, Math.round(config.letterSpacing * 0.4))));

    ctx.font = `900 72px "${config.fontFamily}", Rajdhani, Inter, sans-serif`;
    if (config.fontOutline) {
      ctx.strokeStyle = 'rgba(7, 19, 33, 0.92)';
      ctx.lineWidth = 10;
      ctx.strokeText(spacedTail, c.width * 0.5, 68);
    }
    ctx.fillStyle = config.fontColor || '#f5f8ff';
    ctx.fillText(spacedTail, c.width * 0.5, 68);

    ctx.font = `700 28px "${config.fontFamily}", Rajdhani, Inter, sans-serif`;
    const sub = `${sqTxt} · ${pilotTxt}`;
    if (config.fontOutline) {
      ctx.strokeStyle = 'rgba(7, 19, 33, 0.9)';
      ctx.lineWidth = 6;
      ctx.strokeText(sub, c.width * 0.5, 138);
    }
    ctx.fillStyle = '#ffb341';
    ctx.fillText(sub, c.width * 0.5, 138);

    this.tailTexture.needsUpdate = true;
  }

  private updateEmblemTexture(skinId: string): void {
    if (skinId === this.lastEmblemKey) return;
    this.lastEmblemKey = skinId;

    const { emblemCanvas: c, emblemCtx: ctx } = this;
    ctx.clearRect(0, 0, c.width, c.height);

    const cx = c.width * 0.5;
    const cy = c.height * 0.52;

    if (skinId === 'golden-garuda' || skinId === 'nabhoyoddha-founder') {
      // Sculpted golden Garuda sun disc + feather wings + glowing turquoise diamond
      const sunGrad = ctx.createRadialGradient(cx, cy - 26, 8, cx, cy - 26, 68);
      sunGrad.addColorStop(0, '#fff4b8');
      sunGrad.addColorStop(0.55, '#eab308');
      sunGrad.addColorStop(1, 'rgba(180, 110, 15, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cx, cy - 26, 68, 0, Math.PI * 2);
      ctx.fill();

      // Stylized swept feather plumes (left & right)
      ctx.strokeStyle = '#fbbf24';
      ctx.fillStyle = '#d49428';
      for (let side of [-1, 1]) {
        for (let f = 0; f < 6; f += 1) {
          ctx.beginPath();
          ctx.moveTo(cx + side * 18, cy - 10 + f * 12);
          ctx.quadraticCurveTo(
            cx + side * (120 + f * 12),
            cy - 34 + f * 16,
            cx + side * (224 - f * 14),
            cy - 2 + f * 22,
          );
          ctx.quadraticCurveTo(
            cx + side * (115 + f * 10),
            cy + 6 + f * 16,
            cx + side * 18,
            cy + 2 + f * 12,
          );
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Turquoise central Rajamudra diamond gemstone
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 30);
      ctx.lineTo(cx + 20, cy + 4);
      ctx.lineTo(cx, cy + 38);
      ctx.lineTo(cx - 20, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (skinId === 'bharat-edition') {
      // Tricolour chevron + Ashoka Chakra emblem
      ctx.fillStyle = '#ff9933';
      ctx.fillRect(cx - 170, cy - 28, 340, 14);
      ctx.fillStyle = '#f5f8ff';
      ctx.fillRect(cx - 170, cy - 14, 340, 14);
      ctx.fillStyle = '#138808';
      ctx.fillRect(cx - 170, cy, 340, 14);

      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy - 7, 30, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 7);
        ctx.lineTo(cx + Math.cos(a) * 28, cy - 7 + Math.sin(a) * 28);
        ctx.stroke();
      }
    } else {
      // SKYROOT stylized delta wings
      ctx.strokeStyle = '#ffb341';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 135, cy + 18);
      ctx.lineTo(cx, cy - 38);
      ctx.lineTo(cx + 135, cy + 18);
      ctx.stroke();
    }

    this.emblemTexture.needsUpdate = true;
  }

  dispose(): void {
    this.leftFlagMgr.dispose();
    this.rightFlagMgr.dispose();
    this.leftFlagMat.dispose();
    this.rightFlagMat.dispose();
    this.tailTexture.dispose();
    this.tailMat.dispose();
    this.emblemTexture.dispose();
    this.emblemMat.dispose();
    this.unitGeo.dispose();
  }
}
