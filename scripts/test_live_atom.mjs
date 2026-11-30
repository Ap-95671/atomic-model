import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';

const compiled=await build({
  stdin:{
    contents:`export * from './science/complete-atom'; export * from './science/coherent-state'; export * from './science/live-atom-dynamics'; export {species,spectroscopy} from './static/science'; export {preparedSpecies} from './science/prepared-configuration'; export {coherentDrive} from './science/coherent-drive';`,
    resolveDir:fileURLToPath(new URL('../frontend/src/',import.meta.url)),
  },bundle:true,write:false,format:'esm',
});
const model=await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
const reference=JSON.parse(await readFile(new URL('../frontend/static-data/reference.json',import.meta.url),'utf-8'));
let checks=0;
const same=(a,b)=>{assert.deepEqual(a,b);checks++;};
const close=(a,b,error)=>{assert.ok(Math.abs(a-b)<error,`${a} vs ${b} ± ${error}`);checks++;};
const assertTrue=(value)=>{assert.ok(value);checks++;};
const atom=(z,charge=0)=>model.species(new URLSearchParams({z,charge}),reference);

for(const entry of Object.values(reference.configurations)){
  assertTrue(entry.electrons>=0&&entry.electrons<=118);
}
for(const [key,referenceConfiguration] of Object.entries(reference.configurations)){
  const [z,charge]=key.split(',').map(Number);
  if(!referenceConfiguration.configuration)continue;
  const states=model.completeConfiguration(atom(z,charge));
  same(model.electronCount(states),z-charge);
  same(new Set(states.map(model.orbitalKey)).size,states.length);
  assertTrue(states.every(state=>state.occupancy===1||state.occupancy===2));
  const profile=model.radialConfiguration(states,model.configurationExtent(states));
  close(profile.integral,z-charge,2e-4);
}
for(const [z,expected] of [[24,'3d5'],[29,'3d10'],[46,'4d10'],[92,'5f3']]){
  assertTrue(atom(z).electronic.text.includes(expected));
}
same(model.electronCount(model.completeConfiguration(atom(11)).filter(s=>s.valence)),1);
same(model.electronCount(model.completeConfiguration(atom(8)).filter(s=>s.valence)),6);
same(model.electronCount(model.completeConfiguration(atom(26,2)).filter(s=>s.valence)),6);
same(model.electronCount(model.completeConfiguration(atom(92)).filter(s=>s.valence)),6);
same(model.completeConfiguration(atom(6,-2)),[]);
const hydrogen=atom(1), h=model.completeConfiguration(hydrogen);
const prepared=model.completeConfiguration(model.preparedSpecies(hydrogen,[[2,1,0,-.5]]));
same(prepared.map(model.orbitalKey),['2,1,0']);
same(prepared[0].spins,[-.5]);
const scale=h[0].scaleA0;
const density=model.densityEvaluator(h);
const q99=model.configurationQuantile(h,.99)/scale;
close(1-Math.exp(-2*q99)*(1+2*q99+2*q99*q99),.99,1e-6);
close(model.axialObservables([model.ground],scale,[{real:Math.cos(.7),imag:Math.sin(.7)}],1).current,0,1e-12);
for(const r of [0,.25,1,2,5]){
  const exact=Math.exp(-2*r/scale)/(Math.PI*scale**3);
  close(density(r,0,0),exact,1e-13);
  close(density(0,0,r),exact,1e-13);
}
for(const z of [2,10,18,36,54]){
  const ρ=model.densityEvaluator(model.completeConfiguration(atom(z)));
  for(const r of [.02,.2,.8,2,4]){
    const point=ρ(r,0,0);
    close(ρ(0,0,r),point,Math.max(1e-13,point*1e-12));
    close(ρ(0,.6*r,.8*r),point,Math.max(1e-13,point*1e-12));
  }
}
const carbon=model.completeConfiguration(atom(6));
for(const p of [[0,0,0],[.7,0,.2],[1.3,.3,1.6]]){
  const each=carbon.reduce((sum,s)=>sum+model.densityEvaluator([s])(...p),0);
  close(model.densityEvaluator(carbon)(...p),each,1e-11);
}
const a=model.configurationSampler(carbon,123), b=model.configurationSampler(carbon,123), c=model.configurationSampler(carbon,124);
const counts=carbon.map(()=>0);
assertTrue(JSON.stringify(c())!==JSON.stringify(a()));
b(); // Advance the two equal streams by the same number of draws.
for(let i=0;i<100000;i++){
  const v=a(),w=b();
  if(i<300) same(v,w);
  counts[v[4]]++;
}
for(let i=0;i<counts.length;i++)close(counts[i]/100000,carbon[i].occupancy/6,.006);
const helium=model.completeConfiguration(atom(2));
close(helium[0].charge,1.7,1e-12);
const cube=model.completeDensityCube(helium,4,49),center=(cube.length-1)/2;
close(cube[center],2/(Math.PI*helium[0].scaleA0**3),5e-7);
const states=[model.ground,model.twoS,model.twoP];
const matrix=model.axialPositionMatrix(states,scale);
close(matrix[0][2],(256/(243*Math.SQRT2))*scale,2e-9);
close(matrix[1][2],-3*scale,2e-8);
close(matrix[0][1],0,1e-14);
const initial=model.normalizeCoefficients([{real:1,imag:0},{real:.5,imag:.4},{real:0,imag:-1}]);
const mu=1/scale,energies=[-.5*mu,-.125*mu,-.125*mu];
for(const t of [0,2,4,7,12,19,31,78]){
  const coeff=model.evolveCoefficients(initial,energies,t);
  close(coeff.reduce((sum,v)=>sum+v.real**2+v.imag**2,0),1,1e-12);
  coeff.forEach((v,i)=>close(v.real**2+v.imag**2,initial[i].real**2+initial[i].imag**2,1e-12));
  const x=.7;
  const real=[[Math.exp(-x)/Math.sqrt(Math.PI)],[(2-x)*Math.exp(-x/2)/(4*Math.sqrt(2*Math.PI))],[x*Math.exp(-x/2)/(4*Math.sqrt(2*Math.PI))]];
  const pure=model.evolveCoefficients([{real:1,imag:0}],energies,t);
  close(model.waveAtIndex(real,undefined,pure,0).density,real[0][0]**2,1e-14);
  const two=model.normalizeCoefficients([{real:1,imag:0},{real:1,imag:0}]);
  const evolved=model.evolveCoefficients(two,[energies[0],energies[2]],t);
  const analytical=(real[0][0]**2+real[2][0]**2)/2+real[0][0]*real[2][0]*Math.cos((energies[2]-energies[0])*t);
  close(model.waveAtIndex([real[0],real[2]],undefined,evolved,0).density,analytical,1e-14);
  close(model.dipoleZ(evolved,[[0,matrix[0][2]],[matrix[2][0],0]]),matrix[0][2]*Math.cos((energies[2]-energies[0])*t),1e-12);
}
for(const [polarization,allowed] of [['pi',true],['sigma+',false],['sigma-',false]]){
  const query=new URLSearchParams({i_n:'1',i_l:'0',i_m:'0',f_n:'2',f_l:'1',f_m:'0',polarization});
  const {transition}=model.spectroscopy(query,reference);
  same(transition.allowed,allowed);
  const d=model.coherentDrive({transitionHz:transition.frequency_hz,dipoleSquaredA0:transition.allowed?transition.dipole_squared_a0:0,fieldVPerM:0,
    detuningGHz:0,durationNs:1,preparation:'lower'});
  close(d.upperPopulation.at(-1),0,1e-14);
}
console.log(`PASS: ${checks} Live Atom checks across reference ions, radial normalization, closed shells, seeded sampling, analytical time evolution and photon selection rules.`);
