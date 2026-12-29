import * as THREE from 'three';

/**
 * 6-layer shader-driven twin jet afterburner & exhaust system:
 * 1. White-blue hot core
 * 2. Electric cyan/blue inner energy flame
 * 3. Turbulent outer plume with Mach shock-diamond cells
 * 4. Heat distortion shimmer planes
 * 5. Subtle nozzle interior illumination & hero PointLight
 * 6. Independent left/right phase & throttle-driven scaling
 */
export class EngineExhaust {
  readonly group = new THREE.Group();
  private readonly leftCore: THREE.Mesh;
  private readonly rightCore: THREE.Mesh;
  private readonly leftOuter: THREE.Mesh;
  private readonly rightOuter: THREE.Mesh;
  private readonly leftHeat: THREE.Mesh;
  private readonly rightHeat: THREE.Mesh;
  private readonly engineLight: THREE.PointLight;

  private readonly coreMat: THREE.ShaderMaterial;
  private readonly outerMat: THREE.ShaderMaterial;
  private readonly heatMat: THREE.ShaderMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];

  constructor(isWingman = false) {
    // Open-ended tapered tube profile (no hard cone tip!)
    const coreGeo = new THREE.CylinderGeometry(0.14, 0.34, 4.4, 16, 10, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 2.2);

    const outerGeo = new THREE.CylinderGeometry(0.24, 0.44, 6.2, 18, 12, true);
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.translate(0, 0, 3.1);

    const heatGeo = new THREE.PlaneGeometry(1.15, 5.8, 1, 6);
    heatGeo.rotateX(Math.PI / 2);
    heatGeo.translate(0, 0, 3.1);

    this.geometries.push(coreGeo, outerGeo, heatGeo);

    this.coreMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uThrottle: { value: 0.6 },
        uAfterburner: { value: 0 },
        uPhase: { value: 0 },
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
        uniform float uThrottle;
        uniform float uAfterburner;
        uniform float uPhase;
        varying vec2 vUv;

        void main() {
          // vUv.y = 1.0 at nozzle exit -> 0.0 at tail tip
          float axial = vUv.y;
          float tipFade = smoothstep(0.0, 0.45, axial);
          float nozzleFade = 1.0 - smoothstep(0.88, 1.0, axial);

          // Mach shock-diamond standing pressure cells along plume
          float shockFreq = mix(6.0, 14.0, uAfterburner);
          float diamonds = pow(max(0.0001, 0.5 + 0.5 * cos(axial * shockFreq * 3.14159 - uTime * 26.0 + uPhase)), 3.2);
          float pulse = 0.86 + 0.14 * sin(uTime * 52.0 + uPhase);

          vec3 milCol = vec3(0.38, 0.78, 1.0);
          vec3 abCol = mix(vec3(0.25, 0.84, 1.0), vec3(1.0, 0.95, 0.84), diamonds * 0.92 + axial * 0.38);
          vec3 col = mix(milCol, abCol, uAfterburner) * (0.85 + 1.55 * uAfterburner + 0.55 * uThrottle) * pulse;

          float alpha = tipFade * nozzleFade * (0.22 + 0.36 * uThrottle + 0.58 * uAfterburner);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
        }
      `,
    });

    this.outerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uThrottle: { value: 0.6 },
        uAfterburner: { value: 0 },
        uPhase: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uAfterburner;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float wobble = sin(uv.y * 14.0 - uTime * 34.0) * 0.045 * (1.0 - uv.y) * (0.3 + uAfterburner);
          p.x += wobble;
          p.y += cos(uv.y * 12.0 - uTime * 29.0) * 0.035 * (1.0 - uv.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uThrottle;
        uniform float uAfterburner;
        uniform float uPhase;
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
        }

        void main() {
          float axial = vUv.y;
          float turb = noise(vec2(vUv.x * 6.0, axial * 10.0 + uTime * 18.0 + uPhase));
          float tipFade = smoothstep(0.0, 0.55, axial);
          float nozzleFade = 1.0 - smoothstep(0.85, 1.0, axial);

          vec3 innerBlue = vec3(0.16, 0.62, 1.0);
          vec3 hotAmber = vec3(1.0, 0.56, 0.18);
          vec3 col = mix(innerBlue, hotAmber, (1.0 - axial) * 0.65 * uAfterburner + turb * 0.25);
          col *= (0.45 + 0.95 * uAfterburner) * (0.7 + 0.5 * turb);

          float alpha = tipFade * nozzleFade * (0.06 + 0.18 * uThrottle + 0.52 * uAfterburner) * (0.6 + 0.4 * turb);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
        }
      `,
    });

    this.heatMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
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
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
        }

        void main() {
          float edge = smoothstep(0.0, 0.32, vUv.x) * (1.0 - smoothstep(0.68, 1.0, vUv.x));
          float len = smoothstep(0.0, 0.45, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));
          float shimmer = noise(vec2(vUv.x * 9.0 + sin(uTime * 16.0) * 0.5, vUv.y * 18.0 + uTime * 28.0));
          float shimmer2 = noise(vec2(vUv.x * 16.0, vUv.y * 28.0 - uTime * 20.0));
          float alpha = edge * len * (shimmer * 0.65 + shimmer2 * 0.35) * 0.26 * uIntensity;
          vec3 col = mix(vec3(0.68, 0.86, 1.0), vec3(1.0, 0.84, 0.62), shimmer * 0.35) * 0.82;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.leftCore = new THREE.Mesh(coreGeo, this.coreMat);
    this.rightCore = new THREE.Mesh(coreGeo, this.coreMat);
    this.leftOuter = new THREE.Mesh(outerGeo, this.outerMat);
    this.rightOuter = new THREE.Mesh(outerGeo, this.outerMat);
    this.leftHeat = new THREE.Mesh(heatGeo, this.heatMat);
    this.rightHeat = new THREE.Mesh(heatGeo, this.heatMat);

    this.leftCore.position.set(-0.92, -0.14, 6.8);
    this.rightCore.position.set(0.92, -0.14, 6.8);
    this.leftOuter.position.set(-0.92, -0.14, 6.8);
    this.rightOuter.position.set(0.92, -0.14, 6.8);
    this.leftHeat.position.set(-0.92, -0.14, 7.0);
    this.rightHeat.position.set(0.92, -0.14, 7.0);

    for (const m of [
      this.leftCore,
      this.rightCore,
      this.leftOuter,
      this.rightOuter,
      this.leftHeat,
      this.rightHeat,
    ]) {
      m.userData.noMotionMask = true;
      m.renderOrder = 3;
      this.group.add(m);
    }

    this.engineLight = new THREE.PointLight(0x55e6ff, 0, 38, 1.6);
    this.engineLight.position.set(0, -0.1, 8.2);
    if (!isWingman) {
      this.group.add(this.engineLight);
    }
  }

  update(
    elapsed: number,
    throttle: number,
    afterburnerLevel: number,
    heatEnabled = true,
    quality: 'low' | 'medium' | 'high' | 'ultra' = 'high',
  ): void {
    this.coreMat.uniforms.uTime.value = elapsed;
    this.coreMat.uniforms.uThrottle.value = throttle;
    this.coreMat.uniforms.uAfterburner.value = afterburnerLevel;

    this.outerMat.uniforms.uTime.value = elapsed;
    this.outerMat.uniforms.uThrottle.value = throttle;
    this.outerMat.uniforms.uAfterburner.value = afterburnerLevel;

    this.heatMat.uniforms.uTime.value = elapsed;
    this.heatMat.uniforms.uIntensity.value = heatEnabled ? Math.max(0.15, throttle * 0.4 + afterburnerLevel * 0.9) : 0;

    const flickerL = 0.94 + 0.08 * Math.sin(elapsed * 43.0);
    const flickerR = 0.94 + 0.08 * Math.sin(elapsed * 47.0 + 1.7);

    const coreLen = (0.28 + throttle * 0.45 + afterburnerLevel * 0.95);
    const coreRad = (0.65 + throttle * 0.2 + afterburnerLevel * 0.45);
    this.leftCore.scale.set(coreRad, coreRad, coreLen * flickerL);
    this.rightCore.scale.set(coreRad, coreRad, coreLen * flickerR);

    const outerLen = (0.22 + throttle * 0.35 + afterburnerLevel * 1.15);
    const outerRad = (0.7 + throttle * 0.25 + afterburnerLevel * 0.55);
    this.leftOuter.scale.set(outerRad, outerRad, outerLen * flickerL);
    this.rightOuter.scale.set(outerRad, outerRad, outerLen * flickerR);
    this.leftOuter.visible = quality !== 'low';
    this.rightOuter.visible = quality !== 'low';

    const showHeat = heatEnabled && (quality === 'high' || quality === 'ultra');
    this.leftHeat.visible = showHeat;
    this.rightHeat.visible = showHeat;

    this.engineLight.intensity = afterburnerLevel > 0.05 ? 2.4 * afterburnerLevel : throttle * 0.45;
    this.engineLight.color.setHex(afterburnerLevel > 0.35 ? 0xff9a3c : 0x55e6ff);
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.coreMat.dispose();
    this.outerMat.dispose();
    this.heatMat.dispose();
  }
}
