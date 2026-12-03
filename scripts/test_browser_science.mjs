/** Compare the TypeScript port to checked-in Python-engine vectors. No UI mocks. */
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import {build} from '../frontend/node_modules/esbuild/lib/main.js';
const root=path.resolve(import.meta.dirname,'..'),scratch=await fs.mkdtemp(path.join(os.tmpdir(),'qal-browser-science-'));let checks=0;
const approx=(actual,expected,tol=1e-10,label='value')=>{checks++;if(Array.isArray(expected)){assert.equal(actual.length,expected.length,label+' length');expected.forEach((v,i)=>approx(actual[i],v,tol,label+'['+i+']'));}else if(typeof expected==='number'){assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tol*Math.max(1,Math.abs(expected)),`${label}: ${actual} vs ${expected}`);}else assert.deepEqual(actual,expected,label);};
const query=p=>new URLSearchParams(Object.entries(p).map(([k,v])=>[k,String(v)]));
try{
 await build({entryPoints:[path.join(root,'frontend/src/static/router.ts')],outfile:path.join(scratch,'router.mjs'),bundle:true,platform:'node',format:'esm'});
 await build({entryPoints:[path.join(root,'frontend/src/static/science.ts')],outfile:path.join(scratch,'science.mjs'),bundle:true,platform:'node',format:'esm'});
 await build({entryPoints:[path.join(root,'frontend/src/static/math.ts')],outfile:path.join(scratch,'math.mjs'),bundle:true,platform:'node',format:'esm'});
 await build({entryPoints:[path.join(root,'frontend/src/static/orbital-sampling.ts')],outfile:path.join(scratch,'orbital-sampling.mjs'),bundle:true,platform:'node',format:'esm'});
 const {calculate}=await import(pathToFileURL(path.join(scratch,'router.mjs'))),science=await import(pathToFileURL(path.join(scratch,'science.mjs'))),math=await import(pathToFileURL(path.join(scratch,'math.mjs')));
 const reference=JSON.parse(await fs.readFile(path.join(root,'frontend/static-data/reference.json'),'utf8')),cases=JSON.parse(await fs.readFile(path.join(root,'frontend/tests/fixtures/browser-parity.json'),'utf8'));
 for(const v of cases.radial){approx(v.r.map(r=>math.radial(v.n,v.l,r)),v.values,2e-12,'radial');const d=math.distribution(v.n,v.l);approx(d.nodes,v.nodes,1e-8,'radial nodes');approx(d.normalization,1,2e-6,'normalization');}
 for(const v of cases.angular){const actual=v.theta.map((theta,i)=>math.harmonic(v.l,v.m,Math.cos(theta),v.phi[i],v.basis));approx(actual.map(x=>x[0]),v.real,2e-12,'harmonic real');approx(actual.map(x=>x[1]),v.imag,2e-12,'harmonic imag');}
 for(const v of cases.species){const actual=science.species(query(v.params),reference);for(const key of ['z','a','charge','neutrons','electrons','one_electron','electronic','isotopes'])assert.deepEqual(actual[key],v.result[key],key);approx(actual.nuclear_mass_u,v.result.nuclear_mass_u,1e-13,'nuclear mass');}
 for(const v of cases.spectroscopy){const actual=science.spectroscopy(query(v.params),reference);for(const key of ['delta_ev','wavelength_nm','frequency_hz','dipole_squared_a0','allowed'])approx(actual.transition[key],v.transition[key],1e-10,'E1 '+key);approx(actual.series.lines.map(x=>x.wavelength_nm),v.series.lines.map(x=>x.wavelength_nm),1e-12,'spectral series');}
 for(const v of cases.molecular){const actual=science.lcao(v.distance,v.exponent,v.optimize);for(const key of ['basis_exponent','overlap','electronic_energies_hartree','total_energies_hartree','hamiltonian_hartree'])approx(key.includes('energies')?[...actual[key]].sort((a,b)=>a-b):actual[key],key.includes('energies')?[...v.result[key]].sort((a,b)=>a-b):v.result[key],v.optimize?3e-7:1e-10,`H2+ R=${v.distance} zeta=${v.exponent} opt=${v.optimize} ${key}`);assert.ok(actual.residual<1e-12);}
 for(const v of cases.well){const actual=science.twoState(query(v.params));for(const key of ['energies_hartree','x_a0','basis','expectation_x_a0','expectation_energy_hartree','period_au'])approx(actual[key],v.result[key],2e-11,'well '+key);}
 for(const v of cases.circuit){const actual=calculate('/api/physics?'+query({operation:'circuit',parameters:JSON.stringify(v.params)}),reference);for(const key of ['state_real','state_imag','probabilities','qubit0_bloch','qubit0_purity','qubit0_entropy_bits'])approx(actual[key],v.result[key],1e-10,'circuit '+key);assert.equal(actual.counts.reduce((a,b)=>a+b,0),actual.shots);}
 for(const v of cases.bands){const actual=calculate('/api/physics?'+query({operation:'bands',parameters:JSON.stringify(v.params)}),reference);for(const key of ['energies_ev','lattice_vectors_angstrom','reciprocal_vectors_per_angstrom','dos_integral_states_per_cell','mean_energy_ev','energy_variance_ev2'])approx(actual[key],v.result[key],1e-11,'bands '+key);}
 for(const v of cases.measurement){const actual=science.measurement(query(v.params),reference);for(const key of ['mean_r_a0','sigma_r_a0'])approx(actual[key],v.result[key],1e-12,'measurement '+key);for(const key of ['sigma_position_xyz_a0','sigma_momentum_xyz_au','uncertainty_products_xyz_hbar'])approx(actual[key],v.result[key],1e-10,'angular quadrature '+key);assert.equal(actual.counts.reduce((a,b)=>a+b,0)+actual.tail_count,10000);assert.ok(Math.abs(actual.sample_mean_r_a0-actual.mean_r_a0)<actual.sigma_r_a0*.05);assert.deepEqual(science.measurement(query(v.params),reference).counts,actual.counts);}
 for(const l of [0,1,2,3]){const params=query({n:l+1,l,m:0,mode:'surface',threshold:.06}),d=science.orbital(params,reference);assert.ok(d.surfaces.length>0);for(const mesh of d.surfaces){assert.ok(mesh.vertices.every(p=>p.length===3&&p.every(Number.isFinite)));assert.ok(mesh.faces.every(f=>f.length===3&&f.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.vertices.length)));}}
 const cloud=science.orbital(query({n:2,l:1,m:1,points:8000}),reference);assert.equal(cloud.points.length,8000);const mean=cloud.points.reduce((sum,p)=>sum+Math.hypot(...p),0)/8000;assert.ok(Math.abs(mean-5)<.12);assert.ok(cloud.phases.every(v=>Math.abs(v)<=Math.PI));
 const {orbitalSampler}=await import(pathToFileURL(path.join(scratch,'orbital-sampling.mjs')));
 const hydrogen={n:1,l:0,m:0,basis:'real'},sampleA=orbitalSampler(hydrogen,123),sampleB=orbitalSampler(hydrogen,123);
 for(let i=0;i<32;i++)approx(sampleA(),sampleB(),0,'deterministic sample');
 const h=orbitalSampler(hydrogen,42),p=orbitalSampler({n:2,l:1,m:1,basis:'real'},42),complex=orbitalSampler({n:2,l:1,m:1,basis:'complex'},42);
 const count=100_000;
 let sumR=0,sumR2=0,sumX=0,sumDirectionX2=0,sumDirectionZ2=0;
 for(let i=0;i<count;i++){
  const [x,y,z]=h(),r=Math.hypot(x,y,z);sumR+=r;sumR2+=r*r;sumX+=x;
  const [px,py,pz,phase]=p();sumDirectionX2+=px*px/(px*px+py*py+pz*pz);
  if(Math.sign(Math.cos(phase))!==Math.sign(px))assert.fail('real 2pₓ sign disagrees with x');
  const [cx,cy,cz,cphase]=complex();sumDirectionZ2+=cz*cz/(cx*cx+cy*cy+cz*cz);
  if(Math.abs(Math.sin(cphase-Math.atan2(cy,cx)))>1e-12||Math.cos(cphase-Math.atan2(cy,cx))>0)assert.fail('complex 2p phase differs from φ + π');
 }
 approx(sumR/count,1.5,.012,'1s radial mean');approx(sumR2/count,3,.02,'1s radial second moment');approx(sumX/count,0,.012,'1s inversion symmetry');
 approx(sumDirectionX2/count,.6,.006,'real 2pₓ angular moment');approx(sumDirectionZ2/count,.2,.006,'complex 2p angular moment');
 await build({entryPoints:[path.join(root,'frontend/src/science/orbital-slice.ts')],outfile:path.join(scratch,'orbital-slice.mjs'),bundle:true,platform:'node',format:'esm'});
 const {orbitalSlice}=await import(pathToFileURL(path.join(scratch,'orbital-slice.mjs')));
 const section=orbitalSlice(hydrogen,[1,2,3],1,4,2,9);
 approx(section.peak,Math.exp(-1)/(8*Math.PI),1e-13,'1s slice peak at offset');
 approx(section.density[0],Math.exp(-Math.sqrt(33))/(8*Math.PI),1e-13,'1s slice corner');
 const flat=orbitalSlice({n:2,l:1,m:0,basis:'real'},[0,0,1],0,8,1,9);
 approx(flat.peak,0,0,'2p₀ density on angular node');
 for(const url of ['/api/orbital?n=2&l=2','/api/orbital?points=8001','/api/species?z=119','/api/measurement?seed=-1','/api/physics?operation=circuit&parameters='+encodeURIComponent(JSON.stringify({qubits:5})),'/api/computation/pyscf'])assert.throws(()=>calculate(url,reference));
 const manifest=JSON.parse(await fs.readFile(path.join(root,'frontend/static-data/manifest.json'),'utf8'));
 for(const r of manifest.records){const d=JSON.parse(await fs.readFile(path.join(root,'frontend/static-data',r.file),'utf8'));assert.equal(d.result.converged,true);assert.equal(d.result._provenance.kind,'precomputed');assert.ok(d.result.orthonormality_error<1e-7);assert.ok(d.result.energy_decomposition_error<1e-7);approx(d.result.total_energy_hartree,r.energy_hartree);for(const channel of ['alpha','beta'])for(const field of ['homo','lumo','density','spin-density'])assert.ok(d.fields[channel+':'+field]);}
 console.log(`PASS: ${checks} scalar/array checks against Python vectors, normalization, mesh/cloud invariants, seeded sampling, invalid inputs and four recorded HF datasets.`);
}finally{await fs.rm(scratch,{recursive:true,force:true});}
