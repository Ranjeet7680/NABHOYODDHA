import { expect, test } from '@playwright/test';

test('NABHOYODDHA v5: Astrashala Weapon Loadout (12 Sanskrit Astras)', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/astrashala?guest=1');
  await expect(page.getByText(/ASTRASHALA/i).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/12 Total Astras/i)).toBeVisible();
  await expect(page.locator('canvas').first()).toBeVisible();

  // Switch Primary to Vayuastra and save loadout
  await page.getByRole('button', { name: /Vayuastra/i }).click();
  await page.getByRole('button', { name: /Save Loadout/i }).click();
  await expect(page.getByRole('button', { name: /Loadout Saved/i })).toBeVisible();

  // Inspect Ultimate slot (Brahmashira)
  await page.getByRole('button', { name: /Ultimate/i }).click();
  await expect(page.getByText(/Brahmashira/i).first()).toBeVisible();
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/v5-shots/astrashala-desktop.png' });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('NABHOYODDHA v5: Akasha Yuddha 4v4 TDM Lobby, 8 Aircraft, Weapons, Kavacha & Pause', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto('/tdm?guest=1&mode=tdm');
  await expect(page.getByText(/TEAM A · GARUDA/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/TEAM B · VAJRA/i)).toBeVisible();
  await expect(page.getByText(/SELECT ARENA \(5 MAPS\)/i)).toBeVisible();

  // Switch arena to Hima Shikhara and difficulty to Veera
  await page.getByRole('button', { name: /Hima Shikhara/i }).click();
  await page.getByRole('button', { name: /Veera/i }).click();
  await page.screenshot({ path: 'artifacts/v5-shots/tdm-setup-lobby.png' });

  // Launch 4v4 TDM match
  await page.getByRole('button', { name: /START MATCH/i }).click();
  await expect(page.locator('#combat-canvas')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/4 VS 4/i)).toBeVisible();

  // Wait for 3s match countdown to clear into live combat
  await page.waitForTimeout(3600);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await page.keyboard.press('KeyF'); // Kavacha Shield
  await page.keyboard.press('KeyR'); // Rudrastra Nova Ultimate
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'artifacts/v5-shots/tdm-live-combat.png' });

  // Verify pause menu opens and closes
  await page.keyboard.press('Escape');
  await expect(page.getByText(/MATCH PAUSED/i)).toBeVisible();
  await page.getByRole('button', { name: /Resume Match/i }).click();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
