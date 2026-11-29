import { chromium } from '../frontend/node_modules/playwright-core/index.mjs';
import { writeFile } from 'node:fs/promises';
const [base, output] = process.argv.slice(2);
const browser = await chromium.launch({channel:'chrome'});
try {
  const runs = [];
  for (let run = 0; run < 5; run++) {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const cdp = await page.context().newCDPSession(page);
    const sample = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return (await cdp.send('Runtime.getHeapUsage')).usedSize;
    };
    const at = performance.now();
    await page.goto(`${base}/#lab=periodic`);
    await page.getByRole('heading',{name:'The periodic explorer',exact:true}).waitFor();
    const periodicMs = performance.now() - at;
    const periodic = {heapBytes:await sample(),canvas:await page.locator('#viewport canvas').count(),jsEncodedBytes:await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>new URL(e.name).pathname.endsWith('.js')).reduce((total,e)=>total+e.encodedBodySize,0))};
    const switchLab = async (name, ready) => {
      const started = performance.now();
      await page.getByRole('button',{name,exact:true}).click();
      await ready();
      return performance.now() - started;
    };
    const atomReady=async()=>{ await page.locator('#loading').waitFor({state:'hidden'}); await page.locator('#scale-readout').filter({hasText:'r₉₉.₉'}).waitFor(); };
    const atomicColdMs = await switchLab('Atomic Explorer',atomReady);
    const memoryStart = await sample();
    const revisits = [];
    for (let i=0;i<10;i++) {
      await switchLab('Periodic Table',()=>page.getByRole('heading',{name:'The periodic explorer',exact:true}).waitFor());
      revisits.push(await switchLab('Atomic Explorer',atomReady));
    }
    const memoryEnd = await sample();
    runs.push({periodicMs,periodic,atomicColdMs,revisits,memoryStart,memoryEnd});
    await page.context().close();
  }
  await writeFile(output,JSON.stringify({browser:browser.version(),runs},null,2));
} finally { await browser.close(); }
