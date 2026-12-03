import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';
const compiled=await build({stdin:{contents:"export {opticalBloch} from './optical-bloch';export {coulombDensityCube} from './orbital-volume';",
  resolveDir:fileURLToPath(new URL('../frontend/src/science/',import.meta.url))},bundle:true,write:false,format:'esm'});
const {opticalBloch,coulombDensityCube}=await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
let checks=0;
const close=(a,b,tolerance)=>{checks++;assert.ok(Math.abs(a-b)<tolerance,`${a} differs from ${b}, tolerance ${tolerance}`);};
const decay=opticalBloch(0,0,4,true,.7,.4);
close(decay.upperPopulation.at(-1),Math.exp(-2.8),1e-12);
close(decay.coherence.at(-1),0,1e-14);
close(decay.relaxationRate.at(-1),.7*Math.exp(-2.8),1e-12);
const rates={omega:2*Math.PI*.34,delta:2*Math.PI*.17,gamma1:.6,gamma2:.3+.22};
const d=opticalBloch(.34,.17,3,false,.6,.22);
const {omega,delta,gamma1,gamma2}=rates;
const slope=([x,y,z])=>[delta*y-gamma2*x,-delta*x-omega*z-gamma2*y,omega*y-gamma1*(z+1)];
const plus=(y,k,scale)=>y.map((v,i)=>v+k[i]*scale);
let ref=[0,0,-1],h=3/9600;
for(let i=0;i<9600;i++){
  const a=slope(ref),b=slope(plus(ref,a,h/2)),c=slope(plus(ref,b,h/2)),e=slope(plus(ref,c,h));
  ref=ref.map((v,k)=>v+h*(a[k]+2*b[k]+2*c[k]+e[k])/6);
}
close(d.upperPopulation.at(-1),(1+ref[2])/2,1e-5);
close(d.coherence.at(-1),Math.hypot(ref[0],ref[1])/2,1e-5);
close(d.steadyStateUpper[240],d.steadyStateUpper[200]/2,1e-12);
const weak=opticalBloch(1e-6,0,1,false,.4,.3);
close(weak.fwhmGHz,.5/Math.PI,1e-8);
for(let i=0;i<d.timeNs.length;i++){
  const p=d.upperPopulation[i];
  assert.ok(p>=0&&p<=1);checks++;
  assert.ok(d.coherence[i]**2<=p*(1-p)+1e-12);checks++;
}
assert.throws(()=>opticalBloch(1,50,1000,false,2,0));checks++;
const n=49,extent=6,scale=1.2,mid=24;
const index=(x,y,z)=>(z*n+y)*n+x;
const s=coulombDensityCube({n:1,l:0,m:0,basis:'real'},extent,scale,n);
const onAxis=(i)=>(2*(i+.5)/n-1)*extent;
close(s[index(mid,mid,mid)],1/(Math.PI*scale**3),1e-8);
for(let i=0;i<n;i+=4)close(s[index(i,mid,mid)],Math.exp(-2*Math.abs(onAxis(i))/scale)/(Math.PI*scale**3),1e-8);
const p=coulombDensityCube({n:2,l:1,m:0,basis:'real'},extent,scale,n);
for(let y=0;y<n;y+=3)for(let x=0;x<n;x+=3)close(p[index(x,y,mid)],0,1e-14);
console.log(`PASS: ${checks} optical Bloch and volume checks (RK4 reference, decay, line width, positivity and analytical density samples).`);
