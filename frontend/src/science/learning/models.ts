import { dirichletEnergies } from '../tdse/eigen';
import { random } from '../../static/math';

const square=(x:number)=>x*x;
const dot=(a:number[],b:number[])=>a.reduce((sum,value,i)=>sum+value*b[i],0);
const rms=(values:number[])=>Math.sqrt(dot(values,values)/values.length);
const samples=(lower:number,upper:number,count:number)=>Array.from({length:count},(_,i)=>lower+(upper-lower)*i/(count-1));
function range(value:number,min:number,max:number,name:string,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw new Error(name+' is outside the supported range.');
}

/** Solve the regularized normal equations by Cholesky factorization. */
export function ridge(rows:number[][], targets:number[], penalty:number){
  const n=rows[0].length, factor=Array.from({length:n},()=>Array<number>(n).fill(0)), rhs=Array<number>(n).fill(0);
  for(const [k,row] of rows.entries())for(let i=0;i<n;i++){
    rhs[i]+=row[i]*targets[k];
    for(let j=0;j<=i;j++)factor[i][j]+=row[i]*row[j];
  }
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
    let value=factor[i][j]+(i===j?penalty:0);
    for(let k=0;k<j;k++)value-=factor[i][k]*factor[j][k];
    if(i===j&&value<=0)throw new Error('The regularized fitting system became singular.');
    factor[i][j]=i===j?Math.sqrt(value):value/factor[j][j];
  }
  for(let i=0;i<n;i++){
    for(let j=0;j<i;j++)rhs[i]-=factor[i][j]*rhs[j];
    rhs[i]/=factor[i][i];
  }
  for(let i=n-1;i>=0;i--){
    for(let j=i+1;j<n;j++)rhs[i]-=factor[j][i]*rhs[j];
    rhs[i]/=factor[i][i];
  }
  return rhs;
}

export function trainPoisson(amplitude:number,left:number,right:number,width:number,seed:number){
  range(amplitude,-10,10,'Source amplitude');range(left,-5,5,'Left boundary');range(right,-5,5,'Right boundary');
  range(width,4,24,'Hidden width',true);range(seed,0,0xffffffff,'Seed',true);
  const rng=random(seed), hidden=Array.from({length:width},(_,i)=>({slope:2+5*rng(),center:(i+rng())/width}));
  const feature=(x:number,derivative:boolean)=>hidden.map(({slope,center})=>{
    const y=Math.tanh(slope*(x-center)), window=x*(1-x);
    if(!derivative)return window*y;
    const prime=slope*(1-y*y), second=-2*slope*y*prime;
    return 2*y-2*(1-2*x)*prime-window*second;
  });
  const collocation=samples(0,1,64), source=(x:number)=>amplitude*Math.sin(Math.PI*x);
  const target=collocation.map(source), rows=collocation.map(x=>feature(x,true));
  const weights=ridge(rows,target,1e-10);
  const x=samples(0,1,257), linear=(x:number)=>left+(right-left)*x;
  const fit=x.map(x=>linear(x)+dot(feature(x,false),weights));
  const exact=x.map(x=>linear(x)+source(x)/Math.PI**2);
  const h=1/(x.length-1), eigen=4*square(Math.sin(Math.PI*h/2))/square(h);
  const fd=x.map(x=>linear(x)+source(x)/eigen);
  const residual=x.map(x=>dot(feature(x,true),weights)-source(x));
  return {x,fit,exact,fd,residual,weights,
    initialLoss:square(rms(target)),trainingLoss:square(rms(rows.map((row,i)=>dot(row,weights)-target[i]))),
    maxError:Math.max(...fit.map((y,i)=>Math.abs(y-exact[i]))),residualRms:rms(residual)};
}

export function variationalOscillator(omega:number,epochs:number){
  range(omega,.25,3,'Oscillator frequency');range(epochs,10,250,'Optimization steps',true);
  const x=samples(-12,12,769), h=x[1]-x[0], potential=x.map(v=>.5*square(omega*v));
  function evaluate(alpha:number,weight:number,retain=false){
    let norm=0,energy=0;
    const wave:number[]=[];
    for(const [i,v] of x.entries()){
      const y=Math.tanh(v), g=Math.exp(-.5*alpha*v*v), psi=g*(1+weight*y*y);
      const derivative=2*weight*g*y*(1-y*y)-alpha*v*psi;
      const quadrature=i===0||i===x.length-1?1:i%2?4:2;
      norm+=quadrature*psi*psi;energy+=quadrature*(.5*derivative*derivative+potential[i]*psi*psi);
      if(retain)wave.push(psi);
    }
    return {energy:energy/norm,wave:wave.map(v=>v/Math.sqrt(norm*h/3))};
  }
  let logAlpha=Math.log(.8), weight=.4, step=.35, best=evaluate(Math.exp(logAlpha),weight).energy;
  const history=[best];
  for(let i=0;i<epochs;i++){
    const start=best, a=logAlpha, w=weight;
    for(const [nextA,nextW] of [[a-step,w],[a+step,w],[a,w-step],[a,w+step]]){
      const alpha=Math.exp(nextA);
      if(alpha<.05||alpha>6||nextW<-.85||nextW>2)continue;
      const energy=evaluate(alpha,nextW).energy;
      if(energy<best){best=energy;logAlpha=nextA;weight=nextW;}
    }
    if(best===start)step*=.55;
    history.push(best);
    if(step<1e-7)break;
  }
  const alpha=Math.exp(logAlpha), result=evaluate(alpha,weight,true);
  const exact=x.map(v=>(omega/Math.PI)**.25*Math.exp(-.5*omega*v*v));
  const fd=dirichletEnergies(Float64Array.from(potential.slice(1,-1)),h,1,1)[0];
  return {...result,x,exact,fd,alpha,weight,history,l2:Math.sqrt(h*dot(result.wave.map((v,i)=>v-exact[i]),result.wave.map((v,i)=>v-exact[i])))};
}

export interface Observation {t:number;y:number}
export function parseObservationCsv(source:string){
  if(new TextEncoder().encode(source).length>16384)throw new Error('Observation CSV exceeds 16 KiB.');
  const lines=source.trim().split(/\r?\n/).map(line=>line.trim());
  if(/^t(?:ime)?,\s*(?:y|value)$/i.test(lines[0]))lines.shift();
  if(lines.length<4||lines.length>300)throw new Error('Use 4–300 observations with two numeric columns: t,y.');
  return lines.map(line=>{
    const parts=line.split(',').map(v=>v.trim());
    if(parts.length!==2||parts.some(value=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)))
      throw new Error('Use plain, comma-separated numerical columns.');
    return {t:Number(parts[0]),y:Number(parts[1])};
  });
}
export function syntheticObservations(rate:number,noise:number,seed:number){
  range(rate,.05,5,'Synthetic rate');range(noise,0,.25,'Noise standard deviation');
  range(seed,0,0xffffffff,'Seed',true);
  const rng=random(seed);
  return samples(0,6,41).map(t=>({t,y:2*Math.exp(-rate*t)+noise*Math.sqrt(-2*Math.log(Math.max(rng(),1e-16)))*Math.cos(2*Math.PI*rng())}));
}
export function fitExponential(observations:Observation[],lower:number,upper:number){
  range(lower,.001,10,'Lower rate');range(upper,.001,10,'Upper rate');
  if(upper<=lower)throw new Error('Use an increasing rate interval.');
  if(observations.length<4||observations.length>300||observations.some(({t,y})=>!Number.isFinite(t)||t<0||t>10000||!Number.isFinite(y)||Math.abs(y)>1e6))
    throw new Error('Provide 4–300 finite observations, time within 0–10,000, and values within ±1,000,000.');
  const sorted=[...observations].sort((a,b)=>a.t-b.t), t0=sorted[0].t, t=sorted.map(p=>p.t-t0), observed=sorted.map(p=>p.y);
  if(new Set(t).size<4)throw new Error('Use at least four distinct observation times.');
  function profile(rate:number){
    const basis=t.map(x=>Math.exp(-rate*x)), amp=Math.max(0,dot(basis,observed)/dot(basis,basis));
    const residual=observed.map((y,i)=>y-amp*basis[i]);
    return {rate,amp,residual,basis,sse:dot(residual,residual)};
  }
  const scan=samples(lower,upper,81).map(profile);
  let best=scan.reduce((best,current)=>current.sse<best.sse?current:best);
  const index=scan.indexOf(best);
  let a=scan[Math.max(0,index-1)].rate, b=scan[Math.min(scan.length-1,index+1)].rate;
  const ratio=(Math.sqrt(5)-1)/2, history=[best.sse];
  let left=profile(b-ratio*(b-a)),right=profile(a+ratio*(b-a));
  for(let i=0;i<40;i++){
    if(left.sse<right.sse){b=right.rate;right=left;left=profile(b-ratio*(b-a));}
    else{a=left.rate;left=right;right=profile(a+ratio*(b-a));}
    for(const candidate of [left,right])if(candidate.sse<best.sse)best=candidate;
    history.push(best.sse);
  }
  const {rate,amp,basis,residual,sse}=best;
  if(amp<=0)throw new Error('The positive-amplitude exponential is not identifiable from these observations.');
  const dRate=basis.map((v,i)=>-amp*t[i]*v), dAmp2=dot(basis,basis);
  const info=dot(dRate,dRate)-square(dot(basis,dRate))/dAmp2;
  const interior=rate>lower+1e-6*(upper-lower)&&rate<upper-1e-6*(upper-lower);
  const uncertainty=interior&&info>1e-12?Math.sqrt(sse/(t.length-2)/info):null;
  return {rate,amp,t0,t:t.map(t=>t+t0),observed,fit:basis.map(v=>v*amp),residual,history,
    rms:rms(residual),uncertainty,boundary:!interior};
}

export function fitPairPotential(epsilon:number,sigma:number,count:number){
  range(epsilon,.1,5,'Well depth');range(sigma,.5,5,'Length parameter');range(count,10,50,'Training points',true);
  const centers=samples(.30,1.15,24), width=.075;
  // Work in reciprocal separation so the short-distance repulsive branch has more resolution.
  const features=(r:number)=>centers.map(c=>Math.exp(-.5*square((1/r-c)/width)));
  const forces=(r:number)=>features(r).map((value,i)=>-value*(1/r-centers[i])/square(r*width));
  const energy=(r:number)=>4*(r**-12-r**-6), force=(r:number)=>24*(2*r**-13-r**-7);
  const train=samples(.95,2.6,count), x=train.slice(1).map((value,i)=>(value+train[i])/2);
  const weight=.10;
  const weights=ridge([...train.map(features),...train.map(r=>forces(r).map(v=>weight*v))],
    [...train.map(energy),...train.map(r=>force(r)*weight)],1e-6);
  const predictedEnergy=x.map(r=>epsilon*dot(features(r),weights)), exactEnergy=x.map(r=>epsilon*energy(r));
  const predictedForce=x.map(r=>epsilon/sigma*dot(forces(r),weights)), exactForce=x.map(r=>epsilon/sigma*force(r));
  return {x:x.map(r=>r*sigma),predictedEnergy,exactEnergy,predictedForce,exactForce,weights,
    trainEnergyRms:epsilon*rms(train.map(r=>dot(features(r),weights)-energy(r))),
    energyRms:rms(predictedEnergy.map((v,i)=>v-exactEnergy[i])),forceRms:rms(predictedForce.map((v,i)=>v-exactForce[i]))};
}
