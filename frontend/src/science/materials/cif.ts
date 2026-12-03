import { type Basis, type Site, type Vector3 } from './crystal';

export const cifLimit=32*1024;
export interface CifCell { lengths:Vector3; angles:Vector3; axes:Basis; sites:Site[] }
const symbols=new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr '+
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W '+
  'Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' '));

function numeric(input:string|undefined,name:string){
  const match=input?.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(?:\(\d+\))?$/);
  const parsed=Number(match?.[1]);
  if(!Number.isFinite(parsed))throw new Error('Missing or invalid '+name+'.');
  return parsed;
}
export function parseCif(source:string):CifCell{
  if(new TextEncoder().encode(source).length>cifLimit)throw new Error('CIF input exceeds 32 KiB.');
  if(/^;/m.test(source))throw new Error('This CIF subset accepts one P1 block without semicolon text fields.');
  const pattern=/\s+|#[^\r\n]*|"[^"\r\n]*"|'[^'\r\n]*'|[^\s"'#]+/gy;
  const tokens:{value:string;quoted:boolean}[]=[];
  let offset=0;
  while(offset<source.length){
    const match=pattern.exec(source);
    if(!match)throw new Error('Invalid CIF token near character '+(offset+1)+'.');
    offset=pattern.lastIndex;
    const value=match[0];
    if(!value.trim()||value.startsWith('#'))continue;
    const quoted=value.startsWith('"')||value.startsWith("'");
    tokens.push({value:quoted?value.slice(1,-1):value,quoted});
  }
  const keyword=(i:number)=>tokens[i]?.quoted?'':tokens[i]?.value.toLowerCase()??'';
  if(!/^data_\S+$/.test(keyword(0)))throw new Error('Expected a named CIF data block.');
  const values=new Map<string,string>(), sites:Site[]=[];
  const mark=(i:number)=>/^(?:_|data_|save_|loop_$|stop_$|global_$)/.test(keyword(i));
  const symmetryFields=['_space_group_symop_operation_xyz','_symmetry_equiv_pos_as_xyz'];
  let atomLoop=false;
  const identity=(value:string)=>value.toLowerCase().replace(/\s+/g,'')==='x,y,z';
  for(let i=1;i<tokens.length;){
    const key=keyword(i++);
    if(key.startsWith('_')){
      if(i===tokens.length||mark(i)||values.has(key))throw new Error('Missing or repeated CIF data item '+key+'.');
      values.set(key,tokens[i++].value);
      continue;
    }
    if(key!=='loop_')throw new Error('Use a single CIF data block with scalar items and loops.');
    const columns:string[]=[];
    while(keyword(i).startsWith('_'))columns.push(keyword(i++));
    if(!columns.length||new Set(columns).size!==columns.length)throw new Error('Invalid CIF loop columns.');
    const positions=['_atom_site_fract_x','_atom_site_fract_y','_atom_site_fract_z'].map(key=>columns.indexOf(key));
    const atom=positions.some(index=>index>=0);
    if(atom&&(atomLoop||positions.includes(-1)))throw new Error('Use one complete fractional coordinate loop.');
    if(atom)atomLoop=true;
    const element=columns.indexOf('_atom_site_type_symbol'), label=columns.indexOf('_atom_site_label');
    const occupancy=columns.indexOf('_atom_site_occupancy');
    const operation=columns.findIndex(column=>symmetryFields.includes(column));
    const start=i;
    while(i<tokens.length&&!mark(i)){
      if(i+columns.length>tokens.length||Array.from({length:columns.length},(_,j)=>mark(i+j)).some(Boolean))
        throw new Error('Incomplete CIF loop row.');
      const row=tokens.slice(i,i+columns.length).map(token=>token.value);
      i+=columns.length;
      if(operation>=0&&!identity(row[operation]))throw new Error('Only explicitly expanded P1 cells are supported.');
      if(!atom)continue;
      if(sites.length>=128)throw new Error('A CIF cell can contain at most 128 explicit sites.');
      if(occupancy>=0&&numeric(row[occupancy],'occupancy')!==1)throw new Error('Partial occupancy is outside this CIF subset.');
      const symbol=element>=0?row[element]:row[label]?.match(/^[A-Z][a-z]?/)?.[0]??'';
      if(!symbols.has(symbol))throw new Error('Use recognized element symbols for every CIF site.');
      const fraction=positions.map(j=>{
        const coordinate=numeric(row[j],'fractional coordinate');
        if(Math.abs(coordinate)>1000)throw new Error('Fractional coordinates must be within ±1000.');
        return coordinate-Math.floor(coordinate);
      }) as Vector3;
      if(sites.some(site=>site.fraction.every((v,j)=>{
        const difference=Math.abs(v-fraction[j]);return Math.min(difference,1-difference)<1e-6;
      })))throw new Error('CIF contains overlapping periodic sites.');
      sites.push({element:symbol,fraction});
    }
    if(i===start)throw new Error('Empty CIF loop.');
    if(keyword(i)==='stop_')i++;
  }
  const group=values.get('_space_group_name_h-m_alt')??values.get('_symmetry_space_group_name_h-m');
  const number=values.get('_space_group_it_number')??values.get('_symmetry_int_tables_number');
  if((group===undefined&&number===undefined)||(group!==undefined&&group.replace(/\s/g,'').toLowerCase()!=='p1')||
    (number!==undefined&&number!=='1')||symmetryFields.some(key=>values.has(key)&&!identity(values.get(key)!)))
    throw new Error('Declare P1 symmetry and explicitly list all fractional sites.');
  if(!sites.length)throw new Error('CIF needs explicit fractional atom sites.');
  const lengths=['a','b','c'].map(name=>numeric(values.get('_cell_length_'+name),'cell length '+name)) as Vector3;
  const angles=['alpha','beta','gamma'].map(name=>numeric(values.get('_cell_angle_'+name),'cell angle '+name)) as Vector3;
  if(lengths.some(v=>v<.5||v>120)||angles.some(v=>v<25||v>155))throw new Error('Supported cell lengths are 0.5–120 Å and angles 25–155°.');
  const [a,b,c]=lengths,[alpha,beta,gamma]=angles.map(v=>v*Math.PI/180), cos=Math.cos;
  const cy=(cos(alpha)-cos(beta)*cos(gamma))/Math.sin(gamma);
  const cz2=1-cos(beta)**2-cy**2;
  if(cz2<.0025)throw new Error('Cell angles form a singular or nearly singular lattice.');
  const axes:Basis=[[a,0,0],[b*cos(gamma),b*Math.sin(gamma),0],[c*cos(beta),c*cy,c*Math.sqrt(cz2)]];
  return {lengths,angles,axes,sites};
}
