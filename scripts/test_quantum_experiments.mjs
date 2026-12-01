import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';
const compiled = await build({
  stdin:{contents:`
    export * from './experiments/diffraction';
    export * from './experiments/spin';
    export * from './experiments/oscillator';
    export * from './experiments/scattering';
    export * from './tdse/expression';
    export * from './tdse/model';
    export * from './tdse/propagate';
    export * from './benchmarks';
    export * from './molecular/diatomic';
    export * from './materials/phonons';
    export * from './materials/crystal';
  `,resolveDir:fileURLToPath(new URL('../frontend/src/science/',import.meta.url))},
  bundle:true,write:false,format:'esm',
});
const {diffraction,sampleDiffraction,axis,jointSpin,twoQubits,sequentialSpin,sampleOutcomes,
  oscillator,oscillatorSpectrum,scattering,parsePotential,checkConfig,samplePotential,propagate,runBenchmarks,
  simulateDiatomic,harmonicBondForce,harmonicBondEnergy,chainModes,thermalOccupation,crystal,crystalCif,importDiatomicSettings,trajectorySchema,trajectoryUnits} =
  await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
let checks = 0;
const verify = (value,message) => {checks++;assert.ok(value,message);};
const close = (actual,expected,tolerance = 1e-12) =>
  verify(Math.abs(actual-expected)<=tolerance,`${actual} vs ${expected} (tolerance ${tolerance})`);

const slit = {particle:'photon',mode:'coherent',slits:2,wavelengthNm:550,kineticEv:100,widthUm:25,separationUm:100,distanceM:1,overlap:1};
const single = diffraction({...slit,slits:1});
close(single.intensity[1280],0); // x = λ L/a
const coherent = diffraction(slit);
close(coherent.intensity[1056],0); // x = λ L/(2d)
const tagged = diffraction({...slit,mode:'tagged'});
close(tagged.intensity[1024],.5);
close(tagged.intensity[1056],tagged.incoherent[1056]);
for (let i = 0; i < coherent.x.length; i += 17) {
  close(coherent.intensity[i],coherent.intensity.at(-1-i));
}
close(coherent.probability.reduce((total,value,i)=>total+value*(i===0||i===coherent.x.length-1?.5:1),0)*coherent.dx,1);
close(diffraction({...slit,particle:'electron'}).wavelength,.12263669,1e-7); // de Broglie λ at 100 eV
const shots = sampleDiffraction(slit,coherent,6000,13);
const boundary = 3;
const index = Math.round(boundary/coherent.dx)+1024;
const target = coherent.x[index], expectedFraction = coherent.cdf[index]/coherent.area;
const observedFraction = shots.filter(hit=>hit.position<target).length/shots.length;
close(observedFraction,expectedFraction,5*Math.sqrt(expectedFraction*(1-expectedFraction)/shots.length));
assert.deepEqual(shots,sampleDiffraction(slit,coherent,6000,13));checks++;
const rays = sampleDiffraction({...slit,mode:'rays'},coherent,200,123);
verify(rays.every(hit=>Math.abs(Math.abs(hit.position)-.05)<=.0125),'classical hits stay in the aperture footprint');

const z = axis(0,0), x = axis(90,0), y = axis(90,90);
const diagonals = {'phi-plus':[1,-1,1],'phi-minus':[-1,1,1],'psi-plus':[1,1,-1],'psi-minus':[-1,-1,-1]};
for (const [state,expected] of Object.entries(diagonals)) {
  const result = twoQubits(state,0);
  close(result.density.reduce((sum,row,i)=>sum+row[i],0),1);
  for (const local of [...result.localA,...result.localB]) close(local,0);
  for (const [i,base] of [x,y,z].entries()) {
    close(jointSpin(result,base,base).correlation,expected[i]);
    close(jointSpin(result,base,z).marginalA,.5);
    close(jointSpin(result,base,x).marginalA,.5);
  }
}
const pairs = [[z,axis(45,0)],[z,axis(45,180)],[x,axis(45,0)],[x,axis(45,180)]];
for (const noise of [0,.25,1]) {
  const value = pairs.reduce((sum,[a,b],i)=>sum+jointSpin(twoQubits('psi-minus',noise),a,b).correlation*(i===3?-1:1),0);
  close(value,-2*Math.SQRT2*(1-noise));
}
close(jointSpin(twoQubits('product',0),z,z).outcomes[0].p,1);
const branches = sequentialSpin(z,[z,x,z]);
branches.forEach(({p},i)=>close(p,i<4?.25:0));
close(sampleOutcomes([0,1,0],1000,42)[1],1000);

const standard = {mass:1,omega:1,state:'eigen',level:0,weight:.5,phase:0,alpha:1.2};
const ground = oscillator(standard);
close(ground.frame(0).density[200],1/Math.sqrt(Math.PI));
close(ground.frame(2).gridNorm,1);
close(ground.frame(2).meanX,0);
const parity = oscillator({...standard,level:3}).frame(0);
close(parity.density[200],0);
close(parity.real[100],-parity.real[300]);
const pair = oscillator({...standard,state:'pair',phase:90});
close(pair.frame(0).meanP,1/Math.SQRT2);
close(pair.frame(Math.PI/2).meanX,1/Math.SQRT2);
const coherentState = oscillator({...standard,state:'coherent',mass:2,omega:.6,alpha:2});
close(coherentState.frame(0).meanX,2*Math.SQRT2/Math.sqrt(1.2));
close(coherentState.frame(coherentState.period/4).meanP,-2*Math.SQRT2*Math.sqrt(1.2));
close(coherentState.frame(0).gridNorm,1,1e-9);
const coarse = oscillatorSpectrum(1,128,8), fine = oscillatorSpectrum(1,256,8);
fine.forEach((value,i)=>verify(Math.abs(value-i-.5)<.26*Math.abs(coarse[i]-i-.5),'second-order oscillator convergence'));

const layer = {height:1,width:1.5};
for (const mass of [.7,1,2]) for (const energy of [.01,.5,1,2,7]) {
  const result = scattering([layer],mass,energy);
  const delta = energy-layer.height, q = Math.sqrt(2*mass*Math.abs(delta));
  const term = delta===0 ? layer.width : (delta<0?Math.sinh(q*layer.width):Math.sin(q*layer.width))/q;
  close(result.transmission,1/(1+mass*term**2/(2*energy)));
  close(result.reflection+result.transmission,1);
  close(result.samples[0].r,1+result.reflectionAmplitude[0]);
  close(result.samples.at(-1).i,result.transmissionAmplitude[1]);
}
close(scattering([{width:3,height:0}],1,1).transmission,1);
const thick = scattering(Array.from({length:5},()=>({width:12,height:20})),10,.01);
close(thick.transmission,0);
close(thick.reflection,1);
verify(thick.samples.every(sample=>Number.isFinite(sample.r)&&Number.isFinite(sample.i)),'stable under evanescent underflow');
const double = [layer,{width:4,height:0},layer];
const sweep = Array.from({length:1000},(_,i)=>scattering(double,1,.01+i/1000,false).transmission);
verify(sweep.some((value,i)=>i>0&&i<990&&value>.99&&value>sweep[i-1]&&value>sweep[i+1]),'resolved sub-barrier resonance');

close(parsePotential('-2^2 + 2^-2 + 2^3^2 + sqrt(x^2) + sin(pi/2)')(3,0),512.25);
close(parsePotential('0.5e-1*(x^2+y^2)')(3,4),1.25);
for (const source of ['', 'window.alert(1)', 'sin.constructor(1)', 'a=2', '2x','cos()','sqrt(2))','1 ** 2','x'.repeat(257)]) {
  checks++;assert.throws(()=>parsePotential(source));
}
const tdse = {dimension:1,method:'cn',boundary:'hard-wall',initial:'box',potential:'custom',expression:'0',
  grid:256,length:8,duration:1,dt:.05,center:0,centerY:0,momentum:0,momentumY:0,sigma:1.5,omega:.5,height:2,width:1,gap:6,field:0,frequency:0};
const setup = checkConfig(tdse);
let run = propagate(setup), next = run.next();
while (!next.done) next = run.next();
const {potential,eigen,maxNormError} = next.value;
verify(potential.every(v=>v===0),'zero custom potential sampled');
close(maxNormError,0,1e-10);
for (const [i,e] of eigen.energies.entries()) {
  const expected = (1-Math.cos((i+1)*Math.PI/(tdse.grid+1)))/setup.dx**2;
  close(e,expected,1e-10);
}
close(eigen.state.reduce((sum,value)=>sum+value**2,0)*setup.dx,1);
close(eigen.residual,0,1e-9);
checks++;assert.throws(()=>samplePotential(checkConfig({...tdse,expression:'1/0'})),/finite/);
checks++;assert.throws(()=>samplePotential(checkConfig({...tdse,expression:'2000'})),/1000/);
const md = {mass1:1,mass2:2,length:1,spring:30,displacement:.05,temperature:0,dt:.2,steps:400,seed:42};
const trajectories = [.2,.1,.05].map(dt=>simulateDiatomic({...md,dt,steps:Math.round(80/dt)}));
const eps = 1e-5;
close(harmonicBondForce(.05,30),-(harmonicBondEnergy(.05+eps,30)-harmonicBondEnergy(.05-eps,30))/(2*eps),1e-10);
const [mdCoarse,mdMedium,mdFine] = trajectories;
for (const key of ['maxPositionError','maxEnergyError']) {
  close(mdCoarse[key]/mdMedium[key],4,.02);
  close(mdMedium[key]/mdFine[key],4,.02);
}
close(mdFine.period,2*Math.PI/Math.sqrt(30/(103.6426965*2/3)),1e-7);
const discreteOmega = 2*Math.asin(mdFine.omega*mdFine.config.dt/2)/mdFine.config.dt;
const phaseErrorBound = md.displacement*80*Math.abs(discreteOmega-mdFine.omega);
verify(mdFine.maxPositionError<=phaseErrorBound+1e-12,'fine trajectory follows the analytical Verlet phase-error bound');
verify(mdFine.frames.length<=241,'retained frames bounded');
close(mdFine.frames.at(-1).time,80);
for (const frame of mdFine.frames) {
  close(frame.positions[0]+2*frame.positions[1],0);
  close(frame.velocities[0]+2*frame.velocities[1],0);
  close(frame.energy,frame.kinetic+frame.potential);
}
const seeded = simulateDiatomic({...md,temperature:300});
assert.deepEqual(seeded,simulateDiatomic({...md,temperature:300}));checks++;
verify(seeded.frames[0].kinetic>0,'temperature initializes the velocity');
checks++;assert.throws(()=>simulateDiatomic({...md,spring:80,dt:5}),/time step/);

const chain = {kind:'di',massA:12,massB:28,spring:8,length:4};
const gamma = chainModes(chain,0), edge = chainModes(chain,1);
close(gamma.acoustic.omega,0);
close(gamma.acoustic.displacement[0],gamma.acoustic.displacement[1]);
close(gamma.optical.displacement[0]*12+gamma.optical.displacement[1]*28,0);
close(edge.optical.omega/edge.acoustic.omega,Math.sqrt(28/12));
const mono = chainModes({...chain,kind:'mono'},.5);
close(mono.acoustic.omega,2*Math.sqrt(8/(12*103.6426965))*Math.SQRT1_2,1e-9);
for (const q of [.001,.3,.7,1]) {
  const pair = chainModes(chain,q), minus = chainModes(chain,-q);
  close(pair.acoustic.omega,minus.acoustic.omega);
  close(pair.optical.omega,minus.optical.omega);
  const spring = chain.spring, massConversion = 103.6426965;
  for (const mode of [pair.acoustic,pair.optical]) {
    const [u,v] = mode.displacement, cosine = Math.cos(pair.k*chain.length/2);
    close(2*spring*(u-cosine*v),chain.massA*massConversion*mode.omega**2*u,1e-9);
    close(2*spring*(v-cosine*u),chain.massB*massConversion*mode.omega**2*v,1e-9);
  }
}
close(thermalOccupation(gamma.optical.omega,0),0);
verify(thermalOccupation(gamma.optical.omega,600)>thermalOccupation(gamma.optical.omega,300),'higher temperature increases occupation');
const portable = JSON.stringify({schema:trajectorySchema,units:trajectoryUnits,...seeded});
assert.deepEqual(simulateDiatomic(importDiatomicSettings(portable)),seeded);checks++;
for (const invalid of [portable.replace(trajectorySchema,'qal-diatomic-nve-v2'),portable.replace('"fs"','"s"'),
  portable.replace('"steps":400','"steps":200000'),'{',' '.repeat(262145)]) {
  checks++;assert.throws(()=>importDiatomicSettings(invalid));
}

const latticeRefs = {sc:[6,1,Math.PI/6],bcc:[8,2,Math.sqrt(3)*Math.PI/8],
  fcc:[12,4,Math.PI/(3*Math.SQRT2)],hcp:[12,2,Math.PI/(3*Math.SQRT2)],
  diamond:[4,8,Math.sqrt(3)*Math.PI/16],rocksalt:[6,8,Math.PI/6]};
for (const [kind,[coordination,atoms,packing]] of Object.entries(latticeRefs)) {
  const hkl = [-1,2,1], c = 4*Math.sqrt(8/3), data = crystal(kind,4,c,2,hkl);
  close(data.coordination,coordination,0);
  close(data.atoms.length,atoms*8,0);
  close(data.packing,packing);
  for (const [i,a] of data.axes.entries()) for (const [j,b] of data.reciprocal.entries()) {
    close(a.reduce((sum,v,k)=>sum+v*b[k],0),i===j?2*Math.PI:0);
  }
  verify(data.plane.length>=3,'a valid plane intersection');
  for (const {fraction} of data.plane) close(fraction.reduce((sum,v,i)=>sum+v*hkl[i],0),data.planeLevel);
  if (kind!=='hcp') close(data.spacing,4/Math.sqrt(6));
  const cif = crystalCif(kind,4,c,2,data);
  verify(cif.includes('_symmetry_Int_Tables_number 1') && cif.trim().split('\n').slice(-atoms*8).every(line=>{
    const parts = line.split(' ');
    return parts.length===5 && parts.slice(2).every(v=>+v>=0 && +v<1);
  }),'CIF uses explicit sites in P1 with bounded fractional coordinates');
}

for (const check of runBenchmarks()) {
  verify(check.passed,`${check.name}: ${check.actual} vs ${check.expected}, error ${check.error}`);
  console.log(`BENCHMARK: ${check.name} |${check.error.toExponential(6)}| ≤ ${check.tolerance.toExponential()} ${check.units}`);
}
console.log(`PASS: ${checks} quantum experiment, solver, dynamics, lattice and validation checks.`);
