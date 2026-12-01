import { crystal, crystalCif, type CrystalName, type Vector3 } from '../science/materials/crystal';
import { download } from '../services/export';
import { assumptions, LabSession, numberField } from './session';
import './quantum-experiments.css';

const options = [
  ['sc','Simple cubic'],['bcc','Body-centered cubic'],['fcc','Face-centered cubic'],
  ['hcp','Hexagonal close-packed'],['diamond','Diamond cubic'],['rocksalt','Rock salt'],
];

export function mountCrystals(host: HTMLElement) {
  const session = new LabSession(host,'crystals','Crystal Structures',
    'Build ideal lattice supercells and inspect nearest neighbors, reciprocal vectors and Miller planes.',`
    <label>Structure<select name="model">${options.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>
    ${numberField('a','Lattice parameter a / Å',4,1,15,'any')}
    ${numberField('c','Hexagonal parameter c / Å',6.531973,.8,30,'any')}
    ${numberField('repeat','Repeats along each lattice vector',2,1,4)}
    <fieldset><legend>Miller indices (hkl)</legend><div class="lab-field-grid">
    ${numberField('h','Miller h',1,-6,6)}${numberField('k','Miller k',1,-6,6)}${numberField('l','Miller l',0,-6,6)}</div></fieldset>`);
  const showFields=()=>{
    const c=session.form.elements.namedItem('c') as HTMLInputElement;
    c.disabled=c.closest('label')!.hidden=session.params().get('model')!=='hcp';
  };
  function calculate() {
    showFields();
    if (!session.form.reportValidity()) return;
    const params=session.params(), n=(key:string)=>Number(params.get(key));
    const kind=params.get('model') as CrystalName, a=n('a'), c=kind==='hcp' ? n('c') : a, repeat=n('repeat');
    const indices:Vector3=[n('h'),n('k'),n('l')];
    void session.run(async()=>crystal(kind,a,c,repeat,indices), d=>{
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">Ideal periodic geometry / hard-sphere model</span>
        <h2>${options.find(([key])=>key===kind)![1]} supercell</h2><p>${repeat} × ${repeat} × ${repeat} cells · ${d.atoms.length} generated sites</p></div>
        <div data-crystal-diagram></div>
        <div class="lab-field-grid"><label>Rotate azimuth <input type="range" min="-180" max="180" value="-32" data-azimuth></label>
          <label>Rotate elevation <input type="range" min="-90" max="90" value="25" data-elevation></label></div>
        <p class="lab-explanation">Cyan shows the reference unit cell. Gray shows the supercell. The shaded section is the representative plane with hx + ky + lz = ${d.planeLevel} in fractional coordinates.</p>
        <dl class="result-metrics"><div><dt>Nearest-neighbor coordination</dt><dd data-coordination>${d.coordination}</dd></div>
          <div><dt>Nearest-neighbor distance / Å</dt><dd>${d.nearest.toFixed(5)}</dd></div>
          <div><dt>Equal-radius packing factor</dt><dd>${d.packing.toFixed(6)}</dd></div>
          <div><dt>Plane spacing / Å</dt><dd>${d.spacing.toFixed(5)}</dd></div>
          <div><dt>Reference cell volume / Å³</dt><dd>${d.volume.toFixed(5)}</dd></div></dl>
        <div class="lab-table-scroll"><table><caption>Direct and reciprocal basis vectors</caption>
          <thead><tr><th scope="col">Axis</th><th scope="col">Direct / Å</th><th scope="col">Reciprocal / Å⁻¹ (2π convention)</th></tr></thead>
          <tbody>${d.axes.map((v,i)=>`<tr><th scope="row">${'abc'[i]}</th><td>${v.map(x=>x.toFixed(5)).join(', ')}</td>
            <td>${d.reciprocal[i].map(x=>x.toFixed(5)).join(', ')}</td></tr>`).join('')}</tbody></table></div>
        <div class="lab-actions"><button data-crystal-cif>Export supercell CIF</button></div>
        ${assumptions('Coordinates use an ideal periodic basis and user-selected dimensions. Coordination counts the nearest shell in the infinite lattice, so HCP coordination can change as the c/a ratio splits neighbor distances. The packing factor assumes touching spheres of one common radius, including for the rock-salt geometry. Marker sizes are schematic. The CIF lists all supercell sites explicitly in P1.')}`;
      const az=session.result.querySelector<HTMLInputElement>('[data-azimuth]')!, el=session.result.querySelector<HTMLInputElement>('[data-elevation]')!;
      const diagram=session.result.querySelector('[data-crystal-diagram]')!;
      const center=d.axes[0].map((_,i)=>repeat*d.axes.reduce((sum,v)=>sum+v[i],0)/2);
      const extent=Math.max(...d.blockEdges.flat().map(v=>Math.hypot(...v.map((c,i)=>c-center[i]))));
      function draw() {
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
        const atoms=d.atoms.map(({element,position})=>({element,point:project(position)})).sort((a,b)=>b.point[2]-a.point[2]);
        const points=d.plane.map(({position})=>project(position).slice(0,2).join(',')).join(' ');
        diagram.innerHTML=`<svg class="quantum-diagram" viewBox="0 0 580 420" role="img" aria-label="Rotatable orthographic crystal cell view with selected Miller plane">
          ${edges(d.blockEdges,'#8798a8')}
          <polygon points="${points}" fill="#80d7b5" fill-opacity=".25" stroke="#80d7b5"/>
          ${edges(d.unitEdges,'#8edcf0')}
          ${atoms.map(({element,point:[x,y]})=>`<circle cx="${x}" cy="${y}" r="${repeat<3?6:4}" fill="${element==='Cl'?'#efad79':'#c3daf0'}"><title>${element}</title></circle>`).join('')}
        </svg>`;
      }
      az.oninput=el.oninput=draw;
      draw();
      session.result.querySelector<HTMLButtonElement>('[data-crystal-cif]')!.onclick=()=>
        download(`${kind}-supercell.cif`,crystalCif(kind,a,c,repeat,d),'chemical/x-cif');
    });
  }
  session.form.addEventListener('change',showFields);
  session.form.onsubmit=event=>{event.preventDefault();calculate();};
  calculate();
  return session.dispose;
}
