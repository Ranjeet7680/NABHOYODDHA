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
 * Aircraft hull 2K/1K aerospace PBR texture set with staggered alloy/composite panels,
 * RAM stealth dielectric trim, precision rivets, access hatches, airflow streaks, and titanium heat tint.
 */
export function getAircraftDetailPbrSet(size = 1024, anisotropy = 8): PbrTextureSet {
  const key = `aircraft-v2-${size}-${anisotropy}`;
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
  ctxM.fillStyle = 'rgb(196,196,196)';
  ctxM.fillRect(0, 0, size, size);

  // Staggered aerospace structural skin panels (varied width per bulkhead bay)
  const bayHeights = [step * 0.75, step * 1.25, step, step * 0.85, step * 1.15, step, step * 0.9, step * 1.1];
  let curY = 0;
  for (let row = 0; row < bayHeights.length; row += 1) {
    const bh = bayHeights[row];
    const rowOffset = (row % 2) * (step * 0.5);
    for (let col = -1; col <= 8; col += 1) {
      const bx = col * step + rowOffset;
      const hash = ((row * 17 + col * 31) & 15);
      const isStealthPanel = hash === 3 || hash === 11;
      const tone = isStealthPanel ? 186 : 204 + (hash % 6) * 4;
      ctxA.fillStyle = `rgb(${tone}, ${tone + 5}, ${tone + 11})`;
      ctxA.fillRect(bx, curY, step, bh);

      const rTone = isStealthPanel ? 128 : 66 + (hash % 5) * 9;
      ctxR.fillStyle = `rgb(${rTone}, ${rTone}, ${rTone})`;
      ctxR.fillRect(bx, curY, step, bh);

      const mTone = isStealthPanel ? 132 : 212 - (hash % 4) * 10;
      ctxM.fillStyle = `rgb(${mTone}, ${mTone}, ${mTone})`;
      ctxM.fillRect(bx, curY, step, bh);
    }
    curY += bh;
  }

  // Brushed directional aircraft aluminum grain
  ctxA.strokeStyle = 'rgba(255,255,255,0.11)';
  ctxA.lineWidth = 1;
  for (let y = 0; y < size; y += 3) {
    ctxA.beginPath();
    ctxA.moveTo(0, y);
    ctxA.lineTo(size, y);
    ctxA.stroke();
  }

  // Bulkhead panel seams + bevelled normal grooves
  const seamW = Math.max(1.5, size / 480);
  curY = 0;
  for (let row = 0; row < bayHeights.length; row += 1) {
    const bh = bayHeights[row];
    const rowOffset = (row % 2) * (step * 0.5);
    ctxA.strokeStyle = 'rgba(15, 24, 38, 0.42)';
    ctxA.lineWidth = seamW;
    ctxA.beginPath();
    ctxA.moveTo(0, curY);
    ctxA.lineTo(size, curY);
    ctxA.stroke();

    ctxN.fillStyle = 'rgb(128,88,255)';
    ctxN.fillRect(0, curY, size, 2);
    ctxN.fillStyle = 'rgb(128,166,255)';
    ctxN.fillRect(0, curY + 2, size, 2);

    for (let col = 0; col <= 8; col += 1) {
      const bx = (col * step + rowOffset) % size;
      ctxA.beginPath();
      ctxA.moveTo(bx, curY);
      ctxA.lineTo(bx, curY + bh);
      ctxA.stroke();
      ctxN.fillStyle = 'rgb(92,128,255)';
      ctxN.fillRect(bx, curY, 2, bh);
      ctxN.fillStyle = 'rgb(164,128,255)';
      ctxN.fillRect(bx + 2, curY, 2, bh);
    }
    curY += bh;
  }

  // Avionics inspection hatches & sawtooth RAM dielectric panels
  const hatches = [
    [size * 0.14, size * 0.16, size * 0.09, size * 0.06],
    [size * 0.52, size * 0.40, size * 0.11, size * 0.08],
    [size * 0.28, size * 0.66, size * 0.08, size * 0.06],
    [size * 0.76, size * 0.19, size * 0.08, size * 0.05],
  ];
  for (const [hx, hy, hw, hh] of hatches) {
    ctxA.strokeStyle = 'rgba(20, 32, 48, 0.52)';
    ctxA.lineWidth = seamW * 1.1;
    ctxA.strokeRect(hx, hy, hw, hh);
    ctxN.strokeStyle = 'rgb(92, 128, 240)';
    ctxN.lineWidth = 2.5;
    ctxN.strokeRect(hx, hy, hw, hh);
    // Corner hex fasteners
    ctxA.fillStyle = 'rgba(24, 38, 56, 0.58)';
    ctxA.fillRect(hx + 4, hy + 4, 3, 3);
    ctxA.fillRect(hx + hw - 7, hy + 4, 3, 3);
    ctxA.fillRect(hx + 4, hy + hh - 7, 3, 3);
    ctxA.fillRect(hx + hw - 7, hy + hh - 7, 3, 3);
  }

  // Precision double-row micro-rivets along horizontal bulkheads
  const rivetGap = Math.max(9, size / 72);
  curY = 0;
  for (let row = 0; row < bayHeights.length; row += 1) {
    for (let x = 6; x < size; x += rivetGap) {
      ctxA.fillStyle = 'rgba(18, 28, 42, 0.36)';
      ctxA.fillRect(x, curY - 5, 2, 2);
      ctxA.fillRect(x, curY + 5, 2, 2);
      ctxN.fillStyle = 'rgb(148,148,255)';
      ctxN.fillRect(x, curY - 5, 2, 2);
      ctxN.fillRect(x, curY + 5, 2, 2);
    }
    curY += bayHeights[row];
  }

  // Subtle airflow grime streaks + aviation warning stencils
  for (let s = 0; s < 56; s += 1) {
    const sx = (s * 173) % size;
    const sy = (s * 251) % size;
    ctxA.strokeStyle = s % 3 === 0 ? 'rgba(30, 40, 52, 0.14)' : 'rgba(245, 250, 255, 0.22)';
    ctxA.lineWidth = s % 3 === 0 ? 2 : 1;
    ctxA.beginPath();
    ctxA.moveTo(sx, sy);
    ctxA.lineTo(sx + 22 + (s % 28), sy + ((s % 5) - 2));
    ctxA.stroke();
  }
  ctxA.fillStyle = 'rgba(220, 92, 28, 0.56)';
  ctxA.fillRect(size * 0.18, size * 0.24, 28, 5);
  ctxA.fillRect(size * 0.68, size * 0.57, 28, 5);

  const set: PbrTextureSet = {
    map: configureTex(cAlb, true, 1, 1, anisotropy),
    normalMap: configureTex(cNorm, false, 1, 1, anisotropy),
    roughnessMap: configureTex(cRough, false, 1, 1, anisotropy),
    metalnessMap: configureTex(cMet, false, 1, 1, anisotropy),
  };
  cache.set(key, set);
  return set;
}

let activePbrTier: '1k' | '2k' | '4k' = '2k';

export function setPbrTextureTier(tier: '1k' | '2k' | '4k'): void {
  activePbrTier = tier;
}

export function getPbrTextureTier(): '1k' | '2k' | '4k' {
  return activePbrTier;
}

/**
 * High-frequency earth/grass/rock strata normal + roughness detail for terrain & chunks.
 */
export function getTerrainDetailPbrSet(anisotropy = 8): PbrTextureSet {
  const key = `terrain-detail-${anisotropy}-${activePbrTier}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = activePbrTier === '4k' ? 1024 : activePbrTier === '2k' ? 512 : 256;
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

  ctxA.fillStyle = '#dde6d6';
  ctxA.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(214,214,214)';
  ctxR.fillRect(0, 0, size, size);

  // Grass blade flecks + mineral micro-grain
  const grainCount = activePbrTier === '4k' ? 14000 : 8500;
  for (let i = 0; i < grainCount; i += 1) {
    const x = (i * 199) % size;
    const y = (i * 317) % size;
    const w = 2 + (i % 4);
    const h = 2 + ((i >> 2) % 6);
    const tone = 206 + ((i * 13) % 44) - 22;
    const isBlade = i % 3 === 0;
    ctxA.fillStyle = isBlade
      ? `rgb(${tone - 14}, ${tone + 10}, ${tone - 18})`
      : `rgb(${tone}, ${tone + (i % 3)}, ${tone - (i % 4)})`;
    ctxA.fillRect(x, y, isBlade ? 2 : w, isBlade ? 5 : h);

    const nx = 104 + ((i * 29) % 48);
    const ny = 104 + ((i * 43) % 48);
    ctxN.fillStyle = `rgb(${nx}, ${ny}, 244)`;
    ctxN.fillRect(x, y, w, h);

    const rv = 172 + (i % 66);
    ctxR.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
    ctxR.fillRect(x, y, w, h);
  }

  // Sedimentary fracture seams
  ctxA.strokeStyle = 'rgba(42, 48, 40, 0.16)';
  ctxN.strokeStyle = 'rgb(96, 108, 238)';
  ctxA.lineWidth = 1.4;
  ctxN.lineWidth = 2;
  for (let s = 0; s < 36; s += 1) {
    const y0 = (s * 41) % size;
    ctxA.beginPath();
    ctxA.moveTo(0, y0);
    ctxA.lineTo(size, (y0 + 18) % size);
    ctxA.stroke();
    ctxN.beginPath();
    ctxN.moveTo(0, y0);
    ctxN.lineTo(size, (y0 + 18) % size);
    ctxN.stroke();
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
 * Foliage canopy needle/leaf micro-detail PBR set so instanced trees show organic texture & depth.
 */
export function getFoliagePbrSet(anisotropy = 4): PbrTextureSet {
  const key = `foliage-${anisotropy}`;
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

  ctxA.fillStyle = '#cfdcc8';
  ctxA.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(214,214,214)';
  ctxR.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i += 1) {
    const x = (i * 89) % size;
    const y = (i * 157) % size;
    const dark = i % 3 === 0;
    ctxA.fillStyle = dark ? 'rgba(34, 62, 28, 0.34)' : 'rgba(230, 245, 215, 0.28)';
    ctxA.fillRect(x, y, 4 + (i % 5), 2 + (i % 4));
    ctxN.fillStyle = dark ? 'rgb(98,110,235)' : 'rgb(154,146,245)';
    ctxN.fillRect(x, y, 3, 3);
    ctxR.fillStyle = dark ? 'rgb(232,232,232)' : 'rgb(185,185,185)';
    ctxR.fillRect(x, y, 4, 4);
  }

  const set: PbrTextureSet = {
    map: configureTex(cAlb, true, 2, 2, anisotropy),
    normalMap: configureTex(cNorm, false, 2, 2, anisotropy),
    roughnessMap: configureTex(cRough, false, 2, 2, anisotropy),
  };
  cache.set(key, set);
  return set;
}

/**
 * Granite & volcanic basalt rock boulder PBR set with sedimentary strata & fracture normals.
 */
export function getRockPbrSet(anisotropy = 4): PbrTextureSet {
  const key = `rock-${anisotropy}`;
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

  ctxA.fillStyle = '#bcbec2';
  ctxA.fillRect(0, 0, size, size);
  ctxN.fillStyle = 'rgb(128,128,255)';
  ctxN.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(225,225,225)';
  ctxR.fillRect(0, 0, size, size);

  for (let i = 0; i < 2600; i += 1) {
    const x = (i * 97) % size;
    const y = (i * 173) % size;
    const shade = 148 + (i % 68);
    ctxA.fillStyle = `rgb(${shade + 4}, ${shade}, ${shade - 4})`;
    ctxA.fillRect(x, y, 5 + (i % 6), 2 + (i % 3));
    ctxN.fillStyle = `rgb(${102 + (i % 52)}, ${98 + ((i * 7) % 58)}, 236)`;
    ctxN.fillRect(x, y, 4, 2);
  }

  // Deep cliff cracks
  ctxA.strokeStyle = 'rgba(28, 30, 34, 0.46)';
  ctxN.strokeStyle = 'rgb(76, 92, 224)';
  ctxA.lineWidth = 2;
  ctxN.lineWidth = 2.5;
  for (let c = 0; c < 18; c += 1) {
    const y0 = (c * 37) % size;
    ctxA.beginPath();
    ctxA.moveTo(0, y0);
    ctxA.lineTo(size * 0.5, (y0 + 14) % size);
    ctxA.lineTo(size, (y0 - 10 + size) % size);
    ctxA.stroke();
    ctxN.beginPath();
    ctxN.moveTo(0, y0);
    ctxN.lineTo(size * 0.5, (y0 + 14) % size);
    ctxN.lineTo(size, (y0 - 10 + size) % size);
    ctxN.stroke();
  }

  const set: PbrTextureSet = {
    map: configureTex(cAlb, true, 2, 2, anisotropy),
    normalMap: configureTex(cNorm, false, 2, 2, anisotropy),
    roughnessMap: configureTex(cRough, false, 2, 2, anisotropy),
  };
  cache.set(key, set);
  return set;
}
