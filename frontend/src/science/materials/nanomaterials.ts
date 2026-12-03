import { type Vector3 } from './crystal';

type Point2=[number,number];
type Bond={a:number;b:number;order:1};
type Model='graphene'|'hbn'|'nanotube'|'c60';
const dot=(a:Point2,b:Point2)=>a[0]*b[0]+a[1]*b[1];
const gcd=(a:number,b:number):number=>b?gcd(b,a%b):Math.abs(a);
const twoPi=2*Math.PI;
const nearestBonds=(positions:Vector3[],distance:number,metric:(i:number,j:number)=>number)=>{
  const bonds:Bond[]=[];
  for(let i=0;i<positions.length;i++)for(let j=0;j<i;j++)
    if(Math.abs(metric(i,j)-distance)<1e-6*distance)bonds.push({a:j,b:i,order:1});
  return bonds;
};
const sample=(size:number, fn:(unit:number)=>number)=>Array.from({length:size},(_,i)=>fn(i/(size-1)));

export function nanomaterial(model:Model,d:number,t:number,onsite:number,n=6,m=6){
  if(!['graphene','hbn','nanotube','c60'].includes(model)||!Number.isFinite(d)||d<1||d>2||
    !Number.isFinite(t)||t<.1||t>5||!Number.isFinite(onsite)||onsite<0||onsite>5)
    throw new Error('Use a supported material, 1–2 Å bond length, 0.1–5 eV hopping and 0–5 eV sublattice energy.');
  const positions:Vector3[]=[], atoms:number[]=[];
  const distance=(i:number,j:number)=>Math.hypot(...positions[i].map((v,axis)=>v-positions[j][axis]));
  const structure=()=>({coordinates_angstrom:positions,atomic_numbers:atoms});
  const a1:Point2=[Math.sqrt(3)*d,0],a2:Point2=[a1[0]/2,1.5*d];
  const point=(i:number,j:number,sub:number):Point2=>[i*a1[0]+j*a2[0],j*a2[1]+sub*d];
  const energy=(k:Point2,delta:number)=>{
    const p=dot(k,a2),q=dot(k,[a2[0]-a1[0],a2[1]]);
    return Math.hypot(delta,t*(1+Math.cos(p)+Math.cos(q)),t*(Math.sin(p)+Math.sin(q)));
  };
  if(model==='c60'){
    const golden=(1+Math.sqrt(5))/2, vertices:Vector3[]=[];
    for(const i of [-1,1])for(const j of [-1,1])vertices.push([0,i,j*golden],[j*golden,0,i],[i,j*golden,0]);
    for(const p of vertices)for(const q of vertices){
      if(Math.abs(Math.hypot(...p.map((x,i)=>x-q[i]))-2)<1e-8){
        positions.push(p.map((v,i)=>(2*v+q[i])*d/2) as Vector3);
        atoms.push(6);
      }
    }
    return {...structure(),bonds:nearestBonds(positions,d,distance),diameter:2*Math.hypot(...positions[0]),
      gap:null,k:[],conduction:[],axialLength:null,angle:null,metallic:null};
  }
  if(model==='nanotube'){
    if(!Number.isInteger(n)||!Number.isInteger(m)||n<3||n>14||m<0||m>n)
      throw new Error('Use 3 ≤ n ≤ 14 and 0 ≤ m ≤ n.');
    const divisor=gcd(2*m+n,2*n+m), p=(2*m+n)/divisor, q=-(2*n+m)/divisor;
    const cellCount=Math.abs(n*q-m*p);
    if(cellCount>240)throw new Error('This chirality exceeds 480 atoms per axial cell. Try a smaller pair.');
    const c=point(n,m,0), axial=point(p,q,0);
    const circumference=Math.hypot(...c), axialLength=Math.hypot(...axial), radius=circumference/twoPi;
    const flat:Point2[]=[];
    for(let i=Math.min(0,n,p,n+p)-1;i<=Math.max(0,n,p,n+p)+1;i++)
      for(let j=Math.min(0,m,q,m+q)-1;j<=Math.max(0,m,q,m+q)+1;j++)for(const sub of [0,1]){
        const r=point(i,j,sub), around=dot(c,r)/circumference**2, along=dot(axial,r)/axialLength**2;
        if(around< -1e-8||around>=1-1e-8||along< -1e-8||along>=1-1e-8)continue;
        flat.push([around*circumference,along*axialLength]);
        positions.push([radius*Math.cos(twoPi*around),radius*Math.sin(twoPi*around),(along-.5)*axialLength]);
        atoms.push(6);
      }
    if(positions.length!==2*cellCount)throw new Error('Failed to enumerate the expected nanotube unit cell.');
    const metric=(i:number,j:number)=>{
      const arc=Math.abs(flat[i][0]-flat[j][0]);
      return Math.hypot(Math.min(arc,circumference-arc),flat[i][1]-flat[j][1]);
    };
    const k=sample(181,u=>(u-.5)*twoPi/axialLength);
    const conduction=k.map(kz=>{
      let nearest=Infinity;
      for(let channel=0;channel<cellCount;channel++){
        const wavevector=c.map((v,i)=>v*twoPi*channel/circumference**2+kz*axial[i]/axialLength) as Point2;
        nearest=Math.min(nearest,energy(wavevector,0));
      }
      return nearest;
    });
    return {...structure(),bonds:nearestBonds(positions,d,metric),diameter:2*radius,gap:2*Math.min(...conduction),k,conduction,
      axialLength,angle:Math.atan2(c[1],c[0])*180/Math.PI,metallic:(n-m)%3===0};
  }
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const sub of [0,1]){
    positions.push([...point(i,j,sub),0]);atoms.push(model==='graphene'?6:sub?7:5);
  }
  const delta=model==='hbn'?onsite:0, k=sample(121,u=>u*4*Math.PI/(3*a1[0]));
  return {...structure(),bonds:nearestBonds(positions,d,distance),diameter:null,gap:2*delta,k,
    conduction:k.map(kx=>energy([kx,0],delta)),axialLength:null,angle:null,metallic:null};
}
