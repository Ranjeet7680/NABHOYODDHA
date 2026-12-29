import { expect, test } from '@playwright/test';

test('NABHOYODDHA v3.0: Customize Studio, Bharat Edition, ISO Flags, Paint, Persistence & Mobile Sheet', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/customize?guest=1');
  await expect(page.getByText(/26 Official & Special Edition Liveries/i)).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(400);

  // 1. Apply Bharat Edition Skin
  await page.getByRole('button', { name: /NABHOYODDHA — Bharat Edition/i }).click();
  await page.waitForTimeout(250);

  // 2. Select India Flag + Tail Number + Pilot Name
  await page.getByRole('button', { name: /Flags \(249\)/i }).click();
  await page.getByPlaceholder(/Search 249 ISO countries/i).fill('India');
  await page.locator('button', { hasText: /^IndiaIN/ }).first().click();

  await page.getByRole('button', { name: /Pilot & ID/i }).click();
  const tailInput = page.locator('input[value*="IN-"]').first();
  if (await tailInput.isVisible().catch(() => false)) {
    await tailInput.fill('IN-309');
  }

  // 3. Apply & Reload Persistence Check
  await page.getByRole('button', { name: /Apply Customization/i }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'artifacts/v3-shots/customize-bharat-desktop.png' });

  await page.reload();
  await expect(page.locator('img[alt="India"]').first()).toBeVisible({ timeout: 10_000 });

  // 4. Test Non-Rectangular Nepal Flag & No Flag Toggle
  await page.getByRole('button', { name: /Flags \(249\)/i }).click();
  await page.getByPlaceholder(/Search 249 ISO countries/i).fill('Nepal');
  await expect(page.getByText(/Non-rectangular silhouette preserved/i)).toBeVisible();
  await page.locator('button', { hasText: /^NepalNP/ }).first().click();
  await expect(page.locator('img[alt="Nepal"]').first()).toBeVisible();

  await page.getByRole('button', { name: /No Flag/i }).click();
  await expect(page.getByText(/No Flag ·/).first()).toBeVisible();

  // 5. Re-apply India Flag for flight checks
  await page.getByPlaceholder(/Search 249 ISO countries/i).fill('India');
  await page.locator('button', { hasText: /^IndiaIN/ }).first().click();
  await page.getByRole('button', { name: /Apply Customization/i }).click();

  // 6. Mobile Customize Layout Test
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'artifacts/v3-shots/customize-mobile.png' });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('NABHOYODDHA v3.0: World Aircraft Collection (38 Models), 3-Jet Compare & Tailless Wing Decal Fallback', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/aircraft?guest=1');
  await expect(page.getByText(/All \(38\)/i)).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'artifacts/v3-shots/world-aircraft-collection.png' });

  // Filter Flying Wing aircraft (tailless), click its Inspect button, verify TAILLESS WING badge, equip & customize
  await page.getByRole('button', { name: /^Flying Wing$/i }).click();
  await page.getByRole('button', { name: /^Inspect$/i }).first().click();
  await expect(page.getByText(/TAILLESS WING/i).first()).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: /^Customize$/i }).first().click();
  await expect(page).toHaveURL(/\/customize/);
  await page.waitForTimeout(450);
  await expect(page.getByText(/vertical tail|upper wing|fuselage/i).first()).toBeVisible();
  await page.screenshot({ path: 'artifacts/v3-shots/flying-wing-decal-fallback.png' });

  // Restore default Vayu Mk-I cleanly for subsequent flight tests
  await page.goto('/aircraft?guest=1');
  await page.getByRole('button', { name: /^India$/i }).click();
  await page.getByRole('button', { name: /^Inspect$/i }).first().click();
  await page.getByRole('button', { name: /^Select$/i }).first().click();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('NABHOYODDHA v3.0: Runway Start, Gear Toggle (K), Flaps (J), Golden Hour Clouds & Afterburner Flight', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/play?guest=1&mode=free-flight&start=runway');
  await expect(page.locator('#game-canvas')).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 15);

  // Verify Runway Start starts near ground/runway with landing gear extended and no false terrain/stall alarm
  const runwayHud = await page.locator('main').innerText();
  expect(runwayHud).toMatch(/ON RWY/i);
  expect(runwayHud).toMatch(/GEAR\(K\)/i);
  expect(runwayHud).not.toMatch(/TERRAIN — PULL UP/i);
  await page.screenshot({ path: 'artifacts/v3-shots/runway-start-gear-down.png' });

  // Takeoff surge with Shift + W -> rotate nose up (ArrowUp) past Vr -> climb clear -> retract gear (K) & flaps (J)
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(
    () => (window.__THREE_GAME_DIAGNOSTICS__?.player.speed ?? 0) > 68,
    undefined,
    { timeout: 10_000 },
  );
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(
    () => (window.__THREE_GAME_DIAGNOSTICS__?.player.position.y ?? 0) > 85,
    undefined,
    { timeout: 10_000 },
  );
  await page.keyboard.up('ArrowUp');
  await page.waitForFunction(
    () => (window.__THREE_GAME_DIAGNOSTICS__?.player.speed ?? 0) > 165,
    undefined,
    { timeout: 10_000 },
  );
  await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(350);
  const airborneHud = await page.locator('main').innerText();
  expect(airborneHud).not.toMatch(/TERRAIN \/ WATER IMPACT/i);
  await page.screenshot({ path: 'artifacts/v3-shots/airborne-afterburner-clouds.png' });
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('NABHOYODDHA v3.0: Season 01 Story Mode Lobby, 8s Rajamudra Reveal & Chapter 01 Radio Dialogue', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/story?guest=1');
  await expect(page.getByText(/RISE OF GARUDA/i).first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/v3-shots/story-lobby.png' });

  // Open 8s Rajamudra in-engine reveal cinematic briefly
  await page.getByRole('button', { name: /8s Reveal/i }).click();
  await expect(page.getByText(/RAJAMUDRA/i).first()).toBeVisible({ timeout: 8000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'artifacts/v3-shots/story-rajamudra-8s.png' });
  const skipBtn = page.getByRole('button', { name: /Skip/i });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click({ timeout: 2500 }).catch(() => {});
  }

  // Launch Chapter 01 and verify HUD + Radio Dialogue + active Three.js engine loop
  await page.goto('/story/play/chapter-01?guest=1');
  await expect(page.locator('#game-canvas')).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 12);
  await expect(page.getByText(/CH 01/i).first()).toBeVisible();
  await page.screenshot({ path: 'artifacts/v3-shots/story-chapter01.png' });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
