import { radial, gaussLegendre, wave } from '../static/math';
import { orbitalSampler } from '../static/orbital-sampling';
import { radialDistribution } from './complete-atom';
import type { ComplexCoefficient } from './coherent-state';

export interface LiveState {n:number;l:number;m:number;basis:'real'|'complex'}
export const ground: LiveState = {n:1,l:0,m:0,basis:'complex'};
export const twoS: LiveState = {n:2,l:0,m:0,basis:'complex'};
export const twoP: LiveState = {n:2,l:1,m:0,basis:'complex'};
export const threeP: LiveState = {n:3,l:1,m:0,basis:'complex'};
export const atomicTimeAs = 24.188843265864;

export function normalizeCoefficients(values: ComplexCoefficient[]) {
  const norm = values.reduce((sum,c)=>sum+c.real**2+c.imag**2,0);
  if (!Number.isFinite(norm) || norm <= 0) throw new Error('Provide at least one finite nonzero coefficient.');
  return values.map(({real,imag})=>({real:real/Math.sqrt(norm),imag:imag/Math.sqrt(norm)}));
}

export function axialPositionMatrix(states: LiveState[], scaleA0: number) {
  const {nodes,weights} = gaussLegendre(64);
  return states.map(a=>states.map(b=>{
    if (a.m !== b.m || Math.abs(a.l-b.l)!==1) return 0;
    const l=Math.max(a.l,b.l);
    const angular=Math.sqrt((l*l-a.m*a.m)/((2*l-1)*(2*l+1)));
    return scaleA0*angular*nodes.reduce((sum,x,i)=>{
      const r=(x+1)*40;
      return sum+40*weights[i]*r**3*radial(a.n,a.l,r)*radial(b.n,b.l,r);
    },0);
  }));
}

export function dipoleZ(coeff: ComplexCoefficient[], matrix: number[][]) {
  return matrix.reduce((sum,row,i)=>sum+row.reduce((s,value,j)=>
    s+value*(coeff[i].real*coeff[j].real+coeff[i].imag*coeff[j].imag),0),0);
}

/** Local density, phase and axial probability current in the same Coulomb basis. */
export function axialObservables(states: LiveState[], scaleA0: number, coeff: ComplexCoefficient[], zA0: number) {
  const amplitude = (z: number) => {
    let real=0,imag=0;
    for(let i=0;i<states.length;i++) {
      const {n,l,m,basis}=states[i], [a,b]=wave(n,l,m,basis,[0,0,z/scaleA0]);
      real+=coeff[i].real*a-coeff[i].imag*b;
      imag+=coeff[i].real*b+coeff[i].imag*a;
    }
    return [real/scaleA0**1.5,imag/scaleA0**1.5];
  };
  const [real,imag]=amplitude(zA0);
  const delta=1e-4*scaleA0, plus=amplitude(zA0+delta),minus=amplitude(zA0-delta);
  return {density:real*real+imag*imag, amplitude:Math.hypot(real,imag),phase:Math.atan2(imag,real),
    current:scaleA0*(real*(plus[1]-minus[1])-imag*(plus[0]-minus[0]))/(2*delta)};
}

// Equal-probability mixture of the participating eigenstates is a proposal q.
// Cauchy–Schwarz bounds |Ψ|²/q by the number of basis states.
export function proposalCloud(states: LiveState[], scaleA0: number, count: number, seed: number) {
  const positions=new Float32Array(count*3);
  const real=states.map(()=>new Float32Array(count)), imag=states.map(()=>new Float32Array(count));
  const proposal=new Float32Array(count);
  const samplers=states.map((s,i)=>orbitalSampler(s,(seed + i*17977)>>>0,radialDistribution(s.n,s.l)));
  for (let i=0;i<count;i++) {
    const [x,y,z]=samplers[i%states.length]();
    positions.set([x*scaleA0,y*scaleA0,z*scaleA0],i*3);
    for (let j=0;j<states.length;j++) {
      const s=states[j], [a,b]=wave(s.n,s.l,s.m,s.basis,[x,y,z]);
      real[j][i]=a;
      imag[j][i]=b;
      proposal[i]+=(a*a+b*b)/states.length;
    }
  }
  return {positions,real,imag,proposal,
    extent: Math.max(...states.map(s=>radialDistribution(s.n,s.l).extent))*scaleA0,
    matrix: axialPositionMatrix(states,scaleA0)};
}
export type ProposalCloud = ReturnType<typeof proposalCloud>;
