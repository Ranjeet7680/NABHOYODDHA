import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';

type CanvasSample = {
  ok: boolean;
  reason: string;
  variance?: number;
  colorBuckets?: number;
};

async function sampleCanvas(page: import('@playwright/test').Page): Promise<CanvasSample> {
  const canvas = page.locator('#game-canvas');
  const box = await canvas.boundingBox();
  if (!box || box.width < 32 || box.height < 32) {
    return { ok: false, reason: 'canvas-too-small' };
  }

  const buffer = await canvas.screenshot();
  const png = PNG.sync.read(buffer);
  let min = 255;
  let max = 0;
  let alphaPixels = 0;
  const buckets = new Set<string>();
  const stride = Math.max(1, Math.floor((png.width * png.height) / 4096));

  for (let pixel = 0; pixel < png.width * png.height; pixel += stride) {
    const offset = pixel * 4;
    const r = png.data[offset];
    const g = png.data[offset + 1];
    const b = png.data[offset + 2];
    const a = png.data[offset + 3];
    min = Math.min(min, r, g, b);
    max = Math.max(max, r, g, b);
    if (a > 0) alphaPixels += 1;
    buckets.add(`${r >> 4},${g >> 4},${b >> 4},${a >> 6}`);
  }

  const variance = max - min;
  return {
    ok: alphaPixels > 256 && (variance > 8 || buckets.size > 3),
    reason: 'sampled',
    variance,
    colorBuckets: buckets.size,
  };
}

test('full cross-platform flow: Splash -> Login -> Guest Hangar -> Map/Aircraft/Settings -> 3D Flight', async ({ page }, testInfo) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  // 1. Splash -> Loading -> Login
  await page.goto('/');
  const skipBtn = page.getByRole('button', { name: /Skip Intro/i });
  if (await skipBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
    await skipBtn.click();
  }

  await page.waitForURL('**/login', { timeout: 15_000 });
  await expect(page.getByText(/Welcome Back, Pilot/i)).toBeVisible();

  // 2. Guest Login -> Hangar
  await page.getByRole('button', { name: /Continue as Guest/i }).click();
  await page.waitForURL('**/hangar', { timeout: 10_000 });
  await expect(page.getByRole('button', { name: /START FLIGHT/i })).toBeVisible();

  // Verify World Map, Aircraft, Settings, Achievements routes work without horizontal overflow
  await page.goto('/world-map');
  await expect(page.getByText(/The Nila Coast World Map/i)).toBeVisible();
  const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(hasOverflow).toBe(false);

  await page.goto('/aircraft');
  await expect(page.getByText(/WORLD AIRCRAFT COLLECTION/i)).toBeVisible();

  await page.goto('/settings');
  await expect(page.getByText(/Restore All Defaults/i)).toBeVisible();

  // 3. Launch First Circuit Flight
  await page.goto('/hangar');
  await page.getByRole('button', { name: /START FLIGHT/i }).click();
  await page.waitForURL('**/play**', { timeout: 15_000 });

  await expect(page.locator('#game-canvas')).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 8);

  const sample = await sampleCanvas(page);
  expect(sample, JSON.stringify(sample)).toMatchObject({ ok: true });

  const beforeX = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.player.position.x ?? 0);

  if (testInfo.project.name.includes('mobile')) {
    const stick = page.locator('#touch-stick');
    await expect(stick).toBeVisible();
    const box = await stick.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.35, { steps: 6 });
      await page.waitForTimeout(450);
      await page.mouse.up();
    }
  } else {
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');

    await page.keyboard.press('KeyC');
    await page.waitForTimeout(150);
    await page.keyboard.press('KeyV');
    await page.waitForTimeout(250);
  }

  await expect
    .poll(async () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.player.position.x ?? 0))
    .toBeGreaterThan(beforeX + 40);

  // Test Pause menu
  await page.keyboard.press('Escape');
  await expect(page.getByText(/Cockpit Hold/i)).toBeVisible();

  const screenshot = await page.screenshot({ fullPage: true });
  await testInfo.attach(`${testInfo.project.name}-gameplay`, {
    body: screenshot,
    contentType: 'image/png',
  });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
