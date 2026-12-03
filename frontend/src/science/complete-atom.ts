import type { Species } from '../types';
import { occupiedStates } from './occupancy';
import { distribution, harmonic, interpolate, linspace, radial, random } from '../static/math';
import { orbitalSampler } from '../static/orbital-sampling';

export interface ElectronContribution {
  n: number;
  l: number;
  m: number;
  occupancy: number;
  spins: number[];
  charge: number;
  scaleA0: number;
  valence: boolean;
}

export const massElectronU = 0.0005485799090441;
export const orbitalKey = ({n,l,m}: Pick<ElectronContribution,'n'|'l'|'m'>) => `${n},${l},${m}`;
export const subshellName = ({n,l}: Pick<ElectronContribution,'n'|'l'>) => `${n}${'spdf'[l]}`;
export const electronCount = (states: ElectronContribution[]) => states.reduce((sum, state) => sum + state.occupancy, 0);

export function inverseReducedMass(atom: Species) {
  const mass = atom.nuclear_mass_u ?? (atom.isotope.mass_u ? atom.isotope.mass_u - atom.z * massElectronU : atom.a);
  return 1 + massElectronU / mass;
}

// Slater screening groups in principal-shell order, with s and p grouped.
const shieldingGroup = (n: number, l: number) => n * 3 + Math.max(0,l - 1);
export function completeConfiguration(atom: Species): ElectronContribution[] {
  if (!atom.electronic.configuration) return [];
  const massFactor = inverseReducedMass(atom);
  const period = atom.period ?? Math.max(1, ...atom.electronic.occupancy.map(s=>s.n));
  const hasF = atom.electronic.occupancy.some(s => s.n === period - 2 && s.l === 3) && (atom.group === null || atom.group === 3);
  const transition = atom.group !== null && atom.group >= 3 && atom.group <= 12;
  const states = occupiedStates(atom).map(({n,l,m,spins}) => {
    if (spins.length > 2 || new Set(spins).size !== spins.length || spins.some(spin=>Math.abs(spin)!==.5)) {
      throw new Error('Invalid spatial orbital occupancy.');
    }
    const group = shieldingGroup(n,l);
    let shielding = 0;
    for (const s of atom.electronic.occupancy) {
      const other = shieldingGroup(s.n,s.l);
      if (other === group) shielding += (s.electrons - Number(s.n === n && s.l === l)) * (n === 1 ? .30 : .35);
      else if (other < group) shielding += s.electrons * (l <= 1 && s.n === n - 1 ? .85 : 1);
    }
    const charge = atom.one_electron ? atom.z : Math.max(.1, atom.z - shielding);
    const valence = n >= period || ((transition || hasF) && l === 2 && n === period - 1) || (hasF && l === 3 && n === period - 2);
    return {n,l,m,occupancy:spins.length,spins:[...spins],charge,scaleA0:massFactor/charge,valence};
  });
  if (electronCount(states) !== atom.electrons) throw new Error('The reference occupancy does not match the selected ion’s electron count.');
  return states;
}

// The bounded cache is shared by all orientations and charges of a radial state.
const radialCache = new Map<string, ReturnType<typeof distribution>>();
export function radialDistribution(n: number, l: number) {
  const key = `${n},${l}`;
  const cached = radialCache.get(key);
  if (cached) return cached;
  const table = distribution(n,l);
  if (radialCache.size >= 32) radialCache.delete(radialCache.keys().next().value!);
  radialCache.set(key,table);
  return table;
}

export function configurationExtent(states: ElectronContribution[]) {
  return Math.max(.0001, ...states.map(s=>s.scaleA0 * radialDistribution(s.n,s.l).extent));
}

/** Radial quantile of the selected electron-number distribution. */
export function configurationQuantile(states: ElectronContribution[], quantile: number) {
  const count=electronCount(states);
  if(!count)return 1;
  const radial=states.map(s=>({state:s,table:radialDistribution(s.n,s.l)}));
  let low=0,high=configurationExtent(states);
  for(let i=0;i<30;i++){
    const radius=(low+high)/2;
    const enclosed=radial.reduce((sum,{state,table})=>sum+state.occupancy*interpolate(table.r,table.cdf,radius/state.scaleA0),0);
    if(enclosed<count*quantile)low=radius;else high=radius;
  }
  return (low+high)/2;
}

export function configurationSampler(states: ElectronContribution[], seed: number) {
  const choose = random(seed);
  let total = 0;
  const limits = states.map(s => total += s.occupancy);
  if (!total) throw new Error('Select at least one represented orbital.');
  const sample = states.map((s,i)=>orbitalSampler({...s,basis:'real'}, (seed + Math.imul(i + 1,0x9e3779b9)) >>> 0, radialDistribution(s.n,s.l)));
  return () => {
    const pick = choose() * total;
    let a = 0, b = limits.length - 1;
    while (a < b) {
      const middle = (a+b) >>> 1;
      if (limits[middle] > pick) b = middle;
      else a = middle + 1;
    }
    const {scaleA0,n,l} = states[a];
    const [x,y,z] = sample[a]();
    // Angular phase is deliberately discarded. Hue is a subshell identifier.
    return [x*scaleA0,y*scaleA0,z*scaleA0,shellHue(n,l),a] as const;
  };
}

export const shellHue = (n: number, l: number) => ((n * .61803398875 + l * .12) % 1) * 2 * Math.PI;
export const shellSwatch = (n: number,l: number) => `hsl(${shellHue(n,l)*180/Math.PI} 66% 70%)`;

export function densityEvaluator(states: ElectronContribution[]) {
  const groups = new Map<string,ElectronContribution[]>();
  for (const s of states) {
    const key = `${s.n},${s.l},${s.scaleA0}`;
    const group = groups.get(key) ?? [];
    group.push(s);
    groups.set(key,group);
  }
  const kernels = [...groups.values()].map(group=>{
    const { n,l,scaleA0 } = group[0];
    const uniform = group.length === 2*l+1 && group.every(s=>s.occupancy===group[0].occupancy);
    const angularConstant = electronCount(group) / (4*Math.PI);
    return (r: number, u: number, phi: number) => {
      const angular = uniform ? angularConstant : group.reduce((value,s)=>value+s.occupancy*harmonic(l,s.m,u,phi)[0]**2,0);
      return angular * radial(n,l,r/scaleA0)**2 / scaleA0**3;
    };
  });
  return (x: number,y: number,z: number) => {
    const r = Math.hypot(x,y,z), u = r ? z/r : 0, phi = Math.atan2(y,x);
    let total = 0;
    for (const kernel of kernels) total += kernel(r,u,phi);
    return total;
  };
}

export function completeDensityCube(states: ElectronContribution[], extent: number, size: number) {
  if (![25, 37, 49].includes(size) || !(extent > 0)) throw new Error('Unsupported complete-density grid.');
  const density = densityEvaluator(states);
  const axis = Array.from({length:size},(_,i)=>(2*(i+.5)/size-1)*extent);
  const values = new Float32Array(size**3);
  let index = 0;
  for (const z of axis) for (const y of axis) for (const x of axis) values[index++] = density(x,y,z);
  return values;
}

export function radialConfiguration(states: ElectronContribution[], extent: number) {
  // Integrate each analytic radial function on its own dimensionless CDF grid.
  // A single coarse physical grid would miss compact core orbitals.
  const integral = states.reduce((sum,s)=>sum+s.occupancy*radialDistribution(s.n,s.l).normalization,0);
  const r = linspace(0,1,321).map(fraction=>Math.max(extent,.0001)*fraction**2);
  const shells = [...new Set(states.map(s=>s.n))].sort((a,b)=>a-b).map(n=>{
    const shell = states.filter(s=>s.n===n);
    return {n, electrons:electronCount(shell), values:r.map(x=>shell.reduce((sum,s)=>
      sum+s.occupancy*x*x*radial(s.n,s.l,x/s.scaleA0)**2/s.scaleA0**3,0))};
  });
  return {r,shells,integral,total:r.map((_,i)=>shells.reduce((sum,s)=>sum+s.values[i],0))};
}
