import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { LiveryId } from '../../types/game';
import { VayuJet } from '../../world/VayuJet';

interface JetPreviewCanvasProps {
  liveryId: LiveryId;
  interactive?: boolean;
  cameraDistance?: number;
  resetSignal?: number;
  animateControls?: boolean;
  backdropMode?: 'hangar' | 'sky';
  className?: string;
}

export const JetPreviewCanvas: React.FC<JetPreviewCanvasProps> = ({
  liveryId,
  interactive = true,
  cameraDistance = 17.5,
  resetSignal = 0,
  animateControls = true,
  backdropMode = 'hangar',
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const jetRef = useRef<VayuJet | null>(null);
  const orbitRef = useRef({ yaw: 0.65, pitch: 0.22, dist: cameraDistance, autoRotate: true });

  useEffect(() => {
    jetRef.current?.setLivery(liveryId);
  }, [liveryId]);

  useEffect(() => {
    orbitRef.current = { yaw: 0.65, pitch: 0.22, dist: cameraDistance, autoRotate: true };
  }, [resetSignal, cameraDistance]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 1.0;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 250);

    const hemi = new THREE.HemisphereLight(0x82dcde, 0x071321, 1.35);
    const keyLight = new THREE.DirectionalLight(0xffb341, 2.5);
    keyLight.position.set(12, 16, 10);
    keyLight.castShadow = true;
    const rimLight = new THREE.DirectionalLight(0x82dcde, 1.5);
    rimLight.position.set(-14, 6, -12);
    scene.add(hemi, keyLight, rimLight);

    // Hangar floor deck with glowing cyan perimeter ring
    let floorMesh: THREE.Mesh | null = null;
    let ringMesh: THREE.Mesh | null = null;
    if (backdropMode === 'hangar') {
      floorMesh = new THREE.Mesh(
        new THREE.CircleGeometry(14, 48),
        new THREE.MeshStandardMaterial({ color: 0x0a1626, metalness: 0.72, roughness: 0.26 }),
      );
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = -2.2;
      floorMesh.receiveShadow = true;
      ringMesh = new THREE.Mesh(
        new THREE.RingGeometry(10.6, 11.0, 64),
        new THREE.MeshBasicMaterial({ color: 0x82dcde, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
      );
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = -2.18;
      scene.add(floorMesh, ringMesh);
    }

    const jet = new VayuJet(false);
    jet.setLivery(liveryId);
    scene.add(jet.group);
    jetRef.current = jet;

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
      orbitRef.current.pitch = THREE.MathUtils.clamp(orbitRef.current.pitch + (e.clientY - lastY) * 0.006, -0.35, 1.15);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (!interactive) return;
      orbitRef.current.dist = THREE.MathUtils.clamp(orbitRef.current.dist + e.deltaY * 0.012, 9.5, 32);
    };

    const el = renderer.domElement;
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('wheel', onWheel, { passive: true });

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      if (orbitRef.current.autoRotate) {
        orbitRef.current.yaw += 0.0035;
      }
      const { yaw, pitch, dist } = orbitRef.current;
      camera.position.set(
        Math.cos(pitch) * Math.sin(yaw) * dist,
        Math.sin(pitch) * dist + 0.5,
        Math.cos(pitch) * Math.cos(yaw) * dist,
      );
      camera.lookAt(0, 0, -0.6);

      if (animateControls) {
        jet.group.position.y = Math.sin(t * 1.4) * 0.14;
        jet.updateVisuals(t, 0.45, false, Math.sin(t * 1.2) * 0.45, Math.cos(t * 0.9) * 0.35, Math.sin(t * 0.7) * 0.35, 1.0, false);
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
      jet.dispose();
      floorMesh?.geometry.dispose();
      (floorMesh?.material as THREE.Material | undefined)?.dispose();
      ringMesh?.geometry.dispose();
      (ringMesh?.material as THREE.Material | undefined)?.dispose();
      renderer.dispose();
      if (el.parentNode === host) host.removeChild(el);
      jetRef.current = null;
    };
  }, [animateControls, backdropMode, interactive]);

  return <div ref={hostRef} className={`relative h-full w-full touch-none ${className}`} />;
};
