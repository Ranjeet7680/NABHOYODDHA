import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

const cache = new Map<string, PbrTextureSet>();

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Weathered concrete/asphalt runway PBR set with threshold stripes, 21 R markings,
 * centerline, yellow edge stripes, and rubber skid marks.
 */
export function getRunwayPbrSet(anisotropy = 8): PbrTextureSet {
  const key = `runway-${anisotropy}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const w = 1024;
  const h = 512;
  const cAlb = document.createElement('canvas');
  cAlb.width = w;
  cAlb.height = h;
  const ctxA = cAlb.getContext('2d')!;

  const cNorm = document.createElement('canvas');
  cNorm.width = w;
  cNorm.height = h;
  const ctxN = cNorm.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = w;
  cRough.height = h;
  const ctxR = cRough.getContext('2d')!;

  // Base weathered concrete/asphalt
  ctxA.fillStyle = '#333942';
  ctxA.fillRect(0, 0, w, h);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, w, h);
  ctxR.fillStyle = 'rgb(205,205,205)';
  ctxR.fillRect(0, 0, w, h);

  // Concrete slab grid + aggregate grain
  for (let i = 0; i < 6500; i += 1) {
    const x = (i * 197) % w;
    const y = (i * 313) % h;
    const v = 42 + (i % 24);
    ctxA.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctxA.fillRect(x, y, 2, 2);
    const rv = 180 + (i % 45);
    ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
    ctxR.fillRect(x, y, 2, 2);
  }

  ctxA.strokeStyle = 'rgba(18, 22, 28, 0.45)';
  ctxA.lineWidth = 1.5;
  ctxN.fillStyle = 'rgb(128,104,255)';
  for (let x = 0; x < w; x += 64) {
    ctxA.beginPath();
    ctxA.moveTo(x, 0);
    ctxA.lineTo(x, h);
    ctxA.stroke();
    ctxN.fillRect(x, 0, 2, h);
  }
  for (let y = 0; y < h; y += 64) {
    ctxA.beginPath();
    ctxA.moveTo(0, y);
    ctxA.lineTo(w, y);
    ctxA.stroke();
    ctxN.fillRect(0, y, w, 2);
  }

  // Yellow shoulder & edge lines
  ctxA.fillStyle = '#eab308';
  ctxA.fillRect(0, 18, w, 7);
  ctxA.fillRect(0, h - 25, w, 7);

  // White side stripes
  ctxA.fillStyle = '#dde4ec';
  ctxA.fillRect(24, 34, w - 48, 8);
  ctxA.fillRect(24, h - 42, w - 48, 8);

  // Threshold piano keys (both ends)
  for (let y = 58; y < h - 58; y += 36) {
    ctxA.fillRect(36, y, 68, 20);
    ctxA.fillRect(w - 104, y, 68, 20);
  }

  // Runway numbers (09 / 21 R)
  ctxA.save();
  ctxA.fillStyle = '#e2e8f0';
  ctxA.font = 'bold 52px Orbitron, sans-serif';
  ctxA.textAlign = 'center';
  ctxA.textBaseline = 'middle';
  ctxA.translate(152, h / 2);
  ctxA.rotate(Math.PI / 2);
  ctxA.fillText('09', 0, 0);
  ctxA.restore();

  ctxA.save();
  ctxA.fillStyle = '#e2e8f0';
  ctxA.font = 'bold 52px Orbitron, sans-serif';
  ctxA.textAlign = 'center';
  ctxA.textBaseline = 'middle';
  ctxA.translate(w - 152, h / 2);
  ctxA.rotate(-Math.PI / 2);
  ctxA.fillText('21 R', 0, 0);
  ctxA.restore();

  // Centerline dashes
  for (let x = 220; x < w - 220; x += 56) {
    ctxA.fillRect(x, h / 2 - 4, 32, 8);
  }

  // Touchdown rubber tire skid marks (darker albedo + lower roughness for wet/rubber sheen)
  for (let s = 0; s < 14; s += 1) {
    const sy = h / 2 - 44 + (s % 7) * 14;
    ctxA.fillStyle = 'rgba(12, 14, 18, 0.42)';
    ctxA.fillRect(195 + (s % 3) * 18, sy, 130, 5);
    ctxA.fillRect(w - 325 - (s % 3) * 18, sy, 130, 5);
    ctxR.fillStyle = 'rgb(110,110,110)';
    ctxR.fillRect(195 + (s % 3) * 18, sy, 130, 5);
    ctxR.fillRect(w - 325 - (s % 3) * 18, sy, 130, 5);
  }

  const set: PbrTextureSet = {
    map: configureTex(cAlb, true, 1, 1, anisotropy),
    normalMap: configureTex(cNorm, false, 1, 1, anisotropy),
    roughnessMap: configureTex(cRough, false, 1, 1, anisotropy),
  };
  cache.set(key, set);
  return set;
}

/**
 * Modern skyscraper & urban building facade PBR atlas (glass, concrete mullions,
 * recessed window frames, and interior illumination emissive map).
 */
export function getCityFacadePbrSet(anisotropy = 8): PbrTextureSet {
  const key = `city-facade-${anisotropy}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 512;
  const cAlb = document.createElement('canvas');
  cAlb.width = size;
  cAlb.height = size;
  const ctxA = cAlb.getContext('2d')!;

  const cNorm = document.createElement('canvas');
  cNorm.width = size;
  cNorm.height = size;
  const ctxN = cNorm.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const ctxR = cRough.getContext('2d')!;

  const cEmis = document.createElement('canvas');
  cEmis.width = size;
  cEmis.height = size;
  const ctxE = cEmis.getContext('2d')!;

  // Concrete structural frame
  ctxA.fillStyle = '#64748b';
  ctxA.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(210,210,210)'; // Matte concrete
  ctxR.fillRect(0, 0, size, size);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 16;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = c * cellW + 5;
      const y = r * cellH + 4;
      const w = cellW - 10;
      const h = cellH - 8;

      // Reflective tinted glass pane
      const glassTone = ((r * 7 + c * 13) % 3);
      ctxA.fillStyle = glassTone === 0 ? '#1e3a52' : glassTone === 1 ? '#244663' : '#172e44';
      ctxA.fillRect(x, y, w, h);

      // Glossy glass roughness
      ctxR.fillStyle = 'rgb(48,48,48)';
      ctxR.fillRect(x, y, w, h);

      // Recessed window bezel normal
      ctxN.fillStyle = 'rgb(128,100,255)';
      ctxN.fillRect(x, y, w, 2);
      ctxN.fillStyle = 'rgb(128,156,255)';
      ctxN.fillRect(x, y + h - 2, w, 2);

      // Warm/cool interior window illumination for night
      const hash = (r * 31 + c * 17) % 11;
      if (hash < 6) {
        ctxE.fillStyle = hash < 4 ? '#ffd27d' : '#bae6fd';
        ctxE.fillRect(x + 2, y + 2, w - 4, h - 4);
      }
    }
  }

  const set: PbrTextureSet = {
    map: configureTex(cAlb, true, 1, 2, anisotropy),
    normalMap: configureTex(cNorm, false, 1, 2, anisotropy),
    roughnessMap: configureTex(cRough, false, 1, 2, anisotropy),
    emissiveMap: configureTex(cEmis, true, 1, 2, anisotropy),
  };
  cache.set(key, set);
  return set;
}

/**
 * Tiled highway asphalt PBR set with lane markings, shoulders, and grain.
 */
export function getRoadAsphaltPbrSet(anisotropy = 8): PbrTextureSet {
  const key = `road-${anisotropy}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const cAlb = document.createElement('canvas');
  cAlb.width = size;
  cAlb.height = size;
  const ctxA = cAlb.getContext('2d')!;

  const cNorm = document.createElement('canvas');
  cNorm.width = size;
  cNorm.height = size;
  const ctxN = cNorm.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const ctxR = cRough.getContext('2d')!;

  ctxA.fillStyle = '#242933';
  ctxA.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(195,195,195)';
  ctxR.fillRect(0, 0, size, size);

  for (let i = 0; i < 2000; i += 1) {
    const x = (i * 73) % size;
    const y = (i * 139) % size;
    const v = 30 + (i % 18);
    ctxA.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctxA.fillRect(x, y, 2, 2);
  }

  // Edge shoulder lines & dashed center line
  ctxA.fillStyle = '#e2e8f0';
  ctxA.fillRect(10, 0, 5, size);
  ctxA.fillRect(size - 15, 0, 5, size);
  ctxA.fillStyle = '#facc15';
  ctxA.fillRect(size / 2 - 3, 16, 6, 96);
  ctxA.fillRect(size / 2 - 3, 144, 6, 96);

  const set: PbrTextureSet = {
    map: configureTex(cAlb, true, 1, 6, anisotropy),
    normalMap: configureTex(cNorm, false, 1, 6, anisotropy),
    roughnessMap: configureTex(cRough, false, 1, 6, anisotropy),
  };
  cache.set(key, set);
  return set;
}

/**
 * Aircraft hull 2K/1K PBR texture set with precision rivets, access hatches,
 * surface scratches, dirt streaks, and exhaust heat discoloration.
 */
export function getAircraftDetailPbrSet(size = 1024, anisotropy = 8): PbrTextureSet {
  const key = `aircraft-${size}-${anisotropy}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const cAlb = document.createElement('canvas');
  cAlb.width = size;
  cAlb.height = size;
  const ctxA = cAlb.getContext('2d')!;

  const cNorm = document.createElement('canvas');
  cNorm.width = size;
  cNorm.height = size;
  const ctxN = cNorm.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const ctxR = cRough.getContext('2d')!;

  const cMet = document.createElement('canvas');
  cMet.width = size;
  cMet.height = size;
  const ctxM = cMet.getContext('2d')!;

  const step = size / 8;

  ctxA.fillStyle = '#cfd8e3';
  ctxA.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(88,88,88)';
  ctxR.fillRect(0, 0, size, size);
  ctxM.fillStyle = 'rgb(190,190,190)';
  ctxM.fillRect(0, 0, size, size);

  // Alternating titanium/aluminum panel tones & roughness
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const idx = ((x / step) * 7 + (y / step) * 13) % 7;
      const tone = 198 + idx * 5;
      ctxA.fillStyle = `rgb(${tone}, ${tone + 5}, ${tone + 11})`;
      ctxA.fillRect(x, y, step, step);
      const rTone = 76 + idx * 8;
      ctxR.fillStyle = `rgb(${rTone}, ${rTone}, ${rTone})`;
      ctxR.fillRect(x, y, step, step);
    }
  }

  // Brushed directional metal micro-grain
  ctxA.strokeStyle = 'rgba(255,255,255,0.12)';
  ctxA.lineWidth = 1;
  for (let y = 0; y < size; y += 4) {
    ctxA.beginPath();
    ctxA.moveTo(0, y);
    ctxA.lineTo(size, y);
    ctxA.stroke();
  }

  // Panel seams + recessed normal grooves
  ctxA.strokeStyle = 'rgba(18, 28, 42, 0.38)';
  ctxA.lineWidth = Math.max(1.5, size / 512);
  for (let p = step; p < size; p += step) {
    ctxA.beginPath();
    ctxA.moveTo(0, p);
    ctxA.lineTo(size, p);
    ctxA.stroke();
    ctxA.beginPath();
    ctxA.moveTo(p, 0);
    ctxA.lineTo(p, size);
    ctxA.stroke();

    ctxN.fillStyle = 'rgb(128,96,255)';
    ctxN.fillRect(0, p, size, 2);
    ctxN.fillStyle = 'rgb(128,158,255)';
    ctxN.fillRect(0, p + 2, size, 2);
    ctxN.fillStyle = 'rgb(96,128,255)';
    ctxN.fillRect(p, 0, 2, size);
    ctxN.fillStyle = 'rgb(158,128,255)';
    ctxN.fillRect(p + 2, 0, 2, size);
  }

  // Precision double-row rivets + normal bumps
  const rivetGap = Math.max(10, size / 64);
  for (let y = step; y < size; y += step) {
    for (let x = 8; x < size; x += rivetGap) {
      ctxA.fillStyle = 'rgba(20, 30, 44, 0.35)';
      ctxA.fillRect(x, y - 6, 2, 2);
      ctxA.fillRect(x, y + 6, 2, 2);
      ctxN.fillStyle = 'rgb(146,146,255)';
      ctxN.fillRect(x, y - 6, 2, 2);
      ctxN.fillRect(x, y + 6, 2, 2);
    }
  }

  // Subtle surface scratches & airflow weathering streaks
  ctxA.strokeStyle = 'rgba(245, 250, 255, 0.22)';
  ctxA.lineWidth = 1;
  for (let s = 0; s < 48; s += 1) {
    const sx = (s * 173) % size;
    const sy = (s * 251) % size;
    ctxA.beginPath();
    ctxA.moveTo(sx, sy);
    ctxA.lineTo(sx + 18 + (s % 25), sy + ((s % 5) - 2));
    ctxA.stroke();
  }

  const set: PbrTextureSet = {
    map: configureTex(cAlb, true, 1, 1, anisotropy),
    normalMap: configureTex(cNorm, false, 1, 1, anisotropy),
    roughnessMap: configureTex(cRough, false, 1, 1, anisotropy),
    metalnessMap: configureTex(cMet, false, 1, 1, anisotropy),
  };
  cache.set(key, set);
  return set;
}
