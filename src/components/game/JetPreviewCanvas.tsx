import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { AircraftCustomizationConfig } from '../../game/customization/types';
import { ProceduralAircraft } from '../../game/aircraft/AircraftBuilder';
import { PilotCharacter } from '../../game/aircraft/PilotCharacter';
import type { LiveryId } from '../../types/game';

export type HangarLightingPreset = 'sunrise' | 'rainlit' | 'studio';
export type HangarCameraPreset = 'hero' | 'lobby' | 'tail' | 'cockpit' | 'top' | 'side' | 'gear';

interface JetPreviewCanvasProps {
  aircraftId?: string;
  liveryId: LiveryId;
  customization?: AircraftCustomizationConfig;
  interactive?: boolean;
  cameraDistance?: number;
  resetSignal?: number;
  animateControls?: boolean;
  backdropMode?: 'hangar' | 'sky';
  hangarLighting?: HangarLightingPreset;
  cameraPreset?: HangarCameraPreset;
  autoRotate?: boolean;
  showLandingGear?: boolean;
  openCanopy?: boolean;
  enginePreview?: boolean;
  showPilot?: boolean;
  reducedMotion?: boolean;
  onFallbackNotice?: (msg: string | null) => void;
  className?: string;
}

const CAMERA_PRESETS: Record<HangarCameraPreset, { yaw: number; pitch: number; dist: number }> = {
  hero: { yaw: 0.62, pitch: 0.20, dist: 17.5 },
  lobby: { yaw: 0.08, pitch: 0.06, dist: 14.8 },
  tail: { yaw: 2.35, pitch: 0.22, dist: 14.5 },
  cockpit: { yaw: 0.38, pitch: 0.32, dist: 10.5 },
  top: { yaw: 0.0, pitch: 1.15, dist: 19.5 },
  side: { yaw: 1.57, pitch: 0.12, dist: 16.5 },
  gear: { yaw: 0.85, pitch: -0.02, dist: 12.2 },
};

export const JetPreviewCanvas: React.FC<JetPreviewCanvasProps> = ({
  aircraftId = 'vayu-mk1',
  liveryId,
  customization,
  interactive = true,
  cameraDistance = 17.5,
  resetSignal = 0,
  animateControls = true,
  backdropMode = 'hangar',
  hangarLighting = 'sunrise',
  cameraPreset = 'hero',
  autoRotate = true,
  showLandingGear = true,
  openCanopy = false,
  enginePreview = false,
  showPilot = false,
  reducedMotion = false,
  onFallbackNotice,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const jetRef = useRef<ProceduralAircraft | null>(null);
  const pilotRef = useRef<PilotCharacter | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const gearRef = useRef(showLandingGear);
  const canopyRef = useRef(openCanopy);
  const engineRef = useRef(enginePreview);
  const animControlsRef = useRef(animateControls);
  const lightingRef = useRef(hangarLighting);
  const reducedRef = useRef(reducedMotion);

  const orbitRef = useRef({
    yaw: CAMERA_PRESETS[cameraPreset].yaw,
    pitch: CAMERA_PRESETS[cameraPreset].pitch,
    dist: cameraDistance || CAMERA_PRESETS[cameraPreset].dist,
    autoRotate,
  });

  useEffect(() => {
    gearRef.current = showLandingGear;
    canopyRef.current = openCanopy;
    engineRef.current = enginePreview;
    animControlsRef.current = animateControls;
    lightingRef.current = hangarLighting;
    reducedRef.current = reducedMotion;
  }, [showLandingGear, openCanopy, enginePreview, animateControls, hangarLighting, reducedMotion]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (jetRef.current && jetRef.current.spec.id === aircraftId) return;
    if (jetRef.current) {
      scene.remove(jetRef.current.group);
      jetRef.current.dispose();
    }
    const next = new ProceduralAircraft(aircraftId, false);
    if (customization) next.applyCustomization(customization);
    else next.setLivery(liveryId);
    scene.add(next.group);
    jetRef.current = next;
    onFallbackNotice?.(next.decals.fallbackNotice);
  }, [aircraftId]);

  useEffect(() => {
    if (!jetRef.current) return;
    if (customization) {
      jetRef.current.applyCustomization(customization);
      onFallbackNotice?.(jetRef.current.decals.fallbackNotice);
    } else {
      jetRef.current.setLivery(liveryId);
      onFallbackNotice?.(null);
    }
  }, [liveryId, customization]);

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    orbitRef.current = {
      yaw: preset.yaw,
      pitch: preset.pitch,
      dist: cameraPreset === 'hero' && cameraDistance ? cameraDistance : preset.dist,
      autoRotate,
    };
  }, [resetSignal, cameraDistance, cameraPreset, autoRotate]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 128;
    envCanvas.height = 64;
    const ectx = envCanvas.getContext('2d');
    if (ectx) {
      const g = ectx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0.0, '#102648');
      g.addColorStop(0.45, '#5991ca');
      g.addColorStop(0.53, '#ffcf86');
      g.addColorStop(0.66, '#27384d');
      g.addColorStop(1.0, '#09111f');
      ectx.fillStyle = g;
      ectx.fillRect(0, 0, 128, 64);
    }
    const envTex = new THREE.CanvasTexture(envCanvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(envTex).texture;
    scene.environmentIntensity = 1.05;
    envTex.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 420);

    const hemi = new THREE.HemisphereLight(0x88d4f7, 0x0c192b, 1.25);
    const keyLight = new THREE.DirectionalLight(0xffb85c, 2.8);
    keyLight.position.set(18, 22, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    const rimLight = new THREE.DirectionalLight(0x55e6ff, 1.7);
    rimLight.position.set(-18, 8, -14);
    scene.add(hemi, keyLight, rimLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const hangarGroup = new THREE.Group();
    let dustPoints: THREE.Points | null = null;
    let rainLines: THREE.LineSegments | null = null;
    let floorMat: THREE.MeshStandardMaterial | null = null;

    if (backdropMode === 'hangar') {
      // Concrete hangar deck + taxi yellow guide stripes
      floorMat = new THREE.MeshStandardMaterial({
        color: 0x0f1927,
        metalness: 0.72,
        roughness: 0.22,
        envMapIntensity: 1.35,
      });
      disposables.push(floorMat);
      const floorGeo = new THREE.PlaneGeometry(72, 72);
      disposables.push(floorGeo);
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = -1.62;
      floorMesh.receiveShadow = true;
      hangarGroup.add(floorMesh);

      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffb341, transparent: true, opacity: 0.78 });
      const cyanStripMat = new THREE.MeshBasicMaterial({ color: 0x55e6ff });
      const beamMat = new THREE.MeshStandardMaterial({ color: 0x1d293a, metalness: 0.75, roughness: 0.42 });
      disposables.push(stripeMat, cyanStripMat, beamMat);

      const ringGeo = new THREE.RingGeometry(9.6, 9.85, 64);
      ringGeo.rotateX(-Math.PI / 2);
      disposables.push(ringGeo);
      const ringMesh = new THREE.Mesh(ringGeo, stripeMat);
      ringMesh.position.y = -1.6;
      hangarGroup.add(ringMesh);

      const lineGeo = new THREE.PlaneGeometry(0.24, 34);
      lineGeo.rotateX(-Math.PI / 2);
      disposables.push(lineGeo);
      for (const x of [-4.5, 0, 4.5]) {
        const line = new THREE.Mesh(lineGeo, stripeMat);
        line.position.set(x, -1.59, -4);
        hangarGroup.add(line);
      }

      // Open Industrial Hangar Arch Bays & Cyan Ceiling Strips
      const pillarGeo = new THREE.BoxGeometry(1.1, 14, 1.4);
      const trussGeo = new THREE.BoxGeometry(28, 0.9, 1.1);
      const ledGeo = new THREE.BoxGeometry(4.2, 0.14, 0.28);
      disposables.push(pillarGeo, trussGeo, ledGeo);
      for (const z of [-12, -2, 8]) {
        const pL = new THREE.Mesh(pillarGeo, beamMat);
        pL.position.set(-14, 5.2, z);
        const pR = new THREE.Mesh(pillarGeo, beamMat);
        pR.position.set(14, 5.2, z);
        const truss = new THREE.Mesh(trussGeo, beamMat);
        truss.position.set(0, 11.8, z);
        hangarGroup.add(pL, pR, truss);

        for (const lx of [-8, 0, 8]) {
          const led = new THREE.Mesh(ledGeo, cyanStripMat);
          led.position.set(lx, 11.2, z + 0.1);
          hangarGroup.add(led);
        }
      }

      // Distant Himalayan silhouettes, open sunrise sky vista & runway lights beyond hangar bay
      const skyGeo = new THREE.SphereGeometry(260, 24, 14);
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 zenith = vec3(0.04, 0.11, 0.24);
            vec3 mid = vec3(0.14, 0.28, 0.48);
            vec3 horiz = vec3(0.92, 0.58, 0.28);
            vec3 col = mix(horiz, mid, smoothstep(0.48, 0.65, h));
            col = mix(col, zenith, smoothstep(0.64, 0.92, h));
            col = mix(vec3(0.04, 0.07, 0.12), col, smoothstep(0.41, 0.50, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      disposables.push(skyGeo, skyMat);
      hangarGroup.add(new THREE.Mesh(skyGeo, skyMat));

      const mtnGeo = new THREE.ConeGeometry(28, 18, 5);
      const mtnMat = new THREE.MeshStandardMaterial({
        color: 0x24364e,
        roughness: 0.9,
        metalness: 0.05,
      });
      disposables.push(mtnGeo, mtnMat);
      for (let i = 0; i < 9; i += 1) {
        const m = new THREE.Mesh(mtnGeo, mtnMat);
        m.position.set(-110 + i * 28, 5 + (i % 3) * 3.5, -135 - (i % 2) * 24);
        m.scale.set(1.3 + (i % 3) * 0.3, 0.9 + (i % 2) * 0.45, 1.0);
        hangarGroup.add(m);
      }

      // Distant ATC Tower silhouette & amber runway light line through open doors
      const towerMat = new THREE.MeshStandardMaterial({ color: 0x162232, roughness: 0.65 });
      const towerBodyGeo = new THREE.CylinderGeometry(1.1, 1.5, 22, 8);
      const towerCabGeo = new THREE.CylinderGeometry(2.6, 1.8, 3.2, 8);
      disposables.push(towerMat, towerBodyGeo, towerCabGeo);
      const atcBody = new THREE.Mesh(towerBodyGeo, towerMat);
      atcBody.position.set(22, 8.5, -92);
      const atcCab = new THREE.Mesh(towerCabGeo, cyanStripMat);
      atcCab.position.set(22, 20.5, -92);
      hangarGroup.add(atcBody, atcCab);

      // Indian Tricolour Hangar Wall Banner (left bay wall)
      const flagC = document.createElement('canvas');
      flagC.width = 128; flagC.height = 84;
      const fc = flagC.getContext('2d')!;
      fc.fillStyle = '#FF9933'; fc.fillRect(0, 0, 128, 28);
      fc.fillStyle = '#FFFFFF'; fc.fillRect(0, 28, 128, 28);
      fc.fillStyle = '#138808'; fc.fillRect(0, 56, 128, 28);
      fc.strokeStyle = '#000080'; fc.lineWidth = 3;
      fc.beginPath(); fc.arc(64, 42, 10, 0, Math.PI * 2); fc.stroke();
      const bannerTex = new THREE.CanvasTexture(flagC);
      bannerTex.colorSpace = THREE.SRGBColorSpace;
      const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.72 });
      const bannerGeo = new THREE.PlaneGeometry(5.2, 3.4);
      disposables.push(bannerTex, bannerMat, bannerGeo);
      const wallBanner = new THREE.Mesh(bannerGeo, bannerMat);
      wallBanner.position.set(-13.3, 4.6, -6.5);
      wallBanner.rotation.y = Math.PI / 2;
      hangarGroup.add(wallBanner);

      // Hangar Back-Left Brand Sign: NABHOYODDHA / SKYROOT GAMING TECH
      const signC = document.createElement('canvas');
      signC.width = 512; signC.height = 220;
      const sctx = signC.getContext('2d')!;
      sctx.fillStyle = '#071426';
      sctx.fillRect(0, 0, 512, 220);
      sctx.strokeStyle = '#38bdf8';
      sctx.lineWidth = 3;
      sctx.strokeRect(8, 8, 496, 204);
      sctx.fillStyle = '#ffb341';
      sctx.font = 'bold 46px sans-serif';
      sctx.textAlign = 'center';
      sctx.fillText('▲ VY-01 ▲', 256, 68);
      sctx.fillStyle = '#f8fafc';
      sctx.font = 'bold 54px sans-serif';
      sctx.fillText('NABHOYODDHA', 256, 132);
      sctx.fillStyle = '#55e6ff';
      sctx.font = 'bold 20px sans-serif';
      sctx.fillText('SKYROOT GAMING TECH', 256, 174);
      const signTex = new THREE.CanvasTexture(signC);
      signTex.colorSpace = THREE.SRGBColorSpace;
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      const signGeo = new THREE.PlaneGeometry(11.5, 4.9);
      disposables.push(signTex, signMat, signGeo);
      const brandSign = new THREE.Mesh(signGeo, signMat);
      brandSign.position.set(-8.6, 5.2, -16.8);
      brandSign.rotation.y = 0.22;
      hangarGroup.add(brandSign);

      // Golden sunrise runway approach light lines receding out of hangar bay
      const rwyLightGeo = new THREE.SphereGeometry(0.18, 6, 6);
      const rwyLightMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
      disposables.push(rwyLightGeo, rwyLightMat);
      for (let i = 0; i < 12; i += 1) {
        const lz = -16 - i * 8.5;
        const lL = new THREE.Mesh(rwyLightGeo, rwyLightMat);
        lL.position.set(-5.2, -1.5, lz);
        const lR = new THREE.Mesh(rwyLightGeo, rwyLightMat);
        lR.position.set(5.2, -1.5, lz);
        hangarGroup.add(lL, lR);
      }

      // 3-Jet Sunrise Flyover Formation with Indian Tricolour Smoke Trails
      const smokeCols = [0xff9933, 0xffffff, 0x138808];
      const jetSilGeo = new THREE.ConeGeometry(0.45, 2.2, 4);
      jetSilGeo.rotateZ(-Math.PI * 0.36);
      const jetSilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      const trailGeo = new THREE.PlaneGeometry(24, 0.42);
      disposables.push(jetSilGeo, jetSilMat, trailGeo);
      for (let i = 0; i < 3; i += 1) {
        const ox = 16 + i * 3.4;
        const oy = 18.5 + i * 1.4;
        const oz = -78 - i * 2.5;
        const sil = new THREE.Mesh(jetSilGeo, jetSilMat);
        sil.position.set(ox, oy, oz);
        hangarGroup.add(sil);
        const tMat = new THREE.MeshBasicMaterial({
          color: smokeCols[i],
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
        });
        disposables.push(tMat);
        const tr = new THREE.Mesh(trailGeo, tMat);
        tr.position.set(ox - 10.5, oy - 3.6, oz - 0.5);
        tr.rotation.z = 0.33;
        hangarGroup.add(tr);
      }

      // Foreground tactical equipment crate & wheel chocks
      const crateGeo = new THREE.BoxGeometry(1.75, 0.92, 1.05);
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x1f2933, roughness: 0.68, metalness: 0.25 });
      const chockGeo = new THREE.BoxGeometry(0.42, 0.22, 0.34);
      const chockMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
      disposables.push(crateGeo, crateMat, chockGeo, chockMat);
      const crate = new THREE.Mesh(crateGeo, crateMat);
      crate.position.set(-4.8, -1.16, 6.2);
      crate.rotation.y = 0.38;
      crate.castShadow = true;
      hangarGroup.add(crate);
      for (const [cx, cz] of [[-1.6, 1.4], [0.9, -1.2], [2.4, 1.1]]) {
        const ch = new THREE.Mesh(chockGeo, chockMat);
        ch.position.set(cx, -1.5, cz);
        hangarGroup.add(ch);
      }

      // Floating hangar dust motes
      const dCount = 110;
      const dPos = new Float32Array(dCount * 3);
      for (let i = 0; i < dCount; i += 1) {
        dPos[i * 3] = (Math.sin(i * 19.3) * 0.5) * 22;
        dPos[i * 3 + 1] = -0.8 + ((i * 37) % 100) * 0.09;
        dPos[i * 3 + 2] = (Math.cos(i * 11.7) * 0.5) * 22;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
      const dMat = new THREE.PointsMaterial({
        color: 0xffe6b8,
        size: 0.09,
        transparent: true,
        opacity: 0.48,
      });
      disposables.push(dGeo, dMat);
      dustPoints = new THREE.Points(dGeo, dMat);
      hangarGroup.add(dustPoints);

      // Rainlit outdoor curtain streaks
      const rCount = 90;
      const rPos = new Float32Array(rCount * 6);
      for (let i = 0; i < rCount; i += 1) {
        const rx = ((i * 47) % 100) * 0.36 - 18;
        const ry = ((i * 29) % 100) * 0.14;
        const rz = -15 - ((i * 13) % 100) * 0.25;
        rPos[i * 6] = rx;
        rPos[i * 6 + 1] = ry;
        rPos[i * 6 + 2] = rz;
        rPos[i * 6 + 3] = rx - 0.15;
        rPos[i * 6 + 4] = ry - 1.3;
        rPos[i * 6 + 5] = rz;
      }
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
      const rMat = new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.38 });
      disposables.push(rGeo, rMat);
      rainLines = new THREE.LineSegments(rGeo, rMat);
      rainLines.visible = false;
      hangarGroup.add(rainLines);

      scene.add(hangarGroup);
    }

    const jet = new ProceduralAircraft(aircraftId, false);
    if (customization) {
      jet.applyCustomization(customization);
    } else {
      jet.setLivery(liveryId);
    }
    if (showPilot) {
      // Frame VY-01 diagonally front-left so nose, smoked canopy & tricolour tail fill center hero stage
      jet.group.rotation.y = -2.28;
      jet.group.position.set(-0.65, 0, -0.45);
    }
    scene.add(jet.group);
    sceneRef.current = scene;
    jetRef.current = jet;
    onFallbackNotice?.(jet.decals.fallbackNotice);

    let pilot: PilotCharacter | null = null;
    if (showPilot) {
      pilot = new PilotCharacter();
      pilot.group.position.set(1.05, -1.62, 4.45);
      pilot.group.scale.setScalar(1.16);
      pilot.group.rotation.y = 0.04;
      scene.add(pilot.group);
      pilotRef.current = pilot;
    }

    const resize = () => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let pinchStart = 0;

    const onDown = (e: PointerEvent) => {
      if (!interactive) return;
      dragging = true;
      orbitRef.current.autoRotate = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      orbitRef.current.yaw -= (e.clientX - lastX) * 0.008;
      orbitRef.current.pitch = THREE.MathUtils.clamp(
        orbitRef.current.pitch + (e.clientY - lastY) * 0.006,
        -0.22,
        1.22,
      );
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (!interactive) return;
      orbitRef.current.dist = THREE.MathUtils.clamp(orbitRef.current.dist + e.deltaY * 0.012, 8.5, 34);
    };
    const onTouchStart = (e: TouchEvent) => {
      if (!interactive || e.touches.length !== 2) return;
      pinchStart = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!interactive || e.touches.length !== 2 || pinchStart <= 0) return;
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      const delta = (pinchStart - d) * 0.04;
      orbitRef.current.dist = THREE.MathUtils.clamp(orbitRef.current.dist + delta, 8.5, 34);
      pinchStart = d;
    };

    const el = renderer.domElement;
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('wheel', onWheel, { passive: true });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });

    let raf = 0;
    let lastNow = performance.now();
    const start = lastNow;
    const compZero = { nose: 0, left: 0, right: 0 };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const t = (now - start) / 1000;

      if (orbitRef.current.autoRotate && !reducedRef.current) {
        orbitRef.current.yaw += 0.18 * dt;
      }
      const { yaw, pitch, dist } = orbitRef.current;
      camera.position.set(
        Math.cos(pitch) * Math.sin(yaw) * dist,
        Math.sin(pitch) * dist + (showPilot ? 0.45 : 0.6),
        Math.cos(pitch) * Math.cos(yaw) * dist,
      );
      camera.lookAt(showPilot ? 0.1 : 0, showPilot ? 0.05 : 0.15, showPilot ? 0.4 : -0.3);

      pilotRef.current?.update(t, reducedRef.current);

      // Hangar lighting mood (Sunrise vs Rainlit vs Studio)
      const mode = lightingRef.current;
      if (mode === 'sunrise') {
        keyLight.color.setHex(0xffb85c);
        keyLight.intensity = 2.9;
        rimLight.color.setHex(0x55e6ff);
        rimLight.intensity = 1.6;
        hemi.color.setHex(0xfde68a);
        hemi.groundColor.setHex(0x162233);
        if (floorMat) floorMat.roughness = 0.24;
        if (rainLines) rainLines.visible = false;
      } else if (mode === 'rainlit') {
        keyLight.color.setHex(0x93c5fd);
        keyLight.intensity = 2.1;
        rimLight.color.setHex(0xffb341);
        rimLight.intensity = 2.2;
        hemi.color.setHex(0x38bdf8);
        hemi.groundColor.setHex(0x091322);
        if (floorMat) floorMat.roughness = 0.10;
        if (rainLines) {
          rainLines.visible = true;
          rainLines.position.y = -((t * 14) % 4);
        }
      } else {
        keyLight.color.setHex(0xf8fafc);
        keyLight.intensity = 2.5;
        rimLight.color.setHex(0x82dcde);
        rimLight.intensity = 1.8;
        hemi.color.setHex(0xcbe8ff);
        hemi.groundColor.setHex(0x1b2636);
        if (floorMat) floorMat.roughness = 0.34;
        if (rainLines) rainLines.visible = false;
      }

      if (dustPoints) {
        dustPoints.rotation.y = t * 0.04;
      }

      jetRef.current?.setCanopyOpen(canopyRef.current);
      jetRef.current?.landingGear.update(dt, gearRef.current, 0, 0, gearRef.current, compZero, false);
      if (jetRef.current) {
        jetRef.current.group.position.y = gearRef.current
          ? -0.18 * (1 - jetRef.current.landingGear.deployFraction)
          : Math.sin(t * 1.4) * 0.14;
      }

      if (animControlsRef.current && jetRef.current) {
        const eng = engineRef.current;
        jetRef.current.updateVisuals(
          t,
          eng ? 0.96 : (showPilot ? 0.0 : 0.14),
          eng,
          Math.sin(t * 1.1) * (showPilot ? 0.18 : 0.35),
          Math.cos(t * 0.9) * (showPilot ? 0.14 : 0.25),
          Math.sin(t * 0.7) * (showPilot ? 0.14 : 0.25),
          1.0,
          false,
          { afterburnerLevel: eng ? 0.85 : 0.0 },
        );
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      jetRef.current?.dispose();
      pilotRef.current?.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      if (el.parentNode === host) host.removeChild(el);
      jetRef.current = null;
      pilotRef.current = null;
      sceneRef.current = null;
    };
  }, [backdropMode, interactive, showPilot]);

  return <div ref={hostRef} className={`relative h-full w-full touch-none ${className}`} />;
};
