import { chromium } from '../frontend/node_modules/playwright-core/index.mjs';
import { writeFile } from 'node:fs/promises';

const [baseURL, output, seconds = '1.5', repeat = '3'] = process.argv.slice(2);
if (!baseURL || !output) throw new Error('Usage: node scripts/profile_orbital_cloud.mjs BASE_URL OUTPUT_JSON');
const sampleMs=Number(seconds)*1000,repetitions=Number(repeat);
if(!Number.isFinite(sampleMs)||sampleMs<500||sampleMs>60_000||!Number.isInteger(repetitions)||repetitions<1||repetitions>10)throw new Error('Use 0.5–60 seconds and 1–10 repetitions');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto(`${baseURL}/#lab=atomic`);
  await page.locator('#viewport canvas').waitFor();
  await page.locator('#scale-readout').filter({ hasText: 'r₉₉.₉' }).waitFor();
  const gpu = await page.locator('#viewport canvas').evaluate(canvas => {
    const gl = canvas.getContext('webgl2');
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return {renderer:gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER), timerQueryAvailable:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')};
  });
  await page.locator('#display-toggle').click();
  await page.locator('#atomic-display > summary').click();
  await page.locator('.scene-settings > summary').click();
  const sampleCount = page.getByLabel('Cloud samples');
  const results = [];
  for (const count of [100_000, 1_000_000]) {
    for (let repetition = 0; repetition < repetitions; repetition++) {
      await sampleCount.selectOption('standard');
      const start = performance.now();
      await sampleCount.selectOption(String(count));
      await page.locator('[data-cloud-progress]').getByText(`${count.toLocaleString('en-US')} samples ready.`).waitFor();
      const readyMs = performance.now() - start;
      await page.locator('#rotate').check();
      const frameIntervals = await page.evaluate(async duration => new Promise(resolve => {
        const intervals = [];
        let previous = 0;
        let start;
        const measure = now => {
          start ??= now;
          if (previous) intervals.push(now - previous);
          previous = now;
          if (now - start < duration) requestAnimationFrame(measure);
          else resolve(intervals);
        };
        requestAnimationFrame(measure);
      }),sampleMs);
      await page.locator('#rotate').uncheck();
      results.push({ count, readyMs, frameIntervals });
    }
  }
  await writeFile(output, JSON.stringify({ browser: browser.version(), ...gpu, sampleMs, results }, null, 2) + '\n');
} finally {
  await browser.close();
}
