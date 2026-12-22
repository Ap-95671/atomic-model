import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';
const compiled = await build({
  stdin:{contents:"export {checkConfig} from './model'; export {propagate} from './propagate';",
    resolveDir:fileURLToPath(new URL('../frontend/src/science/tdse/',import.meta.url))},
  bundle:true,write:false,format:'esm',
});
const {checkConfig,propagate}=await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
const defaults={dimension:1,method:'fft',boundary:'periodic',initial:'gaussian',potential:'free',grid:256,length:48,duration:2,dt:.05,
  center:-6,centerY:2,momentum:1.4,momentumY:-.5,sigma:1.5,omega:.5,height:2,width:1.5,gap:6,field:0,frequency:0};
let assertions=0;
const close=(actual,expected,tolerance)=>{ assertions++; assert.ok(Math.abs(actual-expected)<tolerance,`${actual} differs from ${expected}, tolerance ${tolerance}`); };
function run(p={}){
  const setup=checkConfig({...defaults,...p});
  const iterator=propagate(setup);
  const frames=[];
  let next=iterator.next();
  while(!next.done){frames.push(next.value);next=iterator.next();}
  return {setup,first:frames[0],last:frames.at(-1),result:next.value};
}
function compare(run, analytic) {
  const {setup,last}=run;
  let residual=0;
  for(let i=0;i<last.real.length;i++){
    const [r,m]=analytic(setup.x[i%setup.config.grid],setup.config.dimension===2?setup.x[Math.floor(i/setup.config.grid)]:0);
    residual+=(r-last.real[i])**2+(m-last.imag[i])**2;
  }
  return Math.sqrt(residual*setup.dx**setup.config.dimension);
}
function gaussian(coord,center,p,sigma,t){
  const s=t/(2*sigma*sigma), offset=coord-center-p*t;
  const magnitude=(2*Math.PI*sigma*sigma)**(-.25)*(1+s*s)**(-.25)*Math.exp(-offset*offset/(4*sigma*sigma*(1+s*s)));
  const phase=p*(coord-p*t/2)+offset*offset*s/(4*sigma*sigma*(1+s*s))-.5*Math.atan(s);
  return [magnitude*Math.cos(phase),magnitude*Math.sin(phase)];
}
const free=run();
close(compare(free,x=>gaussian(x,defaults.center,defaults.momentum,defaults.sigma,2)),0,1e-6);
close(free.last.position[0],-3.2,1e-8);
close(free.last.momentum[0],1.4,1e-8);
close(free.last.energy,1.4**2/2+1/(8*1.5**2),1e-8);
close(free.result.maxEnergyChange,0,1e-9);
close(free.result.maxNormError,0,1e-9);
const hard=run({method:'cn',boundary:'hard-wall',initial:'box',length:8,duration:4,dt:.05});
const E=Math.PI**2/(2*8**2);
const box=x=>[.5*Math.cos(Math.PI*x/8)*Math.cos(4*E),-.5*Math.cos(Math.PI*x/8)*Math.sin(4*E)];
const coarse=run({method:'cn',boundary:'hard-wall',initial:'box',length:8,grid:128,duration:4,dt:.05});
close(compare(hard,box),0,1e-5);
assert.ok(compare(coarse,box)>2*compare(hard,box));assertions++;
close(hard.last.norm,1,1e-9);
close(hard.result.maxEnergyChange,0,1e-9);
const fd=run({method:'cn',boundary:'hard-wall',grid:1024,dt:.005});
close(compare(fd,x=>gaussian(x,defaults.center,defaults.momentum,defaults.sigma,2)),0,.002);
const oscillator={potential:'harmonic',center:0,momentum:0,sigma:1,dt:.1};
const ho=run(oscillator), finer=run({...oscillator,dt:.025});
const ground=x=>{const a=(.5/Math.PI)**.25*Math.exp(-x*x/4);return [a*Math.cos(.5),-a*Math.sin(.5)];};
assert.ok(compare(ho,ground)>10*compare(finer,ground));assertions++;
close(compare(finer,ground),0,4e-5);
const absorber=run({boundary:'absorbing',center:0,momentum:5,duration:6,dt:.025});
assert.ok(absorber.last.norm<.9 && absorber.last.norm>0);assertions++;
assert.equal(absorber.result.maxEnergyChange,null);assertions++;
const forced=run({field:.3,frequency:1,dt:.01});
close(forced.last.momentum[0],1.4-.3*Math.sin(2),3e-6);
assert.equal(forced.result.maxEnergyChange,null);assertions++;
const two=run({dimension:2,grid:128,length:40,sigma:1.5});
close(compare(two,(x,y)=>{
  const [a,b]=gaussian(x,-6,1.4,1.5,2),[c,d]=gaussian(y,2,-.5,1.5,2);
  return [a*c-b*d,a*d+b*c];
}),0,2e-7);
close(two.last.norm,1,1e-9);close(two.last.position[1],1,1e-8);
// Grid columns at ±0.75 coincide with both wall boundaries. The initial
// kinetic energy cancels, leaving the probability in the sampled potential.
for (const [dimension,grid,length] of [[1,128,64],[2,64,32]]) {
  const setup = {dimension,grid,length,width:1.5,center:0,duration:.05};
  const reference = run(setup).first;
  const wall = run({...setup,potential:'barrier'}).first;
  const expected = (wall.energy-reference.energy)/defaults.height;
  // Free columns through slit openings and a zero-height well count too.
  const zero = run({...setup,potential:'finite-well',height:0}).first;
  close(zero.interaction,expected,1e-12);
  if (dimension === 2) {
    const slit = run({...setup,potential:'double-slit'}).first;
    close(slit.interaction,expected,1e-12);
  }
  for (const potential of ['barrier','finite-well',...(dimension===1?['layers']:[])]) {
    const {first,last} = run({...setup,potential,layers:'1.5,2'});
    const occupied = (first.energy-reference.energy)/(potential==='finite-well'?-2:2);
    close(first.interaction,occupied,1e-12);
    if (potential==='layers') {
      // A layer includes the left endpoint and excludes the right one.
      assert.ok(first.right > first.left); assertions++;
    } else {
      close(first.left,(1-expected)/2,1e-12);
      close(first.right,(1-expected)/2,1e-12);
    }
    close(last.left+last.interaction+last.right,last.norm,1e-12);
  }
}
const slits=run({dimension:2,grid:128,length:32,center:-6,centerY:0,momentum:2,momentumY:0,potential:'double-slit',height:10,sigma:2.5,duration:5,dt:.025});
assert.ok(slits.last.right>.05 && slits.last.left>.05);assertions++;
for (let col=0;col<128;col+=16) for(let row=0;row<64;row+=8) {
  const i=row*128+col,j=(127-row)*128+col;
  close(slits.last.real[i],slits.last.real[j],1e-7);
}
const barrier=run({potential:'barrier',grid:1024,length:160,width:2,height:.9,sigma:4,center:-28,momentum:1.6,duration:41,dt:.01+0.001});
const width=barrier.setup.dx*barrier.setup.x.filter(x=>Math.abs(x)<1).length;
let stationary=0;
for(let k=.0005;k<4;k+=.001){
  const e=k*k/2,delta=e-.9;
  const factor=Math.abs(delta)<1e-9 ? width**2/(2*e) :
    (delta>0?Math.sin(width*Math.sqrt(2*delta)):Math.sinh(width*Math.sqrt(-2*delta)))**2/(4*e*Math.abs(delta));
  stationary+=.001*Math.exp(-32*(k-1.6)**2)*Math.sqrt(32/Math.PI)/(1+.9**2*factor);
}
close(barrier.last.right,stationary,.025);
assert.ok(barrier.last.interaction<.004&&barrier.last.edge<.001);assertions++;
for(const patch of [{dimension:3},{boundary:'hard-wall'},{dimension:2,grid:256},{dt:.001,duration:80},{center:-24},{momentum:12,grid:128}]){
  assert.throws(()=>run(patch));assertions++;
}
console.log(`PASS: ${assertions} spatial TDSE checks (complex analytic phase, free and separable propagation, convergence, scattering, absorption and limits).`);
