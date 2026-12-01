import { crystal, crystalCif, crystalGeometry, explicitCif, type CrystalName, type Vector3 } from '../science/materials/crystal';
import { cifLimit, parseCif, type CifCell } from '../science/materials/cif';
import { download } from '../services/export';
import { assumptions, LabSession, numberField } from './session';
import './quantum-experiments.css';

const options = [
  ['sc','Simple cubic'],['bcc','Body-centered cubic'],['fcc','Face-centered cubic'],
  ['hcp','Hexagonal close-packed'],['diamond','Diamond cubic'],['rocksalt','Rock salt'],
  ['cif','Imported P1 cell'],
];

export function mountCrystals(host: HTMLElement) {
  const storageKey='qal-crystal-cif-v1';
  let imported:CifCell|undefined, alive=true, revision=0;
  try{const saved=sessionStorage.getItem(storageKey);if(saved)imported=parseCif(saved);}catch{/* Optional tab storage. */}
  const session = new LabSession(host,'crystals','Crystal Structures',
    'Build ideal or imported lattice supercells and inspect nearest neighbors, reciprocal vectors and Miller planes.',`
    <label>Structure<select name="model" required>${options.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>
    <label>Import P1 CIF<input type="file" accept=".cif,chemical/x-cif" data-cif-input></label>
    <p data-cif-status role="status">${imported?'A CIF cell is available in this tab.':'Use a CIF with explicit fractional sites, P1 symmetry and full occupancy.'}</p>
    ${numberField('a','Lattice parameter a / Å',4,1,15,'any')}
    ${numberField('c','Hexagonal parameter c / Å',6.531973,.8,30,'any')}
    ${numberField('repeat','Repeats along each lattice vector',2,1,4)}
    <fieldset><legend>Miller indices (hkl)</legend><div class="lab-field-grid">
    ${numberField('h','Miller h',1,-6,6)}${numberField('k','Miller k',1,-6,6)}${numberField('l','Miller l',0,-6,6)}</div></fieldset>`);
  const showFields=()=>{
    const a=session.form.elements.namedItem('a') as HTMLInputElement;
    const c=session.form.elements.namedItem('c') as HTMLInputElement;
    const model=session.params().get('model');
    a.disabled=a.closest('label')!.hidden=model==='cif';
    c.disabled=c.closest('label')!.hidden=model!=='hcp';
  };
  function calculate() {
    showFields();
    if (!session.form.reportValidity()) return;
    const params=session.params(), n=(key:string)=>Number(params.get(key));
    const kind=params.get('model') as CrystalName|'cif', a=n('a'), c=kind==='hcp' ? n('c') : a, repeat=n('repeat');
    const indices:Vector3=[n('h'),n('k'),n('l')];
    const cell=imported;
    void session.run(async()=>{
      if(kind!=='cif')return crystal(kind,a,c,repeat,indices);
      if(!cell)throw new Error('Import the P1 CIF for this configuration first');
      return crystalGeometry(cell.axes,cell.sites,repeat,indices,true);
    }, d=>{
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">${kind==='cif'?'Imported P1 geometry':'Ideal periodic geometry'} / hard-sphere model</span>
        <h2>${options.find(([key])=>key===kind)![1]} supercell</h2><p>${repeat} × ${repeat} × ${repeat} cells · ${d.atoms.length} generated sites</p></div>
        <div data-crystal-diagram></div>
        <label>Lattice view<select data-crystal-view><option value="direct">Direct lattice</option><option value="reciprocal">Reciprocal lattice</option></select></label>
        <div class="lab-field-grid"><label>Rotate azimuth <input type="range" min="-180" max="180" value="-32" data-azimuth></label>
          <label>Rotate elevation <input type="range" min="-90" max="90" value="25" data-elevation></label></div>
        <p class="lab-explanation" data-crystal-legend></p>
        <dl class="result-metrics"><div><dt>Nearest-neighbor coordination</dt><dd data-coordination>${d.coordination}</dd></div>
          <div><dt>Nearest-neighbor distance / Å</dt><dd>${d.nearest.toFixed(5)}</dd></div>
          <div><dt>Equal-radius packing factor</dt><dd>${d.packing.toFixed(6)}</dd></div>
          <div><dt>Plane spacing / Å</dt><dd>${d.spacing.toFixed(5)}</dd></div>
          <div><dt>Reference cell volume / Å³</dt><dd>${d.volume.toFixed(5)}</dd></div></dl>
        <div class="lab-table-scroll"><table><caption>Direct and reciprocal basis vectors</caption>
          <thead><tr><th scope="col">Axis</th><th scope="col">Direct / Å</th><th scope="col">Reciprocal / Å⁻¹ (2π convention)</th></tr></thead>
          <tbody>${d.axes.map((v,i)=>`<tr><th scope="row">${'abc'[i]}</th><td>${v.map(x=>x.toFixed(5)).join(', ')}</td>
            <td>${d.reciprocal[i].map(x=>x.toFixed(5)).join(', ')}</td></tr>`).join('')}</tbody></table></div>
        <div class="lab-actions"><button data-crystal-cif>Export supercell CIF</button>${kind==='cif'?'<button data-unit-cif>Export unit cell CIF</button>':''}</div>
        ${assumptions('Coordination counts the nearest shell around the first basis site. HCP coordination can change as the c/a ratio splits neighbor distances. The packing factor assumes one common hard-sphere radius. Marker sizes are schematic. CIF exports list the sites explicitly in P1. Import supports up to 128 sites, so larger exports require a CIF reader with a higher limit.')}`;
      const az=session.result.querySelector<HTMLInputElement>('[data-azimuth]')!, el=session.result.querySelector<HTMLInputElement>('[data-elevation]')!;
      const view=session.result.querySelector<HTMLSelectElement>('[data-crystal-view]')!;
      const legend=session.result.querySelector('[data-crystal-legend]')!;
      const diagram=session.result.querySelector('[data-crystal-diagram]')!;
      const cellCenter=d.axes[0].map((_,i)=>repeat*d.axes.reduce((sum,v)=>sum+v[i],0)/2);
      const cellExtent=Math.max(...d.blockEdges.flat().map(v=>Math.hypot(...v.map((c,i)=>c-cellCenter[i]))));
      const combinations=[-2,-1,0,1,2];
      const reciprocalPoints=combinations.flatMap(h=>combinations.flatMap(k=>combinations.map(l=>[h,k,l] as Vector3)));
      const reciprocalPosition=(hkl:Vector3)=>d.reciprocal[0].map((_,i)=>d.reciprocal.reduce((sum,v,j)=>sum+v[i]*hkl[j],0));
      const reciprocalExtent=Math.max(...reciprocalPoints.map(hkl=>Math.hypot(...reciprocalPosition(hkl))),Math.hypot(...reciprocalPosition(indices)));
      function draw() {
        const reciprocal=view.value==='reciprocal';
        const center=reciprocal?[0,0,0]:cellCenter, extent=reciprocal?reciprocalExtent:cellExtent;
        const phi=Number(az.value)*Math.PI/180, theta=Number(el.value)*Math.PI/180;
        const project=(r:number[])=>{
          const [x,y,z]=r.map((v,i)=>(v-center[i])*195/extent);
          const u=Math.cos(phi)*x-Math.sin(phi)*y, v=Math.sin(phi)*x+Math.cos(phi)*y;
          return [290+u,210+Math.sin(theta)*v-Math.cos(theta)*z,Math.cos(theta)*v+Math.sin(theta)*z];
        };
        const edges=(set:number[][][],stroke:string)=>set.map(([a,b])=>{
          const [x1,y1]=project(a),[x2,y2]=project(b);
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}"/>`;
        }).join('');
        if(reciprocal){
          const origin=[0,0,0], points=reciprocalPoints.map(hkl=>({hkl,point:project(reciprocalPosition(hkl))}))
            .sort((a,b)=>b.point[2]-a.point[2]);
          diagram.innerHTML=`<svg class="quantum-diagram" viewBox="0 0 580 420" role="img" aria-label="Rotatable reciprocal lattice and selected Miller vector">
            ${edges(d.reciprocal.map(axis=>[origin,axis]),'#8edcf0')}
            ${points.map(({hkl,point:[x,y]})=>`<circle cx="${x}" cy="${y}" r="3" fill="#c3daf0"><title>(${hkl.join(', ')})</title></circle>`).join('')}
            ${edges([[origin,reciprocalPosition(indices)]],'#efad79')}
            </svg>`;
          legend.textContent='Reciprocal sites for h, k, l from −2 to 2. Cyan marks the basis directions and amber marks the selected vector in the 2π convention.';
          return;
        }
        legend.textContent='Cyan shows the reference unit cell. Gray shows the supercell. The shaded plane has hx + ky + lz = '+d.planeLevel+' in fractional coordinates.';
        const atoms=d.atoms.map(({element,position})=>({element,point:project(position)})).sort((a,b)=>b.point[2]-a.point[2]);
        const points=d.plane.map(({position})=>project(position).slice(0,2).join(',')).join(' ');
        diagram.innerHTML=`<svg class="quantum-diagram" viewBox="0 0 580 420" role="img" aria-label="Rotatable orthographic crystal cell view with selected Miller plane">
          ${edges(d.blockEdges,'#8798a8')}
          <polygon points="${points}" fill="#80d7b5" fill-opacity=".25" stroke="#80d7b5"/>
          ${edges(d.unitEdges,'#8edcf0')}
          ${atoms.map(({element,point:[x,y]})=>`<circle cx="${x}" cy="${y}" r="${repeat<3?6:4}" fill="${element==='Cl'?'#efad79':'#c3daf0'}"><title>${element}</title></circle>`).join('')}
        </svg>`;
      }
      az.oninput=el.oninput=view.onchange=draw;
      draw();
      session.result.querySelector<HTMLButtonElement>('[data-crystal-cif]')!.onclick=()=>download(`${kind}-supercell.cif`,
        kind==='cif'&&cell?explicitCif('imported',cell.lengths,cell.angles,repeat,d.atoms):crystalCif(kind as CrystalName,a,c,repeat,d),'chemical/x-cif');
      const unit=session.result.querySelector<HTMLButtonElement>('[data-unit-cif]');
      if(unit&&cell)unit.onclick=()=>download('imported-unit-cell.cif',explicitCif('imported',cell.lengths,cell.angles,1,cell.sites),'chemical/x-cif');
    });
  }
  const fileInput=session.form.querySelector<HTMLInputElement>('[data-cif-input]')!;
  const status=session.form.querySelector<HTMLElement>('[data-cif-status]')!;
  fileInput.onchange=()=>void (async()=>{
    const file=fileInput.files?.[0], generation=++revision;
    fileInput.value='';
    if(!file)return;
    if(!file.size||file.size>cifLimit)throw new Error('Choose a CIF file up to 32 KiB.');
    const text=await file.text();
    if(!alive||generation!==revision)return;
    const cell=parseCif(text);
    imported=cell;
    try{sessionStorage.setItem(storageKey,text);}catch{/* Imported geometry is still available until leaving this lab. */}
    (session.form.elements.namedItem('model') as HTMLSelectElement).value='cif';
    if(cell.sites.length*Number(session.params().get('repeat'))**3>4096)
      (session.form.elements.namedItem('repeat') as HTMLInputElement).value='1';
    status.textContent='Imported '+cell.sites.length+' explicit sites from '+file.name+'.';
    calculate();
  })().catch(error=>{if(alive)status.textContent=(error as Error).message;});
  session.form.addEventListener('change',showFields);
  session.form.onsubmit=event=>{event.preventDefault();calculate();};
  calculate();
  return()=>{alive=false;session.dispose();};
}
