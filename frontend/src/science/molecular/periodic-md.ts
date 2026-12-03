import { random } from '../../static/math';

export const mdSchema='qal-periodic-lj-v1';
export const mdUnits={position:'sigma',time:'sigma sqrt(m/epsilon)',energy:'epsilon',temperature:'epsilon/k_B',velocity:'sqrt(epsilon/m)'};
export interface PeriodicConfig {
  cells:number; density:number; temperature:number; dt:number; steps:number; collisionRate:number; seed:number;
}
export function checkPeriodicConfig(config:PeriodicConfig){
  const limits:[keyof PeriodicConfig,number,number,boolean?][]=[
    ['cells',3,4,true],['density',.15,.85],['temperature',.05,2],['dt',.0005,.005],
    ['steps',10,2500,true],['collisionRate',0,4],['seed',0,0xffffffff,true],
  ];
  for(const [key,min,max,integer] of limits){
    const value=config[key];
    if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))
      throw new Error('Invalid periodic MD setting: '+key+'.');
  }
}
const energyAt=(r:number)=>4*(r**-12-r**-6);
const forceAt=(r:number)=>24*(2*r**-13-r**-7);

export function simulatePeriodic(config:PeriodicConfig){
  checkPeriodicConfig(config);
  const {cells,density,temperature,dt,steps,seed,collisionRate}=config;
  const count=cells**3, degrees=3*count-3, box=Math.cbrt(count/density), cutoff=Math.min(2.5,box/2), cutoff2=cutoff**2;
  const cutoffForce=forceAt(cutoff), cutoffEnergy=energyAt(cutoff), collision=-Math.expm1(-collisionRate*dt);
  const positions=new Float64Array(3*count), velocities=new Float64Array(3*count), forces=new Float64Array(3*count);
  const rng=random(seed), gaussian=()=>Math.sqrt(-2*Math.log(Math.max(1e-14,rng())))*Math.cos(2*Math.PI*rng());
  const spacing=box/cells, thermalSpeed=Math.sqrt(temperature);
  for(let i=0;i<count;i++){
    positions[3*i]=(i%cells+.5)*spacing;
    positions[3*i+1]=(Math.floor(i/cells)%cells+.5)*spacing;
    positions[3*i+2]=(Math.floor(i/(cells*cells))+.5)*spacing;
  }
  for(let i=0;i<velocities.length;i++)velocities[i]=thermalSpeed*gaussian();
  for(let axis=0;axis<3;axis++){
    let average=0;
    for(let i=axis;i<velocities.length;i+=3)average+=velocities[i]/count;
    for(let i=axis;i<velocities.length;i+=3)velocities[i]-=average;
  }
  const kinetic=()=>.5*velocities.reduce((sum,v)=>sum+v*v,0);
  const initialScale=Math.sqrt(.5*degrees*temperature/kinetic());
  for(let i=0;i<velocities.length;i++)velocities[i]*=initialScale;
  function computeForces(){
    forces.fill(0);
    let potential=0;
    for(let i=0;i<forces.length;i+=3)for(let j=i+3;j<forces.length;j+=3){
      let dx=positions[i]-positions[j],dy=positions[i+1]-positions[j+1],dz=positions[i+2]-positions[j+2];
      dx-=box*Math.round(dx/box);dy-=box*Math.round(dy/box);dz-=box*Math.round(dz/box);
      const distance2=dx*dx+dy*dy+dz*dz;
      if(distance2>=cutoff2)continue;
      if(distance2<.36)throw new Error('Particles approached within 0.6 σ. Reduce the time step, density or temperature.');
      const r=Math.sqrt(distance2), inverse6=1/(distance2*distance2*distance2);
      const factor=(24*inverse6*(2*inverse6-1)/r-cutoffForce)/r;
      forces[i]+=dx*factor;forces[i+1]+=dy*factor;forces[i+2]+=dz*factor;
      forces[j]-=dx*factor;forces[j+1]-=dy*factor;forces[j+2]-=dz*factor;
      potential+=4*inverse6*(inverse6-1)-cutoffEnergy+(r-cutoff)*cutoffForce;
    }
    return potential;
  }
  const stride=Math.ceil(steps/150);
  const frames:{time:number;positions:number[];velocities:number[];potential:number;kinetic:number;energy:number;temperature:number}[]=[];
  let potential=computeForces(), initialEnergy=potential+kinetic(), maxEnergyChange=0, collisions=0;
  function save(step:number,k:number){
    const momentum=[0,0,0];
    for(let i=0;i<velocities.length;i++)momentum[i%3]+=velocities[i];
    const translation=momentum.reduce((sum,value)=>sum+value*value,0)/(2*count);
    frames.push({time:step*dt,positions:Array.from(positions),velocities:Array.from(velocities),potential,
      kinetic:k,energy:k+potential,temperature:2*(k-translation)/degrees});
  }
  save(0,kinetic());
  for(let step=1;step<=steps;step++){
    for(let i=0;i<positions.length;i++){
      velocities[i]+=.5*dt*forces[i];
      const next=positions[i]+dt*velocities[i];
      positions[i]=next-box*Math.floor(next/box);
    }
    potential=computeForces();
    for(let i=0;i<velocities.length;i++)velocities[i]+=.5*dt*forces[i];
    if(collisionRate>0)for(let i=0;i<velocities.length;i+=3)if(rng()<collision){
      for(let axis=0;axis<3;axis++)velocities[i+axis]=thermalSpeed*gaussian();
      collisions++;
    }
    const k=kinetic();
    if(!Number.isFinite(k+potential))throw new Error('The integration became nonfinite.');
    maxEnergyChange=Math.max(maxEnergyChange,Math.abs(k+potential-initialEnergy));
    if(step%stride===0||step===steps)save(step,k);
  }
  return {config,count,box,cutoff,stride,frames,maxEnergyChange,collisions};
}
