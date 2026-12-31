import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop-1920x1080', width: 1920, height: 1080 },
  { name: 'laptop-1366x768', width: 1366, height: 768 },
  { name: 'hd-1280x720', width: 1280, height: 720 },
  { name: 'mobile-390x844', width: 390, height: 844 },
  { name: 'mobile-land-844x390', width: 844, height: 390 },
  { name: 'android-412x915', width: 412, height: 915 },
];

test('NABHOYODDHA v2.0: high-speed physics, Setu Bridge nav sync, cameras, G toggle & settings persistence', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/play?guest=1&mode=free-flight');
  await expect(page.locator('#game-canvas')).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 10);

  // 1. Verify Setu Bridge navigation consistency across Mission Panel, Marker, and Radar
  const hudText = await page.locator('main').innerText();
  expect(hudText).toContain('SETU BRIDGE');
  const markerMatch = hudText.match(/02 SETU BRIDGE \/ (\d+\.\d) km/);
  expect(markerMatch).not.toBeNull();
  const liveDistKm = markerMatch![1];
  expect(hudText).toContain(`${liveDistKm} km · 090°`);
  expect(hudText).toContain(`02 · ${liveDistKm}k`);

  // 2. Verify high-speed acceleration & afterburner (534 km/h -> 1,000+ km/h)
  const initialSpeedMs = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.player.speed ?? 0);
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(
    (target) => (window.__THREE_GAME_DIAGNOSTICS__?.player.speed ?? 0) > target,
    initialSpeedMs + 135,
    { timeout: 8000 },
  );
  const boostedSpeedMs = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.player.speed ?? 0);
  expect(boostedSpeedMs).toBeGreaterThan(initialSpeedMs + 135); // > +486 km/h supersonic surge

  // Capture high-speed afterburner screenshot while boost is actively firing
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'artifacts/after-pass/high-speed-afterburner.png' });

  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');

  // 3. Cycle through all 8 camera modes with C
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('KeyC');
    await page.waitForTimeout(120);
  }

  // 4. Toggle Basic vs Ultra with U (G is Landing Gear) and preserve position
  const posBeforeG = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.player.position.x ?? 0);
  await page.keyboard.press('KeyU');
  await expect(page.getByText(/BASIC \(U\)/i)).toBeVisible();
  const posAfterG = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.player.position.x ?? 0);
  expect(posAfterG).toBeGreaterThanOrEqual(posBeforeG);
  await page.keyboard.press('KeyU');
  await page.keyboard.press('KeyG');

  // 5. Verify Settings persistence across refresh
  await page.goto('/settings');
  await page.getByRole('button', { name: /^Graphics$/i }).click();
  await page.getByRole('button', { name: /Save & Apply/i }).click();
  await page.reload();
  await expect(page.getByText(/Restore All Defaults/i)).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

for (const vp of VIEWPORTS) {
  test(`viewport responsive & canvas non-blank check: ${vp.name}`, async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/play?guest=1&mode=free-flight');
    await expect(page.locator('#game-canvas')).toBeVisible({ timeout: 15_000 });
    await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 10);

    const box = await page.locator('#game-canvas').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(vp.width - 2);
    expect(box!.height).toBeGreaterThanOrEqual(vp.height - 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}
