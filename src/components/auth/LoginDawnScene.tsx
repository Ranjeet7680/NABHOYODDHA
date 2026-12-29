import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ProceduralAircraft } from '../../game/aircraft/AircraftBuilder';

interface LoginDawnSceneProps {
  reducedMotion: boolean;
}

/**
 * Full-screen real-time 3D dawn flight backdrop for the Login screen:
 * VY-01 banking gently above layered Himalayan coastline, shimmering dawn sea,
 * drifting soft volumetric cloud puffs, and HUD target lock diamond.
 */
export const LoginDawnScene: React.FC<LoginDawnSceneProps> = ({ reducedMotion }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const reducedRef = useRef(reducedMotion);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: true });
    } catch {
      return;
    }

    const w = Math.max(320, host.clientWidth || window.innerWidth);
    const h = Math.max(240, host.clientHeight || window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x1f3654, 0.0022);

    const camera = new THREE.PerspectiveCamera(46, w / h, 0.4, 900);
    camera.position.set(-4.5, 2.8, 17.5);
    camera.lookAt(2.2, 0.5, -18);

    // Warm golden dawn reflection env map
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 128;
    envCanvas.height = 64;
    const ectx = envCanvas.getContext('2d');
    if (ectx) {
      const g = ectx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0.0, '#102850');
      g.addColorStop(0.42, '#5a94cc');
      g.addColorStop(0.52, '#ffbe6b');
      g.addColorStop(0.66, '#23425c');
      g.addColorStop(1.0, '#07111f');
      ectx.fillStyle = g;
      ectx.fillRect(0, 0, 128, 64);
    }
    const envTex = new THREE.CanvasTexture(envCanvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    scene.environment = envTex;

    const hemi = new THREE.HemisphereLight(0xffdba8, 0x162b46, 1.25);
    const sun = new THREE.DirectionalLight(0xffcb78, 3.1);
    sun.position.set(60, 26, -120);
    const rim = new THREE.DirectionalLight(0x55e6ff, 1.1);
    rim.position.set(-40, 18, 40);
    scene.add(hemi, sun, rim);

    // Dawn atmospheric dome shader
    const skyGeo = new THREE.SphereGeometry(520, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.42, 0.16, -0.88).normalize() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 zenith = vec3(0.05, 0.14, 0.30);
          vec3 mid = vec3(0.24, 0.42, 0.64);
          vec3 horiz = vec3(0.96, 0.63, 0.34);
          vec3 base = vec3(0.04, 0.08, 0.15);
          vec3 col = mix(horiz, mid, smoothstep(0.49, 0.66, h));
          col = mix(col, zenith, smoothstep(0.65, 0.92, h));
          col = mix(base, col, smoothstep(0.41, 0.50, h));
          float mu = max(dot(normalize(vDir), uSunDir), 0.0);
          col += vec3(1.0, 0.72, 0.36) * (pow(mu, 14.0) * 0.65 + pow(mu, 4.0) * 0.25);
          col += vec3(1.25, 1.05, 0.8) * smoothstep(0.996, 0.999, mu);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Coastal mountains + ocean shimmer plane below
    const oceanGeo = new THREE.PlaneGeometry(700, 700, 48, 48);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.42, 0.16, -0.88).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
        }
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float dist = length(cameraPosition - vWorldPos);
          float fade = 1.0 - smoothstep(45.0, 260.0, dist);
          float n1 = noise(vWorldPos.xz * 0.12 + vec2(uTime * 0.18, uTime * 0.25));
          float n2 = noise(vWorldPos.xz * 0.36 - vec2(uTime * 0.28, -uTime * 0.14));
          vec3 N = normalize(vec3((n1 - 0.5) * 0.18 * fade, 1.0, (n2 - 0.5) * 0.18 * fade));
          float fres = 0.04 + 0.92 * pow(1.0 - max(0.001, dot(N, V)), 4.0);
          vec3 H = normalize(V + uSunDir);
          float spec = pow(max(0.0, dot(N, H)), 140.0) * 1.45;
          vec3 deep = vec3(0.03, 0.12, 0.22);
          vec3 skyRef = vec3(0.62, 0.52, 0.48);
          vec3 col = mix(deep, skyRef, fres * 0.72) + vec3(1.0, 0.78, 0.44) * spec;
          float fog = smoothstep(140.0, 420.0, dist);
          col = mix(col, vec3(0.68, 0.50, 0.42), fog);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(20, -44, -180);
    scene.add(oceanMesh);

    // Sculpted Himalayan coastal ridge silhouettes
    const mtnGeo = new THREE.PlaneGeometry(540, 420, 84, 84);
    mtnGeo.rotateX(-Math.PI / 2);
    const mp = mtnGeo.attributes.position;
    const mc = new Float32Array(mp.count * 3);
    for (let i = 0; i < mp.count; i += 1) {
      const x = mp.getX(i);
      const z = mp.getZ(i);
      const nA = Math.sin(x * 0.025 + z * 0.014) * Math.cos(z * 0.022 - x * 0.011);
      const nB = Math.sin(x * 0.068 - z * 0.05) * 0.4;
      const ridge = Math.max(0, 1 - Math.abs(nA)) * 42 + nB * 12;
      const coastMask = Math.max(0, Math.min(1, (-z + 40) / 160));
      const sideRidge = Math.max(0, Math.min(1, (Math.abs(x - 18) - 24) / 70));
      const y = -45 + ridge * (0.28 + 0.72 * sideRidge) * (0.45 + 0.55 * coastMask);
      mp.setY(i, y);
      const snow = Math.max(0, Math.min(1, (y + 12) / 18));
      mc[i * 3] = 0.08 + snow * 0.74;
      mc[i * 3 + 1] = 0.14 + snow * 0.70;
      mc[i * 3 + 2] = 0.16 + snow * 0.76;
    }
    mtnGeo.setAttribute('color', new THREE.BufferAttribute(mc, 3));
    mtnGeo.computeVertexNormals();
    const mtnMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 });
    const mtnMesh = new THREE.Mesh(mtnGeo, mtnMat);
    mtnMesh.position.set(16, 0, -210);
    scene.add(mtnMesh);

    // Soft glowing volumetric-style dawn clouds
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = 128;
    cloudCanvas.height = 128;
    const cctx = cloudCanvas.getContext('2d');
    if (cctx) {
      const g = cctx.createRadialGradient(64, 64, 10, 64, 64, 60);
      g.addColorStop(0, 'rgba(255, 224, 178, 0.85)');
      g.addColorStop(0.55, 'rgba(182, 198, 224, 0.34)');
      g.addColorStop(1, 'rgba(40, 60, 96, 0)');
      cctx.fillStyle = g;
      cctx.fillRect(0, 0, 128, 128);
    }
    const cloudTex = new THREE.CanvasTexture(cloudCanvas);
    cloudTex.colorSpace = THREE.SRGBColorSpace;
    const clouds: THREE.Sprite[] = [];
    const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.56, depthWrite: false });
    for (let i = 0; i < 24; i += 1) {
      const sp = new THREE.Sprite(cloudMat);
      sp.position.set(-130 + i * 14 + Math.sin(i * 2.1) * 18, -14 + Math.cos(i * 1.4) * 12, -110 - (i % 5) * 32);
      const s = 34 + (i % 4) * 14;
      sp.scale.set(s * 2.1, s * 0.72, 1);
      clouds.push(sp);
      scene.add(sp);
    }

    // Centerpiece VY-01 aircraft shifted toward the right half of desktop frame
    const jet = new ProceduralAircraft('vayu-mk1', false);
    jet.setLivery('indian-tricolour');
    jet.group.position.set(2.4, -0.35, -1.5);
    jet.group.rotation.set(0.05, -0.18, -0.06);
    scene.add(jet.group);

    let raf = 0;
    let simT = 0;
    let prev = performance.now();

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      if (!reducedRef.current) simT += rawDt;

      const isNarrow = (host.clientWidth || window.innerWidth) < 1024;
      jet.group.position.set(
        isNarrow ? 0 : 3.2 + Math.sin(simT * 0.55) * 0.45,
        (isNarrow ? 1.6 : -0.25) + Math.cos(simT * 0.7) * 0.25,
        isNarrow ? -6.0 : -1.2,
      );
      jet.group.rotation.set(
        0.04 + Math.sin(simT * 0.6) * 0.03,
        isNarrow ? -0.08 : -0.18,
        Math.sin(simT * 0.45) * 0.09 - 0.05,
      );

      camera.position.set(
        (isNarrow ? 0 : -1.5) + Math.sin(simT * 0.25) * 0.35,
        isNarrow ? 2.4 : 2.1 + Math.cos(simT * 0.3) * 0.15,
        isNarrow ? 15.0 : 14.5,
      );
      camera.lookAt(isNarrow ? 0 : 1.5, 0.2, -16);

      oceanMat.uniforms.uTime.value = simT;
      for (let i = 0; i < clouds.length; i += 1) {
        const sp = clouds[i];
        sp.position.x = (((-140 + i * 14 + simT * 1.8 + 180) % 360) - 180);
      }

      jet.landingGear.update(rawDt, false, 180, 0, false, { nose: 0, left: 0, right: 0 });
      jet.updateVisuals(simT, 0.78, false, Math.sin(simT * 0.45) * 0.18, 0.05, 0, 1.0, false, {
        afterburnerLevel: 0.28,
        heatDistortion: !reducedRef.current,
      });

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onResize = () => {
      if (!host) return;
      const rw = Math.max(320, host.clientWidth);
      const rh = Math.max(240, host.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      jet.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      oceanGeo.dispose();
      oceanMat.dispose();
      mtnGeo.dispose();
      mtnMat.dispose();
      cloudTex.dispose();
      cloudMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="pointer-events-none fixed inset-0 z-0" aria-hidden="true" />;
};
