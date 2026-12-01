export type Vector3 = [number,number,number];
type Site = {fraction:Vector3; element:string};
export const crystalNames = ['sc','bcc','fcc','hcp','diamond','rocksalt'] as const;
export type CrystalName = typeof crystalNames[number];

const cube: Vector3[] = [[0,0,0],[0,.5,.5],[.5,0,.5],[.5,.5,0]];
const sitesFor = (points: Vector3[],element:string): Site[] => points.map(fraction=>({fraction,element}));
const bases: Record<CrystalName,Site[]> = {
  sc:sitesFor([[0,0,0]],'Po'),
  bcc:sitesFor([[0,0,0],[.5,.5,.5]],'Fe'),
  fcc:sitesFor(cube,'Cu'),
  hcp:sitesFor([[0,0,0],[2/3,1/3,.5]],'Mg'),
  diamond:sitesFor([...cube,...cube.map(p=>p.map(v=>v+.25) as Vector3)],'C'),
  rocksalt:[...sitesFor(cube,'Na'),...sitesFor(cube.map(([x,y,z])=>[(x+.5)%1,y,z]),'Cl')],
};
const dot3 = (a: Vector3,b: Vector3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross3 = (a: Vector3,b: Vector3): Vector3 =>
  [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const scale = (v: Vector3,factor: number) => v.map(value=>factor*value) as Vector3;
const cells = (length: number) => Array.from({length},(_,i)=>i);
const neighbors = [-2,-1,0,1,2];

export function crystal(name: CrystalName, a: number, c: number, repeat: number, miller: Vector3) {
  if (!crystalNames.includes(name) || !Number.isFinite(a) || a<1 || a>15 || !Number.isFinite(c) || c<.8 || c>30 ||
      (name==='hcp' && (c<.8*a || c>2.5*a)) || !Number.isInteger(repeat) || repeat<1 || repeat>4 ||
      miller.some(value=>!Number.isInteger(value) || Math.abs(value)>6) || !miller.some(Boolean)) {
    throw new Error('Choose a supported crystal, 1–4 repeats, nonzero Miller indices within ±6 and, for HCP, 0.8 ≤ c/a ≤ 2.5.');
  }
  const axes: [Vector3,Vector3,Vector3] = [[a,0,0],name==='hcp'?[-a/2,Math.sqrt(3)*a/2,0]:[0,a,0],[0,0,name==='hcp'?c:a]];
  const toWorld = (fraction: Vector3) => axes[0].map((_,i)=>axes.reduce((sum,v,j)=>sum+v[i]*fraction[j],0)) as Vector3;
  const volume = dot3(axes[0],cross3(axes[1],axes[2]));
  const reciprocal = axes.map((_,i)=>scale(cross3(axes[(i+1)%3],axes[(i+2)%3]),2*Math.PI/volume)) as [Vector3,Vector3,Vector3];
  const planeNormal = reciprocal[0].map((_,i)=>reciprocal.reduce((sum,v,j)=>sum+v[i]*miller[j],0)) as Vector3;
  const spacing = 2*Math.PI/Math.hypot(...planeNormal);
  const basis = bases[name];
  const translation = cells(repeat);
  const atoms = translation.flatMap(i=>translation.flatMap(j=>translation.flatMap(k=>basis.map(({fraction,element})=>{
    const f: Vector3 = [fraction[0]+i,fraction[1]+j,fraction[2]+k];
    return {element,fraction:f,position:toWorld(f)};
  }))));
  const reference = basis[0].fraction;
  const distances: number[] = [];
  for (const i of neighbors) for (const j of neighbors) for (const k of neighbors) {
    for (const {fraction} of basis) {
      const distance = Math.hypot(...toWorld([fraction[0]+i-reference[0],fraction[1]+j-reference[1],fraction[2]+k-reference[2]]));
      if (distance>1e-8) distances.push(distance);
    }
  }
  const nearest = Math.min(...distances);
  const coordination = distances.filter(d=>Math.abs(d-nearest)<nearest*1e-7).length;
  const packing = basis.length*4*Math.PI*(nearest/2)**3/(3*volume);

  const vertices: Vector3[] = [0,1].flatMap(i=>[0,1].flatMap(j=>[0,1].map(k=>[i,j,k] as Vector3)));
  const edges = vertices.flatMap((p,i)=>vertices.slice(i+1).flatMap(q=>
    p.filter((v,j)=>v!==q[j]).length===1 ? [[p,q] as const] : []));
  const planeValues = vertices.map(v=>dot3(v,miller));
  const planeLevel = Math.min(...planeValues)+1; // translated representative within or on the reference cell
  const cut: Vector3[] = [];
  for (const [p,q] of edges) {
    const dp = dot3(p,miller)-planeLevel, dq = dot3(q,miller)-planeLevel;
    const candidates = [];
    if (dp===0) candidates.push(p);
    if (dq===0) candidates.push(q);
    if (dp*dq<0) candidates.push(p.map((v,i)=>v+(q[i]-v)*dp/(dp-dq)) as Vector3);
    for (const f of candidates) if (!cut.some(point=>point.every((v,i)=>Math.abs(v-f[i])<1e-9))) cut.push(f);
  }
  const midpoint = cut.reduce((sum,p)=>sum.map((v,i)=>v+p[i]/cut.length) as Vector3,[0,0,0] as Vector3);
  const distance = (p:Vector3,q:Vector3) => p.map((v,i)=>v-q[i]) as Vector3;
  const center = toWorld(midpoint);
  const inPlane = cut.map(toWorld).map(point=>distance(point,center));
  const first = inPlane[0]??[1,0,0];
  const second = cross3(planeNormal,first);
  const angle = (v:Vector3) => Math.atan2(dot3(v,second)/Math.hypot(...second),dot3(v,first)/Math.hypot(...first));
  const plane = cut.map((fraction,i)=>({fraction,angle:angle(inPlane[i])})).sort((l,r)=>l.angle-r.angle).map(({fraction})=>({fraction,position:toWorld(fraction)}));
  return {axes,reciprocal,volume,coordination,nearest,packing,spacing,atoms,plane,planeLevel,
    unitEdges:edges.map(edge=>edge.map(toWorld)),blockEdges:edges.map(edge=>edge.map(v=>toWorld(scale(v,repeat))))};
}

export function crystalCif(name: CrystalName, a: number, c: number, repeat: number, structure: ReturnType<typeof crystal>) {
  return [
    `data_qal_${name}`, '_symmetry_space_group_name_H-M "P 1"', '_symmetry_Int_Tables_number 1',
    `_cell_length_a ${a*repeat}`, `_cell_length_b ${a*repeat}`, `_cell_length_c ${(name==='hcp'?c:a)*repeat}`,
    '_cell_angle_alpha 90','_cell_angle_beta 90',`_cell_angle_gamma ${name==='hcp'?120:90}`,
    'loop_', '_atom_site_label', '_atom_site_type_symbol', '_atom_site_fract_x','_atom_site_fract_y','_atom_site_fract_z',
    ...structure.atoms.map(({element,fraction},i)=>`${element}${i+1} ${element} ${fraction.map(v=>(v/repeat).toFixed(10)).join(' ')}`),
  ].join('\n')+'\n';
}
