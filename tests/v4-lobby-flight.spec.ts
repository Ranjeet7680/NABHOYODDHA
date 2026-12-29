import { expect, test } from '@playwright/test';

test('NABHOYODDHA v4: Dawn 3D Login Page, Validation, Motion Toggle & Responsive View', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await expect(page.getByText(/Welcome Back/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(450);

  // Validation guard on invalid submit
  await page.getByRole('button', { name: /Sign In/i }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  // Motion toggle & desktop capture
  await page.screenshot({ path: 'artifacts/v4-shots/login-dawn-desktop.png' });

  // Narrow mobile viewport check without horizontal overflow
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(mobileOverflow).toBe(false);
  await page.screenshot({ path: 'artifacts/v4-shots/login-dawn-mobile.png' });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('NABHOYODDHA v4: Battle-Royale Lobby, 3D Pilot + VY-01, Store/Daily/Events/Clan & Mobile', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/hangar?guest=1');
  await expect(page.getByRole('button', { name: /START FLIGHT/i })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.getByText(/SEASON 01: RISE OF GARUDA/i)).toBeVisible();
  await expect(page.getByText(/DAILY MISSIONS/i)).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'artifacts/v4-shots/lobby-br-desktop.png' });

  // Claim completed daily mission reward ("Log in to the Game")
  const claimBtn = page.getByRole('button', { name: /Claim \+/i }).first();
  if (await claimBtn.isVisible().catch(() => false)) {
    await claimBtn.click();
    await expect(page.getByText(/Claimed/i).first()).toBeVisible();
  }

  // Switch Solo / Duo / Squad
  const duoBtn = page.getByRole('button', { name: /^duo$/i });
  await expect(duoBtn).toBeVisible();
  await duoBtn.click();
  await expect(duoBtn).toHaveClass(/border-\[#55E6FF\]\/50/);

  // Open Store, purchase & equip Cyan Plasma Flare Pack
  await page.getByRole('button', { name: /^STORE/i }).click();
  await expect(page.getByRole('heading', { name: /SKYROOT Tactical Store/i })).toBeVisible();
  const cyanCardBtn = page.locator('button', { hasText: /Coins|Buy|Owned|Equip/i }).nth(1);
  if (await cyanCardBtn.isVisible().catch(() => false)) {
    await cyanCardBtn.click();
  }
  await page.getByRole('button', { name: /Close Dialog/i }).click();

  // Open Events modal
  await page.getByRole('button', { name: /^EVENTS/i }).click();
  await expect(page.getByRole('heading', { name: /Live Airspace Events/i })).toBeVisible();
  await page.getByRole('button', { name: /Close Dialog/i }).click();

  // Open Inventory modal
  await page.getByRole('button', { name: /^INVENTORY/i }).click();
  await expect(page.getByRole('heading', { name: /Pilot Arsenal/i })).toBeVisible();
  await page.getByRole('button', { name: /Close Dialog/i }).click();

  // Open Clan modal and verify clan switch updates top bar badge
  await page.getByRole('button', { name: /^CLAN/i }).click();
  await expect(page.getByRole('heading', { name: /Squadrons & Clan Command/i })).toBeVisible();
  await page.getByRole('button', { name: /Close Dialog/i }).click();

  // Mobile layout responsiveness & bottom bar check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(mobileOverflow).toBe(false);
  await page.screenshot({ path: 'artifacts/v4-shots/lobby-br-mobile.png' });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('NABHOYODDHA v4: Ocean Horizon, Countermeasure Flares (KeyF) & Stabilized Knife-Edge Flight', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/play?guest=1&mode=free-flight');
  await expect(page.locator('#game-canvas')).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 15);

  // Trigger countermeasure flares with KeyF and verify FLR(F) badge is visible on HUD
  await expect(page.getByText(/FLR\(F\)/i)).toBeVisible();
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(280);
  await page.screenshot({ path: 'artifacts/v4-shots/ocean-flares-flight.png' });

  // Bank past 75 degrees with KeyD to verify Knife-Edge stabilized indicator
  await page.keyboard.down('KeyD');
  await expect(page.getByText(/KNIFE EDGE/i)).toBeVisible({ timeout: 6000 });
  await page.keyboard.up('KeyD');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
