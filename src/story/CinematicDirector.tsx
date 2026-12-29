import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { ProceduralAircraft } from '../game/aircraft/AircraftBuilder';
import { createDefaultCustomizationConfig } from '../game/customization/AircraftPresets';
import { LiveryManager } from '../game/customization/LiveryManager';
import { DialogueManager } from './DialogueManager';
import type { StoryLangId } from './types';

export type CinematicId = 'opening-60s' | 'rajamudra-8s' | 'secret-ending';

interface CinematicDirectorProps {
  cinematicId: CinematicId;
  lang: StoryLangId;
  reducedFlashing?: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

const DURATIONS: Record<CinematicId, number> = {
  'opening-60s': 60,
  'rajamudra-8s': 8,
  'secret-ending': 14,
};

export const CinematicDirector: React.FC<CinematicDirectorProps> = ({
  cinematicId,
  lang,
  reducedFlashing = false,
  onComplete,
  onSkip,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const dialogueRef = useRef<DialogueManager | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const timeRef = useRef(0);
  const spokenRef = useRef(new Set<string>());
  const doneRef = useRef(false);

  const duration = DURATIONS[cinematicId];

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const handleReplay = () => {
    timeRef.current = 0;
    spokenRef.current.clear();
    doneRef.current = false;
    setElapsed(0);
    setPaused(false);
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    dialogueRef.current = new DialogueManager();

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(cinematicId === 'rajamudra-8s' ? 0x0c1a33 : 0x050914);
    scene.fog = new THREE.FogExp2(cinematicId === 'rajamudra-8s' ? 0x1c3154 : 0x070e1c, 0.008);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(52, 1, 0.4, 600);
    const hemi = new THREE.HemisphereLight(0xfef08a, 0x091428, 1.3);
    const sunLight = new THREE.DirectionalLight(0xffb84d, 3.2);
    sunLight.position.set(22, 18, -32);
    const lightning = new THREE.PointLight(0x93c5fd, 0, 180);
    scene.add(hemi, sunLight, lightning);

    // Aircraft Selection by Cinematic
    const isSecret = cinematicId === 'secret-ending';
    const jet = new ProceduralAircraft(isSecret ? 'vajra-interceptor' : 'garuda-gold', false);
    const cfg = createDefaultCustomizationConfig(
      jet.spec.id,
      jet.spec.name,
      isSecret ? 'crimson-thunder' : 'golden-garuda',
      isSecret ? 'VAJRA' : 'GARUDA-01',
    );
    const appliedCfg = LiveryManager.applySkinPreset(cfg, isSecret ? 'crimson-thunder' : 'golden-garuda');
    jet.applyCustomization(appliedCfg);
    scene.add(jet.group);

    // Volumetric cloud puffs + mountain peaks + sun disc
    const disposables: Array<{ dispose: () => void }> = [];
    const cloudGeo = new THREE.IcosahedronGeometry(7, 1);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: cinematicId === 'rajamudra-8s' ? 0xfed7aa : 0x334155,
      roughness: 0.92,
      transparent: true,
      opacity: 0.72,
    });
    const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, 48);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 48; i += 1) {
      dummy.position.set(((i * 37) % 160) - 80, ((i * 23) % 36) - 18, -10 - (i % 12) * 18);
      dummy.scale.set(1.6 + (i % 3) * 0.6, 0.7, 1.4);
      dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
    scene.add(clouds);
    disposables.push(cloudGeo, cloudMat);

    // Golden particles + central glowing Turquoise Diamond Rajamudra Emblem
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i += 1) {
      pPos[i * 3] = Math.sin(i * 19.3) * 24;
      pPos[i * 3 + 1] = Math.cos(i * 7.1) * 12;
      pPos[i * 3 + 2] = ((i * 13) % 80) - 55;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xffd166, size: 0.24, transparent: true, opacity: 0.75 });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);
    disposables.push(pGeo, pMat);

    const sunGeo = new THREE.CircleGeometry(14, 32);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffc864, transparent: true, opacity: 0.9 });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.position.set(18, 12, -160);
    scene.add(sunMesh);
    disposables.push(sunGeo, sunMat);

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

    let raf = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current) {
        timeRef.current = Math.min(duration, timeRef.current + rawDt);
        setElapsed(timeRef.current);
      }
      const t = timeRef.current;

      // Timeline choreography
      if (cinematicId === 'rajamudra-8s') {
        const flyFwd = t < 2 ? -24 + t * 12 : (t - 2) * 2.5;
        jet.group.position.set(t > 4 ? Math.sin((t - 4) * 1.4) * 2.4 : 0, Math.sin(t * 1.2) * 0.6, flyFwd > 0 ? 0 : flyFwd);
        jet.group.rotation.set(
          t < 2 ? -0.1 : 0.08,
          t > 4 && t < 6 ? -0.45 : 0.28,
          t > 4 && t < 6 ? -0.58 : -0.22,
        );
        const orbitAngle = t < 2 ? 0.15 : t < 4 ? (t - 2) * 1.2 : 0.45;
        camera.position.set(
          Math.sin(orbitAngle) * 15.5,
          t < 4 ? 3.5 + t * 0.8 : 4.2,
          Math.cos(orbitAngle) * 15.5,
        );
        camera.lookAt(0, 0.2, 0);
        jet.updateVisuals(t, 0.95, t >= 2 && t < 6, Math.sin(t) * 0.3, 0.1, 0, 2.2, true, {
          afterburnerLevel: t >= 2 ? 0.95 : 0.25,
        });
      } else if (cinematicId === 'opening-60s') {
        const phase = t < 28 ? 'storm' : 'hangar';
        sunMesh.visible = phase === 'hangar';
        cloudMat.color.setHex(phase === 'storm' ? 0x1e293b : 0xfed7aa);
        if (phase === 'storm' && !reducedFlashing && Math.sin(t * 7.3) > 0.94) {
          lightning.intensity = 18;
        } else {
          lightning.intensity *= 0.82;
        }
        jet.group.position.set(Math.sin(t * 0.5) * 2.2, Math.cos(t * 0.4) * 0.8, 0);
        jet.group.rotation.set(0.05, phase === 'storm' ? 0.3 : -0.5, Math.sin(t * 0.7) * 0.25);
        camera.position.set(Math.sin(t * 0.22) * 16, 3.8 + Math.sin(t * 0.3) * 1.2, Math.cos(t * 0.22) * 16);
        camera.lookAt(jet.group.position);
        jet.landingGear.update(rawDt, phase === 'hangar', 0, 0, phase === 'hangar', { nose: 0, left: 0, right: 0 });
        jet.updateVisuals(t, phase === 'storm' ? 0.9 : 0.35, phase === 'storm', 0.2, 0.1, 0, 1.5, phase === 'storm');

        // Subtitles & radio cues at key beats
        const triggerLine = (key: string) => {
          if (spokenRef.current.has(key)) return;
          spokenRef.current.add(key);
          const entry = DialogueManager.getEntry(key);
          dialogueRef.current?.playRadioSquelch(true, 0.65);
          dialogueRef.current?.speakNonBlocking(DialogueManager.getLocalizedText(entry, lang), lang, 0.7);
        };
        if (t >= 9 && t < 11) triggerLine('open_01');
        if (t >= 18 && t < 20) triggerLine('open_02');
        if (t >= 41 && t < 43) triggerLine('open_03');
      } else {
        // Secret ending: VAJRA black & crimson silhouette emerging
        jet.group.position.set(0, 0, 0);
        jet.group.rotation.set(0.04, t * 0.25, 0);
        camera.position.set(Math.sin(t * 0.3) * 15, 2.8, Math.cos(t * 0.3) * 15);
        camera.lookAt(0, 0.2, 0);
        jet.updateVisuals(t, 0.7, false, 0, 0, 0, 1, false, { afterburnerLevel: 0.4 });
        if (t >= 4 && !spokenRef.current.has('secret_01')) {
          spokenRef.current.add('secret_01');
          const e = DialogueManager.getEntry('secret_01');
          dialogueRef.current?.playRadioSquelch(true, 0.75);
          dialogueRef.current?.speakNonBlocking(DialogueManager.getLocalizedText(e, lang), lang, 0.75);
        }
      }

      particles.rotation.y = t * 0.08;
      clouds.position.z = (t * 8) % 30;
      renderer.render(scene, camera);

      if (t >= duration && !doneRef.current) {
        doneRef.current = true;
        onComplete();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dialogueRef.current?.dispose();
      jet.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [cinematicId, duration, lang, reducedFlashing, onComplete]);

  // Overlay Title & Subtitle copy synchronized to cinematic beat
  let bannerTitle = '';
  let bannerSub = '';
  let subtitleLine = '';

  if (cinematicId === 'opening-60s') {
    if (elapsed < 8) {
      bannerTitle = 'PROJECT GARUDA';
      bannerSub = 'HIMALAYAN SECTOR · 2047';
    } else if (elapsed < 18) {
      subtitleLine = DialogueManager.getLocalizedText(DialogueManager.getEntry('open_01'), lang);
    } else if (elapsed < 28) {
      subtitleLine = DialogueManager.getLocalizedText(DialogueManager.getEntry('open_02'), lang);
    } else if (elapsed < 38) {
      bannerTitle = '12 YEARS LATER';
      bannerSub = 'VAYU FIELD · 04:17 AM';
    } else if (elapsed < 48) {
      subtitleLine = DialogueManager.getLocalizedText(DialogueManager.getEntry('open_03'), lang);
    } else {
      bannerTitle = 'NABHOYODDHA';
      bannerSub = 'SEASON 01 — RISE OF GARUDA';
    }
  } else if (cinematicId === 'rajamudra-8s') {
    if (elapsed >= 5.6) {
      bannerTitle = 'RAJAMUDRA · SEASON 01';
      bannerSub = 'NABHOYODDHA — RISE OF GARUDA';
    }
  } else {
    if (elapsed < 8) {
      subtitleLine = DialogueManager.getLocalizedText(DialogueManager.getEntry('secret_01'), lang);
    } else {
      bannerTitle = 'SEASON 02 — VAJRA';
      bannerSub = 'THE AWAKENING · COMING SOON';
    }
  }

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-amber-400/30 bg-[#040810]">
      <div ref={hostRef} className="h-full w-full" />

      {/* Cinematic Letterbox Bars */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-black/75" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-black/80" />

      {/* Title Overlay */}
      {bannerTitle && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <div className="font-heading text-3xl sm:text-5xl font-black tracking-[0.22em] text-amber-300 drop-shadow-[0_4px_24px_rgba(255,179,65,0.65)]">
            {bannerTitle}
          </div>
          <div className="mt-2 text-xs sm:text-sm font-bold tracking-[0.35em] text-cyan-200 uppercase">
            {bannerSub}
          </div>
        </div>
      )}

      {/* Synchronized Subtitle Strip */}
      {subtitleLine && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center px-4">
          <div className="max-w-2xl rounded-xl border border-cyan-400/30 bg-[#071321]/88 px-5 py-3 text-center text-sm sm:text-base font-semibold text-white backdrop-blur-md">
            “{subtitleLine}”
          </div>
        </div>
      )}

      {/* Transport Controls */}
      <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="flex items-center gap-1 rounded-lg border border-white/20 bg-slate-950/80 px-2.5 py-1 font-bold text-white"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={handleReplay}
            className="flex items-center gap-1 rounded-lg border border-white/20 bg-slate-950/80 px-2.5 py-1 font-bold text-cyan-200"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Replay
          </button>
          <span className="font-mono text-slate-300">
            {elapsed.toFixed(1)}s / {duration}s
          </span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1 font-bold text-amber-200"
        >
          <SkipForward className="h-3.5 w-3.5" /> Skip
        </button>
      </div>
    </div>
  );
};
