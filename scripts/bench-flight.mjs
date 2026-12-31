#!/usr/bin/env node
/**
 * WO-10: Headless Three.js Flight Telemetry & Frametime Histogram Benchmarker.
 * Measures p50 / p95 / p99 frame interval (ms), avg FPS, draw calls, triangle counts,
 * WebGL memory objects, and console errors against the live built app.
 *
 * Usage: node scripts/bench-flight.mjs [--url http://127.0.0.1:5188] [--seconds 15]
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = process.argv.slice(2);
let url = 'http://127.0.0.1:5188';
let seconds = 12;

for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--url' && args[i + 1]) url = args[++i];
  else if (args[i] === '--seconds' && args[i + 1]) seconds = Math.max(4, Number(args[++i]) || 12);
}

const pct = (sorted, q) => {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * q));
  return Number(sorted[idx].toFixed(2));
};

async function runBench() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-webgl'],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(`${url}/play?mode=free-flight&guest=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas#game-canvas', { timeout: 20000 });
  await page.waitForFunction(() => Boolean(window.__THREE_GAME_DIAGNOSTICS__), { timeout: 20000 });

  // Warmup 1.5s
  await page.waitForTimeout(1500);

  // Sample rAF intervals over `seconds` while simulating gentle pitch & roll
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');

  const intervals = await page.evaluate(async (durationMs) => {
    const dtList = [];
    let last = performance.now();
    const start = last;
    return await new Promise((resolve) => {
      const step = (now) => {
        dtList.push(now - last);
        last = now;
        if (now - start >= durationMs) {
          resolve(dtList);
        } else {
          requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    });
  }, seconds * 1000);

  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyW');

  const diag = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__);
  await browser.close();

  const sorted = [...intervals].sort((a, b) => a - b);
  const avgMs = intervals.reduce((acc, v) => acc + v, 0) / Math.max(1, intervals.length);

  const report = {
    url,
    sampleSeconds: seconds,
    framesSampled: intervals.length,
    avgFps: Number((1000 / Math.max(0.01, avgMs)).toFixed(1)),
    frameMs: {
      p50: pct(sorted, 0.5),
      p95: pct(sorted, 0.95),
      p99: pct(sorted, 0.99),
      max: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
    },
    renderer: diag?.renderer ?? null,
    canvas: diag?.canvas ?? null,
    consoleErrorCount: consoleErrors.length,
    consoleErrors: consoleErrors.slice(0, 5),
  };

  console.log(JSON.stringify(report, null, 2));
  if (consoleErrors.length > 0) {
    process.exitCode = 1;
  }
}

runBench().catch((err) => {
  console.error(err);
  process.exit(1);
});
