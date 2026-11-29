import { wave } from '../static/math';
import type { OrbitalSampleState } from '../static/orbital-sampling';

export function coulombDensityCube(state: OrbitalSampleState, extentA0: number, lengthScale: number, n = 49) {
  if (![25, 49].includes(n) || !Number.isFinite(extentA0) || extentA0 <= 0 ||
      !Number.isFinite(lengthScale) || lengthScale <= 0 ||
      ![state.n,state.l,state.m].every(Number.isInteger) || state.n < 1 || state.n > 8 ||
      state.l < 0 || state.l >= state.n || Math.abs(state.m) > state.l || !['real','complex'].includes(state.basis)) {
    throw new Error('Unsupported Coulomb volume grid or orbital.');
  }
  const extent=extentA0/lengthScale;
  const axis=Array.from({length:n},(_,i)=>(2*(i+.5)/n-1)*extent);
  const values=new Float32Array(n**3);
  let i=0;
  for(const z of axis)for(const y of axis)for(const x of axis){
    const [a,b]=wave(state.n,state.l,state.m,state.basis,[x,y,z]);
    values[i++]=(a*a+b*b)/lengthScale**3;
  }
  return values;
}
