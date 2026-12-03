import {LabSession,numberField,assumptions} from './session';
import {plot} from '../components/plot';
import {Playback} from '../components/playback';
import {esc} from '../components/dom';
import {csv,download,plotPng} from '../services/export';
import {OrbitalViewer} from '../visualization/viewer';
import {molecularElements,parseXyz,writeXyz} from '../science/molecular/structure';
import type {ChemistryResult} from '../services/chemistry';
interface GeometryResult extends ChemistryResult{
 optimization:{optimizer:string;converged:boolean;gradient_tolerance:number;gradient_max:number;gradient_rms:number;evaluations:number;steps:number;energy_lowering_hartree:number;initial_centers_a0:number[][];history:{iteration:number;total_energy_hartree:number;gradient_max:number;gradient_rms:number;centers_a0:number[][]}[];final_bonds:{a:number;b:number;order:number;length_angstrom:number}[];final_angles:{a:number;center:number;b:number;degrees:number}[];connectivity_note:string;input_provenance?:string};
 vibrations?:{frequencies_cm1:number[];modes:number[][][];reduced_masses_amu:number[];imaginary_mode_count:number;stationary_point:string;method:string;intensities_note:string;assumptions:string;reference:null|{harmonic_cm1:number;fundamental_cm1:number;equilibrium_distance_angstrom:number;source:string;url:string}};
}
const builderGeometryKey='qal-xyz-from-builder';
export function openGeometryWithXyz(xyz:string,target:'geometry'|'vibrations'='geometry'){
 sessionStorage.setItem(builderGeometryKey,xyz);
 location.hash=`lab=molecular&tool=${target}`;
}
const systems='<option value="h2">H₂</option><option value="lih">LiH</option><option value="n2">N₂</option><option value="f2">F₂</option><option value="water">H₂O</option><option value="ammonia">NH₃</option><option value="methane">CH₄</option><option value="carbon-dioxide">CO₂</option><option value="carbon-monoxide">CO</option><option value="custom">Imported XYZ</option>';
export function mountGeometry(host:HTMLElement,vibrations=false){
 const session=new LabSession(host,vibrations?'vibrations':'geometry',vibrations?'Vibrational Analysis':'Geometry Optimization',vibrations?'Optimize a small molecule and calculate harmonic normal modes from an analytic mass-weighted Hessian.':'Minimize a molecular potential surface using analytic nuclear gradients and inspect accepted optimization steps.',`<label>Molecule<select name="system">${systems}</select></label><fieldset data-xyz-input hidden><legend>Imported XYZ</legend>
 <label>Read XYZ file<input type="file" data-xyz-file accept=".xyz,text/plain"></label>
 <label>Cartesian coordinates / Å<textarea data-xyz-text rows="6" maxlength="4096"></textarea></label>
 ${numberField('charge','Total molecular charge',0,-2,2)}
 <p data-xyz-summary class="lab-explanation">Enter one XYZ structure of 2–5 atoms with a comment line.</p></fieldset>
 <label>Electronic method<select name="method"><option value="hf">RHF</option><option value="pbe">PBE / RKS</option><option value="b3lyp">B3LYP / RKS</option></select></label><label>Basis<select name="basis"><option>sto-3g</option><option>6-31g</option><option>cc-pvdz</option></select></label>${numberField('distance','Initial diatomic separation / a₀',2,.6,10,.05)}<label>DFT integration grid<select name="grid_level"><option value="1">Level 1</option><option value="3">Level 3</option></select></label>${numberField('max_steps','Maximum geometry steps',40,1,60)}<label>Maximum gradient tolerance / Eₕ a₀⁻¹<select name="gradient_tolerance"><option value=".0001">10⁻⁴</option><option value=".00001" selected>10⁻⁵</option><option value=".000001">10⁻⁶</option></select></label><p class="lab-explanation">Closed-shell states, 2–5 atoms and ≤50 basis functions. Source conformers initialize polyatomic molecules. Calculations stop after 90 seconds and can be cancelled.</p>`);
 let viewer:OrbitalViewer|undefined,playback:Playback|undefined;
 const stop=()=>playback?.pause();session.form.addEventListener('input',stop);session.form.addEventListener('change',stop);
 const fieldset=session.form.querySelector<HTMLFieldSetElement>('[data-xyz-input]')!;
 const system=session.form.elements.namedItem('system') as HTMLSelectElement;
 const distance=session.form.elements.namedItem('distance') as HTMLInputElement;
 const xyz=session.form.querySelector<HTMLTextAreaElement>('[data-xyz-text]')!;
 const file=session.form.querySelector<HTMLInputElement>('[data-xyz-file]')!;
 const summary=session.form.querySelector<HTMLElement>('[data-xyz-summary]')!;
 let alive=true, fileRevision=0;
 const showMode=()=>{
  fieldset.disabled=fieldset.hidden=system.value!=='custom';
  distance.closest('label')!.hidden=['custom','water','ammonia','methane','carbon-dioxide','carbon-monoxide'].includes(system.value);
 };
 const preview=()=>{
  if(!xyz.value.trim()){summary.textContent='Enter or import one structure of 2–5 atoms.';return;}
  try {
   const molecule=parseXyz(xyz.value);
   if(molecule.atoms.length<2||molecule.atoms.length>5)throw new Error('The local optimizer accepts 2–5 atoms.');
   summary.textContent=molecule.atoms.map(({symbol,position})=>`${symbol} (${position.map(v=>v.toFixed(3)).join(', ')})`).join(' · ')+' Å';
  }catch(error){summary.textContent=(error as Error).message;}
 };
 xyz.addEventListener('input',()=>{fileRevision++;preview();});
 file.onchange=async()=>{
  const revision=++fileRevision, selected=file.files?.[0];file.value='';if(!selected)return;
  try{
   if(selected.size>4096)throw new Error('XYZ file exceeds 4096 bytes.');
   const loaded=await selected.text();if(!alive||revision!==fileRevision)return;
   xyz.value=loaded;preview();session.invalidate();
  }catch(error){if(alive&&revision===fileRevision)summary.textContent=(error as Error).message;}
 };
 system.addEventListener('change',showMode);
 try {
  const fromBuilder=sessionStorage.getItem(builderGeometryKey);
  if(fromBuilder){sessionStorage.removeItem(builderGeometryKey);system.value='custom';xyz.value=fromBuilder;}
 } catch{/* Local storage is optional. */}
 showMode();preview();
 const calculate=()=>{
  if(!session.form.reportValidity())return;
  const p=session.params();
  let custom:{xyz:string;charge:number}|undefined;
  if(system.value==='custom') {
   try{
    const molecule=parseXyz(xyz.value);
    if(molecule.atoms.length<2||molecule.atoms.length>5)throw new Error('The local optimizer accepts 2–5 atoms.');
    const charge=Number(p.get('charge')), electrons=molecule.atoms.reduce((sum,atom)=>sum+molecularElements[atom.symbol][0],0)-charge;
    if(electrons<2||electrons>32||electrons%2)throw new Error('Select an even electron count between 2 and 32 for the closed-shell optimizer.');
    custom={xyz:writeXyz(molecule),charge};
   }catch(error){session.status.setAttribute('role','alert');session.status.textContent=(error as Error).message;return;}
  }
  playback?.dispose();viewer?.dispose();viewer=undefined;
  const body={operation:vibrations?'vibrations':'optimize',request:{system:p.get('system'),method:p.get('method'),basis:p.get('basis'),distance:Number(p.get('distance')),grid_level:Number(p.get('grid_level')),quality:'preview',...custom},options:{max_steps:Number(p.get('max_steps')),gradient_tolerance:Number(p.get('gradient_tolerance'))}};
  void session.runJob<GeometryResult>(body,d=>{
   const o=d.optimization,v=d.vibrations,energies=o.history.map(h=>h.total_energy_hartree),emin=Math.min(...energies),emax=Math.max(...energies);
   session.result.innerHTML=`<div class="result-heading"><span class="method-badge">${esc(d.model)}</span><h2>${v?'Harmonic normal modes':'Converged local geometry'}</h2><p>${o.steps} accepted steps · ${o.evaluations} gradient evaluations · ${d.resources.wall_seconds.toFixed(2)} s / ${d.resources.peak_rss_mib.toFixed(1)} MiB peak process RSS</p></div><div class="molecular-viewport" data-geometry-view><div class="molecular-legend">${v?'Calculated displacement directions · magnification schematic':'Cyan transparent: initial · solid: optimized'}<br>Coordinates a₀; atom markers enlarged</div></div><div class="lab-actions"><button data-camera>Reset camera</button><button data-overlay>Toggle initial overlay</button><button data-image>Export geometry PNG</button></div><dl class="result-metrics"><div><dt>Final total energy</dt><dd>${d.total_energy_hartree.toFixed(9)} Eₕ</dd></div><div><dt>Maximum gradient / tolerance</dt><dd>${o.gradient_max.toExponential(3)} / ${o.gradient_tolerance.toExponential(0)} Eₕ/a₀</dd></div><div><dt>Energy lowering</dt><dd>${o.energy_lowering_hartree.toFixed(8)} Eₕ</dd></div></dl><h3>Optimization history</h3><div data-energy-plot>${plot([{label:'Accepted geometry energy',x:o.history.map(h=>h.iteration),y:energies,color:'#68cce7'}],'Accepted step','Total energy / Eₕ',o.optimizer,[emin,emax>emin?emax:emin+.0001])}</div>${plot([{label:'Maximum Cartesian gradient',x:o.history.map(h=>h.iteration),y:o.history.map(h=>h.gradient_max),color:'#efad79'}],'Accepted step','Max |∇E| / Eₕ a₀⁻¹','Analytic gradient convergence')}<h3>Final bond lengths & angles</h3><p>${o.final_bonds.length?o.final_bonds.map(b=>`${b.a+1}–${b.b+1}: ${b.length_angstrom.toFixed(6)} Å`).join('; '):'No display bonds inferred.'}</p><p>${o.final_angles.length?o.final_angles.map(a=>`${a.a+1}–${a.center+1}–${a.b+1}: ${a.degrees.toFixed(4)}°`).join('; '):'No three-atom bond angles.'}</p><p class="lab-explanation">${esc(o.connectivity_note)} ${esc(d.geometry_note)} ${o.input_provenance?esc(o.input_provenance)+'.':''}</p>${v?`<h3>Calculated harmonic frequencies</h3><p>${esc(v.stationary_point)} · ${v.imaginary_mode_count} imaginary modes below −1 cm⁻¹.</p><label>Normal mode<select data-mode>${v.frequencies_cm1.map((f,i)=>`<option value="${i}">Mode ${i+1}: ${f.toFixed(2)} cm⁻¹${f<0?' · imaginary':''}</option>`).join('')}</select></label><div data-mode-info></div><div data-playback></div><p class="lab-explanation">One schematic displacement cycle per playback unit. This does not simulate physical nuclear trajectories or exponential growth of an imaginary mode.</p>${plot(v.frequencies_cm1.map((f,i)=>({label:`Mode ${i+1}`,x:[f,f],y:[0,1],color:f<0?'#efad79':'#68cce7'})),'Harmonic frequency / cm⁻¹','Mode marker (no intensity)','Calculated mode positions')}<p class="lab-explanation">${esc(v.intensities_note)}</p>${v.reference?`<p>H₂ reference: rₑ=${v.reference.equilibrium_distance_angstrom} Å; harmonic ωₑ=${v.reference.harmonic_cm1} cm⁻¹; observed fundamental ≈${v.reference.fundamental_cm1} cm⁻¹. <a href="${v.reference.url}" target="_blank" rel="noreferrer">${esc(v.reference.source)}</a>. These measured constants are separate from the selected finite-basis calculation.</p>`:''}${assumptions(v.assumptions)}`:''}<div class="lab-actions"><button data-json>Export calculation JSON</button><button data-csv>Export optimization CSV</button><button data-xyz>Export optimized XYZ</button><button data-plot>Export energy PNG</button></div>${assumptions(d.assumptions)}`;
   const view=session.result.querySelector<HTMLElement>('[data-geometry-view]')!;let overlay=!v;
   const show=()=>viewer?.showNuclearGeometry(d.centers_a0,d.atomic_numbers,o.final_bonds,overlay?o.initial_centers_a0:undefined);
   try{viewer=new OrbitalViewer(view,type=>session.status.textContent=type);show();}catch{view.textContent='WebGL unavailable. Numerical structures, convergence and modes remain available.';}
   session.result.querySelector('[data-camera]')!.addEventListener('click',()=>viewer?.reset());
   session.result.querySelector('[data-overlay]')!.addEventListener('click',()=>{playback?.pause();overlay=!overlay;show();});
   if(v){
    const mode=session.result.querySelector<HTMLSelectElement>('[data-mode]')!;
    const draw=(cycle:number)=>{const i=Number(mode.value),vectors=v.modes[i],max=Math.max(...vectors.map(p=>Math.hypot(...p))),amplitude=.25*Math.sin(2*Math.PI*cycle)/(max||1);
     viewer?.updateNuclearGeometry(d.centers_a0.map((p,a)=>p.map((x,k)=>x+amplitude*vectors[a][k])));
     session.result.querySelector('[data-mode-info]')!.textContent=`Mode ${i+1}: ${v.frequencies_cm1[i].toFixed(3)} cm⁻¹ · reduced mass ${v.reduced_masses_amu[i].toFixed(4)} u · displayed maximum displacement 0.25 a₀ (arbitrary magnification)`;};
    const play=()=>new Playback(session.result.querySelector('[data-playback]')!,5,1/3,draw,'Schematic mode cycles');playback=play();mode.onchange=()=>{playback?.dispose();viewer?.updateNuclearGeometry(d.centers_a0);playback=play();};
   }
   session.result.querySelector('[data-json]')!.addEventListener('click',()=>download('quantum-geometry.json',JSON.stringify(d,null,2),'application/json'));
   session.result.querySelector('[data-csv]')!.addEventListener('click',()=>csv('quantum-geometry.csv',d.model,JSON.stringify(body),[['step','total_Eh','max_gradient_Eh_per_a0','rms_gradient_Eh_per_a0'],...o.history.map(h=>[h.iteration,h.total_energy_hartree,h.gradient_max,h.gradient_rms])]));
   session.result.querySelector('[data-xyz]')!.addEventListener('click',()=>{const symbols:Record<number,string>=Object.fromEntries(Object.entries(molecularElements).map(([symbol,value])=>[value[0],symbol]));download('optimized.xyz',`${d.atomic_numbers.length}\n${d.model} / optimized coordinates Å\n${d.centers_a0.map((p,i)=>`${symbols[d.atomic_numbers[i]]??d.atomic_numbers[i]} ${p.map(x=>(x*.529177210544).toFixed(10)).join(' ')}`).join('\n')}\n`,'chemical/x-xyz');});
   session.result.querySelector('[data-plot]')!.addEventListener('click',()=>void plotPng(session.result.querySelector('[data-energy-plot] svg')!,'geometry-energy.png').catch(e=>session.status.textContent=String(e)));
   session.result.querySelector('[data-image]')!.addEventListener('click',()=>{if(viewer){const a=document.createElement('a');a.download='geometry.png';a.href=viewer.screenshot(`${d.model} / ${v?'harmonic mode':'optimized geometry'}`,'Coordinates a₀; nuclei enlarged; displacement magnification schematic','Initial geometry: cyan transparent; optimized geometry: solid');a.click();}});
  });
 };session.form.onsubmit=e=>{e.preventDefault();calculate();};if(system.value!=='custom')calculate();return()=>{alive=false;playback?.dispose();viewer?.dispose();session.dispose();};
}
