export const molecularElements = {
  H:[1,1.008,.31,1.20], He:[2,4.002602,.28,1.40], Li:[3,6.94,1.28,1.82],
  B:[5,10.81,.84,1.92], C:[6,12.011,.76,1.70], N:[7,14.007,.71,1.55],
  O:[8,15.999,.66,1.52], F:[9,18.998403163,.57,1.47], Ne:[10,20.1797,.58,1.54],
} as const;
export type Symbol = keyof typeof molecularElements;
export type Point = [number,number,number];
export interface Atom {symbol:Symbol; position:Point}
export interface Bond {a:number;b:number;order:1|2|3}
export interface Molecule {atoms:Atom[];bonds:Bond[]}
export const structureSchema = 'qal-molecule-v1';
const bound = 48;
const decimal = /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/;
const integer = /^[0-9]+$/;
const object = (v:unknown):v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
const isSymbol = (v:unknown):v is Symbol => typeof v==='string' && Object.hasOwn(molecularElements,v);
export const distance = (a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

export function validateMolecule(data:unknown):Molecule {
  if(!object(data) || !Array.isArray(data.atoms) || data.atoms.length<1 || data.atoms.length>bound ||
     !Array.isArray(data.bonds) || data.bonds.length>144) throw new Error('Use 1–48 supported atoms and no more than 144 bonds.');
  const atoms:Atom[]=[];
  for(const [i,value] of data.atoms.entries()){
    if(!object(value) || !isSymbol(value.symbol) || !Array.isArray(value.position) || value.position.length!==3 ||
        value.position.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>12))
      throw new Error(`Atom ${i+1} needs a supported element and finite coordinates within ±12 Å.`);
    const position=[...value.position] as Point;
    if(atoms.some(atom=>distance(atom.position,position)<.22)) throw new Error('Atom positions must be at least 0.22 Å apart.');
    atoms.push({symbol:value.symbol,position});
  }
  const bonds:Bond[]=[];
  for(const value of data.bonds) {
    if(!object(value)||typeof value.a!=='number'||typeof value.b!=='number'||
        !Number.isInteger(value.a)||!Number.isInteger(value.b)||!atoms[value.a]||!atoms[value.b]||
        value.a===value.b||![1,2,3].includes(value.order as number)) throw new Error('Bonds need two distinct atom indices and order 1–3.');
    const a=Math.min(value.a,value.b), b=Math.max(value.a,value.b);
    if(bonds.some(bond=>bond.a===a&&bond.b===b)) throw new Error('A pair of atoms may have one bond entry.');
    bonds.push({a,b,order:value.order as Bond['order']});
  }
  return {atoms,bonds};
}

function readAtom(symbol:string,xyz:string[]):Atom {
  if(!isSymbol(symbol)||xyz.length!==3||!xyz.every(v=>decimal.test(v))) throw new Error('Each atom needs an element symbol and three decimal coordinates.');
  return {symbol,position:xyz.map(Number) as Point};
}
function readInteger(field:string) {
  if(!integer.test(field.trim())) throw new Error('A structure count or atom index is malformed.');
  return Number(field);
}

export function parseXyz(text:string) {
  if(new TextEncoder().encode(text).length>16384) throw new Error('XYZ file exceeds 16 KiB.');
  const lines=text.trimEnd().split(/\r?\n/);
  const count=readInteger(lines[0]);
  if(count<1||count>bound||lines.length!==count+2) throw new Error('XYZ must have one frame with a comment line and matching atom count.');
  return validateMolecule({atoms:lines.slice(2).map(line=>{
    const [symbol,...xyz]=line.trim().split(/\s+/);
    return readAtom(symbol,xyz);
  }),bonds:[]});
}

export function writeXyz(molecule:Molecule) {
  return [String(molecule.atoms.length),'Quantum Atom Lab Cartesian positions (Å)',
    ...molecule.atoms.map(atom=>`${atom.symbol} ${atom.position.map(x=>x.toFixed(10)).join(' ')}`)].join('\n')+'\n';
}

export function parseMol(text:string) {
  if(new TextEncoder().encode(text).length>16384)throw new Error('MOL file exceeds 16 KiB.');
  const [record,...rest]=text.split(/^\$\$\$\$\s*$/m);
  if(rest.some(part=>part.trim())) throw new Error('Import one MOL/SDF record at a time.');
  const lines=record.split(/\r?\n/);
  if(!lines[3]?.includes('V2000')) throw new Error('Only MDL V2000 coordinate records are supported.');
  const count=readInteger(lines[3].slice(0,3)), nb=readInteger(lines[3].slice(3,6));
  if(count<1||count>bound||nb>144||!lines.slice(4+count+nb).some(line=>line.trim()==='M  END'))
    throw new Error('Invalid V2000 counts or missing M  END.');
  const atoms=lines.slice(4,4+count).map(line=>{
    if(line.slice(34,39).trim() && !/^\s*0\s+0\s*$/.test(line.slice(34,39))) throw new Error('Atom charge and isotope overrides are outside this file subset.');
    return readAtom(line.slice(31,34).trim(),[line.slice(0,10),line.slice(10,20),line.slice(20,30)].map(v=>v.trim()));
  });
  if(lines.slice(4+count+nb).some(line=>/^M  (CHG|ISO|RAD)/.test(line))) throw new Error('Charge, isotope and radical overrides are outside this file subset.');
  const bonds=lines.slice(4+count,4+count+nb).map(line=>({
    a:readInteger(line.slice(0,3))-1,b:readInteger(line.slice(3,6))-1,order:readInteger(line.slice(6,9)),
  }));
  return validateMolecule({atoms,bonds});
}

export function writeMol(molecule:Molecule) {
  const field=(value:number)=>String(value).padStart(3);
  return ['Quantum Atom Lab','  QAL       3D','',
    `${field(molecule.atoms.length)}${field(molecule.bonds.length)}  0  0  0  0            999 V2000`,
    ...molecule.atoms.map(atom=>atom.position.map(x=>x.toFixed(4).padStart(10)).join('')+' '+atom.symbol.padEnd(3)+' 0  0  0  0  0  0  0  0  0  0  0  0'),
    ...molecule.bonds.map(bond=>`${field(bond.a+1)}${field(bond.b+1)}${field(bond.order)}  0  0  0  0`),'M  END'].join('\n')+'\n';
}

export function parsePdb(text:string) {
  if(new TextEncoder().encode(text).length>16384)throw new Error('PDB file exceeds 16 KiB.');
  const lines=text.split(/\r?\n/);
  if(lines.filter(line=>line.startsWith('MODEL ')).length>1) throw new Error('Import one PDB model at a time.');
  const atoms:Atom[]=[], bySerial=new Map<number,number>();
  for(const line of lines) {
    if(!/^(ATOM  |HETATM)/.test(line))continue;
    const serial=readInteger(line.slice(6,11));
    if(line[16]?.trim()||bySerial.has(serial)||line.slice(78,80).trim()) throw new Error('PDB alternate sites, duplicate serials and formal-charge overrides are outside this subset.');
    bySerial.set(serial,atoms.length);
    atoms.push(readAtom(line.slice(76,78).trim(),[line.slice(30,38),line.slice(38,46),line.slice(46,54)].map(v=>v.trim())));
  }
  const bonds:Bond[]=[];
  for(const line of lines.filter(s=>s.startsWith('CONECT'))) {
    const a=bySerial.get(readInteger(line.slice(6,11)));
    for(let i=11;i<31&&line.slice(i,i+5).trim();i+=5){
      const b=bySerial.get(readInteger(line.slice(i,i+5)));
      if(a===undefined||b===undefined||a===b) throw new Error('A PDB connectivity record references an invalid atom.');
      const left=Math.min(a,b), right=Math.max(a,b);
      if(!bonds.some(bond=>bond.a===left&&bond.b===right))bonds.push({a:left,b:right,order:1});
    }
  }
  return validateMolecule({atoms,bonds});
}

export function writePdb(molecule:Molecule) {
  const atoms=molecule.atoms.map((atom,i)=>`HETATM${String(i+1).padStart(5)} ${atom.symbol.padStart(2).padEnd(4)} MOL A   1    `+
     atom.position.map(x=>x.toFixed(3).padStart(8)).join('')+'  1.00  0.00          '+atom.symbol.padStart(2));
  const bonds=molecule.bonds.map(bond=>`CONECT${String(bond.a+1).padStart(5)}${String(bond.b+1).padStart(5)}`);
  return [...atoms,...bonds,'END'].join('\n')+'\n';
}

export function inspectMolecule(molecule:Molecule) {
  const {atoms,bonds}=molecule, neighbors=atoms.map(()=>[] as number[]);
  const lengths=bonds.map(bond=>{
    neighbors[bond.a].push(bond.b);neighbors[bond.b].push(bond.a);
    return distance(atoms[bond.a].position,atoms[bond.b].position);
  });
  const angles=neighbors.flatMap((indices,center)=>indices.flatMap((a,i)=>indices.slice(i+1).map(b=>{
    const origin=atoms[center].position;
    const u=atoms[a].position.map((p,j)=>p-origin[j]),v=atoms[b].position.map((p,j)=>p-origin[j]);
    const cos=u.reduce((sum,p,j)=>sum+p*v[j],0)/Math.hypot(...u)/Math.hypot(...v);
    return {a,b,center,degrees:Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI};
  })));
  const mass=atoms.reduce((sum,atom)=>sum+molecularElements[atom.symbol][1],0);
  return {lengths,angles,mass};
}
