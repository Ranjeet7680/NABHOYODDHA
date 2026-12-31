import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SHOTS_DIR = path.resolve('artifacts/trailer-shots');

test('Trailer Mode loads NABHOYODDHA.mp3, renders all 18 scenes cleanly, and supports controls', async ({
  page,
}) => {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/trailer', { waitUntil: 'networkidle' });

  await page.waitForFunction(() => Boolean(window.__TRAILER_EXPORT__), null, { timeout: 30000 });

  // Verify play button is visible at 00:00 and duration is 243.6135s
  const playBtn = page.getByRole('button', { name: /PLAY TRAILER/i });
  await expect(playBtn).toBeVisible();

  const duration = await page.evaluate(() => window.__TRAILER_EXPORT__!.getDurationSec());
  expect(duration).toBeCloseTo(243.6135, 2);

  // Sample key scenes across all 18 segments via deterministic seek + rAF render
  const checkpoints: Array<[string, number]> = [
    ['01-studio', 1.2],
    ['02-atc-tower', 8.8],
    ['03-takeoff-ab', 22.8],
    ['05-nabhoyoddha-drop', 42.5],
    ['07-gameplay-hud', 62.0],
    ['12-sunset-orbit', 148.0],
    ['13-afterburner-ready', 166.5],
    ['17-logo-reveal', 228.0],
    ['18-endcard', 240.0],
  ];

  for (const [label, sec] of checkpoints) {
    await page.evaluate(
      ({ t }) =>
        new Promise<void>((resolve) => {
          const frameIdx = Math.round(t * 60);
          window.__TRAILER_EXPORT__!.seekAndRenderFrame(frameIdx, 60, 1280, 720);
          requestAnimationFrame(() => resolve());
        }),
      { t: sec },
    );
    await page.screenshot({ path: path.join(SHOTS_DIR, `${label}.png`) });
  }

  // Controls are hidden by default for a clean cinematic frame; KeyH toggles them on and off
  await expect(page.getByRole('button', { name: /SCENES/i })).toBeHidden();
  await page.keyboard.press('KeyH');
  await expect(page.getByRole('button', { name: /SCENES/i })).toBeVisible();
  await page.keyboard.press('KeyH');
  await expect(page.getByRole('button', { name: /SCENES/i })).toBeHidden();

  expect(errors).toEqual([]);
});

test('9:16 Instagram Reel mode renders vertical 1080x1920 frames cleanly', async ({ page }) => {
  const reelDir = path.resolve('artifacts/reel-shots');
  fs.mkdirSync(reelDir, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  await page.setViewportSize({ width: 540, height: 960 });
  await page.goto('/trailer?mode=reel&export=1&width=1080&height=1920&fps=60', {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForFunction(() => Boolean(window.__TRAILER_EXPORT__?.seekAndRenderReelFrame), null, {
    timeout: 30000,
  });

  for (const [label, sec] of [
    ['01-takeoff', 4.5],
    ['02-drop-maya', 24.5],
    ['03-hud-burst', 27.6],
    ['04-logo', 33.5],
    ['05-endcard', 37.8],
  ] as Array<[string, number]>) {
    await page.evaluate(
      ({ t }) =>
        new Promise<void>((resolve) => {
          window.__TRAILER_EXPORT__!.seekAndRenderReelFrame(Math.round(t * 60), 60, 1080, 1920);
          requestAnimationFrame(() => resolve());
        }),
      { t: sec },
    );
    await page.screenshot({ path: path.join(reelDir, `${label}.png`) });
  }

  expect(errors).toEqual([]);
});
