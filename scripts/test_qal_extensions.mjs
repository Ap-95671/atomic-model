import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';
const compiled=await build({stdin:{contents:`
export * from './tdse/model';
export * from './tdse/eigen';
export * from './tdse/convergence';
export * from './tdse/propagate';
export * from './molecular/structure';
export * from './nuclear/nuclides';
export * from './nuclear/hyperfine';
export * from './nuclear/ionization';
export * from './materials/crystal';
export * from './materials/cif';
export * from './materials/nanomaterials';
export * from './research/notebook';
export * from './learning/models';
export * from './molecular/periodic-md';
export * from './slice-density';
export * from './learning/polarizability';
`,resolveDir:fileURLToPath(new URL('../frontend/src/science/',import.meta.url))},bundle:true,write:false,format:'esm'});
const science=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const {checkConfig,propagate,compareFinal,dirichletEnergies,dirichletStates,separableDirichletStates,
  parseXyz,writeXyz,parseMol,writeMol,parsePdb,writePdb,inspectMolecule,
  nuclides,nuclearProperties,decayFractions,decayExperiment,hydrogenHyperfine,hydrogenReferenceHz,ionization,
  explicitCif,crystalGeometry,parseCif,nanomaterial,canonicalRoute,configurationId,runSweep,defaultSweep,
  trainPoisson,variationalOscillator,fitExponential,syntheticObservations,fitPairPotential,parseObservationCsv,simulatePeriodic,
  densitySliceCpu,densityError,polarizabilityBenchmark}=science;
const close=(a,b,tolerance)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b} with tolerance ${tolerance}`);
const base={dimension:1,method:'cn',boundary:'hard-wall',initial:'box',potential:'free',grid:128,length:8,duration:2,dt:.01,
  center:0,centerY:0,momentum:0,momentumY:0,sigma:2,omega:.5,height:2,width:1.5,gap:6,field:0,frequency:0};
function solve(params){
  const setup=checkConfig({...base,...params});
  const iter=propagate(setup);
  let next=iter.next(),last=next.value;
  while(!next.done){last=next.value;next=iter.next();}
  return {setup,last,result:next.value};
}
for(const mass of [.5,1,2]){
  const n=128, dx=8/(n+1), v=new Float64Array(n);
  const energies=dirichletEnergies(v,dx,mass,6), states=dirichletStates(v,dx,mass,energies);
  for(const [i,{state,residual}] of states.entries()){
    const k=(i+1)*Math.PI/(n+1), expected=(1-Math.cos(k))/(mass*dx*dx);
    close(energies[i],expected,1e-10);
    close(residual,0,1e-9);
    const overlap=state.reduce((sum,value,j)=>sum+value*.5*Math.sin(k*(j+1)),0)*dx;
    close(Math.abs(overlap),1,1e-12);
    for(const [j,other] of states.entries())close(state.reduce((sum,value,k)=>sum+value*other.state[k],0)*dx,i===j?1:0,1e-12);
  }
  const low=solve({mass,grid:128}), high=solve({mass,grid:256});
  const errors=compareFinal(low.last,low.setup,high.last,high.setup);
  close(errors.normDifference,0,1e-10);
  close(errors.waveError,0,1e-6);
  assert.ok(errors.energyDifference>0);
  const continuum=Math.PI**2/(128*mass);
  close((continuum-low.last.energy)/(continuum-high.last.energy),((257)/(129))**2,.002);
}
const coarse=solve({dimension:2,method:'fft',boundary:'periodic',initial:'gaussian',grid:64,length:32,sigma:2,momentum:.7,dt:.025,stationary2d:true});
const fine=solve({dimension:2,method:'fft',boundary:'periodic',initial:'gaussian',grid:128,length:32,sigma:2,momentum:.7,dt:.025,stationary2d:true});
const joint=compareFinal(coarse.last,coarse.setup,fine.last,fine.setup);
close(joint.normDifference,0,1e-10);close(joint.waveError,0,2e-4);close(joint.densityError,0,2e-4);
const states=coarse.result.eigen2d.states;
close(states[1].energy,states[2].energy,1e-11);
const exactSquareGround=Math.PI**2/32**2;
close((exactSquareGround-states[0].energy)/(exactSquareGround-fine.result.eigen2d.states[0].energy),(129/65)**2,.002);
assert.ok(states.every(({residual})=>residual<1e-9));
const n=64, dx=32/(n+1);
assert.equal(separableDirichletStates(Float64Array.from({length:n*n},(_,i)=>(i%n)*Math.floor(i/n)*.02),n,dx,1,6),null);
const layers=solve({method:'fft',boundary:'absorbing',initial:'gaussian',potential:'layers',mass:2,layers:'1.5,1\n4,0\n1.5,1',
  length:48,grid:512,center:-10,momentum:1.2,duration:4});
assert.ok(layers.result.potential.some(v=>v===1));
assert.ok(layers.last.norm<=1+1e-10);
close(layers.last.left+layers.last.interaction+layers.last.right,layers.last.norm,1e-10);
const water={atoms:[{symbol:'O',position:[0,0,0]},{symbol:'H',position:[.96,0,0]},{symbol:'H',position:[-.24,.93,0]}],bonds:[{a:0,b:1,order:1},{a:0,b:2,order:2}]};
assert.deepEqual(parseXyz(writeXyz(water)),{atoms:water.atoms,bonds:[]});
assert.deepEqual(parseMol(writeMol(water)),water);
assert.deepEqual(parsePdb(writePdb(water)),{atoms:water.atoms,bonds:water.bonds.map(bond=>({...bond,order:1}))});
assert.throws(()=>parseXyz('2\n\nH 0 0 0\nH 0 0 0'),/apart/);
assert.throws(()=>parseXyz('1\n\nH 1e309 0 0'),/finite/);
assert.throws(()=>parseMol(writeMol(water)+'$$$$\n'+writeMol(water)),/one/);
close(inspectMolecule(water).mass,18.015,1e-12);
for(const [id, nuclide] of Object.entries(nuclides)){
  if(!nuclide.daughter)continue;
  const daughter=nuclides[nuclide.daughter];
  const deltas={'α':[-4,-2],'β−':[0,1],'γ / IT':[0,0]};
  assert.deepEqual([daughter.a-nuclide.a,daughter.z-nuclide.z],deltas[nuclide.mode]);
  const [{expected,observed}]=decayExperiment(id,10000,1,1729).frames.slice(-1);
  close(expected[0],5000,1e-9);
  close(observed[0],5000,5*Math.sqrt(10000*.5*.5));
  assert.equal(observed.reduce((a,b)=>a+b),10000);
  close(expected.reduce((a,b)=>a+b),10000,1e-9);
}
close(decayFractions(1,1,1)[1],Math.exp(-1),1e-14);
close(nuclearProperties(nuclides['Fe-56']).bindingPerNucleon,8.790,0.001);
const hyperfine=hydrogenHyperfine(1);
close(hyperfine.frequency,hydrogenReferenceHz,.003*hydrogenReferenceHz);
close(hyperfine.frequency/hydrogenHyperfine(2).frequency,8,1e-12);
close(hyperfine.states.reduce((sum,state)=>sum+state.energy,0),0,1e-16);
for(const [z,steps] of Object.entries(ionization)){
  assert.equal(steps.length,Number(z));
  assert.ok(steps.every((step,i)=>step.charge===i&&step.energyEv>0&&step.config));
  assert.equal(steps.at(-1).config,'1s');
}
assert.equal(ionization[24][0].config,'3d5.(6S).4s');
assert.equal(ionization[29][0].config,'3d10.4s');
const latticeText=explicitCif('test',[4,5,6],[80,85,120],1,[{element:'Si',fraction:[0,0,0]},{element:'O',fraction:[.25,.25,.25]}]);
const cell=parseCif(latticeText);
const lattice=crystalGeometry(cell.axes,cell.sites,2,[1,0,0],true);
assert.equal(lattice.atoms.length,16);
assert.deepEqual(parseCif(explicitCif('roundtrip',cell.lengths,cell.angles,1,cell.sites)),cell);
for(const [i,axis] of lattice.axes.entries())for(const [j,reciprocal] of lattice.reciprocal.entries())
  close(axis.reduce((sum,v,k)=>sum+v*reciprocal[k],0),i===j?2*Math.PI:0,1e-12);
assert.throws(()=>parseCif(latticeText.replace('P 1','P 21')),/P1/);
assert.throws(()=>parseCif(latticeText+latticeText),/single/);
assert.throws(()=>parseCif(latticeText.replace('O2 O','O2 Si').replace(/0.2500000000/g,'0')),/overlap/);
const c60=nanomaterial('c60',1.42,2.7,0);
assert.equal(c60.coordinates_angstrom.length,60);
assert.equal(c60.bonds.length,90);
assert.ok(c60.coordinates_angstrom.every((v,i)=>c60.bonds.filter(b=>b.a===i||b.b===i).length===3));
const graphene=nanomaterial('graphene',1.42,2.7,0), hbn=nanomaterial('hbn',1.42,2.7,2);
close(graphene.conduction[0],8.1,1e-12);
close(graphene.conduction.at(-1),0,1e-12);
close(hbn.conduction.at(-1),2,1e-12);
for(const [n,m,atoms] of [[6,6,24],[6,0,24],[7,0,28],[8,2,56]]){
  const tube=nanomaterial('nanotube',1.42,2.7,0,n,m);
  assert.equal(tube.coordinates_angstrom.length,atoms);
  assert.equal(tube.metallic,(n-m)%3===0);
  if(tube.metallic)close(tube.gap,0,1e-10);else assert.ok(tube.gap>.1);
}
const sweep=runSweep(defaultSweep);
close(sweep.series[2].values[0],9,1e-12);
assert.throws(()=>runSweep({...defaultSweep,expression:'1/x'}),/finite/);
const first=new URLSearchParams({lab:'dynamics',tool:'spatial',params:JSON.stringify({b:'2',a:'1'})});
const reordered=new URLSearchParams({tool:'spatial',params:JSON.stringify({a:'1',b:'2'}),lab:'dynamics'});
assert.equal(canonicalRoute(first.toString()),canonicalRoute(reordered.toString()));
assert.equal(await configurationId({route:first.toString(),software:'test'}),await configurationId({route:reordered.toString(),software:'test'}));
for(const seed of [0,42,1729]){
  const poisson=trainPoisson(3,-1,2,20,seed);
  close(poisson.fit[0],-1,1e-12);close(poisson.fit.at(-1),2,1e-12);
  assert.ok(poisson.trainingLoss<poisson.initialLoss*1e-4);
  assert.ok(poisson.maxError<1e-4&&poisson.residualRms<.01);
}
for(const frequency of [.25,1,2,3]){
  const neural=variationalOscillator(frequency,220);
  close(neural.energy,frequency/2,1e-4);
  assert.ok(neural.history.every((value,i)=>i===0||value<=neural.history[i-1]));
  const h=neural.x[1]-neural.x[0];
  close(neural.wave.reduce((sum,value)=>sum+h*value**2,0),1,1e-12);
}
const inverse=fitExponential(syntheticObservations(.8,0,42),.1,4);
close(inverse.rate,.8,1e-8);close(inverse.amp,2,1e-8);
const noisy=fitExponential(syntheticObservations(.8,.04,42),.1,4);
assert.ok(noisy.uncertainty>0&&Math.abs(noisy.rate-.8)<noisy.uncertainty*4);
assert.ok(fitExponential(syntheticObservations(.8,0,42),1,4).boundary);
assert.equal(parseObservationCsv('t,y\n0,2\n1,1\n2,.5\n3,.25').length,4);
assert.throws(()=>parseObservationCsv('t,y\n0,=2\n1,1\n2,.5\n3,.25'),/plain/);
const learned=fitPairPotential(.4,2.4,34);
assert.ok(learned.energyRms<.012&&learned.forceRms<.16);
const md={cells:3,density:.5,temperature:.6,dt:.004,steps:500,collisionRate:0,seed:42};
const coarseMd=simulatePeriodic(md), fineMd=simulatePeriodic({...md,dt:.002,steps:1000});
close(coarseMd.frames[0].temperature,.6,1e-14);
assert.equal(coarseMd.collisions,0);
assert.ok(coarseMd.maxEnergyChange/fineMd.maxEnergyChange>3.5&&coarseMd.maxEnergyChange/fineMd.maxEnergyChange<4.5);
assert.ok(fineMd.frames.every(frame=>frame.positions.every(value=>value>=0&&value<fineMd.box)));
for(const frame of fineMd.frames)for(const axis of [0,1,2]){
  close(frame.velocities.reduce((sum,value,i)=>i%3===axis?sum+value:sum,0),0,1e-11);
}
const bath=simulatePeriodic({...md,collisionRate:3});
assert.ok(bath.collisions>0&&bath.maxEnergyChange>1);
assert.deepEqual(bath,simulatePeriodic({...md,collisionRate:3}));
const density=densitySliceCpu({grid:65,z:2,halfWidth:4,height:0}), center=32*65+32;
close(density[center],8/Math.PI,1e-14);
close(density[center+8],density[center]*Math.exp(-4),1e-14);
assert.ok(densityError(density,Float32Array.from(density)).relative<1e-7);
assert.equal(densityError(density,new Float32Array(density.length)).relative,1);
const property=polarizabilityBenchmark();
assert.equal(property.trainCount+property.calibrationCount+property.heldOut.length,613);
assert.equal(new Set(property.heldOut.map(record=>record.formula)).size,123);
assert.ok(property.mae<property.baselineMae*.5);
assert.ok(property.coverage>=.85&&property.coverage<=.98);
console.log('PASS: excited states, mesh refinement, molecules, evaluated atomic and nuclear data, crystals, nanomaterials, research sweeps, scientific learning, periodic MD and density sampling.');
