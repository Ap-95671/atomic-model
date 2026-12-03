import { esc } from '../components/dom';
import { download } from '../services/export';
import { OrbitalViewer } from '../visualization/viewer';
import { inspectMolecule, molecularElements, parseMol, parsePdb, parseXyz, structureSchema,
  validateMolecule, writeMol, writePdb, writeXyz, type Atom, type Bond, type Molecule, type Point, type Symbol } from '../science/molecular/structure';
import { openGeometryWithXyz } from './geometry';

const storageKey='qal-molecule-builder-v1';
const initial:Molecule={atoms:[
  {symbol:'O',position:[0,0,0]}, {symbol:'H',position:[.96,0,0]},
  {symbol:'H',position:[.96*Math.cos(104.5*Math.PI/180),.96*Math.sin(104.5*Math.PI/180),0]},
],bonds:[{a:0,b:1,order:1},{a:0,b:2,order:1}]};
interface Saved {name:string; molecule:Molecule}
const formats={
  xyz:{read:parseXyz,write:writeXyz},
  mol:{read:parseMol,write:writeMol},
  pdb:{read:parsePdb,write:writePdb},
  json:{
    read(text:string){
      const data=JSON.parse(text);
      if(data?.schema!==structureSchema)throw new Error('Unsupported molecule JSON version.');
      return validateMolecule(data.molecule);
    },
    write(molecule:Molecule){return JSON.stringify({schema:structureSchema,units:'angstrom',molecule},null,2);},
  },
};
const symbols=Object.keys(molecularElements);
const boundedText=(input:HTMLInputElement)=>input.value.trim().slice(0,60);
const atomOptions=(molecule:Molecule)=>molecule.atoms.map((atom,i)=>`<option value="${i}">${i+1} · ${atom.symbol}</option>`).join('');

export function mountMoleculeBuilder(host:HTMLElement) {
  let saved:Saved[]=[], molecule=validateMolecule(initial);
  try{
    const stored=JSON.parse(localStorage.getItem(storageKey)??'null');
    if(stored?.molecule)molecule=validateMolecule(stored.molecule);
    if(Array.isArray(stored?.saved))saved=stored.saved.slice(0,12).flatMap((entry:unknown)=>{
      if(!entry||typeof entry!=='object'||!('name' in entry)||typeof entry.name!=='string'||!('molecule' in entry))return [];
      try{return [{name:entry.name.slice(0,60),molecule:validateMolecule(entry.molecule)}];}catch{return [];}
    });
  }catch{/* A corrupt local snapshot leaves the initial example available. */}
  let viewer:OrbitalViewer|undefined, alive=true, revision=0;
  const undo:Molecule[]=[], redo:Molecule[]=[];
  host.innerHTML=`<div class="lab-heading"><div><h1 tabindex="-1">Molecule Builder</h1>
    <p>Edit Cartesian atoms and explicit bonds. Inspect the geometry, save variants, or send a small structure to the local optimizer.</p></div></div>
    <div class="lab-layout"><aside class="lab-controls"><details class="lab-settings" open><summary>Structure editing</summary>
    <form data-atoms><fieldset><legend>Atoms</legend>
      <label>Atom to edit<select data-atom></select></label>
      <label>Element<select name="element">${symbols.map(s=>`<option>${s}</option>`).join('')}</select></label>
      ${['x','y','z'].map(axis=>`<label>${axis} / Å<input name="${axis}" type="number" min="-12" max="12" step="any" required></label>`).join('')}
      <div class="lab-actions"><button type="submit">Apply atom coordinates</button><button type="button" data-add-atom>Add atom</button>
      <button type="button" data-remove-atom>Remove selected atom</button></div>
    </fieldset></form>
    <form data-bonds><fieldset><legend>Bonds</legend>
      <label>First atom<select name="a"></select></label><label>Second atom<select name="b"></select></label>
      <label>Bond order<select name="order"><option>1</option><option>2</option><option>3</option></select></label>
      <div class="lab-actions"><button type="submit">Set bond</button><button type="button" data-remove-bond>Remove bond</button></div>
    </fieldset></form>
    <div class="lab-actions"><button data-undo>Undo</button><button data-redo>Redo</button></div>
    </details>
    <details class="lab-settings"><summary>Save, compare and exchange</summary>
    <label>Saved structure name<input data-name maxlength="60" value="Molecule"></label>
    <label>Saved structures<select data-saved></select></label>
    <div class="lab-actions"><button data-save>Save copy</button><button data-open>Open selected copy</button><button data-compare>Compare selected copy</button></div>
    <label>File format<select data-format><option value="json">Quantum Atom Lab JSON</option><option value="xyz">XYZ coordinates</option>
      <option value="mol">MOL/SDF V2000</option><option value="pdb">PDB coordinates</option></select></label>
    <label>Import structure file<input type="file" data-import accept=".json,.xyz,.mol,.sdf,.pdb"></label>
    <div class="lab-actions"><button data-export>Export structure</button><button data-geometry>Open in local optimizer</button></div>
    <p>XYZ stores coordinates. MOL preserves supported bond orders. PDB uses single-bond connectivity.</p>
    </details><p data-builder-status role="status">Ready.</p></aside>
    <section class="lab-results" aria-label="Builder results">
    <div class="molecular-viewport" data-builder-viewport aria-label="Editable molecular structure"></div>
    <label>Display mode<select data-mode><option value="balls">Ball and stick</option><option value="space">Space filling</option>
    <option value="wire">Wireframe</option></select></label>
    <div class="lab-actions"><button data-camera>Reset camera</button></div>
    <div data-structure-results></div><div data-comparison></div>
    <p>Bond angles follow the entered connectivity. Mass uses representative natural atomic weights. The builder edits geometry and does not infer an electronic state.</p>
    </section></div>`;
  const query=<T extends HTMLElement>(selector:string)=>host.querySelector<T>(selector)!;
  const atomForm=query<HTMLFormElement>('[data-atoms]'), bondForm=query<HTMLFormElement>('[data-bonds]');
  const atomSelect=query<HTMLSelectElement>('[data-atom]'), status=query('[data-builder-status]');
  const mode=query<HTMLSelectElement>('[data-mode]'), savedSelect=query<HTMLSelectElement>('[data-saved]');
  const coordinates=['x','y','z'].map(axis=>atomForm.elements.namedItem(axis) as HTMLInputElement);
  const element=atomForm.elements.namedItem('element') as HTMLSelectElement;
  const a=bondForm.elements.namedItem('a') as HTMLSelectElement, b=bondForm.elements.namedItem('b') as HTMLSelectElement;
  const order=bondForm.elements.namedItem('order') as HTMLSelectElement;
  try{viewer=new OrbitalViewer(query('[data-builder-viewport]'),type=>{status.textContent=type;});}
  catch{query('[data-builder-viewport]').textContent='WebGL unavailable. Coordinate editing and geometry analysis are available.';}
  const saveLocal=()=>{
    try{localStorage.setItem(storageKey,JSON.stringify({molecule,saved}));}
    catch{status.textContent+=' Local persistence is unavailable.';}
  };
  function selectAtom() {
    const atom=molecule.atoms[Number(atomSelect.value)];
    element.value=atom.symbol;
    coordinates.forEach((input,i)=>{input.value=String(atom.position[i]);});
  }
  function selectBond() {
    const low=Math.min(+a.value,+b.value), high=Math.max(+a.value,+b.value);
    order.value=String(molecule.bonds.find(bond=>bond.a===low&&bond.b===high)?.order??1);
  }
  function draw() {
    viewer?.showStructure({coordinates_angstrom:molecule.atoms.map(atom=>atom.position),
      atomic_numbers:molecule.atoms.map(atom=>molecularElements[atom.symbol][0]),bonds:molecule.bonds,
      radii_angstrom:molecule.atoms.map(atom=>molecularElements[atom.symbol][3])},
      mode.value as 'balls'|'space'|'wire');
  }
  function render(selected=0) {
    atomSelect.innerHTML=a.innerHTML=b.innerHTML=atomOptions(molecule);
    atomSelect.value=String(Math.min(Math.max(selected,0),molecule.atoms.length-1));
    b.value=String(Math.min(1,molecule.atoms.length-1));
    selectAtom();selectBond();draw();
    query<HTMLButtonElement>('[data-undo]').disabled=!undo.length;
    query<HTMLButtonElement>('[data-redo]').disabled=!redo.length;
    query<HTMLButtonElement>('[data-remove-atom]').disabled=molecule.atoms.length===1;
    const data=inspectMolecule(molecule);
    query('[data-structure-results]').innerHTML=`<h2>Molecular geometry</h2><p>${molecule.atoms.length} atoms · ${data.mass.toFixed(4)} u</p>
      <div class="lab-table-scroll"><table><caption>Bond lengths / Å</caption>
      <thead><tr><th scope="col">Atoms</th><th scope="col">Order</th><th scope="col">Length</th></tr></thead>
      <tbody>${molecule.bonds.map(({a,b,order},i)=>`<tr><th scope="row">${a+1}–${b+1}</th><td>${order}</td><td>${data.lengths[i].toFixed(5)}</td></tr>`).join('')}</tbody></table></div>
      <p>${data.angles.length?data.angles.slice(0,30).map(v=>`${v.a+1}–${v.center+1}–${v.b+1} = ${v.degrees.toFixed(2)}°`).join(' · '):'No three-atom angles for the selected connectivity.'}${data.angles.length>30?` · showing 30 of ${data.angles.length} angles`:''}</p>`;
    query('[data-comparison]').replaceChildren();
  }
  function renderSaved(){
    savedSelect.innerHTML=saved.length?saved.map((item,i)=>`<option value="${i}">${esc(item.name)}</option>`).join(''):'<option value="">No saved copies</option>';
    for(const name of ['open','compare'])query<HTMLButtonElement>(`[data-${name}]`).disabled=!saved.length;
  }
  const guard=(work:()=>void)=>{try{work();}catch(error){status.textContent=(error as Error).message;}};
  function edit(next:Molecule, message:string, selected=Number(atomSelect.value)) {
    const valid=validateMolecule(next);
    revision++;
    undo.push(molecule);
    if(undo.length>24)undo.shift();
    redo.length=0;
    molecule=valid;
    render(selected);
    status.textContent=message;saveLocal();
  }
  const inputAtom=():Atom=>({symbol:element.value as Symbol,position:coordinates.map(input=>Number(input.value)) as Point});
  atomSelect.onchange=selectAtom;a.onchange=b.onchange=selectBond;mode.onchange=draw;
  atomForm.onsubmit=event=>{event.preventDefault();guard(()=>{
    const index=Number(atomSelect.value);
    edit({...molecule,atoms:molecule.atoms.map((atom,i)=>i===index?inputAtom():atom)},'Atom updated.');
  });};
  query<HTMLButtonElement>('[data-add-atom]').onclick=()=>{if(!atomForm.reportValidity())return;guard(()=>{
    edit({...molecule,atoms:[...molecule.atoms,inputAtom()]},'Atom added.',molecule.atoms.length);
  });};
  query<HTMLButtonElement>('[data-remove-atom]').onclick=()=>guard(()=>{
    const index=Number(atomSelect.value);
    const bonds=molecule.bonds.filter(bond=>![bond.a,bond.b].includes(index)).map(bond=>
      ({...bond,a:bond.a>index?bond.a-1:bond.a,b:bond.b>index?bond.b-1:bond.b}));
    edit({atoms:molecule.atoms.filter((_,i)=>i!==index),bonds},'Removed atom and its bonds.');
  });
  const endpoints=()=>[Math.min(+a.value,+b.value),Math.max(+a.value,+b.value)];
  const otherBonds=()=>molecule.bonds.filter(bond=>{const [from,to]=endpoints();return bond.a!==from||bond.b!==to;});
  bondForm.onsubmit=event=>{event.preventDefault();guard(()=>{
    const [a,b]=endpoints();
    edit({...molecule,bonds:[...otherBonds(),{a,b,order:Number(order.value) as Bond['order']}]},'Bond set.');
  });};
  query<HTMLButtonElement>('[data-remove-bond]').onclick=()=>guard(()=>{
    const bonds=otherBonds();
    if(bonds.length===molecule.bonds.length)throw new Error('The selected atoms do not have a bond.');
    edit({...molecule,bonds},'Bond removed.');
  });
  for(const [action,from,to] of [['undo',undo,redo],['redo',redo,undo]] as const) {
    query<HTMLButtonElement>(`[data-${action}]`).onclick=()=>{
      const next=from.pop();if(!next)return;
      revision++;to.push(molecule);molecule=next;render();status.textContent=action==='undo'?'Edit undone.':'Edit restored.';saveLocal();
    };
  }
  query<HTMLButtonElement>('[data-save]').onclick=()=>guard(()=>{
    const name=boundedText(query<HTMLInputElement>('[data-name]'));
    if(!name||saved.length>=12)throw new Error('Use a name and no more than twelve saved copies.');
    saved.push({name,molecule:validateMolecule(molecule)});renderSaved();savedSelect.value=String(saved.length-1);
    status.textContent='Saved an independent local copy.';saveLocal();
  });
  query<HTMLButtonElement>('[data-open]').onclick=()=>guard(()=>edit(saved[Number(savedSelect.value)].molecule,'Opened an independent copy.'));
  query<HTMLButtonElement>('[data-compare]').onclick=()=>guard(()=>{
    const before=saved[Number(savedSelect.value)], old=inspectMolecule(before.molecule), now=inspectMolecule(molecule);
    query('[data-comparison]').innerHTML=`<h3>Compare with ${esc(before.name)}</h3>
      <p>Saved vs current · atoms ${before.molecule.atoms.length} / ${molecule.atoms.length} · bonds ${old.lengths.length} / ${now.lengths.length} · mass ${old.mass.toFixed(4)} / ${now.mass.toFixed(4)} u</p>
      <p>Saved bond lengths / Å · ${old.lengths.map(v=>v.toFixed(4)).join(', ')||'None'}</p>
      <p>Current bond lengths / Å · ${now.lengths.map(v=>v.toFixed(4)).join(', ')||'None'}</p>`;
  });
  query<HTMLButtonElement>('[data-camera]').onclick=()=>viewer?.reset();
  query<HTMLButtonElement>('[data-geometry]').onclick=()=>guard(()=>{
    if(molecule.atoms.length<2||molecule.atoms.length>5)throw new Error('The closed-shell local optimizer accepts 2–5 atoms.');
    openGeometryWithXyz(writeXyz(molecule));
  });
  const format=query<HTMLSelectElement>('[data-format]');
  query<HTMLButtonElement>('[data-export]').onclick=()=>{
    const type=format.value as keyof typeof formats;
    download(`molecule.${type}`,formats[type].write(molecule),type==='json'?'application/json':'text/plain');
  };
  const file=query<HTMLInputElement>('[data-import]');
  file.onchange=async()=>{
    const generation=++revision, selected=file.files?.[0];file.value='';
    if(!selected)return;
    try{
      if(selected.size>16384)throw new Error('Structure file exceeds 16 KiB.');
      const suffix=selected.name.toLowerCase().split('.').at(-1)??'';
      const type=(suffix==='sdf'?'mol':Object.hasOwn(formats,suffix)?suffix:format.value) as keyof typeof formats;
      const incoming=formats[type].read(await selected.text());
      if(alive&&generation===revision)edit(incoming,`Imported ${type.toUpperCase()}.`,0);
    }catch(error){if(alive&&generation===revision)status.textContent=(error as Error).message;}
  };
  render();renderSaved();
  return ()=>{alive=false;viewer?.dispose();};
}
