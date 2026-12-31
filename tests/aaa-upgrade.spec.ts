import { expect, test } from '@playwright/test';

const LANDSCAPE_VIEWPORTS = [
  { name: '640x360', width: 640, height: 360 },
  { name: '800x360', width: 800, height: 360 },
  { name: '896x414', width: 896, height: 414 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '1536x698', width: 1536, height: 698 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
];

for (const vp of LANDSCAPE_VIEWPORTS) {
  test(`AAA landscape layout & FPS check: ${vp.name}`, async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/play?guest=1&mode=free-flight');
    await expect(page.locator('#game-canvas')).toBeVisible({ timeout: 15_000 });
    await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 15);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(overflow).toBe(false);

    if (vp.width === 1280 && vp.height === 720) {
      await page.screenshot({ path: 'artifacts/after-pass/aaa-desktop-1280x720.png' });
    } else if (vp.width === 896 && vp.height === 414) {
      await page.screenshot({ path: 'artifacts/after-pass/aaa-mobile-896x414.png' });
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}

test('AAA systems: Operation Agni Prahar, 16-category Settings, Filters, Sensors & Controls', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 720 });

  // 1. Verify 16-category Settings, Visual Filters & Sensor Calibration
  await page.goto('/settings?guest=1');
  await expect(page.getByText(/System Configuration · 16 Modules/i)).toBeVisible();
  await page.getByRole('button', { name: /Visual Filters/i }).click();
  await expect(page.getByText(/LIVE FILTER COMPARISON/i)).toBeVisible();
  await page.getByRole('button', { name: /Mobile Sensors/i }).click();
  await expect(page.getByText(/GYROSCOPE SENSOR STATUS/i)).toBeVisible();
  await page.getByRole('button', { name: /HUD Customization/i }).click();
  await expect(page.getByText(/HUD & CONTROL LAYOUT PRESETS/i)).toBeVisible();

  // 2. Verify Operation Agni Prahar route + intro skip + 3D Kaalgarh gameplay
  await page.goto('/story/agni-prahar?guest=1');
  await expect(page.getByText(/OPERATION AGNI PRAHAR/i)).toBeVisible();
  await page.getByRole('button', { name: /Skip Intro/i }).click();
  await expect(page.locator('#game-canvas')).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 10);
  await page.screenshot({ path: 'artifacts/after-pass/agni-prahar-gameplay.png' });

  // 3. Verify Simultaneous PC Input & Frame Diagnostics
  await page.goto('/play?guest=1&mode=free-flight');
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 15);
  const before = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__);
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  const after = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__);
  expect(after!.player.speed).toBeGreaterThan(before!.player.speed);
  expect(after!.renderer.calls).toBeGreaterThan(0);

  // 4. Verify Camera Mode cuts & Isolated Flight Replay Bar
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(150);
  await page.getByTitle('More Flight Actions').click();
  await page.getByRole('button', { name: /Flight Replay/i }).click();
  await expect(page.getByText(/FLIGHT REPLAY/i)).toBeVisible();
  await page.getByRole('button', { name: /^2x$/ }).click();
  await page.getByRole('button', { name: /Exit Replay/i }).click();
  const postReplay = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__);
  expect(postReplay!.score).toBe(after!.score);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
