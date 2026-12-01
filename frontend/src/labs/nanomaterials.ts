import { plot } from '../components/plot';
import { OrbitalViewer } from '../visualization/viewer';
import { download } from '../services/export';
import { nanomaterial } from '../science/materials/nanomaterials';
import { LabSession, assumptions, numberField } from './session';

const models={graphene:'Graphene',hbn:'Hexagonal boron nitride',nanotube:'Carbon nanotube',c60:'C₆₀ fullerene'};
export function mountNanomaterials(host:HTMLElement){
  const session=new LabSession(host,'nanomaterials','Nanomaterials',
    'Compare ideal honeycomb sheets, a rolled nanotube unit cell and a truncated-icosahedron carbon cage.',
    `<label>Material<select name="model" required>${Object.entries(models).map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select></label>
    ${numberField('d','Nearest-neighbor bond length / Å',1.42,1,2,.01)}
    <div data-bands>${numberField('hopping','Nearest-neighbor hopping / eV',2.7,.1,5,.1)}
    <div data-onsite>${numberField('onsite','Sublattice energy magnitude / eV',2,0,5,.1)}</div></div>
    <fieldset data-chirality><legend>Chirality (n, m)</legend>
      ${numberField('n','Chiral index n',6,3,14)}${numberField('m','Chiral index m',6,0,14)}</fieldset>`);
  let viewer:OrbitalViewer|undefined;
  const show=()=>{
    const model=session.params().get('model');
    for(const [selector,hide] of [['bands',model==='c60'],['onsite',model!=='hbn'],['chirality',model!=='nanotube']] as const){
      const region=session.form.querySelector<HTMLElement>('[data-'+selector+']')!;
      region.hidden=hide;region.querySelectorAll<HTMLInputElement>('input').forEach(input=>{input.disabled=hide;});
    }
  };
  function calculate(){
    show();
    if(!session.form.reportValidity())return;
    viewer?.dispose();viewer=undefined;
    const params=session.params(), get=(key:string)=>Number(params.get(key));
    const model=params.get('model') as keyof typeof models;
    void session.run(async()=>nanomaterial(model,get('d'),get('hopping'),get('onsite'),get('n'),get('m')),data=>{
      const d=data, period=model==='nanotube';
      const label=period?'Nearest subband envelope':'π bands along Γ → K';
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">Ideal geometry${d.k.length?' / nearest-neighbor π model':''}</span>
        <h2>${models[model]} structure</h2></div>
        <div class="molecular-viewport" data-nano-view aria-label="Nanomaterial atomic positions"></div>
        <dl class="result-metrics"><div><dt>Displayed sites</dt><dd>${d.coordinates_angstrom.length}</dd></div>
        <div><dt>Displayed edges</dt><dd>${d.bonds.length}</dd></div>
        ${d.diameter===null?'':`<div><dt>Diameter / Å</dt><dd>${d.diameter.toFixed(5)}</dd></div>`}
        ${d.axialLength===null?'':`<div><dt>Axial period / Å</dt><dd>${d.axialLength.toFixed(5)}</dd></div>
          <div><dt>Chiral angle</dt><dd>${d.angle!.toFixed(3)}°</dd></div>
          <div><dt>Ideal zone-folding class</dt><dd>${d.metallic?'Gapless':'Gapped'}</dd></div>`}
        ${d.gap===null?'':`<div><dt>${period?'Sampled π-model gap':'π-model gap'} / eV</dt><dd>${d.gap.toFixed(6)}</dd></div>`}</dl>
        ${d.k.length?plot([{label:'Upper',x:d.k,y:d.conduction,color:'#68cce7'},
          {label:'Lower',x:d.k,y:d.conduction.map(e=>-e),color:'#efad79'}],period?'Axial wave number / Å⁻¹':'Wave number along Γ → K / Å⁻¹','Energy / eV',label):''}
        <div class="lab-actions"><button data-camera>Reset camera</button><button data-nano-json>Export structure and model JSON</button></div>
        <p><a href="${model==='c60'?'https://doi.org/10.1038/318162a0':'https://doi.org/10.1103/PhysRevLett.68.1579'}" target="_blank" rel="noreferrer">Scientific reference</a></p>
        ${assumptions(model==='c60'?'The sixty sites lie on a regular truncated icosahedron with equal edges. Actual C₆₀ has inequivalent bond lengths. This tool calculates geometry only.':
          period?'The tube is rolled from an ideal flat honeycomb sheet. Circumferential quantization gives the nearest positive and negative subband envelope; the plotted gap uses 181 axial samples. Curvature, relaxation, spin and interactions are omitted. Bonds across the axial faces are omitted from the displayed finite cell.':
          'The sheet shows a finite structural patch. The Bloch bands use an infinite nearest-neighbor honeycomb lattice and one π orbital per site. The hBN gap is twice the chosen sublattice energy and is a model parameter comparison.')}`;
      const view=session.result.querySelector<HTMLElement>('[data-nano-view]')!;
      try{viewer=new OrbitalViewer(view,()=>{});viewer.showStructure(data,'wire');}
      catch{view.textContent='WebGL unavailable. Atomic positions remain available in the JSON export.';}
      session.result.querySelector<HTMLButtonElement>('[data-camera]')!.onclick=()=>viewer?.reset();
      session.result.querySelector<HTMLButtonElement>('[data-nano-json]')!.onclick=()=>download('nanomaterial.json',
        JSON.stringify({schema:'qal-nanomaterials-1',settings:Object.fromEntries(params),...d},null,2),'application/json');
    });
  }
  session.form.addEventListener('change',show);
  session.form.onsubmit=event=>{event.preventDefault();calculate();};
  calculate();
  return()=>{viewer?.dispose();session.dispose();};
}
