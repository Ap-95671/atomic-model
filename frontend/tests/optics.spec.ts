import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.beforeEach(async ({ page }) => {
  if (process.env.QAL_STATIC_TEST === '1') await page.route('**/api/**', route => route.abort());
});

test('hydrogenic absorption and stimulated emission use the selected E1 component', async ({ page }) => {
  await page.goto('/#lab=spectroscopy&tool=drive');
  await expect(page.getByRole('heading', { name: 'Photon–Atom Interaction' })).toBeVisible();
  await expect(page.locator('.result-heading h2')).toContainText('99.');
  await expect(page.locator('.result-heading p')).toContainText('E1 allowed');
  await expect(page.getByRole('img', { name: /Coherent state populations/ })).toBeVisible();

  await page.getByLabel('Initial population').selectOption('upper');
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.locator('.result-heading p')).toContainText('stimulated emission');

  await page.getByLabel('Dipole operator component').selectOption('sigma+');
  const calculate = page.getByRole('button', { name: 'Calculate', exact: true });
  await calculate.click();
  await expect(page.locator('.result-heading p')).toContainText('E1 forbidden');
  await expect(page.locator('.result-heading h2')).toContainText('0.00%');
  await page.locator('input[name="f_m"]').fill('1');
  await calculate.click();
  await expect(page.locator('.result-heading p')).toContainText('E1 allowed');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON', exact: true }).click();
  const result = JSON.parse(await readFile(await (await pending).path(), 'utf8'));
  expect(result.parameters.polarization).toBe('sigma+');
  expect(result.classification).toBe('Effective-model approximation');
  expect(result.upperPopulation[0]).toBe(1);
  expect(result.finalTransfer).toBeGreaterThan(0.95);
  await page.reload();
  await expect(page.locator('.result-heading p')).toContainText('E1 allowed');
  await expect(page.getByLabel('Initial population')).toHaveValue('upper');
});

test('atomic evolution includes Coulomb scattering and the matter-wave seam', async ({ page }) => {
  await page.goto('/#lab=history&model=rutherford&compare=modern');
  await expect(page.getByRole('heading', { name: 'Journey Through the Atom' })).toBeVisible();
  await expect(page.locator('.history-card h2')).toHaveText(['Rutherford', 'Modern atomic theory']);
  await expect(page.getByRole('heading', { name: 'Rutherford scattering' })).toBeVisible();
  await page.getByLabel('Impact parameter / fm').fill('0');
  await expect(page.locator('#history-experiment')).toContainText('180.000°');
  await expect(page.getByRole('img', { name: /Rutherford angular distribution/ })).toBeVisible();
  await page.getByRole('button', { name: /1924 de Broglie/ }).click();
  await expect(page.locator('#history-experiment')).toContainText('0.000 rad');
  await page.getByLabel('Wavelengths around ring').fill('2.5');
  await expect(page.locator('#history-experiment')).toContainText('-3.142 rad');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'de Broglie standing wave' })).toBeVisible();
});

test('Markovian relaxation shows coherence, steady-state linewidth and the prepared ionization threshold',async({page})=>{
  await page.goto('/#lab=spectroscopy&tool=drive');
  await page.locator('[name=gamma1]').fill('1.2');
  await page.locator('[name=gammaPhi]').fill('.1');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.getByRole('img',{name:/Optical Bloch dynamics/})).toBeVisible();
  await expect(page.getByText(/Steady-state FWHM/)).toBeVisible();
  await expect(page.getByText(/Prepared-state ionization threshold 13.598/)).toBeVisible();
});
