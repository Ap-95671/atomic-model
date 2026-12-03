import { chromium } from '../frontend/node_modules/playwright-core/index.mjs';
import { writeFile } from 'node:fs/promises';

const [base, output] = process.argv.slice(2);
if (!base || !output) throw new Error('Usage: node scripts/profile_live_atom.mjs BASE_URL OUTPUT_JSON');

const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  await page.addInitScript(()=>{
    const stats = {allocatedBytes:[], vertices:[]};
    window.qalProfile = stats;
    const gl = WebGL2RenderingContext.prototype;
    const allocate = gl.bufferData;
    gl.bufferData = function (...args) {
      if (ArrayBuffer.isView(args[1]) && args[1].byteLength >= 400_000) stats.allocatedBytes.push(args[1].byteLength);
      return Reflect.apply(allocate,this,args);
    };
    const draw = gl.drawArrays;
    gl.drawArrays = function(mode, first, count){
      if(mode===this.POINTS) stats.vertices.push(count);
      return draw.call(this,mode,first,count);
    };
  });
  const results=[];
  let gpu;
  for (const z of [26,92]) {
    const route=new URLSearchParams({lab:'atomic',experience:'live',session:'atomic',params:JSON.stringify({z:String(z),scope:'ground'})});
    await page.goto(base+'/#'+route);
    await page.waitForFunction(z=>document.getElementById('atomic-z')?.textContent===String(z),z);
    const status = page.locator('#live-status');
    await status.getByText(/probability samples ready/).waitFor();
    const renderSettings=page.locator('#atomic-render-settings');
    if(!await renderSettings.isVisible())await page.locator('#display-toggle').click();
    const quality = page.locator('[data-live-setting=quality]');
    const scene=page.locator('.scene-settings');
    if(!await scene.evaluate(el=>el.open))await scene.locator('summary').click();
    const rotation=page.locator('#rotate');
    gpu ??= await page.locator('#viewport canvas').evaluate(canvas=>{
      const gl=canvas.getContext('webgl2');
      const extension=gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(extension?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
    });
    for (const count of [100_000,1_000_000]) for(let run=0;run<3;run++){
      await quality.selectOption('10000');
      await status.getByText(/10,000 probability samples ready/).waitFor();
      await page.evaluate(()=>{window.qalProfile.allocatedBytes.length=0;});
      const start=performance.now();
      await quality.selectOption(String(count));
      await status.getByText(new RegExp(count.toLocaleString()+' probability samples ready')).waitFor();
      const readyMs=performance.now()-start;
      await rotation.check();
      const frames=await page.evaluate(()=>new Promise(resolve=>{
        const frameIntervals=[];
        let start,previous;
        window.qalProfile.vertices.length=0;
        const step=now=>{
          start??=now;
          if(previous!==undefined)frameIntervals.push(now-previous);
          previous=now;
          if(now-start<1500)requestAnimationFrame(step);
          else resolve({frameIntervals,vertices:window.qalProfile.vertices.slice()});
        };
        requestAnimationFrame(step);
      }));
      await rotation.uncheck();
      const allocations=await page.evaluate(()=>window.qalProfile.allocatedBytes.slice());
      results.push({z,count,run,readyMs,largeWebGlBufferBytes:allocations, ...frames});
    }
  }
  await writeFile(output,JSON.stringify({browser:browser.version(),gpu,results},null,2)+'\n');
} finally { await browser.close(); }
