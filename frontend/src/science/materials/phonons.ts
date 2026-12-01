import { BOLTZMANN_EV_K, HBAR_EV_FS, MASS_U_EV_FS2_ANGSTROM2 } from '../units';

export interface Chain {
  kind: 'mono' | 'di';
  massA: number;
  massB: number;
  spring: number;
  length: number;
}

export function chainModes(config: Chain, reducedWavevector: number) {
  const {kind,massA,massB,spring,length} = config;
  if (!['mono','di'].includes(kind) || [[massA,.5,250],[massB,.5,250],[spring,.1,80],
      [length,.5,12],[reducedWavevector,-1,1]].some(([value,low,high]) =>
    !Number.isFinite(value) || value<low || value>high)) throw new Error('Phonon parameters are outside the supported ranges.');
  const k = reducedWavevector*Math.PI/length, ma = massA*MASS_U_EV_FS2_ANGSTROM2;
  if (kind==='mono') {
    return {k, acoustic:{omega:2*Math.sqrt(spring/ma)*Math.abs(Math.sin(k*length/2)),displacement:[1]}, optical:undefined};
  }
  const mb = massB*MASS_U_EV_FS2_ANGSTROM2;
  const da = 2*spring/ma, db = 2*spring/mb;
  const coupling = 2*spring*Math.cos(k*length/2)/Math.sqrt(ma*mb);
  const plus = (da+db+Math.hypot(da-db,2*coupling))/2;
  const minus = da*db*Math.sin(k*length/2)**2/plus;
  const angle = .5*Math.atan2(2*coupling,db-da);
  const c = Math.cos(angle), s = Math.sin(angle);
  return {k,acoustic:{omega:Math.sqrt(minus),displacement:[c/Math.sqrt(ma),s/Math.sqrt(mb)]},
    optical:{omega:Math.sqrt(plus),displacement:[-s/Math.sqrt(ma),c/Math.sqrt(mb)]}};
}

export const toTerahertz = (omega: number) => omega * 1000 / (2*Math.PI);
export function thermalOccupation(omega: number, temperature: number) {
  if (omega===0) return null;
  return temperature===0 ? 0 : 1/Math.expm1(HBAR_EV_FS*omega/(BOLTZMANN_EV_K*temperature));
}
