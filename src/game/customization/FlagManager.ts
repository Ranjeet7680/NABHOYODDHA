import * as THREE from 'three';
import { COUNTRY_BY_CODE, getCountryFlagUrl } from './CountryRegistry';
import type { FlagVariantId } from './types';

interface CachedFlagEntry {
  img: HTMLImageElement;
  loaded: boolean;
  waiters: Array<() => void>;
}

const imageCache = new Map<string, CachedFlagEntry>();

function loadFlagImage(code: string): CachedFlagEntry {
  const key = code.toLowerCase();
  const existing = imageCache.get(key);
  if (existing) return existing;

  const img = new Image();
  const entry: CachedFlagEntry = { img, loaded: false, waiters: [] };
  imageCache.set(key, entry);

  img.onload = () => {
    entry.loaded = true;
    const list = entry.waiters.splice(0, entry.waiters.length);
    for (const cb of list) cb();
  };
  img.onerror = () => {
    // Keep non-throwing fallback if SVG unavailable
    entry.waiters.length = 0;
  };
  img.src = getCountryFlagUrl(key);
  return entry;
}

/**
 * Renders an official SVG flag into a transparent CanvasTexture while preserving
 * non-rectangular silhouettes (e.g. Nepal) and supporting low-visibility variants.
 */
export class FlagManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  private activeRenderKey = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 384;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
  }

  updateFlagTexture(params: {
    countryCode: string;
    variant: FlagVariantId;
    border: boolean;
    flipped?: boolean;
    showCountryName?: boolean;
    showCountryCode?: boolean;
    onReady?: () => void;
  }): void {
    const code = (params.countryCode || '').toUpperCase();
    const key = `${code}|${params.variant}|${params.border}|${Boolean(params.flipped)}|${Boolean(params.showCountryName)}|${Boolean(params.showCountryCode)}`;
    if (key === this.activeRenderKey) return;
    this.activeRenderKey = key;

    const { canvas, ctx } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!code) {
      this.texture.needsUpdate = true;
      return;
    }

    const country = COUNTRY_BY_CODE[code];
    const ratio = country?.aspectRatio ?? 4 / 3;
    const entry = loadFlagImage(code);

    const drawLoaded = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const pad = 28;
      const maxW = canvas.width - pad * 2;
      const maxH = canvas.height - (params.showCountryName || params.showCountryCode ? 88 : pad * 2);

      let drawW = maxW;
      let drawH = drawW / ratio;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = drawH * ratio;
      }
      if (params.variant === 'tail-small') {
        drawW *= 0.72;
        drawH *= 0.72;
      } else if (params.variant === 'tail-large') {
        drawW *= 1.06;
        drawH *= 1.06;
      }

      const dx = (canvas.width - drawW) * 0.5;
      const dy = (maxH - drawH) * 0.5 + 16;

      ctx.save();
      if (params.variant === 'low-vis') {
        ctx.filter = 'grayscale(100%) contrast(120%) brightness(88%)';
      }
      if (params.flipped) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(entry.img, dx, dy, drawW, drawH);
      ctx.restore();

      if (params.border && !country?.nonRectangular) {
        ctx.strokeStyle = 'rgba(245, 248, 255, 0.85)';
        ctx.lineWidth = 6;
        ctx.strokeRect(dx, dy, drawW, drawH);
      }

      if (params.variant === 'national-stripes') {
        ctx.fillStyle = 'rgba(255, 179, 65, 0.85)';
        ctx.fillRect(dx, dy + drawH + 8, drawW * 0.34, 8);
        ctx.fillStyle = 'rgba(245, 248, 255, 0.9)';
        ctx.fillRect(dx + drawW * 0.34, dy + drawH + 8, drawW * 0.32, 8);
        ctx.fillStyle = 'rgba(67, 233, 154, 0.85)';
        ctx.fillRect(dx + drawW * 0.66, dy + drawH + 8, drawW * 0.34, 8);
      }

      if (params.showCountryName || params.showCountryCode) {
        const label = params.showCountryName
          ? (country?.name ?? code).toUpperCase()
          : code;
        ctx.font = 'bold 34px Rajdhani, Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(5, 12, 22, 0.9)';
        ctx.lineWidth = 6;
        ctx.strokeText(label, canvas.width * 0.5, canvas.height - 34);
        ctx.fillStyle = '#f5f8ff';
        ctx.fillText(label, canvas.width * 0.5, canvas.height - 34);
      }

      this.texture.needsUpdate = true;
      params.onReady?.();
    };

    if (entry.loaded) {
      drawLoaded();
    } else {
      entry.waiters.push(() => {
        if (this.activeRenderKey === key) {
          drawLoaded();
        }
      });
    }
  }

  dispose(): void {
    this.texture.dispose();
  }
}
