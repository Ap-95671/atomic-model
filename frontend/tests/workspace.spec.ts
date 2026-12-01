import { expect, test } from '@playwright/test';

test('fullscreen and immersive modes retain the live orbital, display controls and recovery', async ({ page }) => {
  let orbitalRequests = 0;
  page.on('request', request => { if (request.url().includes('/api/orbital?')) orbitalRequests++; });
  await page.goto('/#lab=atomic');
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#orbital-title')).toHaveText('1s');
  await expect(page.locator('#viewport canvas')).toBeVisible();
  const requests = orbitalRequests;
  const originalExtent = await page.locator('#scale-readout').textContent();
  await page.locator('#fullscreen').click();
  await expect(page.locator('body')).toHaveClass(/presenting/);
  await page.locator('#display-toggle').click();
  await page.locator('#atomic-display > summary').click();
  await expect(page.getByLabel('Cloud samples')).toBeVisible();
  await page.getByLabel('Particle brightness').fill('1.4');
  await page.locator('#display-scale').fill('1.35');
  await page.getByRole('combobox', { name: 'Projection', exact: true }).selectOption('orthographic');
  await expect(page.locator('#display-scale-value')).toHaveText('1.35×');
  await expect(page.locator('#scale-readout')).toHaveText(originalExtent!);

  await page.locator('#presentation').click();
  await expect(page.locator('.view-toolbar')).toBeHidden();
  await expect(page.locator('.viewport-heading')).toBeHidden();
  await expect(page.locator('#viewport canvas')).toBeVisible();
  await expect(page.locator('#restore-controls')).toBeFocused();
  await page.keyboard.press('i');
  await expect(page.locator('body')).not.toHaveClass(/immersive/);
  await expect(page.locator('body')).toHaveClass(/presenting/);
  await expect(page.locator('#display-scale')).toHaveValue('1.35');
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/presenting/);
  await expect(page.locator('#fullscreen')).toBeFocused();
  expect(orbitalRequests).toBe(requests);
});

test('homepage previews real states and the atomic rail preference survives reload', async ({ page }) => {
  await page.goto('/#lab=home');
  await expect(page.locator('#home-scene canvas')).toBeVisible();
  await page.locator('#demo-orbital').selectOption('3,2,-2');
  await expect(page.locator('#orbital-title')).toHaveText('3d_xy');
  await page.getByRole('link', { name: 'Open Static Orbitals' }).click();
  await expect(page.locator('#orbital-title')).toHaveText('1s');
  await page.locator('#nav-toggle').click();
  await expect(page.locator('#nav-toggle')).toHaveAttribute('aria-expanded', 'false');
  await page.reload();
  await expect(page.locator('#nav-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: 'Molecular Lab', exact: true })).toBeVisible();
});
