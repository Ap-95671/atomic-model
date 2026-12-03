import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('progressive cloud reuses its GPU buffers when styling, clipping, and rotating', async ({ page }) => {
  const shaderErrors: string[] = [];
  page.on('console', message => { if (message.type() === 'error' && /shader/i.test(message.text())) shaderErrors.push(message.text()); });
  await page.addInitScript(() => {
    const counts = { workers: 0, largeAllocations: 0, pointsDrawn: 0 };
    Object.assign(window, { cloudCounters: counts });
    window.Worker = new Proxy(window.Worker, { construct(target, args) {
      if (String(args[0]).includes('orbital-cloud.worker')) counts.workers++;
      return Reflect.construct(target, args);
    } });
    const gl = WebGL2RenderingContext.prototype;
    const allocate = gl.bufferData;
    gl.bufferData = function (this: WebGL2RenderingContext, ...args: unknown[]) {
      const source = args[1];
      if (ArrayBuffer.isView(source) && source.byteLength >= 400_000) counts.largeAllocations++;
      Reflect.apply(allocate, this, args);
    } as typeof gl.bufferData;
    const draw = gl.drawArrays;
    gl.drawArrays = function (mode, first, count) {
      if (mode === this.POINTS) counts.pointsDrawn = count;
      return draw.call(this, mode, first, count);
    };
  });
  const counters = () => page.evaluate(() => (window as unknown as {
    cloudCounters: { workers: number; largeAllocations: number; pointsDrawn: number };
  }).cloudCounters);
  const route = new URLSearchParams({lab:'atomic',session:'atomic',params:JSON.stringify({display:JSON.stringify({cloudCount:'standard'})})});
  await page.goto('/#'+route);
  await expect(page.locator('#scale-readout')).toContainText('r₉₉.₉');
  await page.locator('#display-toggle').click();
  await expect(page.locator('#atomic-render-settings')).toBeVisible();
  await page.getByText('Particle styling & clipping', { exact: true }).click();
  await page.getByLabel('Cloud samples').selectOption('100000');
  await expect(page.locator('[data-cloud-progress]')).toHaveText('100,000 samples ready.');
  await expect.poll(async () => (await counters()).pointsDrawn).toBe(100_000);
  const initial = await counters();
  expect(initial.workers).toBe(1);
  expect(initial.largeAllocations).toBe(2);

  const fraction = page.getByLabel('Visible sample fraction');
  await fraction.fill('0.25');
  await page.getByLabel('Particle size').fill('1.2');
  await page.getByLabel('Particle brightness').fill('0.8');
  await page.locator('#density').click();
  await page.locator('.scene-settings > summary').click();
  await page.locator('#rotate').check();
  await page.locator('#rotate').uncheck();
  await page.getByLabel('Coordinate axes').check();
  await page.getByLabel('Coordinate axes').uncheck();
  await page.getByLabel('Nucleus schematic').uncheck();
  await expect.poll(async () => (await counters()).pointsDrawn).toBe(25_000);
  await expect(page.locator('#viewport-caption')).toContainText('25,000 displayed probability samples');

  const visiblePixels = () => page.locator('#viewport canvas').evaluate(element => {
    const canvas = element as HTMLCanvasElement;
    const gl = canvas.getContext('webgl2')!;
    const rgba = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    let visible = 0;
    for (let offset = 3; offset < rgba.length; offset += 4) if (rgba[offset] > 20) visible++;
    return visible;
  });
  const unclipped = await visiblePixels();
  expect(unclipped).toBeGreaterThan(500);
  const clipping = page.locator('#atomic-display').getByRole('combobox', { name: 'Clipping plane' });
  await clipping.selectOption('x');
  await page.getByLabel('Plane offset').fill('90');
  await expect.poll(visiblePixels).toBeLessThan(unclipped / 10);
  await expect(page.locator('[name="clipDistance"]')).toHaveText(/a₀/);
  await clipping.selectOption('custom');
  await page.getByLabel('Normal azimuth / °').fill('125');
  await page.getByLabel('Plane offset').fill('0');
  await expect.poll(visiblePixels).toBeGreaterThan(100);
  await page.getByLabel('Density cross-section').check();
  await expect(page.locator('#atomic-slice')).toBeVisible();
  await expect(page.locator('#atomic-slice figcaption')).toContainText(/Log color scale .* a₀⁻³/);
  expect(await counters()).toEqual({ ...initial, pointsDrawn: 25_000 });
  expect(shaderErrors).toEqual([]);

  await page.getByLabel('Transparent PNG background').check();
  const download = page.waitForEvent('download');
  await page.locator('#export').click();
  const png = await readFile(await (await download).path(), 'base64');
  const [headerAlpha, cornerAlpha] = await page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    return [context.getImageData(0,0,1,1).data[3], context.getImageData(0,canvas.height-1,1,1).data[3]];
  }, png);
  expect([headerAlpha, cornerAlpha]).toEqual([255, 0]);

  await page.reload();
  await expect(page.locator('[data-cloud-progress]')).toHaveText('100,000 samples ready.');
  await expect(page.locator('[name="clip"]')).toHaveValue('custom');
  await expect(page.locator('[name="azimuth"]')).toHaveValue('125');
  await expect(page.locator('#atomic-slice')).toBeVisible();
  await expect.poll(async () => (await counters()).pointsDrawn).toBe(25_000);
});
