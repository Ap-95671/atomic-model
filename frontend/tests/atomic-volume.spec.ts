import {test,expect} from '@playwright/test';

test('density volume handles repeated elements, orbitals and routes with a bounded set of live textures',async({page,browserName})=>{
  if(process.env.QAL_STATIC_TEST==='1')await page.route('**/api/**',r=>r.abort());
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype;
    const create=gl.createTexture, remove=gl.deleteTexture;
    const live=new Set<WebGLTexture>();
    gl.createTexture=function(){const value=create.call(this);if(value)live.add(value);return value;};
    gl.deleteTexture=function(value){if(value)live.delete(value);return remove.call(this,value);};
    Object.assign(window,{volumeTextures:()=>live.size});
  });
  const shaderErrors:string[]=[];
  page.on('console',m=>{if(m.type()==='error'&&/shader/i.test(m.text()))shaderErrors.push(m.text());});
  await page.goto('/#lab=atomic');
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#display-toggle').click();
  await page.getByText('Particle styling & clipping',{exact:true}).click();
  await page.getByLabel('Density volume',{exact:true}).check();
  const peak=page.locator('[data-volume-state]');
  await expect(peak).toContainText('Sampled peak');
  const canvas=page.locator('#viewport canvas');
  const picture=()=>canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL());
  const textures=()=>page.evaluate(()=>((window as unknown as {volumeTextures:()=>number}).volumeTextures()));
  await page.waitForTimeout(140);
  const initialTextures=await textures();
  const baseline=await picture();
  await page.locator('[name=volumeThreshold]').fill('25');
  await expect.poll(picture).not.toBe(baseline);
  await page.locator('[name=volumeSamples]').selectOption('40');
  await page.locator('#orbital-scope').selectOption('explore');
  for(let i=0;i<8;i++){
    await page.locator('#open-table').click();
    await page.locator('#element-search').fill(i%2?'Hydrogen':'Helium');
    await page.locator(i%2?'[data-z="1"]':'[data-z="2"]').click();
    await expect(page.locator('#element-name')).toHaveText(i%2?'Hydrogen':'Helium');
    await page.locator('#orbital-scope').selectOption('explore');
    await expect(peak).toContainText('Sampled peak');
    await page.locator('[data-family="1"]').click();
    await expect(peak).toContainText('Sampled peak');
    await page.getByRole('button',{name:'Periodic Table',exact:true}).click();
    await expect(page.locator('#periodic-page-grid button')).toHaveCount(118);
    await page.getByRole('button',{name:'Atomic Explorer',exact:true}).click();
    await expect(peak).toContainText('Sampled peak');
  }
  if(browserName==='chromium')await expect.poll(textures).toBeLessThanOrEqual(initialTextures+3);
  expect(shaderErrors).toEqual([]);
});

test('Chromium exports a bounded viewport animation',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Encoder workflow is validated in Chrome');
  await page.goto('/#lab=atomic');
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#display-toggle').click();
  await page.getByText('Particle styling & clipping',{exact:true}).click();
  const recording=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export 4-second animation'}).click();
  const file=await recording;
  expect(file.suggestedFilename()).toMatch(/qal-orbital\.(webm|mp4)$/);
  expect(await file.failure()).toBeNull();
  await expect(page.locator('[data-motion-status]')).toHaveText('Animation exported.');
});

test('WebGL context restoration repaints an idle orbital without changing controls',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Requires Chromium WEBGL_lose_context automation');
  await page.goto('/#lab=atomic');
  await expect(page.locator('#loading')).toBeHidden();
  const canvas=page.locator('#viewport canvas');
  const restored=await canvas.evaluate(async(c:HTMLCanvasElement)=>{
    const gl=c.getContext('webgl2')!;
    const test=gl.getExtension('WEBGL_lose_context');
    if(!test)return false;
    return new Promise<boolean>(resolve=>{
      c.addEventListener('webglcontextrestored',()=>resolve(true),{once:true});
      c.addEventListener('webglcontextlost',e=>{
        e.preventDefault();setTimeout(()=>test.restoreContext(),100);
      },{once:true});
      test.loseContext();
      setTimeout(()=>resolve(false),3500);
    });
  });
  expect(restored).toBe(true);
  await expect.poll(()=>canvas.evaluate((c:HTMLCanvasElement)=>{
    const gl=c.getContext('webgl2')!, pixels=new Uint8Array(c.width*c.height*4);
    gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return pixels.some((v,i)=>i%4===3&&v!==0);
  })).toBe(true);
  await expect(page.locator('#orbital-title')).toHaveText('1s');
});
