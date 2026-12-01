import { expect, test } from '@playwright/test';

test.beforeEach(async ({page}) => {
  if (process.env.QAL_STATIC_TEST==='1') await page.route('**/api/**',route=>route.abort());
});

test('diffraction detection playback and alternate apertures survive a deep-link reload', async ({page}) => {
  await page.goto('/#lab=experiments&tool=diffraction');
  await expect(page.getByRole('heading',{name:'Detector screen'})).toBeVisible();
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await expect(page.locator('[data-hits]')).toHaveText('1');
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await expect.poll(async()=>Number(await page.locator('[data-hits]').textContent())).toBeGreaterThan(1);
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  const displayed = await page.locator('[data-hits]').textContent();
  await expect(page.locator('[data-hits]')).toHaveText(displayed!);
  const exportPromise = page.waitForEvent('download');
  await page.getByRole('button',{name:'Export shown detections CSV'}).click();
  expect((await exportPromise).suggestedFilename()).toBe('diffraction-detections.csv');
  await page.getByRole('button',{name:'Reset playback'}).click();
  await expect(page.locator('[data-hits]')).toHaveText('0');
  await page.locator('select[name="particle"]').selectOption('electron');
  await expect(page.getByLabel('Photon wavelength / nm')).toBeHidden();
  await page.locator('select[name="slits"]').selectOption('1');
  await page.locator('select[name="mode"]').selectOption('rays');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.getByRole('img',{name:/Classical ray footprint density/})).toBeVisible();
  await page.reload();
  await expect(page.locator('select[name="particle"]')).toHaveValue('electron');
  await expect(page.getByRole('img',{name:/Classical ray footprint density/})).toBeVisible();
});

test('Bell and sequential spin tools expose exact predictions and statistical data', async ({page}) => {
  await page.goto('/#lab=experiments&tool=entanglement');
  await expect(page.locator('[data-exact-s]')).toHaveText('-2.82843');
  await expect(page.getByRole('img',{name:/Alice reduced state Bloch sphere/})).toBeVisible();
  await page.getByLabel('Depolarizing fraction').fill('1');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.locator('[data-exact-s]')).toHaveText('0.00000');
  await page.getByRole('button',{name:'Stern–Gerlach',exact:true}).click();
  const branches = page.getByRole('table',{name:'Exact branch probabilities and seeded counts'});
  await expect(branches.getByRole('row')).toHaveCount(9);
  await expect(branches.getByText('0.250000',{exact:true})).toHaveCount(4);
  await page.getByLabel('Number of analyzers').selectOption('1');
  await expect(page.getByText('Analyzer 3',{exact:true}).first()).toBeHidden();
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(branches.getByRole('row')).toHaveCount(3);
});

test('oscillator and stationary scattering work on a small viewport', async ({page}) => {
  await page.setViewportSize({width:320,height:750});
  await page.goto('/#lab=experiments&tool=oscillator');
  await expect(page.getByRole('heading',{name:'Oscillator state evolution'})).toBeVisible();
  await expect(page.locator('[data-oscillator-energy]')).toHaveText('0.5000000');
  await page.getByLabel('Wave display').selectOption('phase');
  await expect(page.getByRole('img',{name:/Phase angle/})).toBeVisible();
  await page.getByRole('button',{name:'Stationary barriers'}).click();
  await expect(page.locator('[data-flux-error]')).toBeVisible();
  await page.getByText('Experiment parameters',{exact:true}).click();
  await page.locator('select[name="model"]').selectOption('custom');
  await page.getByRole('textbox',{name:/^Custom layers/}).fill('invalid');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.getByRole('alert')).toHaveText(/Line 1 must contain two decimal numbers/);
  await page.getByRole('textbox',{name:/^Custom layers/}).fill('2,0');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.locator('[data-transmission]')).toHaveText('1.0000000');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('custom worker potentials reject invalid formulas and report static spectrum and refinement', async ({page}) => {
  await page.goto('/#lab=dynamics&tool=spatial');
  await page.locator('select[name="boundary"]').selectOption('hard-wall');
  await page.locator('select[name="potential"]').selectOption('custom');
  await page.getByLabel('Static potential V(x, y) / Eₕ').fill('1/0');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.getByRole('alert')).toHaveText(/Potential must be finite/);
  await page.getByLabel('Static potential V(x, y) / Eₕ').fill('0.125*x^2');
  await page.getByLabel('Time-step convergence').selectOption('yes');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.getByText('Stationary Dirichlet spectrum and normalized ground state')).toBeVisible();
  await expect(page.locator('[data-time-error]')).toBeVisible();
  await page.getByLabel('Wavefunction view').selectOption('potential');
  await expect(page.getByRole('img',{name:/Potential \/ Eₕ versus Position/})).toBeVisible();
});

test('diatomic dynamics exports a reproducible trajectory and materials shows the acoustic zero', async ({page}) => {
  await page.goto('/#lab=molecular&tool=md');
  await expect(page.getByRole('heading',{name:'Harmonic bond trajectory'})).toBeVisible();
  await expect(page.locator('[data-md-length]')).toHaveText('0.790000');
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await expect(page.locator('[data-md-length]')).not.toHaveText('0.790000');
  const pending = page.waitForEvent('download');
  await page.getByRole('button',{name:'Export trajectory JSON'}).click();
  const download = await pending;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  const trajectory = JSON.parse(Buffer.concat(chunks).toString());
  expect(trajectory.schema).toBe('qal-diatomic-nve-v1');
  expect(trajectory.config.seed).toBe(42);
  expect(trajectory.frames.length).toBeLessThanOrEqual(241);
  expect(trajectory.frames.at(-1).time).toBe(100);
  await page.getByLabel('Initial bond extension / Å').fill('0.1');
  await page.getByLabel('Replay settings from trajectory JSON').setInputFiles({
    name:'diatomic-trajectory.json',mimeType:'application/json',buffer:Buffer.concat(chunks),
  });
  await expect(page.locator('[data-md-length]')).toHaveText('0.790000');
  await expect(page.getByLabel('Initial bond extension / Å')).toHaveValue('0.05');
  await page.goto('/#lab=materials&tool=phonons');
  await expect(page.getByRole('heading',{name:'Phonon dispersion and normal modes'})).toBeVisible();
  await page.getByLabel('Selected wavevector').fill('0');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.locator('[data-phonon-frequency]')).toHaveText('0.000000');
  await page.getByRole('combobox',{name:'Mode branch'}).selectOption('optical');
  await expect(page.locator('[data-phonon-frequency]')).not.toHaveText('0.000000');
});

test('scientific validation shows tolerance, error and export after reload', async ({page}) => {
  await page.goto('/#lab=validation');
  await expect(page.getByRole('heading',{name:'Scientific Validation'})).toBeVisible();
  await expect(page.locator('[data-validation-summary]')).toHaveText('13 of 13 checks passed · 0 failed.');
  await page.getByText('Particle in a box ground energy / Eₕ').click();
  await expect(page.getByText(/leading stencil error/)).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('button',{name:'Export validation CSV'}).click();
  expect((await pending).suggestedFilename()).toBe('scientific-validation.csv');
  await page.reload();
  await expect(page.locator('[data-validation-summary]')).toHaveText('13 of 13 checks passed · 0 failed.');
});

test('crystal supercells compute coordination and export explicit CIF sites', async ({page}) => {
  await page.goto('/#lab=materials&tool=crystals');
  await expect(page.locator('[data-coordination]')).toHaveText('6');
  await page.getByRole('combobox',{name:'Structure'}).selectOption('fcc');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.locator('[data-coordination]')).toHaveText('12');
  const view = page.getByRole('img',{name:/Rotatable orthographic crystal/});
  const before = await view.innerHTML();
  await page.getByRole('slider',{name:'Rotate azimuth'}).press('ArrowRight');
  expect(await view.innerHTML()).not.toBe(before);
  const pending = page.waitForEvent('download');
  await page.getByRole('button',{name:'Export supercell CIF'}).click();
  expect((await pending).suggestedFilename()).toBe('fcc-supercell.cif');
});
