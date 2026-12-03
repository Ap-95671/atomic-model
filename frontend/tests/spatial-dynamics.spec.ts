import { test, expect } from '@playwright/test';

test('browser worker propagates 1D hard-wall and 2D slit states with playback and export',async({page})=>{
  if(process.env.QAL_STATIC_TEST==='1')await page.route('**/api/**',r=>r.abort());
  await page.goto('/#lab=dynamics&tool=spatial');
  await expect(page.locator('#lab-workspace h1')).toHaveText('Numerical wave propagation');
  const calculate=page.getByRole('button',{name:'Calculate',exact:true});
  await page.locator('select[name=boundary]').selectOption('hard-wall');
  await page.getByLabel('Initial wavefunction').selectOption('box');
  await calculate.click();
  await expect(page.locator('.result-heading h2')).toHaveText('1D Crank–Nicolson');
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await expect(page.locator('[data-time-value]')).toHaveText('1');
  await page.getByRole('button',{name:'Reset playback',exact:true}).click();
  await expect(page.locator('[data-time-value]')).toHaveText('0');
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await expect(page.getByRole('button',{name:'Pause',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.getByLabel('Dimensions').selectOption('2');
  await page.locator('select[name=potential]').selectOption('double-slit');
  await calculate.click();
  await expect(page.locator('.result-heading h2')).toHaveText('2D split-operator FFT');
  await page.getByLabel('Wavefunction view').selectOption('phase');
  await expect(page.locator('[data-field-units]')).toContainText('arg ψ / rad');
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export diagnostics CSV'}).click()]);
  expect(file.suggestedFilename()).toBe('tdse-diagnostics.csv');
  await page.reload();
  await expect(page.getByLabel('Dimensions')).toHaveValue('2');
  await expect(page.locator('select[name=potential]')).toHaveValue('double-slit');
});

test('cancelling a delayed numerical worker invalidates the run and permits a fresh calculation',async({page})=>{
  await page.goto('/#lab=dynamics&tool=spatial');
  let release!:()=>void;
  const hold=new Promise<void>(done=>{release=done;});
  await page.route('**/*propagation.worker-*.js', async r=>{await hold;await r.continue().catch(()=>{});},{times:1});
  const calculate=page.getByRole('button',{name:'Calculate',exact:true});
  await calculate.click();
  await page.getByRole('button',{name:'Cancel calculation'}).click();
  release();
  await expect(page.locator('.lab-status')).toHaveText('Browser calculation cancelled.');
  await expect(page.locator('[data-result]')).toBeHidden();
  await calculate.click();
  await expect(page.locator('.result-heading h2')).toHaveText('1D split-operator FFT');
});

test('local 3D job returns scientific slices and a thresholded WebGL2 volume',async({page})=>{
  test.skip(process.env.QAL_STATIC_TEST==='1','3D propagation requires the local Python worker');
  const shaderErrors:string[]=[];
  page.on('console',m=>{if(m.type()==='error'&&/shader/i.test(m.text()))shaderErrors.push(m.text());});
  await page.goto('/#lab=dynamics&tool=spatial3d');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.locator('.result-heading h2')).toHaveText('3D split-operator FFT');
  await expect(page.locator('[data-plane-legend]')).toContainText('a₀⁻³');
  await page.getByRole('button',{name:'Show final 3D volume'}).click();
  await expect(page.locator('[data-volume-note]')).toContainText('cube peak');
  const canvas=page.locator('[data-volume-view] canvas');
  await expect(canvas).toBeVisible();
  const image=async()=>canvas.evaluate((element:HTMLCanvasElement)=>element.toDataURL());
  await page.waitForFunction(()=>!!document.querySelector('[data-volume-view] canvas'));
  await page.locator('[data-volume-threshold]').fill('0');
  const low=await image();
  await page.locator('[data-volume-threshold]').fill('25');
  await expect.poll(image).not.toBe(low);
  expect(shaderErrors).toEqual([]);
  await page.getByRole('button',{name:'Numerical wave propagation',exact:true}).click();
  await expect(canvas).toHaveCount(0);
});
