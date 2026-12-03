import { mountTools } from '../app/route';
import { lazyMount } from '../app/navigation';
import {LabSession,numberField,assumptions} from './session';
import {plot} from '../components/plot';
import {OrbitalViewer} from '../visualization/viewer';
import {download,csv,plotPng} from '../services/export';
import {esc} from '../components/dom';
interface Bands{model:string;kind:string;assumptions:string;hopping_ev:number;onsite_ev:number;length_angstrom:number;lattice_vectors_angstrom:number[][];reciprocal_vectors_per_angstrom:number[][];reciprocal_identity_error:number;path_distance_per_angstrom:number[];path_labels:string[];path_ticks:number[];energies_ev:number[][];dos_energy_ev:number[];dos_states_per_ev_cell:number[];dos_integral_states_per_cell:number;bz_points:number;bands_per_cell:number;coordinates_angstrom:number[][];atomic_numbers:number[];bonds:{a:number;b:number;order:number}[];}
function mountBands(host:HTMLElement){
 const session=new LabSession(host,'materials','Quantum Materials','Calculate analytic nearest-neighbor tight-binding bands and sampled densities of states on simple lattices.',`<label>Lattice model<select name="model"><option value="honeycomb">Honeycomb · graphene-like topology</option><option value="chain">One-dimensional chain</option><option value="square">Two-dimensional square</option></select></label>${numberField('hopping','Hopping magnitude t / eV',2.7,.1,5,.1)}${numberField('onsite','Common onsite energy / eV',0,-5,5,.1)}${numberField('length','Nearest-neighbor model length / Å',1.42,.5,5,.01)}<label>Brillouin-zone grid<select name="grid"><option>21</option><option>41</option><option selected>81</option><option>161</option></select></label><p class="lab-explanation">Model parameters are illustrative user inputs. These calculations are separate from experimentally sourced materials data and periodic DFT. No silicon/germanium/diamond band-gap prediction is available here.</p>`);
 let viewer:OrbitalViewer|undefined;
 const calculate=()=>{if(!session.form.reportValidity())return;viewer?.dispose();viewer=undefined;const p=session.params();const query=new URLSearchParams({operation:'bands',parameters:JSON.stringify({model:p.get('model'),hopping:Number(p.get('hopping')),onsite:Number(p.get('onsite')),length:Number(p.get('length')),grid:Number(p.get('grid'))})});
 void session.run<Bands>(`/api/physics?${query}`,d=>{
  session.result.innerHTML=`<div class="result-heading"><span class="method-badge">${esc(d.model)}</span><h2>Calculated model lattice & bands</h2></div><div class="molecular-viewport" data-lattice-view><div class="molecular-legend">Finite patch of the periodic model<br>Coordinates Å · site markers schematic</div></div><dl class="result-metrics"><div><dt>Brillouin-zone samples</dt><dd>${d.bz_points.toLocaleString()}</dd></div><div><dt>Integrated DOS / cell / spin</dt><dd>${d.dos_integral_states_per_cell.toFixed(8)}</dd></div><div><dt>Reciprocal identity error</dt><dd>${d.reciprocal_identity_error.toExponential(3)}</dd></div></dl><h3>Unit-cell & reciprocal vectors</h3><p>Rows aᵢ in Å: ${d.lattice_vectors_angstrom.map(p=>`(${p.map(v=>v.toFixed(5)).join(', ')})`).join('; ')}. Rows bᵢ in Å⁻¹: ${d.reciprocal_vectors_per_angstrom.map(p=>`(${p.map(v=>v.toFixed(5)).join(', ')})`).join('; ')}. aᵢ·bⱼ=2πδᵢⱼ.</p><h3>High-symmetry path</h3><p>${d.path_labels.map((s,i)=>`${esc(s)} at ${d.path_ticks[i].toFixed(5)} Å⁻¹`).join(' → ')}</p><div data-band-plot>${plot(d.energies_ev.map((y,i)=>({label:`Band ${i+1}`,x:d.path_distance_per_angstrom,y,color:i?'#efad79':'#68cce7'})),'Accumulated reciprocal-path distance / Å⁻¹','Energy / eV','Tight-binding Bloch eigenvalues')}</div>${plot([{label:'DOS per spin and unit cell',x:d.dos_energy_ev,y:d.dos_states_per_ev_cell,color:'#9bd6b6'}],'Energy / eV','States / eV / cell / spin','Finite-grid DOS histogram (no artificial broadening)')}<div class="lab-actions"><button data-camera>Reset camera</button><button data-json>Export bands & lattice JSON</button><button data-csv>Export band CSV</button><button data-png>Export band PNG</button></div>${assumptions(d.assumptions)}`;
  const view=session.result.querySelector<HTMLElement>('[data-lattice-view]')!;try{viewer=new OrbitalViewer(view,()=>{});viewer.showStructure(d);}catch{view.textContent='WebGL unavailable. Lattice vectors, band energies and DOS remain available.';}
  session.result.querySelector('[data-camera]')!.addEventListener('click',()=>viewer?.reset());session.result.querySelector('[data-json]')!.addEventListener('click',()=>download('tight-binding.json',JSON.stringify(d,null,2),'application/json'));session.result.querySelector('[data-csv]')!.addEventListener('click',()=>csv('tight-binding.csv',d.model,query.toString(),[['k_path_per_angstrom',...d.energies_ev.map((_,i)=>`band_${i+1}_eV`)],...d.path_distance_per_angstrom.map((k,i)=>[k,...d.energies_ev.map(b=>b[i])])]));session.result.querySelector('[data-png]')!.addEventListener('click',()=>void plotPng(session.result.querySelector('[data-band-plot] svg')!,'tight-binding.png').catch(e=>session.status.textContent=String(e)));
 });};session.form.onsubmit=e=>{e.preventDefault();calculate();};calculate();return()=>{viewer?.dispose();session.dispose();};
}

const mountCrystals = lazyMount(async()=>(await import('./crystals')).mountCrystals);
const mountPhonons = lazyMount(async()=>(await import('./phonons')).mountPhonons);
const mountNanomaterials = lazyMount(async()=>(await import('./nanomaterials')).mountNanomaterials);

export function mountMaterials(host: HTMLElement) {
  host.innerHTML = `<nav class="experiment-nav" aria-label="Materials tools">
    <button data-materials="bands">Tight-binding bands</button><button data-materials="phonons">Chain phonons</button><button data-materials="crystals">Crystal structures</button>
    <button data-materials="nano">Nanomaterials</button>
    </nav><div data-materials-host></div>`;
  const target = host.querySelector<HTMLElement>('[data-materials-host]')!;
  return mountTools(host,'materials',target,key => key==='phonons' ? mountPhonons(target) : key==='crystals' ? mountCrystals(target) :
    key==='nano' ? mountNanomaterials(target) : mountBands(target),'bands');
}
