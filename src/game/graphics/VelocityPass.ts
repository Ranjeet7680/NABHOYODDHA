import * as THREE from 'three';

const _currViewProj = new THREE.Matrix4();

/**
 * Tracks camera view-projection history and renders a half-resolution foreground
 * aircraft mask so velocity-based motion blur keeps the fighter jet sharp.
 */
export class VelocityPass {
  readonly currViewProj = new THREE.Matrix4();
  readonly prevViewProj = new THREE.Matrix4();
  readonly invCurrViewProj = new THREE.Matrix4();

  private maskTarget: THREE.WebGLRenderTarget;
  private readonly maskScene = new THREE.Scene();
  private readonly maskMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  private readonly hiddenForMask: THREE.Object3D[] = [];
  private historyValid = false;

  constructor(width = 640, height = 360) {
    this.maskTarget = new THREE.WebGLRenderTarget(
      Math.max(64, Math.floor(width * 0.5)),
      Math.max(64, Math.floor(height * 0.5)),
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: true,
        stencilBuffer: false,
      },
    );
    this.maskScene.matrixWorldAutoUpdate = false;
    this.maskScene.overrideMaterial = this.maskMat;
  }

  get maskTexture(): THREE.Texture {
    return this.maskTarget.texture;
  }

  resetHistory(): void {
    this.historyValid = false;
  }

  resize(width: number, height: number): void {
    const mw = Math.max(64, Math.floor(width * 0.5));
    const mh = Math.max(64, Math.floor(height * 0.5));
    if (this.maskTarget.width !== mw || this.maskTarget.height !== mh) {
      this.maskTarget.setSize(mw, mh);
    }
  }

  updateCameraMatrices(camera: THREE.PerspectiveCamera, forceReset = false): void {
    camera.updateMatrixWorld();
    _currViewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    if (!this.historyValid || forceReset) {
      this.prevViewProj.copy(_currViewProj);
      this.historyValid = true;
    } else {
      this.prevViewProj.copy(this.currViewProj);
    }

    this.currViewProj.copy(_currViewProj);
    this.invCurrViewProj.copy(_currViewProj).invert();
  }

  renderJetMask(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    jetGroup: THREE.Object3D,
  ): void {
    this.hiddenForMask.length = 0;
    jetGroup.traverse((obj) => {
      if (obj.userData.noMotionMask && obj.visible) {
        obj.visible = false;
        this.hiddenForMask.push(obj);
      }
    });

    const prevTarget = renderer.getRenderTarget();
    const prevClearColor = renderer.getClearColor(new THREE.Color());
    const prevClearAlpha = renderer.getClearAlpha();

    this.maskScene.children.push(jetGroup);
    renderer.setRenderTarget(this.maskTarget);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, false);
    renderer.render(this.maskScene, camera);
    this.maskScene.children.length = 0;

    renderer.setClearColor(prevClearColor, prevClearAlpha);
    renderer.setRenderTarget(prevTarget);

    for (let i = 0; i < this.hiddenForMask.length; i += 1) {
      this.hiddenForMask[i].visible = true;
    }
    this.hiddenForMask.length = 0;
  }

  dispose(): void {
    this.maskTarget.dispose();
    this.maskMat.dispose();
  }
}
