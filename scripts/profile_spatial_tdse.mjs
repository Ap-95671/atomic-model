import { chromium } from '../frontend/node_modules/playwright-core/index.mjs';
import { writeFile } from 'node:fs/promises';
const [base,output]=process.argv.slice(2);
if(!base||!output)throw new Error('Usage: node scripts/profile_spatial_tdse.mjs BASE_URL OUTPUT_JSON');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  await page.route('**/api/**',r=>r.abort());
  await page.goto(`${base}/#lab=dynamics&tool=spatial`);
  const calculate=page.getByRole('button',{name:'Calculate',exact:true});
  const samples=[];
  for(const dimension of [1,2]){
    await page.locator('[name=dimension]').selectOption(String(dimension));
    for(let sample=0;sample<3;sample++){
      const before=performance.now();
      await calculate.click();
      await page.locator('.lab-status').getByText('Browser result ready.',{exact:true}).waitFor();
      samples.push({dimension,grid:Number(await page.locator('[name=spatial_grid]').inputValue()),steps:200,readyMs:performance.now()-before});
    }
  }
  await writeFile(output,JSON.stringify({browser:browser.version(),samples},null,2));
}finally{await browser.close();}
